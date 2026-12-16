"""Model validation for the asset library (LAI-2200 AM-3; `docs/ASSET_LIBRARY.md` section 5).

`validate_model(stream, size=..., definition=...)` reads an untrusted upload and returns a
`ValidationResult`: the detected format, structured findings an administrator can act on, and
the metadata a published version carries (animation clips, bounding dimensions, counts).

Safety rules, all enforced here:
- The format comes from the bytes (GLB magic or a JSON document), never the file name.
- Reads are bounded: the size is checked before anything is read (a GLB's own, possibly lower,
  limit `max_glb_bytes` right after its 12-byte header), the JSON is capped, and the
  binary chunk is never loaded (only a few bytes are peeked to check embedded image types).
- Nothing is fetched or opened: every `uri` must be an embedded `data:` URI. External files,
  `http(s)`, `file:` and relative paths are rejected.
- Nothing is executed. `extras` and unknown extensions are data and are never returned to
  players; extensions the loader cannot decode are rejected.
"""

import base64
import binascii
import json
import math
import re
import struct
from dataclasses import dataclass, field
from typing import IO, Any

from django.conf import settings

from lai_processing.processors.gltf.compression.ktx2 import (
    KTX2_IDENTIFIER,
    KTX2_MIME,
    ktx2_image_indices,
    validate_basisu,
)
from lai_processing.processors.gltf.compression.meshopt import (
    fallback_buffer_indices,
    validate_meshopt,
)
from lai_processing.processors.gltf.extension_policy import (
    CONTROLS as COMPRESSION_CONTROLS,
)
from lai_processing.processors.gltf.extension_policy import (  # noqa: F401  (re-exported)
    KTX2_CONTROL,
    MESHOPT_CONTROL,
    NEEDS_DECODER,
    SUPPORTED_EXTENSIONS,
)
from lai_processing.processors.gltf.extension_policy import error_code as extension_error_code

from . import formats
from .models import ModelFormat

GLB_MAGIC = 0x46546C67  # "glTF"
CHUNK_JSON = 0x4E4F534A
CHUNK_BIN = 0x004E4942

# Mirrors react/src/features/island-map/three/assets/animationVocabulary.ts. `Run` and `Jump`
# are the player avatar's locomotion clips (LAI-JMP-01a); `Fall` and `Land` its optional air
# clips (LAI-JMP-01c).
CLIP_VOCABULARY = frozenset(
    (
        "Idle Walk Talk Wave Point Celebrate ReactHappy ReactConcerned Open Close Activate"
        " Run Jump Fall Land"
    ).split()
)

# Default take names that describe no motion: Mixamo's FBX take (`mixamo.com`, which Blender
# imports as `Armature|mixamo.com|Layer0`, then `.001`, `.002` for the next ones) and Blender's
# own unnamed actions (`ArmatureAction`, `Action.001`). NPC QA, docs/NPC_MANAGER_QA_REPORT.md.
GENERIC_TAKE_NAME = re.compile(
    r"mixamo\.com|\|Layer\d+(\.\d+)?$|^(Armature)?Action(\.\d+)?$|^Take \d+$", re.IGNORECASE
)

IMAGE_TYPES = {"image/png": b"\x89PNG\r\n\x1a\n", "image/jpeg": b"\xff\xd8\xff"}
BUFFER_URI_TYPES = ("application/octet-stream", "application/gltf-buffer")
DATA_URI = re.compile(r"^data:([a-z0-9.+/-]+)?(;[a-z0-9=.-]+)*;base64,", re.I)
BASE64 = re.compile(r"[A-Za-z0-9+/]*={0,2}")
ASSET_ID = formats.ASSET_ID
# KTX2 texture side limit: the processor's default `max_texture_dimension` (glb-default v1).
KTX2_MAX_SIDE = 8192
# A KTX2 texture is read whole (header, level index, DFD) for validate_basisu; bounded by this.
KTX2_MAX_IMAGE_BYTES = 64 * 1024 * 1024

LIMITS = {
    "json_bytes": 16 * 1024 * 1024,
    "nodes": 10_000,
    "meshes": 2_000,
    "accessors": 20_000,
    "accessor_count": 10_000_000,
    "animations": 200,
    "materials": 500,
    "images": 200,
    "depth": 64,
    # The JSON structure pre-scan (`_scan_json`), before `json.loads`: nesting and elements.
    "json_depth": 64,
    "json_elements": 1_000_000,
}
COMPONENT_BYTES = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
COUNTED = ("nodes", "meshes", "materials", "textures", "images", "animations", "skins")
TYPE_COMPONENTS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT2": 4, "MAT3": 9, "MAT4": 16}


@dataclass(frozen=True)
class Finding:
    code: str
    severity: str  # "error" or "warning"
    message: str
    path: str = ""

    def as_dict(self) -> dict[str, str]:
        return {
            "code": self.code,
            "severity": self.severity,
            "message": self.message,
            "path": self.path,
        }


