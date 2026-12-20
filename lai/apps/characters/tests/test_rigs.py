import pytest

from apps.characters import rigs
from apps.characters.rigs import validate_spec
from apps.characters.tests.spec_fixtures import humanoid_spec


def codes(issues, severity="error"):
    return {i["code"] for i in issues if i["severity"] == severity}


def test_a_conforming_humanoid_spec_has_no_issues():
    assert rigs.validate_spec(humanoid_spec()) == []


@pytest.mark.parametrize("bad", [None, [], "x", 3])
def test_a_non_object_spec_is_refused(bad):
    assert codes(rigs.validate_spec(bad)) == {"spec_not_object"}


def test_missing_required_joint_is_named_by_semantic_name():
    spec = humanoid_spec()
    del spec["joints"]["leftHand"]
    found = rigs.validate_spec(spec)
    assert {"code": "joint_missing", "severity": "error", "subject": "leftHand"} in found


def test_two_semantic_joints_on_one_file_joint_is_a_duplicate():
    spec = humanoid_spec()
    spec["joints"]["rightHand"] = spec["joints"]["leftHand"]
    assert "joint_duplicate" in codes(rigs.validate_spec(spec))


def test_a_shoulder_between_chest_and_arm_is_allowed():
    spec = humanoid_spec()
    arm = spec["joints"]["leftUpperArm"]
    chest = spec["joints"]["chest"]
    spec["hierarchy"]["Shoulder_L"] = chest
    spec["hierarchy"][arm] = "Shoulder_L"
    assert rigs.validate_spec(spec) == []


def test_an_arm_under_the_hips_is_refused():
    spec = humanoid_spec()
    spec["hierarchy"][spec["joints"]["rightUpperArm"]] = spec["joints"]["hips"]
    assert "hierarchy_arm_root" in codes(rigs.validate_spec(spec))


def test_two_roots_are_refused():
    spec = humanoid_spec()
    spec["hierarchy"][spec["joints"]["spine"]] = None
    assert "hierarchy_root" in codes(rigs.validate_spec(spec))


def test_wrong_axes_and_rest_pose_are_refused():
    spec = humanoid_spec()
    spec["up_axis"] = "+Z"
    spec["rest_pose"] = "X"
    assert {"axes_invalid", "rest_pose_invalid"} <= codes(rigs.validate_spec(spec))


def test_unknown_socket_and_missing_socket_target_are_refused():
    spec = humanoid_spec()
    spec["sockets"]["hand.left"] = "Hand_L"
    spec["sockets"]["head"] = "NoSuchJoint"
    found = codes(rigs.validate_spec(spec))
    assert {"socket_unknown", "socket_target_missing"} <= found


def test_unknown_clip_state_and_missing_required_idle():
    spec = humanoid_spec()
    spec["clips"] = {"required": ["dance"], "optional": []}
    assert {"clip_state_unknown", "clip_required_missing"} <= codes(rigs.validate_spec(spec))


def test_new_states_need_no_clip_and_are_valid_optional_states():
    spec = humanoid_spec()
    spec["clips"]["optional"] += ["sit", "climb", "swim", "pickup"]
    assert rigs.validate_spec(spec) == []


def test_a_non_humanoid_rig_skips_the_humanoid_joint_rules():
    spec = {
        "joints": {"root": "Root", "tail": "Tail1"},
        "clips": {"required": ["idle"], "optional": []},
    }
    assert rigs.validate_spec(spec, "dragon") == []


def test_clip_coverage_requires_every_required_state():
    spec = humanoid_spec()
    assert codes(rigs.check_clip_coverage(spec, {"walk": "Walk"})) == {"clip_set_missing_required"}
    assert rigs.check_clip_coverage(spec, {"idle": "Idle", "walk": "Walk"}) == []


def test_clip_coverage_warns_on_an_undeclared_state():
    spec = humanoid_spec()
    found = rigs.check_clip_coverage(spec, {"idle": "Idle", "wave": "Wave"})
    assert codes(found, "warning") == {"clip_set_unused"}
    assert not rigs.has_errors(found)


def test_reports_never_carry_file_joint_names():
    spec = humanoid_spec()
    del spec["joints"]["head"]
    assert all(
        i["subject"] in {"head", ""} or i["subject"].isidentifier()
        for i in rigs.validate_spec(spec)
    )


