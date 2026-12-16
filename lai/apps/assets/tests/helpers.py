"""Synthetic definitions, versions and model files for the asset library tests. No AWS."""

import base64
import hashlib
import json
import struct

from django.utils.timezone import now

from apps.assets.models import AssetVersion, ModelFormat, VersionStatus
from apps.catalog.models import AssetOrigin, ContentAsset

#: Licence evidence for files the test suite generates (owner decision D-H1): `original` work,
#: with its author and how it was made. `lai/conftest.py` adds it to an upload that passes no
#: provenance, and `make_version` to a row that names no metadata.
TEST_PROVENANCE = {
    "licenceId": "original",
    "licenceStatus": "confirmed",
    "author": "Learning Adventure Island test suite",
    "creationRecord": "Generated in code by the test suite; no source file.",
    # The ownership record an Admin-path `original` version needs (owner decision 2026-12-15): a
    # real archived file stands in for it (test only; see `TEST_EVIDENCE_ARCHIVE`).
    "licenceEvidenceArchive": "docs/assets/licence-evidence/kenney-castle-kit/License.txt",
}
#: A real archived licence file (`docs/assets/licence-evidence/`, listed in its README's hash
#: table) for synthetic third-party provenance: the publish gate checks that the archive exists.
TEST_EVIDENCE_ARCHIVE = "docs/assets/licence-evidence/kenney-castle-kit/License.txt"
#: The confirmer id the suite's test confirmations record (no account: like a deleted one).
TEST_CONFIRMER = "test-suite"


#: A stand-in for third-party provenance in a test that simulates the owner having supplied it
#: (the pirate's is not established: D-LIC-2). Synthetic values; test only.
STAND_IN_PROVENANCE = {
    "licenceId": "proprietary",
    "licenceStatus": "confirmed",
    "author": "Test stand-in (provenance not established)",
    "sourceUrl": "https://example.invalid/stand-in",
    "obtainedOn": "2026-01-01",
    "licenceEvidenceArchive": TEST_EVIDENCE_ARCHIVE,
    "ownerConfirmation": "Test stand-in only.",
}


def with_provenance(upload, provenance):
    """`services.upload_version` (or a module's import of it) that records `provenance` when the
    caller gives none (D-H1 test fixtures)."""

    def wrapped(asset, file, *args, extra_metadata=None, **kwargs):
        extra = dict(extra_metadata or {})
        extra.setdefault("provenance", dict(provenance))
        return upload(asset, file, *args, extra_metadata=extra, **kwargs)

    return wrapped


def test_confirmation_fields(metadata: dict | None) -> dict:
    """The server-recorded licence confirmation (D-H1) a test row carries: `admin_action` by the
    suite (`TEST_CONFIRMER`), bound to `metadata`'s provenance record and archive. TEST ONLY:
    production writes these fields only through `services.confirm_licence`,
    `confirm_licence_declared` and `carry_licence_confirmation`."""
    from apps.assets.licence_audit import needs_archive, provenance_digest
    from apps.assets.licence_evidence import archive_check

    record = (metadata or {}).get("provenance")
    confirmation = {"confirmer": TEST_CONFIRMER, "provenanceSha256": provenance_digest(record)}
    if isinstance(record, dict) and needs_archive(record):
        _problem, digest = archive_check(str(record.get("licenceEvidenceArchive") or ""))
        if digest:
            confirmation["evidenceSha256"] = digest
    return {
        "licence_confirmed_at": now(),
        "licence_confirmed_via": "admin_action",
        "licence_confirmation": confirmation,
    }


def record_test_confirmation(version):
    """Write `test_confirmation_fields` straight to `version`'s row and object (a test fixture:
    it stands for an owner having confirmed the record, so the gate's other checks run)."""
    fields = test_confirmation_fields(
        AssetVersion.objects.filter(pk=version.pk).values_list("metadata", flat=True).first()
    )
    AssetVersion.objects.filter(pk=version.pk).update(**fields)
    for name, value in fields.items():
        setattr(version, name, value)
    if getattr(version, "_loaded", None) is not None:
        version._loaded.update({k: v for k, v in fields.items() if k in version._loaded})
    return version


def licence_confirmer(username="licence-confirmer", *, groups=()):
    """An active staff account holding only `assets.confirm_licence` (what the owner assigns by
    hand, D-H1), plus any named groups."""
    from django.contrib.auth.models import Group, Permission

    from apps.users.models import ADMIN_ONLY_SUB_PREFIX, ParentAccount

    account = ParentAccount.objects.create(
        cognito_sub=f"{ADMIN_ONLY_SUB_PREFIX}{username}", admin_username=username, is_staff=True
    )
    account.user_permissions.set(Permission.objects.filter(codename="confirm_licence"))
    account.groups.set(Group.objects.filter(name__in=groups))
    return ParentAccount.objects.get(pk=account.pk)  # no cached permissions


