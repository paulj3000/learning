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


def _collectibles():
    capabilities = {c["id"]: c["config"] for c in layout.engine_bridge()["capabilities"]}
    return capabilities["gameplay.collectibles"]["collectibles"]


def test_twenty_doubloons_each_its_own_key_granting_nothing():
    coins = [p for p in layout.placements() if p["kind"] == "COLLECTIBLE"]
    assert len(coins) == len(layout.DOUBLOON_SPOTS) == 20
    keys = [c["pickup_change_key"] for c in coins]
    assert len(set(keys)) == 20
    assert all(key.startswith("CROCODILE_CREEK_DOUBLOON_") for key in keys)
    for coin in coins:
        assert coin["pickup_category"] == "DOUBLOON"
        assert coin["asset"] == "tr2-doubloon"
        assert "pickup_reward_rule" not in coin  # O-5: never a reward
        assert coin["label"] == "Doubloon"
    # Never a learning or story key.
    assert not set(keys) & set(layout.K.values())


def test_every_doubloon_is_an_engine_collectible_at_its_placement():
    placements = {p["entity_id"]: p for p in layout.placements()}
    collectibles = _collectibles()
    assert [c["id"] for c in collectibles if c["id"] != layout.COCONUT_ID] == layout.DOUBLOON_IDS
    for c in collectibles:
        if c["id"] == layout.COCONUT_ID:
            continue
        placed = placements[c["id"]]
        assert c["position"] == {"x": placed["x"], "y": placed["elevation"], "z": placed["z"]}
        assert 0.3 <= c["pickupRadius"] <= 3
        assert 0.5 <= c["verticalReach"] <= 6


def test_no_doubloon_is_over_the_water_unless_a_platform_holds_it():
    for x, z, y in layout.DOUBLOON_SPOTS:
        over_water = any(_inside(x, z, area) for area in HAZARDS)
        under = _over_platform(x, z)
        if over_water:
            assert under is not None, (x, z)
        if under is not None and y > 1.0:
            top = under["position"].get("y", 0.0) + under["size"]["height"]
            # A raised coin rests on its platform, within the touch reach of a child on it.
            assert 0 <= y - top <= layout.DOUBLOON_REACH, (x, z)


def test_the_doubloons_are_drawn_as_one_instanced_batch():
    assert layout.scene()["instancedPickups"] is True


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
    assert _targets()[:5] == [
        {"entityId": f"cc-post-{letter}", "platformId": f"cc-stone-{letter}", "via": ["LAND"]}
        for letter in "abcde"
    ]
    platforms = _platforms()
    for target in _targets():
        assert target["platformId"] in platforms


def test_the_stone_aliases_are_the_answers_every_band_uses():
    from apps.regions import crocodile_creek_content as content

    stones = next(r for r in content.puzzle_rows() if r[0] == content.STONES_PUZZLE_ID)[3]
    aliases = {t["entityId"] for t in _targets() if t["via"] == ["LAND"]}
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
    marks = layout.answer_marks()
    for letter in "abcde":
        assert marks[f"cc-post-{letter}"] == [f"cc-stone-{letter}-mark"]
    for letter in "abcde":
        mark = placements[f"cc-stone-{letter}-mark"]
        stone = platforms[f"cc-stone-{letter}"]
        assert mark["kind"] == "SCENERY"  # no collider and nothing to touch
        assert (mark["x"], mark["z"]) == (stone["position"]["x"], stone["position"]["z"])
        assert mark["elevation"] == stone["size"]["height"]
    assert layout.scene()["answerMarks"] == layout.answer_marks()


# --- v3: the pattern pads by bouncing, the grotto bells by a head bump ----------------------------

# The engine's defaults (game/src/movement): step height, body height, jump height.
STEP_HEIGHT = 0.25
BODY_HEIGHT = 1.7
JUMP_HEIGHT = 1.2


def _puzzle_band_entities(puzzle_id, key):
    from apps.regions import crocodile_creek_content as content

    params = next(r for r in content.puzzle_rows() if r[0] == puzzle_id)[3]
    return [set(band[key].values()) for band in params["ageBands"].values()]


