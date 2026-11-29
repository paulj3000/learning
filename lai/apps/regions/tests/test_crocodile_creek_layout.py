"""Crocodile Creek's layout (Treasure Rush 2.0 slice, #136): safe, valid, walkable with no jump.

No database: the layout is code (ADR-033, LAI-0805). The snapshot the Vitest region tests load is
kept equal to the seed here.
"""

import json

from apps.regions import crocodile_creek_layout as layout
from apps.regions import crocodile_creek_seed as seed
from apps.regions.platforming import LIMITS


def _platforms():
    return {p["id"]: p for p in layout.platforms()}


def _inside(x, z, area, margin=0.0):
    return (
        area["minX"] - margin <= x <= area["maxX"] + margin
        and area["minZ"] - margin <= z <= area["maxZ"] + margin
    )


def _over_platform(x, z):
    for p in layout.platforms():
        half_w, half_d = p["size"]["width"] / 2, p["size"]["depth"] / 2
        px, pz = p["position"]["x"], p["position"]["z"]
        if abs(x - px) <= half_w and abs(z - pz) <= half_d:
            return p
    return None


HAZARDS = (layout.CREEK, layout.GROTTO_POOL)


def test_the_course_passes_the_server_layout_and_bridge_checks():
    assert seed.course_problems() == []


def test_platforms_fit_the_area_budget_and_the_engine_limits():
    platforms = layout.platforms()
    assert len(platforms) <= LIMITS["max_platforms"]
    for p in platforms:
        assert p["size"]["width"] >= LIMITS["min_top"] and p["size"]["depth"] >= LIMITS["min_top"]
        assert abs(p["position"]["x"]) < layout.BOUNDS["halfExtentX"]
        assert abs(p["position"]["z"]) < layout.BOUNDS["halfExtentZ"]


def test_only_static_platforms_are_on_the_required_route():
    bridge = layout.engine_bridge()
    caps = {c["id"]: c["config"] for c in bridge["capabilities"]}
    for spec in caps["gameplay.platforms"]["platforms"]:
        if spec["route"] == "REQUIRED":
            assert "moving" not in spec and "appearSignalId" not in spec, spec["id"]
            assert "bounceHeight" not in spec, spec["id"]
    required = {
        s["id"] for s in caps["gameplay.platforms"]["platforms"] if s["route"] == "REQUIRED"
    }
    assert required == layout.REQUIRED_PLATFORMS


def test_every_checkpoint_is_on_open_ground_outside_the_water():
    for cid, _label, x, z, _key in layout.CHECKPOINTS:
        assert _over_platform(x, z) is None, cid
        for area in HAZARDS:
            assert not _inside(x, z, area, margin=layout.CHECKPOINT_REACH), cid
    bridge = {c["id"]: c["config"] for c in layout.engine_bridge()["capabilities"]}
    for cp in bridge["gameplay.checkpoints"]["checkpoints"]:
        assert cp["position"]["y"] == 0.0


def test_every_hazard_returns_to_a_checkpoint_beside_it():
    bridge = {c["id"]: c["config"] for c in layout.engine_bridge()["capabilities"]}
    checkpoints = {c["id"] for c in bridge["gameplay.checkpoints"]["checkpoints"]}
    hazards = bridge["gameplay.hazards"]["hazards"]
    assert {h["id"] for h in hazards} == {"cc-creek-water", "cc-grotto-pool"}
    for hazard in hazards:
        assert hazard["kind"] == "WATER"
        assert hazard["checkpointId"] in checkpoints


def test_gates_are_solid_and_open_only_on_their_learning_key():
    colliders = {c["id"]: c for c in layout.colliders()}
    openings = {o["colliderId"]: o["whenChangeKey"] for o in layout.effects()["openings"]}
    for gate_id, *_rect, key in layout.GATES:
        assert not colliders[gate_id].get("jumpable"), gate_id
        assert openings[gate_id] == key
    for wall_id, *_rect in layout.FALLS_WALLS:
        assert not colliders[wall_id].get("jumpable")
        assert wall_id not in openings


def test_the_low_logs_are_jumpable_with_a_walk_round():
    colliders = {c["id"]: c for c in layout.colliders()}
    for log_id, _x0, x1, _z0, _z1, height in layout.LOGS:
        log = colliders[log_id]
        assert log["jumpable"] is True and log["maxY"] == height <= 0.5
        assert x1 < layout.BOUNDS["halfExtentX"] - 3  # open ground east of every log


