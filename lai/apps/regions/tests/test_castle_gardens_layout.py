"""The Enchanted Gardens' layout (Castle 2.0 slice, SC-R13-01/-02): safe, valid, walkable with no
jump, every learning target played with the feet and answerable at a post.

No database: the layout is code (ADR-033, LAI-0805). The snapshot the Vitest region test loads is
kept equal to the seed here.
"""

import json

from apps.regions import castle_gardens_content as content
from apps.regions import castle_gardens_layout as layout
from apps.regions import castle_gardens_seed as seed
from apps.regions.platforming import LIMITS


def _platforms():
    return {p["id"]: p for p in layout.platforms()}


def _caps():
    return {c["id"]: c["config"] for c in layout.engine_bridge()["capabilities"]}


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
    specs = _caps()["gameplay.platforms"]["platforms"]
    for spec in specs:
        if spec["route"] == "REQUIRED":
            assert "moving" not in spec and "appearSignalId" not in spec, spec["id"]
            assert "bounceHeight" not in spec, spec["id"]
    assert {s["id"] for s in specs if s["route"] == "REQUIRED"} == layout.REQUIRED_PLATFORMS
    # Nothing in the garden moves yet: no ride is ever needed (and none exists in increment 1).
    assert not [s for s in specs if "moving" in s]


def test_the_terraces_climb_in_quarter_metre_steps_and_come_back_down():
    platforms = _platforms()
    tops = [
        platforms[f"gd-terrace-up-{flight}-{step}"]["size"]["height"]
        for flight in (1, 2, 3)
        for step in (1, 2, 3)
    ]
    assert tops == [0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0, 2.25]
    assert [platforms[t]["size"]["height"] for t in layout.TIERS] == [0.75, 1.5, 2.25]
    down = [platforms[f"gd-bandstand-down-{n}"]["size"]["height"] for n in range(1, 10)]
    assert down == [2.25, 2.0, 1.75, 1.5, 1.25, 1.0, 0.75, 0.5, 0.25]


def test_every_checkpoint_is_on_open_ground_outside_the_pond():
    for cid, _label, x, z, _key in layout.CHECKPOINTS:
        assert _over_platform(x, z) is None, cid
        assert not _inside(x, z, layout.POND, margin=layout.CHECKPOINT_REACH), cid
    for cp in _caps()["gameplay.checkpoints"]["checkpoints"]:
        assert cp["position"]["y"] == 0.0


def test_a_pond_splash_returns_to_the_bank_and_is_the_only_hazard():
    hazards = _caps()["gameplay.hazards"]["hazards"]
    assert [(h["id"], h["kind"], h["checkpointId"]) for h in hazards] == [
        ("gd-pond-water", "WATER", "gd-cp-bank")
    ]


def test_gates_are_solid_hedges_that_open_only_on_their_learning_key():
    colliders = {c["id"]: c for c in layout.colliders()}
    openings = {o["colliderId"]: o["whenChangeKey"] for o in layout.effects()["openings"]}
    assert [(g[0], g[-1]) for g in layout.GATES] == [
        ("gd-gate-flower", "GARDEN_GATE_OPENED"),
        ("gd-gate-hedge-arch", "GARDEN_BRIDGE_RAISED"),
        ("gd-gate-bandstand", "GARDEN_TERRACE_BLOOMED"),
    ]
    for gate_id, *_rect, key in layout.GATES:
        assert not colliders[gate_id].get("jumpable"), gate_id
        assert openings[gate_id] == key


def test_the_low_hedge_rows_are_jumpable_with_a_walk_round():
    colliders = {c["id"]: c for c in layout.colliders()}
    for row_id, _x0, x1, _z0, _z1, height in layout.HEDGE_ROWS:
        row = colliders[row_id]
        assert row["jumpable"] is True and row["maxY"] == height <= 0.5
        assert x1 < layout.BOUNDS["halfExtentX"] - 3  # open ground east of every row


def test_every_jump_challenge_that_progress_needs_has_a_walking_route():
    for challenge in layout.jump_challenges():
        kinds = {route["kind"] for route in challenge["routes"]}
        if not challenge["optional"]:
            assert "ACCESSIBLE" in kinds, challenge["challengeId"]


# --- the learning targets: played with the feet, answerable at a post -----------------------------