def test_bouncing_on_a_pad_drum_chooses_that_pad_and_nothing_else():
    by_platform = {t["platformId"]: t for t in _targets()}
    platforms = _platforms()
    for letter in "abc":
        target = by_platform[f"cc-pad-{letter}-drum"]
        assert target == {
            "entityId": f"cc-pad-{letter}",
            "platformId": f"cc-pad-{letter}-drum",
            "via": ["BOUNCE"],
        }
        drum = platforms[f"cc-pad-{letter}-drum"]
        assert "bounce" in drum
        assert LIMITS["min_bounce"] <= drum["bounce"]["height"] <= LIMITS["max_bounce"]


def test_a_walk_across_the_ledge_never_bounces_a_child_by_accident():
    platforms = _platforms()
    ledge = platforms["cc-waterfall-ledge"]
    for letter in "abc":
        drum = platforms[f"cc-pad-{letter}-drum"]
        assert drum["position"]["y"] == ledge["size"]["height"]  # standing on the ledge
        assert drum["size"]["height"] > STEP_HEIGHT  # taller than a step: only a jump lands on it
        assert drum["size"]["height"] < JUMP_HEIGHT  # but every jump clears it
        assert drum["id"] not in layout.REQUIRED_PLATFORMS
    # The walk lane from the top of the stairs to the grotto stairs has room round every drum.
    half = layout.PAD_DRUM_SIZE / 2
    gaps = sorted(x for x in layout.PAD_X)
    assert all(b - a - 2 * half >= 1.2 for a, b in zip(gaps, gaps[1:], strict=False))


def test_a_head_bump_on_a_bells_coconut_rings_that_bell():
    by_platform = {t["platformId"]: t for t in _targets()}
    platforms = _platforms()
    for letter in "abc":
        target = by_platform[f"cc-bell-{letter}-coconut"]
        assert target["entityId"] == f"cc-bell-{letter}"
        assert target["via"] == ["BUMP"]
        coconut = platforms[f"cc-bell-{letter}-coconut"]
        bottom = coconut["position"]["y"]
        assert bottom > BODY_HEIGHT + 0.3  # a child walks under it freely
        assert bottom < BODY_HEIGHT + JUMP_HEIGHT - 0.3  # a plain jump bumps it
        assert not _inside(coconut["position"]["x"], coconut["position"]["z"], layout.GROTTO_POOL)


def test_the_pad_and_bell_aliases_are_the_answers_every_band_uses():
    from apps.regions import crocodile_creek_content as content

    bounce = {t["entityId"] for t in _targets() if t["via"] == ["BOUNCE"]}
    bump = {t["entityId"] for t in _targets() if t["via"] == ["BUMP"]}
    for used in _puzzle_band_entities(content.PADS_PUZZLE_ID, "optionEntities"):
        assert used <= bounce
    for used in _puzzle_band_entities(content.BELLS_PUZZLE_ID, "itemEntities"):
        assert used <= bump


def test_every_drum_carries_its_pads_mark():
    placements = {p["entity_id"]: p for p in layout.placements()}
    platforms = _platforms()
    marks = layout.answer_marks()
    for letter in "abc":
        assert marks[f"cc-pad-{letter}"] == [f"cc-pad-{letter}-mark"]
        mark = placements[f"cc-pad-{letter}-mark"]
        drum = platforms[f"cc-pad-{letter}-drum"]
        assert mark["kind"] == "SCENERY" and mark["label"]
        assert (mark["x"], mark["z"]) == (drum["position"]["x"], drum["position"]["z"])
        assert mark["elevation"] == drum["position"]["y"] + drum["size"]["height"]


def test_the_targets_take_their_commit_time_from_the_childs_setting():
    # ER-06: no fixed dwell in the targets config, so the setting's default applies.
    capabilities = {c["id"]: c["config"] for c in layout.engine_bridge()["capabilities"]}
    assert "commitDwellSeconds" not in capabilities["gameplay.targets"]
    assert layout.scene()["platformingBySetting"] == {}


# --- v5: visible gates and walls, the secret tunnel and cavern ------------------------------------