@dataclass
class ValidationResult:
    format: str | None = None
    findings: list[Finding] = field(default_factory=list)
    clips: list[str] = field(default_factory=list)
    dimensions: dict[str, float] | None = None
    metadata: dict[str, Any] = field(default_factory=dict)

    @property
    def passed(self) -> bool:
        return self.format is not None and not any(f.severity == "error" for f in self.findings)

    @property
    def errors(self) -> list[Finding]:
        return [f for f in self.findings if f.severity == "error"]

    def error(self, code, message, path=""):
        self.findings.append(Finding(code, "error", message, path))

    def warn(self, code, message, path=""):
        self.findings.append(Finding(code, "warning", message, path))

    def report(self) -> list[dict[str, str]]:
        return [f.as_dict() for f in self.findings]


class _Stop(Exception):
    """Internal: the file is unusable, stop checking."""


def max_upload_bytes() -> int:
    """The model upload limit (`LAI_ASSET_MAX_UPLOAD_BYTES`, default 50 MiB = 52,428,800 bytes)."""
    return int(getattr(settings, "LAI_ASSET_MAX_UPLOAD_BYTES", 50 * 1024 * 1024))


def max_glb_bytes() -> int:
    """The GLB processing and inspection limit: `LAI_ASSET_MAX_GLB_BYTES` (default 50 MiB =
    52,428,800 bytes, bounds checked in settings), never above the model upload limit.

    One number for the Admin upload of a .glb, the `asset.validate_model` request's
    `max_input_bytes` and the `asset.inspect` payload's `max_bytes`."""
    glb = int(getattr(settings, "LAI_ASSET_MAX_GLB_BYTES", 50 * 1024 * 1024))
    return min(glb, max_upload_bytes())


def max_bytes_for(family: str) -> int:
    """The upload limit for a family of file (settings `LAI_ASSET_MAX_*_BYTES`)."""
    from . import validation_media

    if family == formats.IMAGE:
        return validation_media.max_image_bytes()
    if family == formats.AUDIO:
        return validation_media.max_audio_bytes()
    return max_upload_bytes()


def largest_upload_bytes() -> int:
    return max(max_bytes_for(family) for family in formats.FAMILIES)


def validate_upload(stream: IO[bytes], *, size: int, definition=None) -> ValidationResult:
    """Validate an untrusted file of any supported family (AM-13).

    The family comes from the bytes. It must be the family the definition's kind accepts: a
    `texture` takes images, a `character` takes models, an `audio` takes sound. Unknown bytes
    are rejected, so nothing unsupported (SVG, GIF, AAC, scripts) is ever stored.
    """
    from . import validation_media

    stream.seek(0)
    head = stream.read(16)
    stream.seek(0)
    detected = validation_media.sniff_format(head)
    if detected is None:
        family = formats.MODEL  # a glb or gltf, or an unreadable file: the model checks decide
    else:
        family = formats.family_of(detected)
    kind = getattr(definition, "kind", "") if definition else ""
    if kind in formats.FILELESS_KINDS:
        result = ValidationResult()
        result.error(
            "no_files_for_kind",
            f"A {kind} holds no file. Upload the images as texture assets and choose them in the "
            "material's content.",
        )
        return result
    expected = formats.family_for_kind(kind) if definition else None
    if expected is not None and family != expected:
        result = ValidationResult()
        result.error(
            "wrong_file_family",
            f"This asset is a {definition.kind}, which takes {_FAMILY_NOUN[expected]}; the file "
            f"is {_FAMILY_NOUN[family]}.",
        )
        return result
    if family == formats.MODEL:
        return validate_model(stream, size=size, definition=definition)
    result = (
        validation_media.validate_image
        if family == formats.IMAGE
        else validation_media.validate_audio
    )(stream, size=size, file_format=detected)
    if definition is not None:
        _check_definition(result, definition)
    return result


_FAMILY_NOUN = {formats.MODEL: "a 3D model", formats.IMAGE: "an image", formats.AUDIO: "audio"}


def compression_controls() -> frozenset[str]:
    """The compression controls that are on now (`LAI_GLB_MESHOPT`, `LAI_GLB_KTX2`; ADR-070).

    The one place Django reads them for validation; the same set goes into the asynchronous
    `asset.validate_model` request options (`processing.compression_options`)."""
    return frozenset(
        control
        for control in set(COMPRESSION_CONTROLS.values())
        if getattr(settings, control, "off") == "on"
    )


