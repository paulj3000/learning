"""Automated rig and clip validation for uploaded models (D-H3; character-animation-standard.md
section 6, Proposed; humanoid review gaps G1, G3, G4).

`check_rig(result, document, read, definition)` runs after the structural checks in
`validation.validate_model`, only for an upload with an asset definition (like the budgets),
and only when the structural checks found no error. It never fetches anything and reads vertex
and keyframe data only through the bounded `read` the validator gives it.

Two severities, kept apart on purpose:

* **Blocking errors** (`skin_*`, `clip_target_missing`): the file breaks the glTF skinning or
  animation rules, so three.js would deform it wrongly or fail to bind a track. They apply to every
  model that has a skin or animation, whatever its kind.
* **Warnings** (`rig_*`, `clip_*`, `texture_budget`): the character standard's conventions. They
  are report-only, as section 6 says ("it reports only until the owner decides otherwise"), like
  OD-1's advisory budgets. They are chosen by asset kind: a `character` gets the rig checks; a
  `prop` or an environment piece is never told it lacks a skeleton.

What stays manual review: deformation quality, how an animation looks, clipping, artistic fit,
facing +Z, rest height against the character's role, and whether a character is non-humanoid
(section 7), in which case `rig_joint_unmapped` does not apply.
"""

from __future__ import annotations

import base64
import binascii
import math
import re
import struct
from collections.abc import Callable

#: D21 section 2: at most 60 joints and 4 weights per vertex (three.js reads one JOINTS/WEIGHTS
#: pair).
MAX_JOINTS = 60
#: D21 section 2.1, the 17 required semantic joints (game labels, not file names).
SEMANTIC_JOINTS = (
    "hips",
    "spine",
    "chest",
    "neck",
    "head",
    "leftUpperArm",
    "leftLowerArm",
    "leftHand",
    "rightUpperArm",
    "rightLowerArm",
    "rightHand",
    "leftUpperLeg",
    "leftLowerLeg",
    "leftFoot",
    "rightUpperLeg",
    "rightLowerLeg",
    "rightFoot",
)


def _sides(table: dict[str, tuple[str, str]]) -> dict[str, str]:
    out = {}
    for joint, (left, right) in table.items():
        out[f"left{joint}"] = left
        out[f"right{joint}"] = right
    return out


#: Joint-map profiles (D21 section 2.2). A profile is a table in code with its own test. Names are
#: compared after `_key` (case and punctuation folded), so `UpperArm_L`, `UpperArm.L` and
#: `upperarm-l` are one name.
PROFILES: dict[str, dict[str, str]] = {
    # The conforming test rig (`RIGGED_TEST_CHARACTER_JOINT_MAP`,
    # react/src/test/riggedTestCharacter.ts) and the Blender `Name.L` / `Name_R` convention.
    "d21-test-rig": {
        "hips": "Hips",
        "spine": "Spine",
        "chest": "Chest",
        "neck": "Neck",
        "head": "Head",
        **_sides(
            {
                "UpperArm": ("UpperArm_L", "UpperArm_R"),
                "LowerArm": ("LowerArm_L", "LowerArm_R"),
                "Hand": ("Hand_L", "Hand_R"),
                "UpperLeg": ("UpperLeg_L", "UpperLeg_R"),
                "LowerLeg": ("LowerLeg_L", "LowerLeg_R"),
                "Foot": ("Foot_L", "Foot_R"),
            }
        ),
    },
    # The Mixamo skeleton (`mixamorig:*`), the first named profile D21 section 2.2 defines. The
    # `mixamorig` prefix is folded away by `_key`.
    "mixamo": {
        "hips": "Hips",
        "spine": "Spine",
        "chest": "Spine2",
        "neck": "Neck",
        "head": "Head",
        **_sides(
            {
                "UpperArm": ("LeftArm", "RightArm"),
                "LowerArm": ("LeftForeArm", "RightForeArm"),
                "Hand": ("LeftHand", "RightHand"),
                "UpperLeg": ("LeftUpLeg", "RightUpLeg"),
                "LowerLeg": ("LeftLeg", "RightLeg"),
                "Foot": ("LeftFoot", "RightFoot"),
            }
        ),
    },
}