def make_definition(asset_id="npc-pip", *, kind="character", category="npc", **fields):
    return ContentAsset.objects.create(
        asset_id=asset_id,
        kind=kind,
        category=category,
        origin=AssetOrigin.DJANGO,
        display_name=fields.pop("display_name", asset_id.replace("-", " ").title()),
        **fields,
    )


def make_version(asset, number=None, *, status=VersionStatus.VALIDATED, **fields):
    """A version row written straight to the database (services are tested separately)."""
    number = number or (asset.versions.count() + 1)
    stamp = now()
    published = status in (VersionStatus.PUBLISHED, VersionStatus.RETIRED)
    values = {
        "asset": asset,
        "number": number,
        "status": status,
        "storage_key": f"assets/models/{asset.asset_id}/v{number}-{stamp.timestamp()}/model.glb",
        "original_filename": f"{asset.asset_id}.glb",
        "content_type": "model/gltf-binary",
        "size_bytes": 1024,
        "sha256": hashlib.sha256(f"{asset.asset_id}-{number}".encode()).hexdigest(),
        "format": ModelFormat.GLB,
        "clips": ["Idle"],
        "validated_at": stamp if status != VersionStatus.DRAFT else None,
        "published_at": stamp if published else None,
        "retired_at": stamp if status == VersionStatus.RETIRED else None,
        "metadata": {"provenance": dict(TEST_PROVENANCE)},
    }
    values.update(fields)
    if "licence_confirmed_at" not in fields:
        values.update(test_confirmation_fields(values.get("metadata")))
    return AssetVersion.objects.create(**values)


def published_before_d_h1(version):
    """Move `version` straight to PUBLISHED, as a version published before owner decision D-H1
    (2026-12-16) was: the licence gate never unpublishes one, so reports and delivery still see
    it. A test fixture only; nothing outside tests writes a status this way."""
    stamp = now()
    AssetVersion.objects.filter(pk=version.pk).update(
        status=VersionStatus.PUBLISHED, published_at=stamp
    )
    asset = version.asset
    if asset.default_version_id is None:
        asset.default_version_id = version.pk
        asset.save(update_fields=["default_version"])
    return AssetVersion.objects.get(pk=version.pk)


# --- model files -------------------------------------------------------------------------------


def _pad(data: bytes, filler: bytes) -> bytes:
    return data + filler * (-len(data) % 4)


def gltf_document(*, clips=("Idle",), extra=None, half_size=(0.5, 1.0, 0.25), buffer_uri=None):
    """A minimal valid glTF 2.0 document: one triangle-sized box of POSITION data, one node."""
    positions = struct.pack("<9f", 0, 0, 0, 1, 0, 0, 0, 1, 0)
    times = struct.pack("<2f", 0.0, 1.0)
    translations = struct.pack("<6f", 0, 0, 0, 0, 0.1, 0)
    binary = positions + times + translations
    hx, hy, hz = half_size
    document = {
        "asset": {"version": "2.0", "generator": "lai-tests"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": "body"}],
        "meshes": [{"primitives": [{"attributes": {"POSITION": 0}}]}],
        "buffers": [{"byteLength": len(binary)}],
        "bufferViews": [
            {"buffer": 0, "byteOffset": 0, "byteLength": 36},
            {"buffer": 0, "byteOffset": 36, "byteLength": 8},
            {"buffer": 0, "byteOffset": 44, "byteLength": 24},
        ],
        "accessors": [
            {
                "bufferView": 0,
                "componentType": 5126,
                "count": 3,
                "type": "VEC3",
                "min": [-hx, -hy, -hz],
                "max": [hx, hy, hz],
            },
            {
                "bufferView": 1,
                "componentType": 5126,
                "count": 2,
                "type": "SCALAR",
                "min": [0.0],
                "max": [1.0],
            },
            {"bufferView": 2, "componentType": 5126, "count": 2, "type": "VEC3"},
        ],
        "animations": [
            {
                "name": clip,
                "samplers": [{"input": 1, "output": 2}],
                "channels": [{"sampler": 0, "target": {"node": 0, "path": "translation"}}],
            }
            for clip in clips
        ],
    }
    if buffer_uri is not None:
        document["buffers"][0]["uri"] = buffer_uri
    if extra:
        document.update(extra)
    return document, binary


def glb_bytes(document=None, binary=None, **options) -> bytes:
    if document is None:
        document, binary = gltf_document(**options)
    json_chunk = _pad(json.dumps(document).encode(), b" ")
    bin_chunk = _pad(binary or b"", b"\x00")
    body = struct.pack("<II", len(json_chunk), 0x4E4F534A) + json_chunk
    if bin_chunk:
        body += struct.pack("<II", len(bin_chunk), 0x004E4942) + bin_chunk
    return struct.pack("<III", 0x46546C67, 2, 12 + len(body)) + body


def gltf_json_bytes(**options) -> bytes:
    """A self-contained .gltf: the buffer embedded as a base64 data URI."""
    document, binary = gltf_document(**options)
    encoded = base64.b64encode(binary).decode()
    document["buffers"][0]["uri"] = f"data:application/octet-stream;base64,{encoded}"
    return json.dumps(document).encode()