def test_every_learning_target_is_reachable_on_the_walking_route():
    """Posts on the dry reed walk, pads on the required ledge, bells on the grotto floor."""
    placements = {p["entity_id"]: p for p in layout.placements()}
    for post in layout.POST_IDS.values():
        p = placements[post]
        assert p["elevation"] == 0.0
        assert not any(_inside(p["x"], p["z"], area) for area in HAZARDS), post
    ledge = _platforms()["cc-waterfall-ledge"]
    for pad in layout.PAD_IDS.values():
        p = placements[pad]
        assert _over_platform(p["x"], p["z"])["id"] == "cc-waterfall-ledge"
        assert p["elevation"] == ledge["size"]["height"]
    for bell in layout.BELL_IDS.values():
        p = placements[bell]
        assert p["elevation"] == 0.0
        assert not any(_inside(p["x"], p["z"], area) for area in HAZARDS), bell


def test_the_stairs_climb_and_descend_in_quarter_metre_steps():
    platforms = _platforms()
    up = [platforms[f"cc-ravine-up-{n}"]["size"]["height"] for n in range(1, 7)]
    down = [platforms[f"cc-grotto-down-{n}"]["size"]["height"] for n in range(1, 7)]
    assert up == [0.25, 0.5, 0.75, 1.0, 1.25, 1.5]
    assert down == [1.5, 1.25, 1.0, 0.75, 0.5, 0.25]
    assert platforms["cc-waterfall-ledge"]["size"]["height"] == 1.5


def test_every_jump_challenge_that_progress_needs_has_a_walking_route():
    for challenge in layout.jump_challenges():
        kinds = {route["kind"] for route in challenge["routes"]}
        if not challenge["optional"]:
            assert "ACCESSIBLE" in kinds, challenge["challengeId"]


def test_doubloons_are_data_only_until_the_collectible_check_lands():
    assert len(layout.DOUBLOON_SPOTS) == 20
    assert not [p for p in layout.placements() if p["kind"] == "COLLECTIBLE"]


def test_copy_is_short_readable_aloud_and_has_no_em_dash():
    texts = [z["enterMessage"] for z in layout.zones()]
    texts += [layout.RECOVERY_LEAD, layout.CHEST["clue"], *layout.scene()["copy"].values()]
    for text in texts:
        assert "—" not in text and len(text) <= 200


def test_every_drawn_stand_in_names_a_placed_entity():
    entities = {p["entity_id"] for p in layout.placements()}
    for stand_in in layout.effects()["standIns"]:
        assert stand_in["entityId"] in entities


def test_the_frontend_snapshot_is_the_seed():
    assert json.loads(seed.SNAPSHOT_PATH.read_text()) == json.loads(
        json.dumps(seed.snapshot(), sort_keys=True)
    )


# --- v2 (#128): answering the number stones by landing -------------------------------------------


def _targets():
    capabilities = {c["id"]: c["config"] for c in layout.engine_bridge()["capabilities"]}
    return capabilities["gameplay.targets"]["targets"]


def test_each_number_stone_answers_as_its_reed_walk_post_by_landing_only():
    assert _targets() == [
        {"entityId": f"cc-post-{letter}", "platformId": f"cc-stone-{letter}", "via": ["LAND"]}
        for letter in "abcde"
    ]
    platforms = _platforms()
    for target in _targets():
        assert target["platformId"] in platforms


def test_the_stone_aliases_are_the_answers_every_band_uses():
    from apps.regions import crocodile_creek_content as content

    stones = next(r for r in content.puzzle_rows() if r[0] == content.STONES_PUZZLE_ID)[3]
    aliases = {t["entityId"] for t in _targets()}
    for band in stones["ageBands"].values():
        assert set(band["itemEntities"].values()) <= aliases


def test_decoy_stones_are_platforms_but_never_answers():
    platforms = _platforms()
    targeted = {t["platformId"] for t in _targets()}
    for pid, x, z in layout.DECOY_STONES:
        assert platforms[pid]["position"] == {"x": x, "y": 0.0, "z": z}
        assert pid not in targeted
        assert _inside(x, z, layout.CREEK)  # an optional way across, over the water


def test_every_stone_carries_a_number_mark_for_its_post():
    placements = {p["entity_id"]: p for p in layout.placements()}
    platforms = _platforms()
    assert layout.answer_marks() == {
        f"cc-post-{letter}": [f"cc-stone-{letter}-mark"] for letter in "abcde"
    }
    for letter in "abcde":
        mark = placements[f"cc-stone-{letter}-mark"]
        stone = platforms[f"cc-stone-{letter}"]
        assert mark["kind"] == "SCENERY"  # no collider and nothing to touch
        assert (mark["x"], mark["z"]) == (stone["position"]["x"], stone["position"]["z"])
        assert mark["elevation"] == stone["size"]["height"]
    assert layout.scene()["answerMarks"] == layout.answer_marks()