#: D21 section 3: clips that loop seamlessly.
LOOPING_CLIPS = ("Idle", "Walk", "Run", "Talk", "Fall")
#: D21 section 3 minimum sets: a talkable NPC, or a player avatar.
NPC_MINIMUM = ("Idle", "Talk")
AVATAR_MINIMUM = ("Idle", "Walk", "Jump")

#: Horizontal travel of the hips over one clip above which it is root motion (D21 section 3, "no
#: root motion"). Proposed value: the standard names no distance.
ROOT_MOTION_METRES = 0.1
#: Loop seam tolerances (proposed): first and last keyframes of a looping clip.
SEAM_DEGREES = 5.0
SEAM_METRES = 0.01
SEAM_SCALE = 0.01
#: Weights of one vertex must sum to 1 (glTF 2.0 skinning); float rounding allowance.
WEIGHT_SUM_TOLERANCE = 0.01
#: Texture side above which a model texture warns (humanoid review G4). PROPOSED, advisory, not an
#: approved budget: the owner sets the real value with OD-1's device testing.
TEXTURE_BUDGET_PX = 2048
TEXTURE_BUDGET_KINDS = frozenset({"character", "prop"})

#: Vertex and keyframe decoding is bounded: past this many components, a check is skipped with
#: one `rig_check_skipped` warning instead of reading more.
MAX_DECODED_COMPONENTS = 4_000_000

COMPONENTS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT2": 4, "MAT3": 9, "MAT4": 16}
FORMATS = {5120: "b", 5121: "B", 5122: "h", 5123: "H", 5125: "I", 5126: "f"}
NORMALIZE = {5120: 127.0, 5121: 255.0, 5122: 32767.0, 5123: 65535.0}

Reader = Callable[[int, int, int], bytes | None]

_SANITIZE_SPACE = re.compile(r"\s")
_SANITIZE_RESERVED = re.compile(r"[\[\].:/]")
_KEY_DROP = re.compile(r"[^a-z0-9]")


def three_name(name: str) -> str:
    """The name three.js's GLTFLoader gives a node (`PropertyBinding.sanitizeNodeName`)."""
    return _SANITIZE_RESERVED.sub("", _SANITIZE_SPACE.sub("_", name))


def _key(name: str) -> str:
    folded = _KEY_DROP.sub("", name.lower())
    return folded[len("mixamorig") :] if folded.startswith("mixamorig") else folded


def _list(document: dict, name: str) -> list:
    value = document.get(name)
    return value if isinstance(value, list) else []


def _index(value, items: list) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and 0 <= value < len(items)


# --- reading accessors (bounded) -----------------------------------------------------------------


class _Skipped(Exception):
    """The data is too large, sparse or not readable here; the check is skipped, not failed."""


def buffer_reader(document: dict, bin_info: dict | None, stream) -> Reader:
    """`read(buffer, offset, length)` over the GLB binary chunk and embedded data-URI buffers."""
    decoded: dict[int, bytes] = {}

    def read(buffer: int, offset: int, length: int) -> bytes | None:
        if offset < 0 or length <= 0:
            return None
        buffers = _list(document, "buffers")
        if not _index(buffer, buffers) or not isinstance(buffers[buffer], dict):
            return None
        uri = buffers[buffer].get("uri")
        if uri is None:
            if buffer != 0 or bin_info is None or offset >= bin_info["length"]:
                return None
            stream.seek(bin_info["offset"] + offset)
            return stream.read(min(length, bin_info["length"] - offset))
        if buffer not in decoded:
            if not isinstance(uri, str) or ";base64," not in uri[:200]:
                return None
            try:
                decoded[buffer] = base64.b64decode(uri.split(";base64,", 1)[1], validate=True)
            except (binascii.Error, ValueError):
                return None
        data = decoded[buffer]
        return data[offset : offset + length] if offset < len(data) else None

    return read


