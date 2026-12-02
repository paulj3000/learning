"""The Great Toy Workshop's layout (North Pole 2.0 slice, NP2-02): safe and walkable with no jump.

No database: the layout is code (ADR-033, LAI-0805). The snapshot the Vitest region test loads is
kept equal to the seed here.
"""

import json
import re

from apps.regions import np2_toy_workshop_content as content
from apps.regions import np2_toy_workshop_layout as layout
from apps.regions import np2_toy_workshop_seed as seed
from apps.regions.platforming import LIMITS

STEP_LIMIT = 0.25  # the controller's walk-up step (`DEFAULT_STEP_HEIGHT`)


def _platforms():
    return {p["id"]: p for p in layout.platforms()}


def _caps():
    return {c["id"]: c["config"] for c in layout.engine_bridge()["capabilities"]}


def _inside(x, z, area, margin=0.0):
    return (
        area["minX"] - margin <= x <= area["maxX"] + margin
        and area["minZ"] - margin <= z <= area["maxZ"] + margin
    )


def _top(p):
    return p["position"]["y"] + p["size"]["height"]


def _over(x, z, platform):
    return (
        abs(x - platform["position"]["x"]) <= platform["size"]["width"] / 2
        and abs(z - platform["position"]["z"]) <= platform["size"]["depth"] / 2
    )


def _platform_under(x, z):
    return next((p for p in layout.platforms() if _over(x, z, p)), None)


def test_the_course_passes_the_server_layout_and_bridge_checks():
    assert seed.course_problems() == []


def test_platforms_fit_the_area_budget_and_the_engine_limits():
    platforms = layout.platforms()
    assert len(platforms) <= LIMITS["max_platforms"]
    for p in platforms:
        assert p["size"]["width"] >= LIMITS["min_top"] and p["size"]["depth"] >= LIMITS["min_top"]
        assert p["size"]["width"] <= LIMITS["max_size"]
        assert abs(p["position"]["x"]) < layout.BOUNDS["halfExtentX"]
        assert abs(p["position"]["z"]) < layout.BOUNDS["halfExtentZ"]


def test_only_static_platforms_are_on_the_required_route():
    specs = _caps()["gameplay.platforms"]["platforms"]
    for spec in specs:
        if spec["route"] == "REQUIRED":
            for banned in ("moving", "appearSignalId", "bounceHeight", "spinDegreesPerSecond"):
                assert banned not in spec, (spec["id"], banned)
    assert {s["id"] for s in specs if s["route"] == "REQUIRED"} == layout.REQUIRED_PLATFORMS


# --- the walking route: floor, ramp, deck, ramp, deck, with no step over a quarter metre ---


def _climb(prefix, base):
    p = _platforms()
    tops = [_top(p[f"{prefix}-{n}"]) for n in range(1, layout.STEP_COUNT + 1)]
    assert tops[0] - base <= STEP_LIMIT + 1e-9
    for a, b in zip(tops, tops[1:], strict=False):
        assert 0 < b - a <= STEP_LIMIT + 1e-9
    return tops[-1]


def test_both_ramps_climb_in_quarter_metre_steps_and_end_flush_with_the_deck():
    assert _climb("np2-ws-ramp1", 0.0) == layout.GALLERY_TOP
    assert _climb("np2-ws-ramp2", layout.GALLERY_TOP) == layout.LOFT_TOP
    p = _platforms()
    for deck, top in (("gallery", layout.GALLERY_TOP), ("loft", layout.LOFT_TOP)):
        for half in "we":
            assert _top(p[f"np2-ws-{deck}-{half}"]) == top


def test_the_ramps_have_a_visible_tread_and_reach_the_next_level():
    p = _platforms()
    first, last = p["np2-ws-ramp1-1"], p["np2-ws-ramp1-12"]
    # The first step's south edge is the ramp foot; the last reaches the gallery's south edge.
    assert first["position"]["z"] + first["size"]["depth"] / 2 == layout.RAMP1["start_z"]
    assert last["position"]["z"] - last["size"]["depth"] / 2 <= layout.GALLERY_SOUTH
    # The loft ramp runs east from its foot and ends flush against the loft-level landing, which
    # touches the loft deck.
    first, top = p["np2-ws-ramp2-1"], p["np2-ws-ramp2-12"]
    assert first["position"]["x"] - first["size"]["width"] / 2 == layout.RAMP2["start_x"]
    assert top["position"]["x"] + top["size"]["width"] / 2 >= layout.LANDING["minX"]
    landing = p["np2-ws-loft-landing"]
    assert _top(landing) == layout.LOFT_TOP
    assert landing["position"]["z"] - landing["size"]["depth"] / 2 == layout.LOFT_SOUTH
    assert layout.STEP_BOX_DEPTH - layout.STEP_TREAD > 0  # each box reaches into the next step