def validate_model(
    stream: IO[bytes], *, size: int, definition=None, compression=None
) -> ValidationResult:
    """Validate an untrusted model file. `stream` must be seekable; it is left at position 0.

    `compression` is the set of enabled compression controls; None reads the settings now."""
    enabled = compression_controls() if compression is None else frozenset(compression)
    result = ValidationResult()
    try:
        _check_definition(result, definition)
        if size <= 0:
            result.error("empty_file", "The file is empty.")
            raise _Stop
        if size > max_upload_bytes():
            result.error(
                "too_large",
                f"The file is {size:,} bytes; the limit is {max_upload_bytes():,} bytes. Reduce "
                "texture sizes or polygon count and export again.",
            )
            raise _Stop
        stream.seek(0)
        head = stream.read(12)
        if len(head) >= 4 and struct.unpack_from("<I", head)[0] == GLB_MAGIC:
            result.format = ModelFormat.GLB
            if size > max_glb_bytes():
                result.error(
                    "too_large",
                    f"The file is {size:,} bytes; the limit for GLB models is "
                    f"{max_glb_bytes():,} bytes. Reduce texture sizes or polygon count and "
                    "export again.",
                )
                raise _Stop
            document, bin_info = _read_glb(result, stream, head, size)
        else:
            result.format = ModelFormat.GLTF
            document, bin_info = _read_gltf_json(result, stream, size), None
        _check_document(result, document, bin_info, stream, definition, enabled)
        if definition is not None and not result.errors:
            _check_budget(result, document, size, definition)
            _check_rig(result, document, bin_info, stream, definition)
    except _Stop:
        if not result.errors:  # pragma: no cover - every stop records why
            result.error("unreadable", "The file could not be read as a glTF 2.0 model.")
    except (TypeError, ValueError, KeyError, IndexError, AttributeError, OverflowError):
        # The checks above test every field they read; this net makes sure a shape they did not
        # foresee is still a finding the administrator sees, never an unhandled error (LAI-07 A1).
        result.error(
            "malformed_model",
            "The model's glTF structure is malformed: a field has the wrong type or shape. "
            "Export it again from the authoring tool.",
        )
    finally:
        stream.seek(0)
    return result


def _check_budget(result: ValidationResult, document: dict, size: int, definition) -> None:
    """ASSET-BUDGET-01: file size and triangle budgets, per asset (`budgets.py`). Advisory
    warnings only (OD-1): a budget never refuses an upload. Only with a definition, since the kind
    and the allowlist are per asset; the processor parity corpus validates without one."""
    from .budgets import budget_findings

    asset_id = getattr(definition, "asset_id", "") or ""
    kind = getattr(definition, "kind", "") or ""
    for finding in budget_findings(asset_id, kind, size, document):
        result.warn(finding.code, finding.message)


def _check_rig(result, document, bin_info, stream, definition) -> None:
    """D-H3: skins, joint weights, clip targets and the character standard's rig checks
    (`rig_validation.py`). Only with a definition, like the budgets: the kind chooses the checks,
    and the processor parity corpus validates without one."""
    from .rig_validation import buffer_reader, check_rig

    check_rig(result, document, buffer_reader(document, bin_info, stream), definition)


# --- reading -----------------------------------------------------------------------------------


def _check_definition(result: ValidationResult, definition) -> None:
    if definition is None:
        return
    if not ASSET_ID.fullmatch(definition.asset_id or ""):
        result.error("asset_id", "The asset id must be lowercase words joined by hyphens.")
    if getattr(definition, "status", "ACTIVE") != "ACTIVE":
        result.error("asset_retired", "This asset is retired; it cannot get new versions.")


def _read_glb(result, stream, head, size):
    if len(head) < 12:
        result.error("not_glb", "This file is too small to be a GLB model.")
        raise _Stop
    _magic, version, declared = struct.unpack("<III", head)
    if version != 2:
        result.error(
            "glb_version",
            f"This model uses glTF binary version {version}; only 2 is supported.",
        )
        raise _Stop
    if declared != size:
        result.error(
            "glb_length",
            f"The file looks damaged or cut short: its header says {declared:,} bytes but it is "
            f"{size:,} bytes.",
        )
        raise _Stop
    chunk = stream.read(8)
    if len(chunk) < 8:
        result.error("glb_chunks", "The GLB has no JSON chunk.")
        raise _Stop
    json_length, json_type = struct.unpack("<II", chunk)
    if json_type != CHUNK_JSON:
        result.error("glb_chunks", "The first GLB chunk must be the JSON chunk.")
        raise _Stop
    if json_length > LIMITS["json_bytes"] or 20 + json_length > size:
        result.error(
            "json_size",
            "The model's JSON chunk is too large or runs past the end of the file.",
        )
        raise _Stop
    if json_length % 4:
        result.warn("glb_padding", "The JSON chunk is not padded to 4 bytes.")
    document = _parse_json(result, stream.read(json_length))
    bin_info = None
    offset = 20 + json_length  # chunks are 4-byte aligned, so the next one starts here
    if offset + 8 <= size:
        stream.seek(offset)
        bin_length, bin_type = struct.unpack("<II", stream.read(8))
        if bin_type != CHUNK_BIN:
            result.error("glb_chunks", "The second GLB chunk must be the binary chunk.")
            raise _Stop
        if offset + 8 + bin_length > size:
            result.error("glb_chunks", "The binary chunk runs past the end of the file.")
            raise _Stop
        bin_info = {"offset": offset + 8, "length": bin_length}
    return document, bin_info


def _read_gltf_json(result, stream, size):
    if size > LIMITS["json_bytes"]:
        result.error(
            "json_size",
            f"A .gltf file may be at most {LIMITS['json_bytes']:,} bytes. Export a .glb instead.",
        )
        raise _Stop
    stream.seek(0)
    raw = stream.read(size)
    if raw.lstrip()[:1] != b"{":
        result.format = None
        result.error(
            "not_a_model",
            'This file is not a glTF model. Export it from Blender as "glTF Binary (.glb)". '
            "FBX, Blender, ZIP and RAR files are not accepted.",
        )
        raise _Stop
    return _parse_json(result, raw)


