"""Lava River Crossing's layout (FP2-02, #180): safe, valid, and walkable with no jump.

No database: the layout is code (ADR-033, LAI-0805). The snapshot the Vitest region test loads is
kept equal to the seed here. The walkability test is the one the dependency matrix asks for
(FP2-O4): every learning target is reachable on foot, in the order the gates open, and the
accessible route crosses no glow-flow.
"""

import json
from collections import deque

import pytest

from apps.regions import fp2_lava_river_content as content
from apps.regions import fp2_lava_river_layout as layout
from apps.regions import fp2_lava_river_seed as seed
from apps.regions.platforming import LIMITS

STEP_UP = 0.25  # what the controller steps up (and down) without a jump
CELL = 0.25


def _capabilities():
    return {c["id"]: c["config"] for c in layout.engine_bridge()["capabilities"]}


def _inside(x, z, area, margin=0.0):
    return (
        area["minX"] - margin <= x <= area["maxX"] + margin
        and area["minZ"] - margin <= z <= area["maxZ"] + margin
    )


def test_the_course_passes_the_server_layout_and_bridge_checks():
    assert seed.course_problems() == []


def test_platforms_fit_the_area_budget_and_the_engine_limits():
    platforms = layout.platforms()
    assert len(platforms) <= LIMITS["max_platforms"]
    ids = [p["id"] for p in platforms]
    assert len(set(ids)) == len(ids)
    for p in platforms:
        assert p["size"]["width"] >= LIMITS["min_top"] and p["size"]["depth"] >= LIMITS["min_top"]
        assert abs(p["position"]["x"]) < layout.BOUNDS["halfExtentX"]
        assert abs(p["position"]["z"]) < layout.BOUNDS["halfExtentZ"]


def test_only_static_platforms_are_on_the_required_route():
    specs = _capabilities()["gameplay.platforms"]["platforms"]
    for spec in specs:
        if spec["route"] == "REQUIRED":
            assert "moving" not in spec and "appearSignalId" not in spec, spec["id"]
    assert {s["id"] for s in specs if s["route"] == "REQUIRED"} == layout.REQUIRED_PLATFORMS


def test_rafts_are_optional_and_no_checkpoint_or_recovery_post_is_on_one():
    specs = {s["id"]: s for s in _capabilities()["gameplay.platforms"]["platforms"]}
    for rid in ("fp2-raft-1", "fp2-raft-2", "fp2-steam-lift"):
        assert specs[rid]["route"] == "OPTIONAL" and "moving" in specs[rid]
    for _cid, _label, x, z, _key in layout.CHECKPOINTS:
        assert _over_platform(x, z) is None
    for _pid, _after, _label, x, z in layout.RECOVERY_POSTS:
        assert _over_platform(x, z) is None


def _over_platform(x, z):
    for p in layout.platforms():
        if (
            abs(x - p["position"]["x"]) <= p["size"]["width"] / 2
            and abs(z - p["position"]["z"]) <= p["size"]["depth"] / 2
        ):
            return p
    return None


# --- hazards, checkpoints and recovery ---


def test_every_hazard_is_kind_glow_flow_and_clear_of_the_walkway():
    hazards = _capabilities()["gameplay.hazards"]["hazards"]
    assert {h["id"] for h in hazards} == {hid for hid, _a, _c in layout.HAZARDS}
    for hazard in hazards:
        assert hazard["kind"] == "LAVA" and hazard["messageKey"] == "hazard.lava.tooHot"
        assert hazard["rect"]["maxX"] <= layout.WALK_X[0] - 2.0  # 2 m of dry ground at least


def test_every_checkpoint_is_on_open_ground_clear_of_every_hazard_and_wall():
    solids = layout._all_solids()
    for cid, _label, x, z, _key in layout.CHECKPOINTS:
        assert _over_platform(x, z) is None, cid
        for _hid, area, _cp in layout.HAZARDS:
            assert not _inside(x, z, area, margin=layout.CHECKPOINT_REACH), cid
        for _sid, x0, x1, z0, z1 in solids:
            assert not _inside(x, z, {"minX": x0, "maxX": x1, "minZ": z0, "maxZ": z1}), cid
    for cp in _capabilities()["gameplay.checkpoints"]["checkpoints"]:
        assert cp["position"]["y"] == 0.0


