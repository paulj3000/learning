"""D-H3 automated rig validation (`rig_validation.py`), on synthetic models built here.

No third-party model is used: every rig is written by `humanoid()` below with the glb builder the
processor tests share (`tests/processing/glb_builder.py`). Blocking errors and warnings are
asserted separately, because that split is the contract administrators read.
"""

import base64
import copy
import importlib.util
import io
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

from apps.assets import rig_validation
from apps.assets.rig_validation import PROFILES, SEMANTIC_JOINTS, image_size, three_name
from apps.assets.validation import validate_model

BUILDER = Path(__file__).resolve().parents[4] / "tests/processing/glb_builder.py"


def _load_builder():
    spec = importlib.util.spec_from_file_location("lai_glb_builder_rig", BUILDER)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


gb = _load_builder()

IDENTITY = [1.0, 0, 0, 0, 0, 1.0, 0, 0, 0, 0, 1.0, 0, 0, 0, 0, 1.0]
QUAT_ID = [0.0, 0.0, 0.0, 1.0]
QUAT_TURN = [0.0, 0.7071068, 0.0, 0.7071068]  # 90 degrees about +Y


def humanoid(
    *,
    profile="d21-test-rig",
    clips=("Idle", "Talk"),
    extra_joints=0,
    weights=None,
    joints=None,
    root_travel=0.0,
    seam=False,
):
    """A ground-pivoted 1.6 m quad skinned to the 17 semantic joints of a profile.

    `weights`/`joints` override the per-vertex VEC4s (4 vertices); `root_travel` moves the hips
    that far along +X over every clip; `seam` makes looping clips end on another pose."""
    builder = gb.Builder()
    half = 0.25
    positions = [-half, 0, 0, half, 0, 0, half, 1.6, 0, -half, 1.6, 0]
    position = builder.accessor("f", positions, 5126, "VEC3", min=[-half, 0, 0], max=[half, 1.6, 0])
    indices = builder.accessor("H", [0, 1, 2, 0, 2, 3], 5123, "SCALAR")
    joint_names = [PROFILES[profile][s] for s in SEMANTIC_JOINTS]
    if profile == "mixamo":
        joint_names = [f"mixamorig:{n}" for n in joint_names]
    joint_names += [f"Extra{i}" for i in range(extra_joints)]
    count = len(joint_names)
    joints_acc = builder.accessor("B", joints or [0, 1, 0, 0] * 4, 5121, "VEC4")
    weights_acc = builder.accessor("f", weights or [0.75, 0.25, 0, 0] * 4, 5126, "VEC4")
    matrices = builder.accessor("f", IDENTITY * count, 5126, "MAT4")
    first_joint = 1  # node 0 is the mesh
    animations = []
    for clip in clips:
        times = builder.accessor("f", [0.0, 1.0], 5126, "SCALAR", min=[0.0], max=[1.0])
        looping = clip in rig_validation.LOOPING_CLIPS
        end = QUAT_TURN if (seam and looping) else QUAT_ID
        turn = builder.accessor("f", QUAT_ID + end, 5126, "VEC4")
        move = builder.accessor("f", [0, 1, 0, root_travel, 1, 0], 5126, "VEC3")
        animations.append(
            {
                "name": clip,
                "samplers": [
                    {"input": times, "output": turn, "interpolation": "LINEAR"},
                    {"input": times, "output": move, "interpolation": "LINEAR"},
                ],
                "channels": [
                    {"sampler": 0, "target": {"node": first_joint + 4, "path": "rotation"}},
                    {"sampler": 1, "target": {"node": first_joint, "path": "translation"}},
                ],
            }
        )
    joint_nodes = [{"name": name} for name in joint_names]
    joint_nodes[0]["children"] = list(range(first_joint + 1, first_joint + count))
    joint_nodes[0]["translation"] = [0, 1, 0]
    document = {
        "asset": {"version": "2.0", "generator": "lai-rig-tests"},
        "scene": 0,
        "scenes": [{"nodes": [0, first_joint]}],
        "nodes": [{"mesh": 0, "skin": 0, "name": "Body"}, *joint_nodes],
        "meshes": [
            {
                "name": "BodyMesh",
                "primitives": [
                    {
                        "attributes": {
                            "POSITION": position,
                            "JOINTS_0": joints_acc,
                            "WEIGHTS_0": weights_acc,
                        },
                        "indices": indices,
                    }
                ],
            }
        ],
        "skins": [
            {
                "joints": list(range(first_joint, first_joint + count)),
                "skeleton": first_joint,
                "inverseBindMatrices": matrices,
            }
        ],
        "animations": animations,
    }
    return builder.finish(document)


def definition(kind="character", clips=()):
    return SimpleNamespace(asset_id="npc-test", kind=kind, status="ACTIVE", clips=list(clips))


def run(model, kind="character", change=None):
    document, binary = model
    document = copy.deepcopy(document)
    if change:
        change(document)
    data = gb.glb(document, binary)
    return validate_model(io.BytesIO(data), size=len(data), definition=definition(kind))