def test_every_required_target_is_reachable_without_jumping():
    """Counter pads on the floor, chutes on the floor, press pads on the gallery deck, buttons and
    the chest on the loft deck: each stands on a required, static, walkable surface."""
    placements = {p["entity_id"]: p for p in layout.placements()}
    platforms = _platforms()
    for pad in layout.COUNTER_IDS.values():
        assert placements[pad]["elevation"] == 0.0
    for letter in "abc":
        assert layout.REQUIRED_PLATFORMS >= {f"np2-ws-counter-{letter}"}
        assert platforms[f"np2-ws-counter-{letter}"]["size"]["height"] <= STEP_LIMIT
    for chute in layout.CHUTE_IDS.values():
        assert placements[chute]["elevation"] == 0.0
        assert not _inside(placements[chute]["x"], placements[chute]["z"], layout.PIT)
    for letter in "abcd":
        pad = platforms[f"np2-ws-press-pad-{letter}"]
        assert pad["size"]["height"] <= STEP_LIMIT and pad["position"]["y"] == layout.GALLERY_TOP
        marker = placements[layout.PRESS_IDS[letter]]
        assert marker["elevation"] == layout.GALLERY_TOP
        deck = _platform_under(marker["x"], marker["z"])
        assert deck["id"].startswith("np2-ws-gallery") and deck["id"] in layout.REQUIRED_PLATFORMS
    for button in layout.BUTTON_IDS.values():
        p = placements[button]
        assert p["elevation"] == layout.LOFT_TOP
        deck = _platform_under(p["x"], p["z"])
        assert deck["id"].startswith("np2-ws-loft") and deck["id"] in layout.REQUIRED_PLATFORMS
    chest = layout.CHEST
    assert chest["elevation"] == layout.LOFT_TOP
    assert _platform_under(chest["x"], chest["z"])["id"].startswith("np2-ws-loft")


def test_no_target_or_checkpoint_stands_in_the_toy_pit():
    placements = {p["entity_id"]: p for p in layout.placements()}
    ground = [*layout.COUNTER_IDS.values(), *layout.CHUTE_IDS.values()]
    for entity in ground:
        p = placements[entity]
        assert not _inside(p["x"], p["z"], layout.PIT), entity
    for cid, _label, x, z, _key in layout.CHECKPOINTS:
        assert not _inside(x, z, layout.PIT, margin=layout.CHECKPOINT_REACH), cid


# --- a height-aware walk with no jump (acceptance criterion 4) ---
#
# The engine's own reachability helper is flat-ground (`game/src/navigation`: terrain height is not
# modelled), so it cannot cross a ramp. This walk is height-aware: a grid of 0.2 m cells, each with
# the surfaces a child could stand on (the floor, and the top of every REQUIRED, static platform),
# a move between neighbouring cells allowed only up or down a step of at most 0.25 m, never
# through a closed gate or a rail, and never into the toy pit. Optional platforms (moving, spinning,
# bouncing, appearing) are never used, so nothing here needs a jump or a ride.

CELL = 0.2
BODY = 1.2  # headroom a walking child needs
KEEP_OFF = 0.3  # how far a path keeps from a wall