# Mirrors `scan_structure` in processing/lai_processing/processors/gltf/jsonparse.py (the
# parity tests run both); see that function for the reasoning, and
# docs/processing/GLB_VALIDATION.md section 3 for the measured memory it bounds. Possessive
# quantifiers keep the regular expression from storing one backtracking entry per escape.
_JSON_TOKEN = re.compile(rb'"[^"\\]*+(?:\\.[^"\\]*+)*+"|["\[\]{}:,]', re.DOTALL)


def _scan_json(raw: bytes) -> str | None:
    """`"unterminated"`, `"depth"` or `"elements"` when the raw JSON breaks a structural bound,
    else None. One linear pass that skips strings whole, before anything is parsed."""
    max_depth, max_elements = LIMITS["json_depth"], LIMITS["json_elements"]
    depth = elements = 0
    for tokens, match in enumerate(_JSON_TOKEN.finditer(raw), 1):
        if tokens > 3 * max_elements + 1:
            return "elements"
        start = match.start()
        first = raw[start]
        if first == 0x22:  # '"'
            if match.end() - start == 1:
                return "unterminated"
            continue
        if first in b"]}":
            depth -= 1
            continue
        elements += 1
        if elements > max_elements:
            return "elements"
        if first in b"[{":
            depth += 1
            if depth > max_depth:
                return "depth"
    return None


def _parse_json(result, raw: bytes) -> dict:
    # Parsing millions of tiny values costs far more memory than the bytes themselves, so the
    # structure is bounded before json.loads runs.
    exceeded = _scan_json(raw)
    if exceeded == "elements":
        result.error(
            "too_complex",
            f"The model's JSON has more than {LIMITS['json_elements']:,} elements.",
            "json",
        )
        raise _Stop
    if exceeded == "depth":
        result.error("invalid_json", "The model's JSON is nested too deeply.", "json")
        raise _Stop
    if exceeded is not None:
        result.error("invalid_json", "The model's JSON is not valid.")
        raise _Stop
    try:
        document = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, ValueError, RecursionError):
        result.error("invalid_json", "The model's JSON is not valid.")
        raise _Stop from None
    if not isinstance(document, dict):
        result.error("invalid_json", "The model's JSON must be an object.")
        raise _Stop
    return document


# --- the document ------------------------------------------------------------------------------


def _list(document, name) -> list:
    value = document.get(name, [])
    return value if isinstance(value, list) else []


def _check_document(result, document, bin_info, stream, definition, enabled=frozenset()):
    asset = document.get("asset")
    if not isinstance(asset, dict) or asset.get("version") != "2.0":
        result.error("gltf_version", 'Only glTF 2.0 models are supported ("asset.version": "2.0").')
        raise _Stop

    for name, limit in (
        ("nodes", "nodes"),
        ("meshes", "meshes"),
        ("accessors", "accessors"),
        ("animations", "animations"),
        ("materials", "materials"),
        ("images", "images"),
    ):
        if len(_list(document, name)) > LIMITS[limit]:
            result.error("too_complex", f"The model has more than {LIMITS[limit]:,} {name}.", name)
            raise _Stop

    _check_extensions(result, document, enabled)
    fallback = fallback_buffer_indices(document) if MESHOPT_CONTROL in enabled else frozenset()
    ktx2_images = ktx2_image_indices(document) if KTX2_CONTROL in enabled else frozenset()
    buffer_lengths = _check_buffers(result, document, bin_info, fallback)
    _check_buffer_views_and_accessors(result, document, buffer_lengths)
    if MESHOPT_CONTROL in enabled:
        _check_meshopt(result, document, bin_info, stream, buffer_lengths)
    _check_images(result, document, bin_info, stream, ktx2_images)
    if KTX2_CONTROL in enabled:
        _check_ktx2(result, document, bin_info, stream)
    box: dict[str, list[float]] = {}
    dimensions = _bounds(result, document, box)
    if box:
        _check_conventions(result, box, definition)
    clips = _check_animations(result, document, definition)

    result.clips = clips
    result.dimensions = dimensions
    result.metadata = {
        "generator": str(asset.get("generator", ""))[:100],
        "counts": {name: len(_list(document, name)) for name in COUNTED},
        "extensionsUsed": sorted(str(e) for e in _list(document, "extensionsUsed"))[:50],
        "skinned": bool(_list(document, "skins")),
    }
    if box:
        # Collision profiles size themselves from this (`collision.py`): min and max corners,
        # metres.
        result.metadata["bounds"] = box


def _check_extensions(result, document, enabled=frozenset()):
    used = {str(e) for e in _list(document, "extensionsUsed")}
    required = {str(e) for e in _list(document, "extensionsRequired")}
    for name in sorted(used | required):
        code = extension_error_code(name, enabled)
        if code == "needs_decoder":
            result.error(
                code,
                f"{name} needs a decoder the game does not load. Export without compression.",
                "extensionsRequired" if name in required else "extensionsUsed",
            )
        elif code is not None:
            result.error(
                code,
                f"The model uses {name}, which the game does not support.",
                "extensionsRequired" if name in required else "extensionsUsed",
            )