def test_a_recovery_never_puts_the_child_back_before_the_channel():
    """A checkpoint stands just past each channel, after the one the channel names (lesson 2)."""
    order = [cid for cid, *_rest in layout.CHECKPOINTS]
    z_of = {cid: z for cid, _l, _x, z, _k in layout.CHECKPOINTS}
    for hid, area, named in layout.HAZARDS:
        assert named in order
        assert z_of[named] > area["maxZ"], hid  # the named checkpoint is before (south of) it
        past = [cid for cid in order[order.index(named) + 1 :] if z_of[cid] < area["minZ"]]
        assert past, f"no checkpoint past {hid}"
    # Resume follows authored order: z never increases along the list (the course runs north).
    zs = [z_of[cid] for cid in order]
    assert zs == sorted(zs, reverse=True)


def test_the_checkpoints_open_in_the_order_of_the_gates():
    keys = [layout.K.get(k) for *_rest, k in layout.CHECKPOINTS if k]
    assert keys == [layout.K[k] for k in ("slab", "slab", "steam", "samples")]
    resumable = {
        cp["id"]: cp.get("requiresSignalId")
        for cp in _capabilities()["gameplay.checkpoints"]["checkpoints"]
    }
    assert resumable["fp2-cp-start"] is None and resumable["fp2-cp-bank"] is None
    assert resumable["fp2-cp-north"] == f"world:{layout.K['steam']}"


def test_one_checkpoint_is_before_the_optional_vent_ledge():
    ledge = next(p for p in layout.platforms() if p["id"] == "fp2-vent-ledge")
    x, z = next((x, z) for cid, _l, x, z, _k in layout.CHECKPOINTS if cid == "fp2-cp-ledge")
    assert x > ledge["position"]["x"] - ledge["size"]["width"] / 2 - 6
    assert z > ledge["position"]["z"]  # south of the ledge, on the ground


def test_recovery_posts_are_ground_posts_after_a_real_checkpoint():
    config = _capabilities()["gameplay.hazards"]
    assert config["recovery"] == "NEAREST_POINT"
    checkpoints = {cid for cid, *_r in layout.CHECKPOINTS}
    for post in config["recoveryPoints"]:
        assert post["afterCheckpointId"] in checkpoints
        assert post["position"]["y"] == 0.0 and post["label"]
    by_cp = {}
    for post in config["recoveryPoints"]:
        by_cp.setdefault(post["afterCheckpointId"], []).append(post["position"]["z"])
    for hid, area, named in layout.HAZARDS:
        zs = by_cp[named]  # one bank post each side of the channel
        assert any(z > area["maxZ"] for z in zs) and any(z < area["minZ"] for z in zs), hid


def test_there_are_no_timers_lives_or_rolling_rocks_on_main_yet():
    assert layout.ROLLER_LANES == []
    ids = set(_capabilities())
    assert "gameplay.rollers" not in ids and "gameplay.hazards" in ids
    hazards = _capabilities()["gameplay.hazards"]
    assert "telegraphed" not in hazards  # nothing harmful runs under Relaxed


def test_steam_is_an_updraft_that_never_pushes_toward_glow_flow():
    volumes = _capabilities()["environment.volumes"]
    for force in volumes["forces"]:
        assert force["kind"] == "UPDRAFT" and force["neverPushIntoHazard"] is True
        assert force["direction"] == {"x": 0.0, "y": 1.0, "z": 0.0}
        assert force["strength"] <= 20
    assert volumes["hazardRects"] == [dict(a) for _h, a, _c in layout.HAZARDS]


# --- solids, stand-ins and gates ---


def test_gates_are_solid_and_open_only_on_their_learning_key():
    colliders = {c["id"]: c for c in layout.colliders()}
    openings = {o["colliderId"]: o["whenChangeKey"] for o in layout.effects()["openings"]}
    for gate_id, _z0, _z1, key in layout.GATES:
        assert not colliders[gate_id].get("jumpable"), gate_id
        assert openings[gate_id] == layout.K[key]
    other = {layout.WALKWAY_WALL[0], *(w[0] for w in layout.TUBE_WALLS)}
    assert other.isdisjoint(openings)


def test_every_collider_has_a_visible_box_stand_in():
    """Plain scene colliders are invisible; the Creek needed two reworks for that (#190, #191)."""
    placements = {p["entity_id"]: p for p in layout.placements()}
    stand_ins = {s["entityId"]: s for s in layout.effects()["standIns"]}
    for collider in layout.colliders():
        model = f"{collider['id']}-model"
        assert model in placements, collider["id"]
        assert stand_ins[model]["shape"] == "BOX", collider["id"]
        p = placements[model]
        assert p["kind"] == "SCENERY"
        width = collider["maxX"] - collider["minX"]
        assert p["size"][0] == pytest.approx(width)
        assert p["x"] == pytest.approx((collider["minX"] + collider["maxX"]) / 2)
    for gate_id, _z0, _z1, key in layout.GATES:  # a gate's stand-in goes when the gate opens
        assert stand_ins[f"{gate_id}-model"]["hiddenWhenChangeKey"] == layout.K[key]