def read_accessor(document: dict, index, read: Reader, budget: list[int]) -> list[tuple]:
    """Every element of one accessor as a tuple of floats (normalized integers scaled to 0..1).

    `budget` is a one-item list of components still allowed; it is spent here. Raises `_Skipped`
    for a sparse accessor, a missing buffer, or an accessor past the budget."""
    accessors = _list(document, "accessors")
    if not _index(index, accessors) or not isinstance(accessors[index], dict):
        raise _Skipped
    accessor = accessors[index]
    if "sparse" in accessor:
        raise _Skipped
    width = COMPONENTS.get(accessor.get("type"))
    fmt = FORMATS.get(accessor.get("componentType"))
    count = accessor.get("count")
    if width is None or fmt is None or not isinstance(count, int) or count < 0:
        raise _Skipped
    if count * width > budget[0]:
        raise _Skipped
    budget[0] -= count * width
    views = _list(document, "bufferViews")
    view_index = accessor.get("bufferView")
    if view_index is None:
        return [(0.0,) * width] * count  # glTF: an accessor without a view reads as zeros
    if not _index(view_index, views) or not isinstance(views[view_index], dict):
        raise _Skipped
    view = views[view_index]
    size = struct.calcsize("<" + fmt)
    element = size * width
    stride = view.get("byteStride") or element
    start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
    length = stride * (count - 1) + element if count else 0
    if not count:
        return []
    raw = read(view.get("buffer"), start, length)
    if raw is None or len(raw) < length:
        raise _Skipped
    scale = NORMALIZE.get(accessor.get("componentType")) if accessor.get("normalized") else None
    out = []
    unpack = struct.Struct(f"<{width}{fmt}").unpack_from
    for i in range(count):
        values = unpack(raw, i * stride)
        out.append(tuple(v / scale for v in values) if scale else tuple(float(v) for v in values))
    return out


# --- the checks ---------------------------------------------------------------------------------


def check_rig(result, document: dict, read: Reader, definition) -> None:
    """Adds rig and clip findings to `result` and `result.metadata["rig"]`. See module docstring."""
    kind = getattr(definition, "kind", "") or ""
    budget = [MAX_DECODED_COMPONENTS]
    skipped: set[str] = set()
    nodes = _list(document, "nodes")
    skins = _list(document, "skins")

    skin_joints = _check_skins(result, document, nodes, skins)
    _check_skinned_meshes(result, document, nodes, skins, skin_joints, read, budget, skipped)
    joint_nodes = sorted({j for joints in skin_joints.values() for j in joints})
    _check_clip_targets(result, document, nodes)

    rig: dict = {"skins": len(skins), "joints": len(joint_nodes)}
    if kind == "character":
        semantic = _check_character(result, document, nodes, skins, joint_nodes)
        rig["semanticJoints"] = semantic
        hips = semantic.get("nodes", {}).get("hips")
        roots = [hips] if hips is not None else _root_joints(nodes, joint_nodes)
        _check_clip_motion(result, document, read, budget, skipped, roots)
    if kind in TEXTURE_BUDGET_KINDS:
        _check_texture_budget(result, document, read)
    for what in sorted(skipped):
        result.warn(
            "rig_check_skipped",
            f"The {what} check was skipped: the data is sparse, not embedded, or too large to "
            "read here. Review it by hand.",
        )
    rig["semanticJoints"] = {
        k: v for k, v in rig.get("semanticJoints", {}).items() if k != "nodes"
    } or None
    result.metadata["rig"] = rig