def _data_uri_payload_length(uri: str) -> int | None:
    match = DATA_URI.match(uri)
    if not match:
        return None
    encoded = uri[match.end() :]
    if len(encoded) % 4 or not BASE64.fullmatch(encoded):
        return None
    padding = len(encoded) - len(encoded.rstrip("="))
    return len(encoded) * 3 // 4 - padding


def _media_type(uri: str) -> str:
    match = DATA_URI.match(uri)
    return (match.group(1) or "").lower() if match else ""


def _check_buffers(result, document, bin_info, fallback=frozenset()) -> list[int]:
    lengths = []
    for index, buffer in enumerate(_list(document, "buffers")):
        path = f"buffers[{index}]"
        if not isinstance(buffer, dict):
            result.error("invalid_buffer", "A buffer entry is malformed.", path)
            lengths.append(0)
            continue
        declared = buffer.get("byteLength")
        if not isinstance(declared, int) or declared < 1:
            result.error("invalid_buffer", "A buffer has no valid byteLength.", path)
            declared = 0
        uri = buffer.get("uri")
        if uri is None:
            if index in fallback:
                pass  # a meshopt fallback buffer holds no data; _check_meshopt checks it
            elif index != 0 or result.format != ModelFormat.GLB or bin_info is None:
                result.error("missing_buffer", "A buffer has no data.", path)
            elif declared > bin_info["length"]:
                result.error(
                    "buffer_bounds",
                    "The buffer is longer than the GLB binary chunk.",
                    path,
                )
        elif not isinstance(uri, str) or not uri.lower().startswith("data:"):
            result.error(
                "external_resource",
                "The model refers to an external file. Embed every buffer (export as .glb).",
                path,
            )
        elif _media_type(uri) not in BUFFER_URI_TYPES:
            result.error("invalid_buffer", "An embedded buffer has an unexpected media type.", path)
        else:
            payload = _data_uri_payload_length(uri)
            if payload is None:
                result.error("invalid_buffer", "An embedded buffer is not valid base64.", path)
            elif payload < declared:
                result.error(
                    "buffer_bounds",
                    "An embedded buffer is shorter than its byteLength.",
                    path,
                )
        lengths.append(declared)
    return lengths


def _check_buffer_views_and_accessors(result, document, buffer_lengths):
    views = _list(document, "bufferViews")
    for index, view in enumerate(views):
        path = f"bufferViews[{index}]"
        if not isinstance(view, dict):
            result.error("invalid_buffer_view", "A buffer view is malformed.", path)
            continue
        buffer = view.get("buffer")
        offset = view.get("byteOffset", 0)
        length = view.get("byteLength")
        stride = view.get("byteStride")
        if not (isinstance(buffer, int) and 0 <= buffer < len(buffer_lengths)):
            result.error("invalid_buffer_view", "A buffer view points at a missing buffer.", path)
        elif not (_whole(offset) and _whole(length) and length > 0):
            result.error("invalid_buffer_view", "A buffer view has an invalid range.", path)
        elif offset + length > buffer_lengths[buffer]:
            result.error("buffer_bounds", "A buffer view runs past the end of its buffer.", path)
        if stride is not None and not (_whole(stride) and 4 <= stride <= 252 and stride % 4 == 0):
            # glTF 2.0: byteStride is a multiple of 4 from 4 to 252.
            result.error("invalid_buffer_view", "A buffer view has an invalid byteStride.", path)
    for index, accessor in enumerate(_list(document, "accessors")):
        path = f"accessors[{index}]"
        if not isinstance(accessor, dict):
            result.error("invalid_accessor", "An accessor is malformed.", path)
            continue
        count = accessor.get("count")
        size = COMPONENT_BYTES.get(accessor.get("componentType"))
        components = TYPE_COMPONENTS.get(accessor.get("type"))
        if not isinstance(count, int) or count < 1 or size is None or components is None:
            result.error(
                "invalid_accessor",
                "An accessor has an invalid count, type or component.",
                path,
            )
            continue
        if count > LIMITS["accessor_count"]:
            result.error("too_complex", "An accessor has too many elements.", path)
            continue
        view_index = accessor.get("bufferView")
        if view_index is None:
            continue  # all zeros, or sparse: nothing to bound
        if not (isinstance(view_index, int) and 0 <= view_index < len(views)):
            result.error("invalid_accessor", "An accessor points at a missing buffer view.", path)
            continue
        view = views[view_index] if isinstance(views[view_index], dict) else {}
        element = size * components
        stride = view.get("byteStride")
        stride = stride if _whole(stride) and stride > 0 else element  # a bad one is reported above
        offset = accessor.get("byteOffset", 0)
        if not _whole(offset):
            result.error("invalid_accessor", "An accessor has an invalid byteOffset.", path)
            continue
        needed = offset + stride * (count - 1) + element
        if isinstance(view.get("byteLength"), int) and needed > view["byteLength"]:
            result.error(
                "buffer_bounds",
                "An accessor reads past the end of its buffer view.",
                path,
            )


