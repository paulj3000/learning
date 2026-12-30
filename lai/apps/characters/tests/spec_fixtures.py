"""A conforming LAI-Humanoid-v1 spec for tests (file joint names follow the d21 test rig)."""

import copy

from apps.assets.rig_validation import PROFILES, SEMANTIC_JOINTS

_JOINTS = PROFILES["d21-test-rig"]


def _hierarchy() -> dict:
    j = _JOINTS
    parent = {j["hips"]: None, j["spine"]: j["hips"], j["chest"]: j["spine"]}
    parent[j["neck"]] = j["chest"]
    parent[j["head"]] = j["neck"]
    for side in ("left", "right"):
        parent[j[f"{side}UpperArm"]] = j["chest"]
        parent[j[f"{side}LowerArm"]] = j[f"{side}UpperArm"]
        parent[j[f"{side}Hand"]] = j[f"{side}LowerArm"]
        parent[j[f"{side}UpperLeg"]] = j["hips"]
        parent[j[f"{side}LowerLeg"]] = j[f"{side}UpperLeg"]
        parent[j[f"{side}Foot"]] = j[f"{side}LowerLeg"]
    return parent


def humanoid_spec() -> dict:
    assert set(_JOINTS) == set(SEMANTIC_JOINTS)
    return copy.deepcopy(
        {
            "joints": dict(_JOINTS),
            "hierarchy": _hierarchy(),
            "rest_pose": "T",
            "up_axis": "+Y",
            "forward_axis": "+Z",
            "height_m": [1.2, 1.5],
            "sockets": {
                "head": _JOINTS["head"],
                "back": _JOINTS["chest"],
                "hand_left": _JOINTS["leftHand"],
                "hand_right": _JOINTS["rightHand"],
                "feet": _JOINTS["leftFoot"],
            },
            "clips": {"required": ["idle"], "optional": ["walk", "talk", "jump"]},
        }
    )