def _check_skins(result, document, nodes, skins) -> dict[int, list[int]]:
    """Structure of each skin: joints, skeleton root and inverse bind matrices (blocking)."""
    accessors = _list(document, "accessors")
    valid: dict[int, list[int]] = {}
    for index, skin in enumerate(skins):
        path = f"skins[{index}]"
        if not isinstance(skin, dict):
            result.error("skin_joint_invalid", "A skin entry is malformed.", path)
            continue
        joints = skin.get("joints")
        if not isinstance(joints, list) or not joints:
            result.error("skin_joint_invalid", "A skin lists no joints.", path)
            continue
        if not all(_index(j, nodes) for j in joints):
            result.error(
                "skin_joint_invalid", "A skin names a joint node that does not exist.", path
            )
            continue
        if len(set(joints)) != len(joints):
            result.error("skin_joint_duplicate", "A skin lists the same joint twice.", path)
            continue
        if "skeleton" in skin and not _index(skin["skeleton"], nodes):
            result.error(
                "skin_skeleton_invalid", "A skin's skeleton root is not a node in the file.", path
            )
        matrices = skin.get("inverseBindMatrices")
        if matrices is not None:
            accessor = accessors[matrices] if _index(matrices, accessors) else None
            if not (
                isinstance(accessor, dict)
                and accessor.get("type") == "MAT4"
                and accessor.get("componentType") == 5126
                and isinstance(accessor.get("count"), int)
                and accessor["count"] >= len(joints)
            ):
                result.error(
                    "skin_inverse_bind_invalid",
                    "A skin's inverse bind matrices must be one float 4x4 matrix per joint.",
                    path,
                )
        valid[index] = joints
    return valid


def _skin_attribute_sets(primitive) -> list[tuple[str, int, int | None]]:
    attributes = primitive.get("attributes") if isinstance(primitive, dict) else None
    if not isinstance(attributes, dict):
        return []
    sets = []
    for name, accessor in attributes.items():
        if isinstance(name, str) and name.startswith("JOINTS_"):
            suffix = name[len("JOINTS_") :]
            sets.append((suffix, accessor, attributes.get(f"WEIGHTS_{suffix}")))
    return sorted(sets, key=lambda s: s[0])


def _check_skinned_meshes(result, document, nodes, skins, skin_joints, read, budget, skipped):
    meshes = _list(document, "meshes")
    accessors = _list(document, "accessors")
    # The smallest joint list among the skins that bind each mesh: a joint index must fit all.
    joints_for_mesh: dict[int, int] = {}
    for index, node in enumerate(nodes):
        if not isinstance(node, dict) or not _index(node.get("mesh"), meshes):
            continue
        mesh = node["mesh"]
        primitives = meshes[mesh].get("primitives") if isinstance(meshes[mesh], dict) else None
        has_joints = any(_skin_attribute_sets(p) for p in primitives or [])
        skin = node.get("skin")
        if skin is None:
            if has_joints:
                result.error(
                    "skin_missing_for_weights",
                    "A mesh has joint weights but its node has no skin, so it cannot deform.",
                    f"nodes[{index}]",
                )
            continue
        if not _index(skin, skins):
            result.error(
                "skin_joint_invalid",
                "A node points at a skin that does not exist.",
                f"nodes[{index}]",
            )
            continue
        if skin in skin_joints:
            count = len(skin_joints[skin])
            joints_for_mesh[mesh] = min(joints_for_mesh.get(mesh, count), count)

    influences = 0
    unnormalized = 0
    for mesh, joint_count in sorted(joints_for_mesh.items()):
        for p_index, primitive in enumerate(meshes[mesh].get("primitives") or []):
            path = f"meshes[{mesh}].primitives[{p_index}]"
            sets = _skin_attribute_sets(primitive)
            if not sets:
                result.error(
                    "skin_attribute_invalid",
                    "A skinned mesh has a part with no joint weights (JOINTS_0 and WEIGHTS_0).",
                    path,
                )
                continue
            influences = max(influences, 4 * len(sets))
            position = (primitive.get("attributes") or {}).get("POSITION")
            vertices = accessors[position].get("count") if _index(position, accessors) else None
            ok = True
            for suffix, joints_index, weights_index in sets:
                joints_acc = accessors[joints_index] if _index(joints_index, accessors) else None
                weights_acc = accessors[weights_index] if _index(weights_index, accessors) else None
                if not (
                    isinstance(joints_acc, dict)
                    and isinstance(weights_acc, dict)
                    and joints_acc.get("type") == "VEC4"
                    and weights_acc.get("type") == "VEC4"
                    and joints_acc.get("componentType") in (5121, 5123)
                    and (
                        weights_acc.get("componentType") == 5126
                        or (
                            weights_acc.get("componentType") in (5121, 5123)
                            and weights_acc.get("normalized") is True
                        )
                    )
                    and joints_acc.get("count") == vertices
                    and weights_acc.get("count") == vertices
                ):
                    result.error(
                        "skin_attribute_invalid",
                        f"JOINTS_{suffix} and WEIGHTS_{suffix} must both be four-component, one "
                        "per vertex: joints as unsigned bytes or shorts, weights as floats or "
                        "normalized unsigned bytes or shorts.",
                        path,
                    )
                    ok = False
            if not ok:
                continue
            try:
                decoded = [
                    (
                        read_accessor(document, j, read, budget),
                        read_accessor(document, w, read, budget),
                    )
                    for _s, j, w in sets
                ]
            except _Skipped:
                skipped.add("skin weight")
                continue
            out_of_range = invalid = False
            for vertex in range(vertices or 0):
                total = 0.0
                for joints, weights in decoded:
                    for joint, weight in zip(joints[vertex], weights[vertex], strict=True):
                        if not math.isfinite(weight) or weight < 0:
                            invalid = True
                            continue
                        if weight > 0 and joint >= joint_count:
                            out_of_range = True
                        total += weight
                if abs(total - 1.0) > WEIGHT_SUM_TOLERANCE:
                    unnormalized += 1
            if out_of_range:
                result.error(
                    "skin_joint_index_out_of_range",
                    "A vertex is weighted to a joint index past the end of its skin's joint list.",
                    path,
                )
            if invalid:
                result.error(
                    "skin_weights_invalid",
                    "A vertex has a negative or non-numeric skin weight.",
                    path,
                )
    if unnormalized:
        result.warn(
            "skin_weights_not_normalized",
            f"{unnormalized:,} vertices have skin weights that do not add up to 1. Normalize all "
            "weights in the authoring tool before export.",
        )
    if influences > 4:
        result.warn(
            "rig_too_many_influences",
            f"Some vertices can take {influences} joint weights; the game reads at most 4. Limit "
            "the influences per vertex to 4 in the authoring tool before export.",
        )