def _check_images(result, document, bin_info, stream, ktx2_images=frozenset()):
    views = _list(document, "bufferViews")
    for index, image in enumerate(_list(document, "images")):
        path = f"images[{index}]"
        if not isinstance(image, dict):
            result.error("invalid_image", "An image entry is malformed.", path)
            continue
        uri = image.get("uri")
        if index in ktx2_images and _image_mime(image) == KTX2_MIME:
            view_index = image.get("bufferView")
            if uri is None and not (isinstance(view_index, int) and 0 <= view_index < len(views)):
                result.error("invalid_image", "A texture points at a missing buffer view.", path)
            continue  # checked by _check_ktx2
        if uri is not None:
            if not isinstance(uri, str) or not uri.lower().startswith("data:"):
                result.error(
                    "external_resource",
                    "A texture refers to an external file. Embed textures (export as .glb).",
                    path,
                )
                continue
            media = _media_type(uri)
            if media not in IMAGE_TYPES:
                result.error("image_type", "Textures must be PNG or JPEG.", path)
                continue
            match = DATA_URI.match(uri)
            try:
                head = base64.b64decode(uri[match.end() : match.end() + 16], validate=True)
            except (binascii.Error, ValueError):
                head = b""
            if not head.startswith(IMAGE_TYPES[media]):
                result.error(
                    "image_type",
                    "An embedded texture is not the image type it claims.",
                    path,
                )
            continue
        media = str(image.get("mimeType", "")).lower()
        if media not in IMAGE_TYPES:
            result.error("image_type", "Textures must be PNG or JPEG.", path)
            continue
        view_index = image.get("bufferView")
        if not (isinstance(view_index, int) and 0 <= view_index < len(views)):
            result.error("invalid_image", "A texture points at a missing buffer view.", path)
            continue
        view = views[view_index]
        view_offset = view.get("byteOffset", 0) if isinstance(view, dict) else None
        if bin_info is not None and _whole(view_offset) and view.get("buffer") == 0:
            stream.seek(bin_info["offset"] + view_offset)
            if not stream.read(8).startswith(IMAGE_TYPES[media]):
                result.error("image_type", "A texture is not the image type it claims.", path)


def _image_mime(image) -> str:
    uri = image.get("uri")
    if isinstance(uri, str):
        return _media_type(uri)
    return str(image.get("mimeType", "")).lower()


def _bin_reader(bin_info, stream):
    """`read(buffer, offset, length)` over the GLB binary chunk (buffer 0 only), bounded."""

    def read(buffer, offset, length):
        if buffer != 0 or bin_info is None or offset < 0 or length <= 0:
            return None
        if offset >= bin_info["length"]:
            return None
        stream.seek(bin_info["offset"] + offset)
        return stream.read(min(length, bin_info["length"] - offset))

    return read


def _check_meshopt(result, document, bin_info, stream, buffer_lengths):
    """EXT_meshopt_compression structure (ADR-070), the same function the processor calls."""
    lengths = list(buffer_lengths)
    if lengths and bin_info is not None:
        lengths[0] = min(lengths[0], bin_info["length"]) if lengths[0] else bin_info["length"]
    validate_meshopt(document, result, buffer_lengths=lengths, read=_bin_reader(bin_info, stream))


def _check_ktx2(result, document, bin_info, stream):
    """KHR_texture_basisu and its KTX2 containers (ADR-070), the processor's function."""
    images = _list(document, "images")
    views = _list(document, "bufferViews")
    read = _bin_reader(bin_info, stream)

    def read_image(index):
        image = images[index] if isinstance(images[index], dict) else {}
        uri = image.get("uri")
        path = f"images[{index}]"
        if isinstance(uri, str):
            match = DATA_URI.match(uri)
            if match is None or len(uri) > KTX2_MAX_IMAGE_BYTES * 4 // 3 + 64:
                return None
            try:
                return base64.b64decode(uri[match.end() :], validate=True)
            except (binascii.Error, ValueError):
                result.error("image_type", "An embedded KTX2 texture is not valid base64.", path)
                return None
        view_index = image.get("bufferView")
        if not (isinstance(view_index, int) and 0 <= view_index < len(views)):
            return None
        view = views[view_index] if isinstance(views[view_index], dict) else {}
        offset, length = view.get("byteOffset", 0), view.get("byteLength")
        if view.get("buffer") != 0 or not _whole(offset) or not _whole(length):
            return None
        data = read(0, offset, min(length, KTX2_MAX_IMAGE_BYTES))
        if data is not None and not data.startswith(KTX2_IDENTIFIER):
            result.error("image_type", "A texture is not the image type it claims.", path)
            return None
        return data

    validate_basisu(document, result, read_image=read_image, max_side=KTX2_MAX_SIDE)


# --- bounds ------------------------------------------------------------------------------------

Matrix = list[float]  # column-major 4x4, as glTF stores it
IDENTITY: Matrix = [1.0, 0, 0, 0, 0, 1.0, 0, 0, 0, 0, 1.0, 0, 0, 0, 0, 1.0]