def _blocked(x, z):
    """True when a collider (gate or wall) covers the ground point (x, z)."""
    return any(
        c["minX"] <= x <= c["maxX"] and c["minZ"] <= z <= c["maxZ"] and "maxY" not in c
        for c in layout.colliders()
    )


def test_every_gate_and_wall_is_drawn_where_it_blocks():
    placements = {p["entity_id"]: p for p in layout.placements()}
    stand_ins = {s["entityId"]: s for s in layout.effects()["standIns"]}
    for gid, x0, x1, z0, z1, key in layout.GATES:
        look = placements[layout.gate_look_id(gid)]
        assert look["kind"] == "SCENERY" and look["label"]
        assert (look["x"], look["z"]) == (round((x0 + x1) / 2, 3), round((z0 + z1) / 2, 3))
        assert look["size"][0] == round(x1 - x0, 3)
        # The drawing goes when the gate opens, never before.
        assert stand_ins[layout.gate_look_id(gid)]["hiddenWhenChangeKey"] == key
    for wid, x0, x1, z0, z1 in layout.FALLS_WALLS:
        rock = placements[f"{wid}-rock"]
        # Drawn exactly over its collider: an unrotated box of the same footprint.
        assert (rock["x"], rock["z"]) == (round((x0 + x1) / 2, 3), round((z0 + z1) / 2, 3))
        assert (rock["size"][0], rock["size"][2]) == (round(x1 - x0, 3), round(z1 - z0, 3))
        assert rock["rotation_y"] == 0
        assert stand_ins[f"{wid}-rock"]["shape"] == "BOX"
        assert "hiddenWhenChangeKey" not in stand_ins[f"{wid}-rock"]


def test_the_tunnel_mouth_is_open_in_the_ravine_wall():
    x = sum(layout.TUNNEL_MOUTH) / 2
    assert not _blocked(x, -15.8)
    # Either side of the mouth is wall.
    assert _blocked(layout.TUNNEL_MOUTH[0] - 0.5, -15.8)
    assert _blocked(layout.TUNNEL_MOUTH[1] + 0.5, -15.8)


def test_the_cavern_is_closed_except_the_tunnel_and_its_door_into_the_grotto():
    cave = layout.CAVERN
    # The north wall keeps the child out of the grotto pool.
    for x in (-19.0, -15.0, -11.0):
        assert _blocked(x, -23.7)
    # The east wall, with the door gated.
    for z in (-17.0, -22.5):
        assert _blocked(-10.3, z)
    door_z = sum(layout.CAVERN_DOOR) / 2
    gate = next(g for g in layout.GATES if g[0] == "cc-gate-cavern")
    assert gate[5] == layout.K["pads"]  # opens with the waterfall: never a way round L2
    assert _blocked(-10.3, door_z)  # closed until then
    assert not _inside(-15.0, -20.0, layout.GROTTO_POOL)
    assert cave["minZ"] >= layout.GROTTO_POOL["maxZ"]


def test_finding_the_cavern_is_a_discovery_zone_with_a_readable_message():
    zone = next(z for z in layout.zones() if z["rect"]["id"] == "cc-zone-cavern")
    assert zone["rect"]["minX"] == layout.CAVERN["minX"]
    message = zone["enterMessage"]
    assert len(message) <= 120 and "—" not in message


# --- v6: crates, the Bouncing Coconut and the high nest, the rolling logs -------------------------


def _capability(cid):
    return {c["id"]: c["config"] for c in layout.engine_bridge()["capabilities"]}[cid]


def test_crates_break_by_a_jump_or_the_action_and_no_required_route_needs_one():
    crates = _capability("gameplay.breakables")["breakables"]
    assert [c["id"] for c in crates] == ["cc-crate-c1", "cc-crate-c3", "cc-crate-c4"]
    for crate in crates:
        assert crate["breakBy"] == ["STOMP", "ACTION"]
        assert crate.get("removesColliders", []) == []  # never opens a required way
        assert crate["size"]["y"] < 1.2  # a plain jump lands on top
    required = [p for p in layout.platforms() if p["id"] in layout.REQUIRED_PLATFORMS]
    for crate in crates:
        x, z = crate["position"]["x"], crate["position"]["z"]
        for p in required:
            half_w, half_d = p["size"]["width"] / 2 + 0.4, p["size"]["depth"] / 2 + 0.4
            assert not (
                abs(x - p["position"]["x"]) < half_w and abs(z - p["position"]["z"]) < half_d
            ), (crate["id"], p["id"])