def _scene_nodes(document, nodes) -> set[int]:
    scenes = _list(document, "scenes")
    scene = document.get("scene", 0)
    if not _index(scene, scenes) or not isinstance(scenes[scene], dict):
        return set()
    seen: set[int] = set()
    stack = [n for n in scenes[scene].get("nodes") or [] if _index(n, nodes)]
    while stack:
        index = stack.pop()
        if index in seen:
            continue
        seen.add(index)
        node = nodes[index]
        if isinstance(node, dict):
            stack.extend(c for c in node.get("children") or [] if _index(c, nodes))
    return seen


def _check_clip_targets(result, document, nodes) -> None:
    in_scene = _scene_nodes(document, nodes)
    outside = 0
    for a_index, animation in enumerate(_list(document, "animations")):
        if not isinstance(animation, dict):
            continue
        for c_index, channel in enumerate(animation.get("channels") or []):
            target = channel.get("target") if isinstance(channel, dict) else None
            node = target.get("node") if isinstance(target, dict) else None
            if node is None:
                continue  # glTF: a channel without a node is ignored, not an error
            path = f"animations[{a_index}].channels[{c_index}]"
            if not _index(node, nodes):
                result.error(
                    "clip_target_missing",
                    "An animation track targets a node that does not exist in the file.",
                    path,
                )
            elif in_scene and node not in in_scene:
                outside += 1
    if outside:
        result.warn(
            "clip_target_outside_scene",
            f"{outside} animation tracks target nodes outside the model's scene, so they move "
            "nothing in the game. Remove tracks for bones the model does not use.",
        )


def _parents(nodes) -> dict[int, int]:
    parents = {}
    for index, node in enumerate(nodes):
        if isinstance(node, dict):
            for child in node.get("children") or []:
                if _index(child, nodes):
                    parents[child] = index
    return parents


def _root_joints(nodes, joint_nodes) -> list[int]:
    parents = _parents(nodes)
    joints = set(joint_nodes)
    return [j for j in joint_nodes if parents.get(j) not in joints]


def _node_name(node) -> str:
    name = node.get("name") if isinstance(node, dict) else None
    return name if isinstance(name, str) else ""