def _multiply(a: Matrix, b: Matrix) -> Matrix:
    return [
        sum(a[k * 4 + row] * b[col * 4 + k] for k in range(4))
        for col in range(4)
        for row in range(4)
    ]


def _node_matrix(node: dict) -> Matrix:
    matrix = node.get("matrix")
    if isinstance(matrix, list) and len(matrix) == 16 and all(_finite(v) for v in matrix):
        return [float(v) for v in matrix]
    t = _vector(node.get("translation"), 3, 0.0)
    x, y, z, w = _vector(node.get("rotation"), 4, 0.0, default_last=1.0)
    sx, sy, sz = _vector(node.get("scale"), 3, 1.0)
    rotation = [
        1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0,
        2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0,
        2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0,
        0, 0, 0, 1,
    ]  # fmt: skip
    for column, factor in enumerate((sx, sy, sz)):
        for row in range(3):
            rotation[column * 4 + row] *= factor
    rotation[12:15] = t
    return rotation


def _whole(value) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and value >= 0


def _item(items: list, index):
    """`items[index]` when it is a dict at a valid index, else None (never raises)."""
    if isinstance(index, int) and not isinstance(index, bool) and 0 <= index < len(items):
        return items[index] if isinstance(items[index], dict) else None
    return None


def _point(value) -> bool:
    return isinstance(value, list) and len(value) == 3 and all(_finite(c) for c in value)


def _finite(value) -> bool:
    """A finite JSON number. An integer too large for a float is not finite; `math.isfinite`
    would raise OverflowError on it."""
    if isinstance(value, bool) or not isinstance(value, int | float):
        return False
    try:
        return math.isfinite(value)
    except OverflowError:
        return False


def _vector(value, length, fill, default_last=None):
    if isinstance(value, list) and len(value) == length and all(_finite(v) for v in value):
        return [float(v) for v in value]
    out = [fill] * length
    if default_last is not None:
        out[-1] = default_last
    return out


def _bounds(result, document, box: dict | None = None) -> dict[str, float] | None:
    """The default scene's size; also fills `box` with its `min`/`max` corners when given."""
    nodes = _list(document, "nodes")
    meshes = _list(document, "meshes")
    accessors = _list(document, "accessors")
    scenes = _list(document, "scenes")
    scene_index = document.get("scene", 0)
    if not scenes or not isinstance(scene_index, int) or not 0 <= scene_index < len(scenes):
        result.error("no_scene", "The model has no default scene.")
        return None
    roots = scenes[scene_index].get("nodes", []) if isinstance(scenes[scene_index], dict) else []
    if not isinstance(roots, list):
        result.error("invalid_scene", "The default scene's node list is malformed.", "scenes")
        return None
    low = [math.inf] * 3
    high = [-math.inf] * 3
    missing_bounds = False
    visited: set[int] = set()

    def walk(index, parent: Matrix, depth: int):
        nonlocal missing_bounds
        node = _item(nodes, index)
        if node is None:
            result.error("invalid_node", "The scene refers to a missing node.", f"nodes[{index}]")
            return
        if index in visited:
            result.error(
                "node_cycle",
                "A node appears twice in the scene graph.",
                f"nodes[{index}]",
            )
            return
        if depth > LIMITS["depth"]:
            result.error("too_complex", "The node hierarchy is too deep.", f"nodes[{index}]")
            return
        visited.add(index)
        world = _multiply(parent, _node_matrix(node))
        mesh_index = node.get("mesh")
        mesh = _item(meshes, mesh_index)
        if mesh is not None:
            primitives = mesh.get("primitives", [])
            if not isinstance(primitives, list):
                result.error(
                    "invalid_mesh", "A mesh's primitive list is malformed.", f"meshes[{mesh_index}]"
                )
                primitives = []
            for primitive in primitives:
                attributes = primitive.get("attributes") if isinstance(primitive, dict) else None
                position = attributes.get("POSITION") if isinstance(attributes, dict) else None
                accessor = _item(accessors, position) or {}
                corners = accessor.get("min"), accessor.get("max")
                if not all(_point(v) for v in corners):
                    missing_bounds = True
                    continue
                for corner in range(8):
                    point = [corners[(corner >> axis) & 1][axis] for axis in range(3)]
                    for axis in range(3):
                        value = world[12 + axis] + sum(
                            world[k * 4 + axis] * point[k] for k in range(3)
                        )
                        low[axis] = min(low[axis], value)
                        high[axis] = max(high[axis], value)
        elif mesh_index is not None:
            result.error("invalid_node", "A node refers to a missing mesh.", f"nodes[{index}]")
        children = node.get("children", []) or []
        if not isinstance(children, list):
            result.error("invalid_node", "A node's children list is malformed.", f"nodes[{index}]")
            return
        for child in children:
            walk(child, world, depth + 1)

    for root in roots:
        walk(root, IDENTITY, 0)
    if low[0] == math.inf:
        result.error("no_geometry", "The default scene has no geometry with known bounds.")
        return None
    if missing_bounds:
        result.warn(
            "missing_bounds",
            "Some meshes have no POSITION min/max; the size is approximate.",
        )
    if box is not None:
        box["min"] = [round(value, 4) for value in low]
        box["max"] = [round(value, 4) for value in high]
    return {axis: round(high[i] - low[i], 4) for i, axis in enumerate("xyz")}