def test_every_drawn_stand_in_names_a_placed_entity():
    entities = {p["entity_id"] for p in layout.placements()}
    for stand_in in layout.effects()["standIns"]:
        assert stand_in["entityId"] in entities
    assert {p["asset"] for p in layout.placements()} <= set(layout.ASSET_DEFS)


# --- learning targets and answer marks ---


def test_every_target_lands_on_its_own_platform_and_alias_by_landing_only():
    targets = _capabilities()["gameplay.targets"]["targets"]
    platforms = {p["id"] for p in layout.platforms()}
    assert len(targets) == 11
    assert len({t["entityId"] for t in targets}) == 11
    assert len({t["platformId"] for t in targets}) == 11
    for target in targets:
        assert target["via"] == ["LAND"]
        assert target["platformId"] in platforms


def test_aliases_are_never_reused_across_stages_and_marks_are_distinct():
    """A correct pad was once read as a repeat (f96439ca): one alias, one mark each."""
    rows = content.puzzle_rows()
    seen: dict[str, str] = {}
    for pid, _kind, _entities, body in rows:
        for band in body["ageBands"].values():
            for entity in (band.get("optionEntities") or band.get("itemEntities") or {}).values():
                assert seen.setdefault(entity, pid) == pid, entity
    marks = layout.answer_marks()
    flat = [m for ms in marks.values() for m in ms]
    assert len(flat) == len(set(flat)) == len(marks) == 11
    placements = {p["entity_id"]: p for p in layout.placements()}
    for entity, ms in marks.items():
        assert entity in placements
        for mark in ms:
            assert placements[mark]["kind"] == "SCENERY"
    assert layout.scene()["answerMarks"] == marks


def test_the_aliases_are_the_answers_every_band_uses():
    aliases = {t["entityId"] for t in _capabilities()["gameplay.targets"]["targets"]}
    for pid, kind, _entities, body in content.puzzle_rows():
        if kind == "VALVE_SEQUENCE":
            continue
        for band in body["ageBands"].values():
            used = (band.get("optionEntities") or band.get("itemEntities")).values()
            assert set(used) <= aliases, pid


def test_ember_samples_are_twenty_doubloon_pickups_that_grant_nothing():
    samples = [p for p in layout.placements() if p["asset"] == "fp2-ember-sample"]
    assert len(samples) == 20
    assert {p["pickup_category"] for p in samples} == {"DOUBLOON"}
    assert len({p["pickup_key"] for p in samples}) == 20
    assert all("pickup_rule" not in p for p in samples)
    assert all(p["pickup_key"].startswith("FP2_RIVER_SAMPLE_") for p in samples)
    geode = next(p for p in layout.placements() if p["asset"] == "fp2-geode")
    assert geode["pickup_rule"] == content.GEODE_RULE_ID and "pickup_category" not in geode


# --- walkability: the accessible route ---