def _check_character(result, document, nodes, skins, joint_nodes) -> dict:
    """D21 section 6 checks for a `character` (warnings)."""
    if not skins:
        result.warn(
            "rig_missing",
            "This character has no skin (no skeleton), so it cannot animate. A non-humanoid or "
            "static character may ignore this (character standard section 7).",
        )
        return {"profile": None, "resolved": 0, "missing": list(SEMANTIC_JOINTS)}
    if len(joint_nodes) > MAX_JOINTS:
        result.warn(
            "rig_joint_count",
            f"The skeleton has {len(joint_nodes)} joints; the character standard allows "
            f"{MAX_JOINTS}. Remove unused bones (fingers, twist and helper bones) before export.",
        )

    # Every joint name must stay unique once three.js sanitises it, across all named things.
    names: dict[str, int] = {}
    for collection in ("nodes", "meshes", "cameras", "scenes"):
        for item in _list(document, collection):
            name = _node_name(item)
            if name:
                sanitized = three_name(name)
                names[sanitized] = names.get(sanitized, 0) + 1
    colliding = sorted(
        {three_name(_node_name(nodes[j])) for j in joint_nodes if _node_name(nodes[j])}
        & {name for name, uses in names.items() if uses > 1}
    )
    if colliding:
        result.warn(
            "rig_joint_name_collision",
            f"{len(colliding)} joint names are not unique once the game's loader cleans them "
            "(it removes spaces, dots, colons, slashes and brackets, then renames repeats), so "
            "animation tracks may bind to the wrong object. Give every bone, mesh and scene its "
            "own name.",
        )

    by_key: dict[str, list[int]] = {}
    for joint in joint_nodes:
        by_key.setdefault(_key(_node_name(nodes[joint])), []).append(joint)
    best: tuple[str | None, dict[str, int]] = (None, {})
    for profile, table in PROFILES.items():
        found = {
            semantic: by_key[_key(name)][0]
            for semantic, name in table.items()
            if len(by_key.get(_key(name), [])) == 1
        }
        if len(found) > len(best[1]):
            best = (profile, found)
    profile, found = best
    missing = [s for s in SEMANTIC_JOINTS if s not in found]
    if missing:
        result.warn(
            "rig_joint_unmapped",
            f"{len(missing)} of the 17 required humanoid joints could not be matched by a known "
            f"profile ({', '.join(missing)}). Either rename the bones to a supported profile, or "
            "record a joint map by hand (character standard section 2.2). A non-humanoid "
            "character (section 7) may ignore this.",
        )
    return {
        "profile": profile,
        "resolved": len(found),
        "missing": missing,
        "nodes": found,
    }


def _channel_values(document, animation, channel, read, budget) -> tuple[str, list[tuple]] | None:
    samplers = animation.get("samplers") or []
    sampler_index = channel.get("sampler")
    target = channel.get("target") or {}
    if not _index(sampler_index, samplers) or not isinstance(samplers[sampler_index], dict):
        return None
    sampler = samplers[sampler_index]
    path = target.get("path")
    if path not in ("translation", "rotation", "scale"):
        return None
    values = read_accessor(document, sampler.get("output"), read, budget)
    if sampler.get("interpolation") == "CUBICSPLINE":
        values = values[1::3]  # in-tangent, value, out-tangent
    return path, values


def _quaternion_degrees(a: tuple, b: tuple) -> float:
    dot = abs(sum(x * y for x, y in zip(a, b, strict=False)))
    norm = math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)) or 1.0
    return math.degrees(2 * math.acos(min(1.0, dot / norm)))


