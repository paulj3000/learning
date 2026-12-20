"""Rig spec validation (CAE-02; docs/cae/CAE-CONTRACTS.md sections 3 and 4).

Pure functions. A spec is a dict (see `LAI-Humanoid-v1` in the contract). `validate_spec` returns
a typed report: a list of `{code, severity, subject}`; severity is "error" (refused) or
"warning". A subject is a semantic joint name or a state or a socket, never a file joint name,
a mesh name or any child data, so a report can be logged. The joint rules reuse
`apps.assets.rig_validation.SEMANTIC_JOINTS`; the file-level skin and clip checks stay in
`check_rig`, which the Asset Library runs on upload.
"""

from __future__ import annotations

import hashlib
import json
import math

from apps.assets.rig_validation import SEMANTIC_JOINTS

from .vocabulary import ANIMATION_STATES, SOCKETS

#: Every rig, humanoid or not, plays at least `idle` (contract section 2).
REQUIRED_STATES = ("idle",)
REST_POSES = ("T", "A")
MAX_JOINTS = 60

Issue = dict[str, str]


def _issue(code: str, subject: str = "", severity: str = "error") -> Issue:
    return {"code": code, "severity": severity, "subject": subject}


def content_hash(spec: dict) -> str:
    """Stable SHA-256 of the spec JSON (sorted keys, no whitespace)."""
    canonical = json.dumps(spec, sort_keys=True, separators=(",", ":"), ensure_ascii=True)
    return hashlib.sha256(canonical.encode("ascii")).hexdigest()


def _ancestors(parents: dict[str, str | None], joint: str) -> list[str]:
    seen: list[str] = []
    current = parents.get(joint)
    while current is not None and current not in seen:
        seen.append(current)
        current = parents.get(current)
    return seen


def _check_hierarchy(joint_map: dict[str, str], parents: dict[str, str | None]) -> list[Issue]:
    """Ancestry, not direct parent: a shoulder between chest and arm is allowed (section 4)."""
    out: list[Issue] = []
    files = {semantic: joint_map.get(semantic) for semantic in SEMANTIC_JOINTS}

    def under(child: str, ancestor: str) -> bool:
        return files[ancestor] in _ancestors(parents, files[child])

    for semantic in SEMANTIC_JOINTS:
        if files[semantic] not in parents:
            out.append(_issue("hierarchy_joint_missing", semantic))
    if out:
        return out
    roots = [joint for joint, parent in parents.items() if parent is None]
    if len(roots) != 1 or roots[0] != files["hips"]:
        out.append(_issue("hierarchy_root", "hips"))
    chain = ("hips", "spine", "chest", "neck", "head")
    for upper, lower in zip(chain, chain[1:], strict=False):
        if not under(lower, upper):
            out.append(_issue("hierarchy_spine_order", lower))
    for side in ("left", "right"):
        arm = (f"{side}UpperArm", f"{side}LowerArm", f"{side}Hand")
        if not under(arm[0], "chest"):
            out.append(_issue("hierarchy_arm_root", arm[0]))
        for upper, lower in zip(arm, arm[1:], strict=False):
            if not under(lower, upper):
                out.append(_issue("hierarchy_limb_order", lower))
        leg = (f"{side}UpperLeg", f"{side}LowerLeg", f"{side}Foot")
        if not under(leg[0], "hips"):
            out.append(_issue("hierarchy_leg_root", leg[0]))
        for upper, lower in zip(leg, leg[1:], strict=False):
            if not under(lower, upper):
                out.append(_issue("hierarchy_limb_order", lower))
    return out