def _surface_grid(keys_open: frozenset[str], *, moving_and_signal: bool):
    """Height of the walkable surface per cell, or None where a wall blocks.

    `moving_and_signal=False` is the accessible route: only static platforms, so a raft, a lift or
    a bridge that appears on a signal is never relied on.
    """
    half_x, half_z = layout.BOUNDS["halfExtentX"], layout.BOUNDS["halfExtentZ"]
    nx, nz = int(2 * half_x / CELL), int(2 * half_z / CELL)
    tops = [[0.0] * nz for _ in range(nx)]
    platforms = []
    for p in layout.platforms():
        signal = p.get("activation", {}).get("source", "")
        if "motion" in p:
            continue
        if signal and not moving_and_signal:
            continue
        platforms.append(p)

    def cell(x, z):
        return int((x + half_x) / CELL), int((z + half_z) / CELL)

    for p in platforms:
        x0, x1 = (
            p["position"]["x"] - p["size"]["width"] / 2,
            p["position"]["x"] + p["size"]["width"] / 2,
        )
        z0, z1 = (
            p["position"]["z"] - p["size"]["depth"] / 2,
            p["position"]["z"] + p["size"]["depth"] / 2,
        )
        top = p["position"]["y"] + p["size"]["height"]
        (i0, j0), (i1, j1) = cell(x0 + 1e-6, z0 + 1e-6), cell(x1 - 1e-6, z1 - 1e-6)
        for i in range(max(i0, 0), min(i1, nx - 1) + 1):
            for j in range(max(j0, 0), min(j1, nz - 1) + 1):
                tops[i][j] = max(tops[i][j], top)
    blocked = [[False] * nz for _ in range(nx)]
    for c in layout.colliders():
        gate_key = next((layout.K[k] for gid, _a, _b, k in layout.GATES if gid == c["id"]), None)
        if gate_key in keys_open:
            continue
        (i0, j0), (i1, j1) = (
            cell(c["minX"] + 1e-6, c["minZ"] + 1e-6),
            cell(c["maxX"] - 1e-6, c["maxZ"] - 1e-6),
        )
        for i in range(max(i0, 0), min(i1, nx - 1) + 1):
            for j in range(max(j0, 0), min(j1, nz - 1) + 1):
                blocked[i][j] = True
    hazard = [[False] * nz for _ in range(nx)]
    for _hid, area, _cp in layout.HAZARDS:
        (i0, j0), (i1, j1) = (
            cell(area["minX"] + 1e-6, area["minZ"] + 1e-6),
            cell(area["maxX"] - 1e-6, area["maxZ"] - 1e-6),
        )
        for i in range(max(i0, 0), min(i1, nx - 1) + 1):
            for j in range(max(j0, 0), min(j1, nz - 1) + 1):
                hazard[i][j] = tops[i][j] <= layout.LAVA_BELOW_Y
    return tops, blocked, hazard, cell


def _reach(keys_open: frozenset[str], *, moving_and_signal=False):
    tops, blocked, hazard, cell = _surface_grid(keys_open, moving_and_signal=moving_and_signal)
    nx, nz = len(tops), len(tops[0])
    start = cell(0.0, 28.0)
    seen = {start}
    queue = deque([start])
    while queue:
        i, j = queue.popleft()
        for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            a, b = i + di, j + dj
            if not (0 <= a < nx and 0 <= b < nz) or (a, b) in seen:
                continue
            if blocked[a][b] or hazard[a][b]:
                continue  # a wall, or glow-flow: the accessible route never enters it
            if abs(tops[a][b] - tops[i][j]) > STEP_UP + 1e-9:
                continue  # needs a jump (or is a drop)
            seen.add((a, b))
            queue.append((a, b))
    return seen, tops, cell


def _can_stand_at(seen, tops, cell, x, z, elevation, radius=1.6):
    i0, j0 = cell(x, z)
    r = int(radius / CELL)
    for i in range(i0 - r, i0 + r + 1):
        for j in range(j0 - r, j0 + r + 1):
            if (i, j) in seen and abs(tops[i][j] - elevation) <= STEP_UP + 1e-9:
                return True
    return False


# Which gate keys are open when a stage's targets must be reachable (the route is the order).
STAGES = [
    (frozenset(), ["fp2-slab-a", "fp2-slab-b", "fp2-slab-c"]),
    (
        frozenset({"FP2_RIVER_SLAB_PLACED"}),
        ["fp2-wheel-a", "fp2-wheel-b", "fp2-wheel-c", "fp2-open-lever"],
    ),
    (
        frozenset({"FP2_RIVER_SLAB_PLACED", "FP2_RIVER_STEAM_ROUTED"}),
        ["fp2-sample-a", "fp2-sample-b", "fp2-sample-c"],
    ),
    (
        frozenset({"FP2_RIVER_SLAB_PLACED", "FP2_RIVER_STEAM_ROUTED", "FP2_RIVER_FOOTBRIDGE_OPEN"}),
        [f"fp2-post-{n}" for n in "abcde"] + ["fp2-river-chest"],
    ),
]  # fmt: skip


def test_every_required_target_is_reachable_without_a_jump_or_a_hazard_in_gate_order():
    placements = {p["entity_id"]: p for p in layout.placements()}
    placements["fp2-river-chest"] = {
        "x": layout.CHEST["x"],
        "z": layout.CHEST["z"],
        "elevation": 0.0,
    }
    for keys_open, entities in STAGES:
        seen, tops, cell = _reach(keys_open)
        for entity in entities:
            p = placements[entity]
            assert _can_stand_at(seen, tops, cell, p["x"], p["z"], p["elevation"]), (
                entity,
                sorted(keys_open),
            )