def _walk(open_keys, avoid_pit):
    required = [p for p in layout.platforms() if p["id"] in layout.REQUIRED_PLATFORMS]
    solids = [
        c
        for gid, *_r, key in layout.GATES
        for c in layout.colliders()
        if c["id"] == gid and key not in open_keys
    ]
    solids += [c for c in layout.colliders() if c["id"] in {r[0] for r in layout.RAILS}]
    half_x, half_z = layout.BOUNDS["halfExtentX"], layout.BOUNDS["halfExtentZ"]
    cols, rows = int(2 * half_x / CELL), int(2 * half_z / CELL)

    def cell_xz(col, row):
        return -half_x + (col + 0.5) * CELL, -half_z + (row + 0.5) * CELL

    def covering(x, z):
        return [
            p
            for p in required
            if abs(x - p["position"]["x"]) <= p["size"]["width"] / 2 + 1e-9
            and abs(z - p["position"]["z"]) <= p["size"]["depth"] / 2 + 1e-9
        ]

    def blocked(x, z):
        for c in solids:
            if (
                c["minX"] - KEEP_OFF <= x <= c["maxX"] + KEEP_OFF
                and c["minZ"] - KEEP_OFF <= z <= c["maxZ"] + KEEP_OFF
            ):
                return True
        return avoid_pit and _inside(x, z, layout.PIT, margin=0.5)

    def surfaces(col, row):
        x, z = cell_xz(col, row)
        if blocked(x, z):
            return []
        boxes = covering(x, z)
        tops = {0.0} | {round(_top(p), 3) for p in boxes}
        out = []
        for h in sorted(tops):
            inside = any(p["position"]["y"] < h < _top(p) - 1e-9 for p in boxes)
            roof = [p["position"]["y"] for p in boxes if p["position"]["y"] >= h - 1e-9]
            if not inside and all(b - h >= BODY for b in roof):
                out.append(h)
        return out

    cache = {}

    def surf(col, row):
        if (col, row) not in cache:
            cache[(col, row)] = surfaces(col, row) if 0 <= col < cols and 0 <= row < rows else []
        return cache[(col, row)]

    def flood(start_xz):
        col = int((start_xz[0] + half_x) / CELL)
        row = int((start_xz[1] + half_z) / CELL)
        seen = {(col, row, 0.0)}
        frontier = [(col, row, 0.0)]
        while frontier:
            c, r, h = frontier.pop()
            for dc, dr in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                for h2 in surf(c + dc, r + dr):
                    if abs(h2 - h) <= STEP_LIMIT + 1e-9 and (c + dc, r + dr, h2) not in seen:
                        seen.add((c + dc, r + dr, h2))
                        frontier.append((c + dc, r + dr, h2))
        return seen, cell_xz

    return flood


def _reaches(seen, cell_xz, x, z, elevation, reach=2.5):
    for col, row, h in seen:
        cx, cz = cell_xz(col, row)
        if abs(h - elevation) <= 0.35 and (cx - x) ** 2 + (cz - z) ** 2 <= reach**2:
            return True
    return False


ENTITIES = {
    "counter": ([*layout.COUNTER_IDS.values()], ()),
    "sort": ([*layout.CHUTE_IDS.values()], (layout.K["counted"],)),
    "pattern": ([*layout.PRESS_IDS.values()], (layout.K["counted"], layout.K["sorted"])),
    "build": (
        [*layout.BUTTON_IDS.values(), "np2-ws-chest"],
        (layout.K["counted"], layout.K["sorted"], layout.K["pattern"]),
    ),
}


def _spots():
    spots = {p["entity_id"]: (p["x"], p["z"], p["elevation"]) for p in layout.placements()}
    spots["np2-ws-chest"] = (layout.CHEST["x"], layout.CHEST["z"], layout.CHEST["elevation"])
    return spots


def test_every_learning_target_is_reachable_by_walking_in_story_order():
    spots = _spots()
    spawn = (layout.CHECKPOINTS[0][2], layout.CHECKPOINTS[0][3])
    for name, (entities, keys) in ENTITIES.items():
        seen, cell_xz = _walk(set(keys), avoid_pit=False)(spawn)
        for entity in entities:
            assert _reaches(seen, cell_xz, *spots[entity]), (name, entity)


def test_each_gate_really_shuts_what_it_guards():
    """With a gate closed the next level cannot be walked to: the pacing is physical too."""
    spots = _spots()
    spawn = (layout.CHECKPOINTS[0][2], layout.CHECKPOINTS[0][3])
    for name, (entities, keys) in ENTITIES.items():
        if not keys:
            continue
        shut = set(keys[:-1])
        seen, cell_xz = _walk(shut, avoid_pit=False)(spawn)
        assert not all(_reaches(seen, cell_xz, *spots[e]) for e in entities), name