def errors(result):
    return {f.code for f in result.findings if f.severity == "error"}


def warnings(result):
    return {f.code for f in result.findings if f.severity == "warning"}


RIG_WARNINGS = {
    "rig_missing",
    "rig_joint_count",
    "rig_too_many_influences",
    "skin_weights_not_normalized",
    "rig_joint_unmapped",
    "rig_joint_name_collision",
    "clip_target_outside_scene",
    "clip_root_motion",
    "clip_loop_seam",
    "clip_minimum_missing",
    "texture_budget",
    "rig_check_skipped",
}


# --- a conforming character --------------------------------------------------------------------


@pytest.mark.parametrize("profile", sorted(PROFILES))
def test_a_conforming_humanoid_passes_with_no_rig_warning(profile):
    result = run(humanoid(profile=profile))
    assert result.passed, result.report()
    assert warnings(result) & RIG_WARNINGS == set()
    rig = result.metadata["rig"]
    assert rig["skins"] == 1 and rig["joints"] == 17
    assert rig["semanticJoints"] == {"profile": profile, "resolved": 17, "missing": []}


def test_a_self_contained_gltf_with_a_data_uri_buffer_is_read_too():
    document, binary = humanoid(weights=[0.5, 0.2, 0, 0] * 4)
    document["buffers"][0]["uri"] = (
        "data:application/octet-stream;base64," + base64.b64encode(binary).decode()
    )
    data = __import__("json").dumps(document).encode()
    result = validate_model(io.BytesIO(data), size=len(data), definition=definition())
    assert "skin_weights_not_normalized" in warnings(result)


# --- chosen by category ------------------------------------------------------------------------


def test_a_static_prop_is_never_told_it_lacks_a_skeleton():
    data = gb.static_glb()
    result = validate_model(io.BytesIO(data), size=len(data), definition=definition("prop"))
    assert result.passed
    assert warnings(result) & RIG_WARNINGS == set()
    assert result.metadata["rig"] == {"skins": 0, "joints": 0, "semanticJoints": None}


def test_an_unrigged_character_warns_but_is_not_blocked():
    data = gb.static_glb()
    result = validate_model(io.BytesIO(data), size=len(data), definition=definition())
    assert result.passed
    assert "rig_missing" in warnings(result)


def test_without_a_definition_nothing_runs_so_processor_parity_is_unchanged():
    document, binary = humanoid(weights=[0.5, 0.2, 0, 0] * 4)
    data = gb.glb(document, binary)
    result = validate_model(io.BytesIO(data), size=len(data))
    assert "rig" not in result.metadata
    assert warnings(result) & RIG_WARNINGS == set()


# --- blocking errors ---------------------------------------------------------------------------


def _set(path, value):
    def change(document):
        target = document
        keys = path.split(".")
        for key in keys[:-1]:
            target = target[int(key)] if key.isdigit() else target[key]
        last = keys[-1]
        if last.isdigit():
            target[int(last)] = value
        else:
            target[last] = value

    return change


def _drop_skin(document):
    del document["nodes"][0]["skin"]


BLOCKING = [
    ("skin_joint_invalid", _set("skins.0.joints", [1, 999])),
    ("skin_joint_invalid", _set("skins.0.joints", [])),
    ("skin_joint_invalid", _set("nodes.0.skin", 7)),
    ("skin_joint_duplicate", _set("skins.0.joints", [1, 1, 2])),
    ("skin_skeleton_invalid", _set("skins.0.skeleton", 500)),
    ("skin_inverse_bind_invalid", _set("skins.0.inverseBindMatrices", 0)),
    ("skin_missing_for_weights", _drop_skin),
    ("skin_attribute_invalid", _set("meshes.0.primitives.0.attributes.JOINTS_0", 0)),
    ("clip_target_missing", _set("animations.0.channels.0.target.node", 900)),
]


@pytest.mark.parametrize(
    "code, change", BLOCKING, ids=[f"{c}-{i}" for i, (c, _) in enumerate(BLOCKING)]
)
def test_a_broken_skin_or_track_is_a_blocking_error(code, change):
    result = run(humanoid(), change=change)
    assert not result.passed
    assert code in errors(result)


def test_a_vertex_weighted_past_the_joint_list_is_blocking():
    result = run(humanoid(joints=[0, 40, 0, 0] * 4))
    assert not result.passed
    assert "skin_joint_index_out_of_range" in errors(result)


def test_a_zero_weight_on_a_spare_joint_slot_is_fine():
    result = run(humanoid(joints=[0, 1, 200, 0] * 4, weights=[0.75, 0.25, 0, 0] * 4))
    assert result.passed, result.report()


@pytest.mark.parametrize("bad", [-0.5, float("nan")])
def test_a_negative_or_non_numeric_weight_is_blocking(bad):
    result = run(humanoid(weights=[1.0, bad, 0, 0] * 4))
    assert not result.passed
    assert "skin_weights_invalid" in errors(result)


# --- warnings (report-only) ---------------------------------------------------------------------