def test_each_plate_stone_and_block_answers_as_its_post():
    targets = _caps()["gameplay.targets"]["targets"]
    by_platform = {t["platformId"]: t for t in targets}
    platforms = _platforms()
    assert set(by_platform) <= set(platforms)
    for letter in "abc":
        assert by_platform[f"gd-flower-plate-{letter}"] == {
            "entityId": f"gd-flower-post-{letter}",
            "platformId": f"gd-flower-plate-{letter}",
            "via": ["LAND"],
        }
        assert by_platform[f"gd-word-block-{letter}"]["via"] == ["BUMP"]
    for letter in "abcd":
        assert by_platform[f"gd-stone-{letter}"]["via"] == ["LAND"]
        assert by_platform[f"gd-page-plate-{letter}"]["via"] == ["LAND"]


def test_practice_and_decoy_stones_are_platforms_over_the_pond_but_never_answers():
    platforms = _platforms()
    targeted = {t["platformId"] for t in layout.learning_targets()}
    for pid, x, z in (*layout.HOP_STONES, *layout.DECOY_STONES):
        assert platforms[pid]["position"] == {"x": x, "y": 0.0, "z": z}
        assert pid not in targeted
        assert _inside(x, z, layout.POND)


def test_every_answer_post_is_on_the_walking_route():
    placements = {p["entity_id"]: p for p in layout.placements()}
    ground_posts = [
        *layout.FLOWER_POST_IDS.values(),
        *layout.STONE_POST_IDS.values(),
        *layout.PAGE_POST_IDS.values(),
    ]
    for post in ground_posts:
        p = placements[post]
        assert p["elevation"] == 0.0, post
        assert not _inside(p["x"], p["z"], layout.POND), post
        assert _over_platform(p["x"], p["z"]) is None, post
    tier3 = _platforms()["gd-tier-3"]
    for lectern in layout.WORD_LECTERN_IDS.values():
        p = placements[lectern]
        assert _over_platform(p["x"], p["z"])["id"] == "gd-tier-3", lectern
        assert p["elevation"] == tier3["size"]["height"]


def test_the_word_blocks_float_a_head_bump_above_tier_three():
    platforms = _platforms()
    tier3_top = platforms["gd-tier-3"]["size"]["height"]
    for letter in "abc":
        block = platforms[f"gd-word-block-{letter}"]
        assert block["position"]["y"] == tier3_top + layout.WORD_BLOCK_CLEARANCE
        assert _over_platform(block["position"]["x"], block["position"]["z"])["id"] in {
            "gd-tier-3",
            f"gd-word-block-{letter}",
        }


def test_every_target_carries_a_face_that_shows_its_posts_label():
    placements = {p["entity_id"]: p for p in layout.placements()}
    platforms = _platforms()
    marks = layout.answer_marks()
    assert layout.scene()["answerMarks"] == marks
    for target in layout.learning_targets():
        (mark_id,) = marks[target["entityId"]]
        mark = placements[mark_id]
        platform = platforms[target["platformId"]]
        assert mark["kind"] == "SCENERY"  # no collider and nothing to touch
        assert (mark["x"], mark["z"]) == (platform["position"]["x"], platform["position"]["z"])


def test_every_band_answers_with_targets_the_layout_declares():
    aliases = {t["entityId"] for t in layout.learning_targets()}
    placed = {p["entity_id"] for p in layout.placements()}
    for _pid, _kind, entity_ids, body in content.puzzle_rows():
        assert set(entity_ids) <= placed
        for band in body["ageBands"].values():
            entities = band.get("optionEntities") or band.get("itemEntities")
            assert set(entities.values()) <= aliases


# --- what is not here yet, and what never changes ----------------------------------------------


def test_lost_letters_and_the_secret_are_data_only_until_their_bridge_items_land():
    assert len(layout.LETTER_SPOTS) == 20
    assert not [p for p in layout.placements() if p["kind"] == "COLLECTIBLE"]
    caps = _caps()
    assert "gameplay.collectibles" not in caps and "gameplay.breakables" not in caps
    assert len(layout.SECRET["barrels"]) == 2


def test_the_garden_leaves_toward_the_3d_castle():
    copy = layout.scene()["copy"]
    assert copy["altNavRegionId"] == "storykeeper-castle"
    assert copy["altNavLabel"] == "Leave the gardens"


def test_copy_is_short_readable_aloud_and_has_no_em_dash():
    copy = layout.scene()["copy"]
    texts = [z["enterMessage"] for z in layout.zones()]
    texts += [layout.RECOVERY_LEAD, *(v for k, v in copy.items() if k != "altNavRegionId")]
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