def test_the_sprouts_route_crosses_no_hazard():
    """Avoiding the toy pit by half a metre still reaches every target (and so the guided
    movement, which never crosses a hazard, reaches all four interactions)."""
    spots = _spots()
    spawn = (layout.CHECKPOINTS[0][2], layout.CHECKPOINTS[0][3])
    keys = {layout.K["counted"], layout.K["sorted"], layout.K["pattern"]}
    seen, cell_xz = _walk(keys, avoid_pit=True)(spawn)
    for entities, _keys in ENTITIES.values():
        for entity in entities:
            assert _reaches(seen, cell_xz, *spots[entity]), entity
    for cid, _label, x, z, _key in layout.CHECKPOINTS:
        assert _reaches(seen, cell_xz, x, z, 0.0, reach=1.0), cid


def test_the_secret_vault_and_every_floor_bow_are_reachable_without_the_optional_platforms():
    spots = _spots()
    spawn = (layout.CHECKPOINTS[0][2], layout.CHECKPOINTS[0][3])
    keys = {layout.K["counted"]}
    seen, cell_xz = _walk(keys, avoid_pit=True)(spawn)
    for entity in ("np2-ws-token", layout.bow_entity(11), layout.bow_entity(14)):
        x, z, _y = spots[entity]
        assert _reaches(seen, cell_xz, x, z, 0.0, reach=1.5), entity


# --- checkpoints and recovery ---


def test_every_checkpoint_is_on_open_floor_outside_every_platform_and_belt():
    for cid, _label, x, z, _key in layout.CHECKPOINTS:
        assert _platform_under(x, z) is None, cid
        for _bid, x0, x1, z0, z1, _d in layout.BELTS:
            assert not (x0 <= x <= x1 and z0 <= z <= z1), cid
    for cp in _caps()["gameplay.checkpoints"]["checkpoints"]:
        assert cp["position"]["y"] == 0.0


def test_the_toy_pit_returns_to_a_checkpoint_beside_it_and_never_before_it():
    caps = _caps()
    checkpoints = {c["id"]: c for c in caps["gameplay.checkpoints"]["checkpoints"]}
    [pit] = caps["gameplay.hazards"]["hazards"]
    assert pit["id"] == "np2-toy-pit" and pit["kind"] == "PIT"
    assert pit["checkpointId"] in checkpoints
    assert caps["gameplay.hazards"]["recovery"] == "NEAREST_POINT"
    points = caps["gameplay.hazards"]["recoveryPoints"]
    for point in points:
        assert point["afterCheckpointId"] in checkpoints
        assert not _inside(point["position"]["x"], point["position"]["z"], layout.PIT)
        assert point["position"]["y"] == 0.0
        assert _platform_under(point["position"]["x"], point["position"]["z"]) is None
    # After the first checkpoint a child may be returned to either lip; after any later one,
    # every candidate is on the far (north) side, so a recovery never puts them before the pit.
    for point in points:
        before = point["position"]["z"] > layout.PIT["maxZ"]
        if point["afterCheckpointId"] != "np2-cp-doors":
            assert not before, point["id"]
    later = {cid for cid in checkpoints if cid != "np2-cp-doors"}
    assert later <= {p["afterCheckpointId"] for p in points}
    # The recovery point is never on a belt platform's path.
    movers = [p for p in layout.platforms() if "motion" in p]
    for point in points:
        px, pz = point["position"]["x"], point["position"]["z"]
        for m in movers:
            half = m["size"]["width"] / 2
            z_end = m["position"]["z"] + m["motion"]["path"][-1]["z"]
            lo, hi = sorted((m["position"]["z"], z_end))
            assert not (
                abs(px - m["position"]["x"]) <= half
                and lo - m["size"]["depth"] / 2 <= pz <= hi + m["size"]["depth"] / 2
            ), (point["id"], m["id"])


def test_a_fall_from_the_rafters_lands_on_the_loft_deck_not_a_hazard():
    platforms = _platforms()
    for index in range(1, 5):
        beam = platforms[f"np2-ws-rafter-{index}"]
        assert any(
            _over(beam["position"]["x"], beam["position"]["z"], platforms[f"np2-ws-loft-{h}"])
            for h in "we"
        )
        assert beam["position"]["y"] > layout.LOFT_TOP