def _warned(result, code):
    assert result.passed, result.report()
    assert code in warnings(result), result.report()


def test_weights_that_do_not_sum_to_one_warn():
    _warned(run(humanoid(weights=[0.5, 0.2, 0, 0] * 4)), "skin_weights_not_normalized")


def test_more_than_four_influences_warns():
    def eight(document):
        attributes = document["meshes"][0]["primitives"][0]["attributes"]
        attributes["JOINTS_1"] = attributes["JOINTS_0"]
        attributes["WEIGHTS_1"] = attributes["WEIGHTS_0"]

    # Two sets of 0.75 + 0.25 sum to 2, so the weight check warns too; both are warnings.
    _warned(run(humanoid(), change=eight), "rig_too_many_influences")


def test_more_than_sixty_joints_warns():
    _warned(run(humanoid(extra_joints=44)), "rig_joint_count")


def test_an_unrecognised_skeleton_warns_which_joints_are_unmapped():
    def rename(document):
        for node in document["nodes"][1:]:
            node["name"] = "bone_" + node["name"]

    result = run(humanoid(), change=rename)
    _warned(result, "rig_joint_unmapped")
    assert result.metadata["rig"]["semanticJoints"]["resolved"] < 17


def test_a_joint_name_that_collides_after_the_loader_cleans_it_warns():
    def collide(document):
        document["meshes"][0]["name"] = "Hips"  # the same name as the hips joint

    _warned(run(humanoid(), change=collide), "rig_joint_name_collision")


def test_names_differing_only_by_removed_characters_collide():
    assert three_name("UpperArm.L") == three_name("UpperArmL") == "UpperArmL"
    assert three_name("mixamorig:Hips") == "mixamorigHips"
    assert three_name("Left Hand") == "Left_Hand"


def test_hips_travelling_across_the_floor_is_root_motion():
    _warned(run(humanoid(root_travel=0.5)), "clip_root_motion")


def test_a_looping_clip_that_ends_on_another_pose_has_a_seam():
    _warned(run(humanoid(seam=True)), "clip_loop_seam")


def test_a_one_shot_clip_may_end_on_another_pose():
    result = run(humanoid(clips=("Idle", "Talk", "Wave"), seam=False))
    assert "clip_loop_seam" not in warnings(result)


@pytest.mark.parametrize(
    "clips, warns",
    [
        (("Idle", "Talk"), False),
        (("Idle", "Walk", "Jump"), False),
        (("Idle",), True),
        (("Talk", "Wave"), True),
    ],
)
def test_the_minimum_clip_set_for_a_role(clips, warns):
    result = run(humanoid(clips=clips))
    assert ("clip_minimum_missing" in warnings(result)) is warns


def test_a_track_for_a_node_outside_the_scene_warns():
    def orphan(document):
        document["nodes"].append({"name": "Unused"})
        document["animations"][0]["channels"][0]["target"]["node"] = len(document["nodes"]) - 1

    _warned(run(humanoid(), change=orphan), "clip_target_outside_scene")


def test_an_oversized_texture_warns_for_characters_and_props_only():
    big = gb.png(4096, 8)
    for kind, warns in (("character", True), ("prop", True), ("environment", False)):
        data = gb.static_glb(texture=big)
        result = validate_model(io.BytesIO(data), size=len(data), definition=definition(kind))
        assert result.passed, result.report()
        assert ("texture_budget" in warnings(result)) is warns, kind


def test_image_size_reads_png_and_jpeg_headers():
    assert image_size(gb.png(300, 200)) == (300, 200)
    assert image_size(gb.jpeg(640, 480)) == (640, 480)
    assert image_size(b"not an image") is None


def test_decoding_is_bounded_and_a_skipped_check_says_so(monkeypatch):
    monkeypatch.setattr(rig_validation, "MAX_DECODED_COMPONENTS", 4)
    result = run(humanoid(weights=[0.5, 0.2, 0, 0] * 4))
    assert result.passed
    assert "rig_check_skipped" in warnings(result)
    assert "skin_weights_not_normalized" not in warnings(result)


def test_a_structural_error_stops_before_the_rig_checks():
    """A file the structural checks refuse gets no rig findings piled on top."""
    result = run(humanoid(), change=_set("accessors.0.bufferView", 999))
    assert not result.passed
    assert "rig" not in result.metadata


def test_findings_never_carry_file_content():
    def secret(document):
        for node in document["nodes"][1:]:
            node["name"] = "SECRET-" + node["name"]
        document["meshes"][0]["name"] = "SECRET-Hips"

    result = run(humanoid(), change=secret)
    assert all("SECRET" not in f.message for f in result.findings)


def test_the_semantic_joint_list_matches_the_d21_fixture():
    """The TypeScript fixture is the standard's conforming rig; the Python table must agree."""
    source = (
        Path(__file__).resolve().parents[4] / "react/src/test/riggedTestCharacter.ts"
    ).read_text()
    for semantic in SEMANTIC_JOINTS:
        name = PROFILES["d21-test-rig"][semantic]
        assert f"{semantic}: '{name}'" in source, semantic