def test_content_hash_is_stable_and_changes_with_the_spec():
    a, b = humanoid_spec(), humanoid_spec()
    assert rigs.content_hash(a) == rigs.content_hash(b)
    b["height_m"] = [1.0, 1.5]
    assert rigs.content_hash(a) != rigs.content_hash(b)


def test_every_kind_needs_joints_idle_and_valid_sockets():
    """LAI-14 finding 3: no kind passes with an empty or unusable spec."""
    assert codes(rigs.validate_spec({"joints": {}}, "animal")) == {"joints_empty"}
    spec = {"joints": {"root": "Root"}, "clips": {"required": [], "optional": []}}
    assert "clip_required_missing" in codes(rigs.validate_spec(spec, "robot"))
    spec = {
        "joints": {"root": "Root"},
        "clips": {"required": ["idle"], "optional": []},
        "sockets": {"head": "Nope"},
    }
    assert "socket_target_missing" in codes(rigs.validate_spec(spec, "creature"))


def test_a_humanoid_spec_must_carry_a_hierarchy():
    """LAI-14 finding 4."""
    spec = humanoid_spec()
    del spec["hierarchy"]
    assert codes(rigs.validate_spec(spec)) == {"hierarchy_missing"}


def test_a_clip_set_missing_a_required_state_is_not_registrable():
    spec = humanoid_spec()
    assert rigs.has_errors(rigs.check_clip_coverage(spec, {"walk": "Walk"}))


# --- socket offsets and clip source (LAI-10's questions) -----------------------------------------


def _codes(spec):
    return {(i["code"], i["subject"]) for i in validate_spec(spec) if i["severity"] == "error"}


def test_socket_offsets_and_clip_source_are_accepted():
    spec = humanoid_spec()
    spec["socket_offsets"] = {
        "head": {"position": [0, 0.12, 0], "rotation": [0, 90, 0], "scale": [1, 1, 1]},
        "back": {"position": [0, 0, -0.1]},
    }
    spec["clips"]["names"] = {"idle": "Idle_A", "walk": "Walk_A"}
    spec["clips"]["library_ref"] = "shared-humanoid-clips"
    assert _codes(spec) == set()


@pytest.mark.parametrize(
    ("offsets", "expected"),
    [
        ({"head": {"position": [0, 1]}}, ("socket_offset_invalid", "head.position")),
        ({"head": {"scale": [1, 0, 1]}}, ("socket_offset_invalid", "head.scale")),
        ({"head": {"rotation": [0, "x", 0]}}, ("socket_offset_invalid", "head.rotation")),
        ({"head": {"position": [0, float("nan"), 0]}}, ("socket_offset_invalid", "head.position")),
        ({"head": {"twist": [0, 0, 0]}}, ("socket_offset_invalid", "head")),
        ({"tail": {"position": [0, 0, 0]}}, ("socket_offset_socket_unknown", "tail")),
        ("nope", ("socket_offsets_invalid", "")),
    ],
)
def test_bad_socket_offsets_are_errors(offsets, expected):
    spec = humanoid_spec()
    spec["socket_offsets"] = offsets
    assert expected in _codes(spec)


def test_an_offset_for_an_undeclared_socket_is_an_error():
    spec = humanoid_spec()
    del spec["sockets"]["back"]
    spec["socket_offsets"] = {"back": {"position": [0, 0, 0]}}
    assert ("socket_offset_socket_unknown", "back") in _codes(spec)


@pytest.mark.parametrize(
    ("clips", "expected"),
    [
        ({"names": {"flying": "X"}}, ("clip_state_unknown", "flying")),
        ({"names": {"idle": ""}}, ("clip_names_invalid", "idle")),
        ({"names": ["idle"]}, ("clip_names_invalid", "")),
        ({"library_ref": " "}, ("clip_library_invalid", "")),
    ],
)
def test_bad_clip_source_is_an_error(clips, expected):
    spec = humanoid_spec()
    spec["clips"].update(clips)
    assert expected in _codes(spec)


def test_offsets_and_clip_names_change_the_content_hash():
    from apps.characters.rigs import content_hash

    plain = humanoid_spec()
    offset = humanoid_spec()
    offset["socket_offsets"] = {"head": {"position": [0, 0.1, 0]}}
    assert content_hash(plain) != content_hash(offset)