def test_the_relaxed_setting_switches_the_pit_off():
    relaxed = layout.platforming_by_setting()["RELAXED"]
    assert relaxed["hazards"] == {"np2-toy-pit": {"enabled": False}}
    for hazard in _caps()["gameplay.hazards"]["hazards"]:
        assert hazard["id"] in relaxed["hazards"]


# --- gates, rails and drawn colliders ---


def test_gates_are_solid_open_only_on_their_learning_key_and_drawn_until_then():
    colliders = {c["id"]: c for c in layout.colliders()}
    openings = {o["colliderId"]: o["whenChangeKey"] for o in layout.effects()["openings"]}
    stand_ins = {s["entityId"]: s for s in layout.effects()["standIns"]}
    keys = {layout.K["counted"], layout.K["sorted"], layout.K["pattern"]}
    for gate_id, *_rect, key in layout.GATES:
        assert not colliders[gate_id].get("jumpable"), gate_id
        assert openings[gate_id] == key and key in keys
        assert stand_ins[f"{gate_id}-model"]["hiddenWhenChangeKey"] == key
    for rail_id, *_rect in layout.RAILS:
        assert rail_id not in openings
        assert "hiddenWhenChangeKey" not in stand_ins[f"{rail_id}-model"]


def test_every_collider_is_drawn_as_a_box_stand_in_never_a_stretched_rock():
    """A plain collider is an invisible wall (the Creek's #190 and #191)."""
    placements = {p["entity_id"]: p for p in layout.placements()}
    stand_ins = {s["entityId"]: s for s in layout.effects()["standIns"]}
    for collider in layout.colliders():
        model = placements[f"{collider['id']}-model"]
        assert model["kind"] == "SCENERY"
        assert stand_ins[model["entity_id"]]["shape"] == "BOX"
        cx = (collider["minX"] + collider["maxX"]) / 2
        cz = (collider["minZ"] + collider["maxZ"]) / 2
        assert (model["x"], model["z"]) == (round(cx, 3), round(cz, 3))
        assert abs(model["size"][0] - (collider["maxX"] - collider["minX"])) < 0.01
        assert abs(model["size"][2] - (collider["maxZ"] - collider["minZ"])) < 0.01


def test_the_gates_seal_each_ramp_foot_and_the_rails_seal_its_sides():
    ramp1_foot = layout.RAMP1["start_z"]
    _gid, x0, x1, z0, z1, _key = layout.GATE2
    assert (x0, x1) == (layout.RAMP1["x0"], 21.1) and z0 == ramp1_foot
    rails = {r[0]: r for r in layout.RAILS}
    assert rails["np2-ws-rail-1w"][2] == layout.RAMP1["x0"]
    assert rails["np2-ws-rail-1e"][1] == 21.1
    _gid, x0, x1, z0, z1, _key = layout.GATE3
    assert x1 == layout.RAMP2["start_x"] and (z0, z1) == (layout.RAMP2["z0"], layout.RAMP2["z1"])
    assert rails["np2-ws-rail-2n"][4] == layout.RAMP2["z0"]
    assert rails["np2-ws-rail-2s"][3] == layout.RAMP2["z1"]


def test_every_jump_challenge_that_progress_needs_has_a_walking_route():
    for challenge in layout.jump_challenges():
        kinds = {route["kind"] for route in challenge["routes"]}
        if not challenge["optional"]:
            assert "ACCESSIBLE" in kinds, challenge["challengeId"]


# --- targets, marks and pickups ---


def test_each_answer_target_has_its_own_alias_and_its_own_mark():
    targets = _caps()["gameplay.targets"]["targets"]
    aliases = [t["entityId"] for t in targets]
    assert len(set(aliases)) == len(aliases)
    for t in targets:
        assert t["via"] == ["LAND"]
        assert t["platformId"] in _platforms()
        assert t["platformId"] in layout.REQUIRED_PLATFORMS
    marks = layout.answer_marks()
    all_marks = [m for ms in marks.values() for m in ms]
    assert len(set(all_marks)) == len(all_marks) == 14  # 3 + 3 + 4 + 4, none shared
    placements = {p["entity_id"]: p for p in layout.placements()}
    for entity, ms in marks.items():
        assert placements[entity]["kind"] != "SCENERY"
        for mark in ms:
            assert placements[mark]["kind"] == "SCENERY"
    assert layout.scene()["answerMarks"] == marks