def _check_clip_motion(result, document, read, budget, skipped, roots) -> None:
    """Root motion (hips travel) for every clip; seams for the looping clips; minimum set."""
    names = []
    root_motion, seams = [], []
    roots = set(r for r in roots if r is not None)
    for animation in _list(document, "animations"):
        if not isinstance(animation, dict) or not isinstance(animation.get("name"), str):
            continue
        name = animation["name"]
        names.append(name)
        travel = 0.0
        seam = False
        for channel in animation.get("channels") or []:
            if not isinstance(channel, dict):
                continue
            node = (channel.get("target") or {}).get("node")
            looping = name in LOOPING_CLIPS
            if node not in roots and not looping:
                continue
            try:
                decoded = _channel_values(document, animation, channel, read, budget)
            except _Skipped:
                skipped.add("animation")
                continue
            if not decoded or not decoded[1]:
                continue
            path, values = decoded
            first, last = values[0], values[-1]
            if node in roots and path == "translation":
                travel = max(
                    travel,
                    max(math.hypot(v[0] - first[0], v[2] - first[2]) for v in values),
                )
            if looping:
                if path == "rotation":
                    seam |= _quaternion_degrees(first, last) > SEAM_DEGREES
                else:
                    tolerance = SEAM_METRES if path == "translation" else SEAM_SCALE
                    seam |= max(abs(x - y) for x, y in zip(first, last, strict=False)) > tolerance
        if travel > ROOT_MOTION_METRES:
            root_motion.append(name)
        if seam:
            seams.append(name)
    if root_motion:
        result.warn(
            "clip_root_motion",
            f"These clips move the hips {ROOT_MOTION_METRES:g} m or more across the floor: "
            f"{', '.join(root_motion[:10])}. Clips must play in place (character standard "
            "section 3).",
            "animations",
        )
    if seams:
        result.warn(
            "clip_loop_seam",
            f"These looping clips do not end on their first pose, so they will hitch: "
            f"{', '.join(seams[:10])}. Make the first and last keyframes match.",
            "animations",
        )
    have = set(names)
    if not (set(NPC_MINIMUM) <= have or set(AVATAR_MINIMUM) <= have):
        result.warn(
            "clip_minimum_missing",
            "A character needs the minimum clip set for its role (character standard section 3): "
            "Idle and Talk for a talking NPC, or Idle, Walk and Jump for a player avatar. Missing: "
            + ", ".join(c for c in dict.fromkeys(NPC_MINIMUM + AVATAR_MINIMUM) if c not in have)
            + ".",
            "animations",
        )


def image_size(head: bytes) -> tuple[int, int] | None:
    """Width and height from a PNG or JPEG header (the first bytes of the file), or None."""
    if head.startswith(b"\x89PNG\r\n\x1a\n") and len(head) >= 24:
        return struct.unpack(">II", head[16:24])
    if head.startswith(b"\xff\xd8"):
        i = 2
        while i + 9 < len(head):
            if head[i] != 0xFF:
                return None
            marker = head[i + 1]
            length = struct.unpack(">H", head[i + 2 : i + 4])[0]
            if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE):
                height, width = struct.unpack(">HH", head[i + 5 : i + 9])
                return width, height
            i += 2 + length
    return None


#: Bytes read from each texture to find its size: JPEG metadata can precede the frame header.
IMAGE_HEAD_BYTES = 64 * 1024


def _check_texture_budget(result, document, read) -> None:
    views = _list(document, "bufferViews")
    over = []
    for index, image in enumerate(_list(document, "images")):
        if not isinstance(image, dict):
            continue
        head = None
        uri = image.get("uri")
        if isinstance(uri, str) and ";base64," in uri[:200]:
            encoded = uri.split(";base64,", 1)[1][: IMAGE_HEAD_BYTES * 4 // 3 + 4]
            try:
                head = base64.b64decode(encoded[: len(encoded) - len(encoded) % 4])
            except (binascii.Error, ValueError):
                head = None
        elif _index(image.get("bufferView"), views) and isinstance(
            views[image["bufferView"]], dict
        ):
            view = views[image["bufferView"]]
            head = read(
                view.get("buffer"),
                view.get("byteOffset", 0),
                min(IMAGE_HEAD_BYTES, view.get("byteLength") or 0),
            )
        size = image_size(head or b"")
        if size and max(size) > TEXTURE_BUDGET_PX:
            over.append(f"images[{index}] {size[0]}x{size[1]}")
    if over:
        result.warn(
            "texture_budget",
            f"{len(over)} textures are larger than {TEXTURE_BUDGET_PX} px on a side "
            f"({'; '.join(over[:5])}). A proposed, advisory texture budget for tablets: reduce "
            "them if the model allows.",
        )