def validate_spec(spec: object, kind: str = "humanoid") -> list[Issue]:
    """The registry's checks on a rig spec. Never raises; unknown shapes are issues."""
    if not isinstance(spec, dict):
        return [_issue("spec_not_object")]
    out: list[Issue] = []
    joint_map = spec.get("joints")
    if not isinstance(joint_map, dict) or not all(
        isinstance(k, str) and isinstance(v, str) and v for k, v in joint_map.items()
    ):
        return [_issue("joints_invalid")]
    if not joint_map:
        return [_issue("joints_empty")]
    if len(set(joint_map.values())) != len(joint_map):
        out.append(_issue("joint_duplicate"))
    if len(joint_map) > MAX_JOINTS:
        out.append(_issue("joint_count_over_limit"))

    if kind == "humanoid":
        for semantic in SEMANTIC_JOINTS:
            if semantic not in joint_map:
                out.append(_issue("joint_missing", semantic))
        if spec.get("rest_pose") not in REST_POSES:
            out.append(_issue("rest_pose_invalid"))
        if spec.get("up_axis") != "+Y" or spec.get("forward_axis") != "+Z":
            out.append(_issue("axes_invalid"))
        parents = spec.get("hierarchy")
        if parents is None:
            out.append(_issue("hierarchy_missing"))
        else:
            if not isinstance(parents, dict) or not all(
                isinstance(k, str) and (v is None or isinstance(v, str)) for k, v in parents.items()
            ):
                out.append(_issue("hierarchy_invalid"))
            elif all(s in joint_map for s in SEMANTIC_JOINTS):
                out.extend(_check_hierarchy(joint_map, parents))

    height = spec.get("height_m")
    if height is not None and not (
        isinstance(height, list)
        and len(height) == 2
        and all(isinstance(x, int | float) and not isinstance(x, bool) for x in height)
        and 0 < height[0] <= height[1]
    ):
        out.append(_issue("height_invalid"))

    sockets = spec.get("sockets", {})
    if not isinstance(sockets, dict):
        out.append(_issue("sockets_invalid"))
    else:
        known = set(joint_map.values()) | set(joint_map)
        for socket, target in sockets.items():
            if socket not in SOCKETS:
                out.append(_issue("socket_unknown", str(socket)))
            elif not isinstance(target, str) or target not in known:
                out.append(_issue("socket_target_missing", socket))

    out += _check_socket_offsets(spec.get("socket_offsets"), sockets)

    clips = spec.get("clips", {})
    required = clips.get("required", []) if isinstance(clips, dict) else None
    optional = clips.get("optional", []) if isinstance(clips, dict) else None
    if not (isinstance(required, list) and isinstance(optional, list)):
        out.append(_issue("clips_invalid"))
    else:
        for state in required + optional:
            if state not in ANIMATION_STATES:
                out.append(_issue("clip_state_unknown", str(state)))
        for state in REQUIRED_STATES:
            if state not in required:
                out.append(_issue("clip_required_missing", state))
        out += _check_clip_source(clips)
    return out


def _is_number(value: object) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool) and math.isfinite(value)


def _check_socket_offsets(offsets: object, sockets: object) -> list[Issue]:
    """`socket_offsets`: socket -> {position [x,y,z] m, rotation [x,y,z] degrees, scale [x,y,z]}.

    Each key is optional (default 0, 0, 1); an offset needs its socket declared in `sockets`.
    """
    if offsets is None:
        return []
    if not isinstance(offsets, dict):
        return [_issue("socket_offsets_invalid")]
    out: list[Issue] = []
    for socket, offset in offsets.items():
        if socket not in SOCKETS or not isinstance(sockets, dict) or socket not in sockets:
            out.append(_issue("socket_offset_socket_unknown", str(socket)))
            continue
        if not isinstance(offset, dict) or set(offset) - {"position", "rotation", "scale"}:
            out.append(_issue("socket_offset_invalid", socket))
            continue
        for key, value in offset.items():
            ok = isinstance(value, list) and len(value) == 3 and all(_is_number(v) for v in value)
            if ok and key == "scale":
                ok = all(v > 0 for v in value)
            if not ok:
                out.append(_issue("socket_offset_invalid", f"{socket}.{key}"))
    return out


def _check_clip_source(clips: dict) -> list[Issue]:
    """`clips.names`: state -> clip name inside the file (default: the state name).
    `clips.library_ref`: the Asset Library id of the shared animation file for this rig."""
    out: list[Issue] = []
    names = clips.get("names")
    if names is not None:
        if not isinstance(names, dict):
            out.append(_issue("clip_names_invalid"))
        else:
            for state, name in names.items():
                if state not in ANIMATION_STATES:
                    out.append(_issue("clip_state_unknown", str(state)))
                elif not isinstance(name, str) or not name.strip():
                    out.append(_issue("clip_names_invalid", state))
    ref = clips.get("library_ref")
    if ref is not None and not (isinstance(ref, str) and ref.strip()):
        out.append(_issue("clip_library_invalid"))
    return out


def check_clip_coverage(spec: dict, clips: dict[str, str]) -> list[Issue]:
    """A clip set (state to clip name) against a rig spec.

    Every required state needs a clip; a clip for a state the rig does not declare is a warning
    (it is simply unused). Clip file-level checks (targets, root motion) are `check_rig`'s.
    """
    declared = spec.get("clips", {})
    required = list(declared.get("required", []))
    optional = list(declared.get("optional", []))
    out: list[Issue] = []
    for state in required:
        if not clips.get(state):
            out.append(_issue("clip_set_missing_required", state))
    for state in clips:
        if state not in required and state not in optional:
            out.append(_issue("clip_set_unused", state, "warning"))
    return out


def has_errors(issues: list[Issue]) -> bool:
    return any(issue["severity"] == "error" for issue in issues)