def test_no_alias_is_reused_across_stages():
    rows = content.puzzle_rows()
    seen: dict[str, str] = {}
    for pid, _kind, entities, _body in rows:
        for entity in entities:
            assert entity not in seen, (entity, seen.get(entity), pid)
            seen[entity] = pid


def test_every_band_uses_only_entities_its_puzzle_places():
    for _pid, _kind, entities, body in content.puzzle_rows():
        for band in body["ageBands"].values():
            used = set((band.get("optionEntities") or band["itemEntities"]).values())
            assert used <= set(entities)


def test_twenty_gift_bows_are_doubloon_pickups_with_their_own_keys_and_no_reward():
    placements = layout.placements()
    bows = [p for p in placements if p["entity_id"].startswith("np2-ws-bow-")]
    assert len(bows) == layout.BOW_COUNT == len(layout.BOW_SPOTS) == 20
    keys = [p["pickup_change_key"] for p in bows]
    assert len(set(keys)) == 20 and all(k.startswith("NP2_WORKSHOP_BOW_") for k in keys)
    for p in bows:
        assert p["kind"] == "COLLECTIBLE" and p["pickup_category"] == "DOUBLOON"
        assert "pickup_rule_id" not in p
    # Six in the first section, four over the pit, four in the vault, six on the rafters.
    zones = [p["z"] for p in bows]
    assert sum(1 for z in zones if z > 10) == 6
    assert sum(1 for p in bows if p["elevation"] > layout.LOFT_TOP) == 6


def test_the_toy_token_is_a_standard_pickup_with_its_own_rule():
    [token] = [p for p in layout.placements() if p["entity_id"] == "np2-ws-token"]
    assert token["pickup_change_key"] == layout.K["token"]
    assert token["pickup_rule_id"] == content.VAULT_REWARD_RULE_ID
    assert "pickup_category" not in token


def test_the_vault_bows_and_token_are_under_the_gallery_deck_and_reachable_on_the_floor():
    in_vault = [
        p
        for p in layout.placements()
        if p["entity_id"].startswith("np2-ws-bow-") or p["entity_id"] == "np2-ws-token"
        if _inside(p["x"], p["z"], layout.VAULT)
    ]
    assert len(in_vault) == 5
    for p in in_vault:
        assert p["elevation"] < 1.0
        assert layout.GALLERY_SOUTH > p["z"] > layout.GALLERY_NORTH


# --- the settings table ---


def test_the_settings_change_only_motor_parameters_never_learning():
    by_setting = layout.platforming_by_setting()
    assert set(by_setting) == {"RELAXED", "STANDARD", "CHALLENGE"}
    allowed = {"commitDwellSeconds", "jump", "platformSpeedScale", "hazards"}
    for setting, variant in by_setting.items():
        assert set(variant) <= allowed, setting
    assert [by_setting[s]["commitDwellSeconds"] for s in ("RELAXED", "STANDARD", "CHALLENGE")] == [
        0.8,
        0.5,
        0.4,
    ]
    assert by_setting["RELAXED"]["jump"] == {"coyoteTimeMs": 180, "jumpBufferMs": 200}
    assert by_setting["STANDARD"]["jump"] == {"coyoteTimeMs": 120, "jumpBufferMs": 150}
    assert by_setting["CHALLENGE"]["jump"] == {"coyoteTimeMs": 100, "jumpBufferMs": 120}
    moving = 1.1
    for setting, speed in (("RELAXED", 0.8), ("CHALLENGE", 1.4)):
        scale = by_setting[setting]["platformSpeedScale"]
        assert 0.5 <= scale <= 1.5 and abs(moving * scale - speed) < 0.01
    assert layout.scene()["platformingBySetting"] == by_setting


# --- copy and the snapshot ---


def test_copy_is_short_readable_aloud_and_has_no_em_dash():
    texts = [z["enterMessage"] for z in layout.zones()]
    texts += [layout.RECOVERY_LEAD, layout.CHEST["clue"], *layout.scene()["copy"].values()]
    for text in texts:
        assert "—" not in text and len(text) <= 200