# --- authoring conventions (ASSET-VALID-01) ----------------------------------------------------

# docs/adventures/asset-standard.md section 5: 1 unit = 1 metre, +Y up, ground-pivoted (origin at
# the base centre). These are warnings only: they never refuse an upload or a publish. Staff see
# them on the version page and fix the export (or accept a deliberate exception, for example a
# model placed with a CENTRE anchor).

#: A model whose largest side exceeds this was probably exported in centimetres (a 100x scale).
SCALE_MAX_METRES = 100.0
#: A model whose largest side is below this was probably exported in millimetres or kilometres.
SCALE_MIN_METRES = 0.02
#: How far the base or the footprint centre may sit from the origin: this many metres, or this
#: fraction of the model's own size on that axis, whichever is larger.
PIVOT_TOLERANCE_METRES = 0.05
PIVOT_TOLERANCE_FRACTION = 0.1
#: A character deeper (Z) than this multiple of its height (Y) is probably lying down (Z-up).
LYING_DOWN_RATIO = 1.5


def _check_conventions(result, box, definition=None) -> None:
    """Report-only checks of scale, orientation and pivot against the asset standard, from the
    default scene's world-space bounds. Adds warnings only, never an error."""
    low, high = box["min"], box["max"]
    size = [high[i] - low[i] for i in range(3)]
    largest = max(size)
    if largest > SCALE_MAX_METRES:
        result.warn(
            "scale_suspect",
            f"The model is {largest:g} m across. Models are authored in metres (1 unit = 1 m); "
            "it may have been exported in centimetres. Check its size in the preview.",
        )
    elif largest < SCALE_MIN_METRES:
        result.warn(
            "scale_suspect",
            f"The model is only {largest:g} m across. Models are authored in metres "
            "(1 unit = 1 m). Check its size in the preview.",
        )

    def tolerance(axis: int) -> float:
        return max(PIVOT_TOLERANCE_METRES, PIVOT_TOLERANCE_FRACTION * size[axis])

    if abs(low[1]) > tolerance(1):
        centred = abs((low[1] + high[1]) / 2) <= tolerance(1)
        where = (
            "its origin is at its vertical centre, which suits only a CENTRE-anchored placement"
            if centred
            else f"its lowest point is at y = {low[1]:g} m"
        )
        result.warn(
            "origin_not_at_base",
            f"The model should stand on its origin (ground-pivoted, base at y = 0); {where}.",
        )
    off = [
        name
        for axis, name in ((0, "x"), (2, "z"))
        if abs((low[axis] + high[axis]) / 2) > tolerance(axis)
    ]
    if off:
        result.warn(
            "origin_off_centre",
            "The model's footprint is not centred on its origin (off along "
            f"{' and '.join(off)}). Pivot it at the base centre so placements land where "
            "they are put.",
        )
    kind = getattr(definition, "kind", "") if definition is not None else ""
    if kind == "character" and size[1] > 0 and size[2] > LYING_DOWN_RATIO * size[1]:
        result.warn(
            "orientation_suspect",
            "This character is deeper than it is tall, so it may be lying down: models are +Y "
            "up. Check it in the preview and export with +Y up.",
        )


# --- animation ---------------------------------------------------------------------------------


def _check_animations(result, document, definition) -> list[str]:
    names: list[str] = []
    for index, animation in enumerate(_list(document, "animations")):
        path = f"animations[{index}]"
        name = animation.get("name") if isinstance(animation, dict) else None
        if not isinstance(name, str) or not name.strip():
            result.warn("unnamed_clip", "An animation has no name, so nothing can play it.", path)
            continue
        if len(name) > 64:
            result.error("clip_name", "An animation name is longer than 64 characters.", path)
            continue
        if name in names:
            result.error("duplicate_clip", f'Two animations are both called "{name}".', path)
            continue
        if name not in CLIP_VOCABULARY:
            result.warn(
                "unknown_clip",
                f'"{name}" is not in the clip vocabulary, so the game will not play it by name.',
                path,
            )
        if GENERIC_TAKE_NAME.search(name):
            result.warn(
                "generic_clip_name",
                f'"{name}" is an exporter\'s default take name: it does not say what the motion '
                "is, and nothing here will guess. Rename each action in Blender to what it shows "
                "(Idle, Walk, Talk, Wave, ...) and export again, or map this exact name to a "
                "state yourself only if you have watched it.",
                path,
            )
        names.append(name)
    if definition is not None:
        declared = [clip for clip in (definition.clips or []) if clip not in names]
        if declared:
            result.error(
                "missing_clip",
                "This asset's existing references use clips this file does not have: "
                + ", ".join(declared)
                + ".",
                "animations",
            )
        if definition.kind == "character" and not names:
            result.warn("no_clips", "A character with no animation clips will stand still.")
    return names