def test_crate_c4_fills_the_tunnel_mouth():
    c4 = next(
        c for c in _capability("gameplay.breakables")["breakables"] if c["id"] == "cc-crate-c4"
    )
    left, right = layout.TUNNEL_MOUTH
    assert c4["position"]["x"] - c4["size"]["x"] / 2 == left
    assert c4["position"]["x"] + c4["size"]["x"] / 2 == right


def test_the_coconut_works_in_the_canopy_only_and_reaches_the_nest():
    (coconut,) = _capability("gameplay.abilities")["abilities"]
    assert coconut["grantedBy"] == layout.COCONUT_ID
    assert 0.2 <= coconut["override"]["jumpHeight"] <= 2.5
    (zone,) = coconut["zones"]
    assert zone["minY"] >= 3.0  # never on the ground route
    nest = _platforms()["cc-high-nest"]
    top = nest["position"]["y"] + nest["size"]["height"]
    rise = top - layout.CANOPY_TOP
    assert rise > JUMP_HEIGHT  # out of reach without it
    assert rise < coconut["override"]["jumpHeight"] - 0.1  # in reach with it
    assert _inside(nest["position"]["x"], nest["position"]["z"], zone)
    assert "cc-high-nest" not in layout.REQUIRED_PLATFORMS
    pickups = {c["id"] for c in _capability("gameplay.collectibles")["collectibles"]}
    assert layout.COCONUT_ID in pickups
    # The coconut is scenery, never a server pickup or a reward.
    placed = next(p for p in layout.placements() if p["entity_id"] == layout.COCONUT_ID)
    assert placed["kind"] == "SCENERY" and "pickup_change_key" not in placed


def test_the_log_lane_is_optional_low_telegraphed_and_clear_of_walls():
    (log,) = _capability("gameplay.rollers")["rollers"]
    assert log["route"] == "OPTIONAL"
    assert log["telegraphSeconds"] >= 1.5
    assert 2 * log["radius"] < JUMP_HEIGHT
    assert log["checkpointId"] == "cc-cp-ravine"
    # Every way onto the lane's floor passes the ravine checkpoint's trigger, so the engine's
    # "latest reached" recovery is on this side of the creek (LAI 05, a log sent a child to the
    # trailhead). Its recovery point is safe: outside the lane, the water and every collider.
    (cp,) = [
        c for c in _capability("gameplay.checkpoints")["checkpoints"] if c["id"] == "cc-cp-ravine"
    ]
    cx, cz, half = cp["position"]["x"], cp["position"]["z"], cp["halfSize"]
    x0, z = log["start"]["x"], log["start"]["z"]
    assert half <= 6.0
    assert cx - half <= -17.0 and cx + half >= x0 + 2  # spans the lane's reachable length
    assert cz - half <= z + log["width"] / 2 and cz + half >= layout.CREEK["minZ"] - 3
    assert abs(cz - z) > log["width"] / 2 + log["radius"] + 1.0
    for c in layout.colliders():
        assert not (c["minX"] <= cx <= c["maxX"] and c["minZ"] <= cz <= c["maxZ"]), c["id"]
    assert not (layout.CREEK["minZ"] <= cz <= layout.CREEK["maxZ"])
    # A returning child still resumes at Snappy's rock: the last earned in authored order.
    ids = [row[0] for row in layout.CHECKPOINTS]
    assert ids.index("cc-cp-ravine") < ids.index("cc-cp-snappy")
    x0, z = log["start"]["x"], log["start"]["z"]
    x1 = x0 + log["path"][0]["x"]
    for c in layout.colliders():
        if "maxY" in c:
            continue
        overlaps_x = c["maxX"] > min(x0, x1) and c["minX"] < max(x0, x1)
        overlaps_z = c["maxZ"] > z - log["width"] / 2 and c["minZ"] < z + log["width"] / 2
        assert not (overlaps_x and overlaps_z), c["id"]