def test_ids_are_valid_slugs_and_unique():
    ids = [p["entity_id"] for p in layout.placements()]
    assert len(set(ids)) == len(ids)
    for entity in ids:
        assert re.fullmatch(r"[a-z0-9][a-z0-9-]*", entity) and len(entity) <= 80


def test_every_drawn_stand_in_names_a_placed_entity():
    entities = {p["entity_id"] for p in layout.placements()}
    for stand_in in layout.effects()["standIns"]:
        assert stand_in["entityId"] in entities


def test_the_belts_never_push_toward_the_toy_pit():
    for _bid, x0, x1, z0, z1, direction in layout.BELTS:
        # Swept along its push direction, a belt must miss the pit by the engine's margin.
        dx = direction[0]
        sweep = (x0 - 1.5, x1 + 1.5) if dx else (x0, x1)
        overlap_x = sweep[0] <= layout.PIT["maxX"] + 0.25 and sweep[1] >= layout.PIT["minX"] - 0.25
        overlap_z = z0 <= layout.PIT["maxZ"] + 0.25 and z1 >= layout.PIT["minZ"] - 0.25
        assert not (overlap_x and overlap_z), _bid


def test_the_frontend_snapshot_is_the_seed():
    assert json.loads(seed.SNAPSHOT_PATH.read_text()) == json.loads(
        json.dumps(seed.snapshot(), sort_keys=True)
    )


# --- the toy shelf the counter asks about ---


def test_the_toy_shelf_holds_the_counted_groups_in_view_and_spaced_to_count():
    placements = {p["entity_id"]: p for p in layout.placements()}
    shelf = placements["np2-ws-toy-shelf"]
    stand_ins = {s["entityId"]: s for s in layout.effects()["standIns"]}
    assert shelf["kind"] == "SCENERY" and stand_ins["np2-ws-toy-shelf"]["shape"] == "BOX"
    counts = {kind: count for kind, count, _x in layout.DISPLAY_GROUPS}
    assert counts == {"drum": 2, "train": 3, "bear": 4, "ball": 5}
    toys = layout.display_toys()
    assert len(toys) == 14
    shapes = {kind: stand_ins[f"np2-ws-shelf-{kind}-1"] for kind in counts}
    assert len({(s["shape"], s["color"]) for s in shapes.values()}) == 4  # shape and colour differ
    xs = {kind: sorted(x for _e, k, x in toys if k == kind) for kind in counts}
    for kind, row in xs.items():
        assert len(row) == counts[kind]
        for a, b in zip(row, row[1:], strict=False):
            assert abs(b - a - layout.DISPLAY_SPACING) < 1e-6  # no toy hides another
    groups = [row for _kind, row in sorted(xs.items(), key=lambda kv: kv[1][0])]
    for a, b in zip(groups, groups[1:], strict=False):
        assert b[0] - a[-1] >= 2 * layout.DISPLAY_SPACING  # the groups are visibly apart
    for entity, _kind, x in toys:
        toy = placements[entity]
        assert toy["kind"] == "SCENERY" and toy["elevation"] == layout.DISPLAY_SHELF["height"]
        assert layout.DISPLAY_SHELF["minX"] <= x - 0.3 and x + 0.3 <= layout.DISPLAY_SHELF["maxX"]
        assert toy["z"] == layout.DISPLAY_Z and toy["label"].startswith("Toy ")
    # Seen from the counter pads: the shelf is in front of the shutter, behind every pad, and no
    # prop stands between the pads and the shelf.
    pad_edge = layout.COUNTER_Z - 1.2
    assert layout.DISPLAY_Z + layout.DISPLAY_SHELF["depth"] / 2 < pad_edge
    assert layout.DISPLAY_Z - layout.DISPLAY_SHELF["depth"] / 2 > layout.SHUTTER[4]
    for p in placements.values():
        if p["entity_id"].startswith("np2-ws-shelf-") or p["entity_id"] == "np2-ws-toy-shelf":
            continue
        between = (
            layout.DISPLAY_SHELF["minX"] <= p["x"] <= layout.DISPLAY_SHELF["maxX"]
            and layout.DISPLAY_Z < p["z"] < pad_edge
            and p["elevation"] < 3
        )
        assert not between, p["entity_id"]