def test_a_closed_gate_holds_the_child_until_its_key():
    seen, tops, cell = _reach(frozenset())
    # With nothing open, nothing north of the first gate (z 7) is reachable.
    i, j = cell(20.0, 6.0)
    assert (i, j) not in seen
    placements = {p["entity_id"]: p for p in layout.placements()}
    p = placements["fp2-wheel-a"]
    assert not _can_stand_at(seen, tops, cell, p["x"], p["z"], p["elevation"])


def test_the_accessible_route_enters_no_glow_flow_and_the_whole_course_is_dry():
    keys = frozenset(layout.K.values())
    seen, tops, cell = _reach(keys)
    for _hid, area, _cp in layout.HAZARDS:
        for x, z in (
            (area["minX"] + 0.3, area["minZ"] + 0.3),
            ((area["minX"] + area["maxX"]) / 2, (area["minZ"] + area["maxZ"]) / 2),
            (area["maxX"] - 0.3, area["maxZ"] - 0.3),
        ):
            assert cell(x, z) not in seen
    # The walkway reaches the north bank end to end.
    assert _can_stand_at(seen, tops, cell, 20.0, -30.8, 0.0, radius=0.5)


def test_the_stairs_climb_and_descend_in_fifth_metre_steps_to_the_terrace():
    platforms = {p["id"]: p for p in layout.platforms()}
    up = [platforms[f"fp2-stairs-up-{n}"]["size"]["height"] for n in range(1, 6)]
    down = [platforms[f"fp2-stairs-down-{n}"]["size"]["height"] for n in range(1, 6)]
    assert up == [0.2, 0.4, 0.6, 0.8, 1.0] and down == [1.0, 0.8, 0.6, 0.4, 0.2]
    assert platforms["fp2-terrace"]["size"]["height"] == 1.2
    west = [platforms[f"fp2-ledge-step-{n}"]["size"]["height"] for n in range(1, 6)]
    assert west == [1.4, 1.6, 1.8, 2.0, 2.2]
    assert platforms["fp2-vent-ledge"]["size"]["height"] == 2.4


def test_every_jump_challenge_that_progress_needs_has_a_walking_route():
    for challenge in layout.jump_challenges():
        kinds = {route["kind"] for route in challenge["routes"]}
        if not challenge["optional"]:
            assert "ACCESSIBLE" in kinds, challenge["challengeId"]


def test_stone_gaps_match_the_standard_setting():
    stones = sorted(
        (p for p in layout.platforms() if p["id"].startswith("fp2-cool-stone-")),
        key=lambda p: -p["position"]["x"],
    )
    for left, right in zip(stones, stones[1:], strict=False):
        gap = left["position"]["x"] - left["size"]["width"] / 2
        gap -= right["position"]["x"] + right["size"]["width"] / 2
        assert gap == pytest.approx(1.4)


# --- settings, copy and the snapshot ---


def test_settings_change_motor_parameters_only():
    settings = layout.scene()["platformingBySetting"]
    assert set(settings) == {"RELAXED", "STANDARD", "CHALLENGE"}
    allowed = {"commitDwellSeconds", "platformSpeedScale"}
    for variant in settings.values():
        assert set(variant) <= allowed
    assert settings["RELAXED"]["commitDwellSeconds"] > settings["CHALLENGE"]["commitDwellSeconds"]
    assert settings["STANDARD"] == {"commitDwellSeconds": 0.5, "platformSpeedScale": 1.0}


def test_copy_is_short_readable_aloud_and_has_no_em_dash():
    texts = [z["enterMessage"] for z in layout.zones()]
    texts += [layout.RECOVERY_LEAD, layout.CHEST["clue"], *layout.scene()["copy"].values()]
    for text in texts:
        assert "—" not in text and len(text) <= 200


def test_the_scene_keeps_the_shipped_firepeak_untouched():
    scene = layout.scene()
    assert scene["fp2LavaRiverVersion"] == layout.RIVER_VERSION
    assert layout.REGION_ID == "fp2-lava-river" and layout.PLACE_SLUG == "fp2-lava-river"
    blob = json.dumps(scene) + json.dumps(layout.placements())
    for forbidden in ("firepeak-heart", "firepeak-volcano", "FIREPEAK_HEART", "FIREPEAK_VOLCANO"):
        assert forbidden not in blob


def test_the_frontend_snapshot_is_the_seed():
    assert json.loads(seed.SNAPSHOT_PATH.read_text()) == json.loads(
        json.dumps(seed.snapshot(), sort_keys=True)
    )
