"""Lava River Crossing through the play API (FP2-02, #180): load_content, seed, publish, then the
four puzzles in order for the bands the Area offers; locks, wrong tries that cost nothing, the chest
opening by itself with Pumice Boots, the Fire Crystal and the badge (`GrantedRule`, once), Ember
Samples as exploration collectibles, practice replay, the seed's create-only upgrade, the Sprout
refusal (FP2-O4 is open), and the rule that the server alone writes every `FP2_*` key."""

import json

import pytest
from django.core.management import call_command
from django.test import override_settings

from apps.catalog.importer import import_content
from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression.models import WorldChange
from apps.regions import fp2_lava_river_content as content
from apps.regions import fp2_lava_river_layout as layout
from apps.regions import fp2_lava_river_seed as seed
from apps.regions.models import (
    AreaPuzzle,
    TreasureChest,
    WorldObjectPlacement,
    WorldRegion,
)

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REGION = seed.REGION_ID
BANDS = ("PATHFINDER", "EXPLORER")
BOOTS, CRYSTAL, BADGE = "fp2-pumice-boots", "fp2-fire-crystal", "fp2-badge-river-explorer"
REWARD_ITEMS = {BOOTS, CRYSTAL, BADGE}


def _seed_river():
    import_content()
    with override_settings(DEBUG=True):
        call_command("seed_fp2_lava_river", stdout=None)
        call_command("publish_fp2_lava_river", stdout=None)


@pytest.fixture(scope="module")
def river_content(module_content):
    """`_seed_river()` once for the module (lai/conftest.py, "Module content baseline")."""
    return module_content.seed("fp2-lava-river", _seed_river)


@pytest.fixture
def river(river_content, families):
    if not river_content.has("fp2-lava-river"):
        _seed_river()
    return families


def base(child):
    return f"/api/v1/children/{child.pk}/"


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def start(client, child):
    response = post(client, f"{base(child)}regions/{REGION}/session/")
    assert response.status_code in (200, 201), response.content
    return response.json()["sessionId"]


def solve(client, child, session, puzzle_id, submission):
    return post(
        client,
        f"{base(child)}sessions/{session}/puzzles/{puzzle_id}/solve/",
        {"submission": submission},
    )


def right(kind, params):
    if kind == "VALVE_SEQUENCE":
        from apps.regions.puzzles import solve_valves

        return {"sequence": solve_valves(params)}
    variant = params["variants"][0]
    if kind == "CHOOSE_ANSWER":
        return {"variantId": variant["id"], "choice": variant["answer"]}
    return {"variantId": variant["id"], "order": variant["answer"]}


def wrong(kind, params):
    if kind == "VALVE_SEQUENCE":
        return {"sequence": []}
    variant = params["variants"][0]
    if kind == "CHOOSE_ANSWER":
        other = next(o["id"] for o in variant["options"] if o["id"] != variant["answer"])
        return {"variantId": variant["id"], "choice": other}
    return {"variantId": variant["id"], "order": list(reversed(variant["answer"]))}


def owned(child) -> set[str]:
    return set(InventoryItem.objects.filter(child=child).values_list("item__item_id", flat=True))


def keys(child) -> set[str]:
    return set(WorldChange.objects.filter(child=child).values_list("change_key", flat=True))


def chest_state(client, child):
    body = client.get(f"{base(child)}regions/{REGION}/").json()
    return next(c for c in body["chests"] if c["entityId"] == layout.CHEST["entity_id"])


def as_band(child, band):
    child.age_band = band
    child.save()
    return child


def play_all(client, child, band):
    session = start(client, child)
    outcomes = []
    for puzzle_id, kind, _entities, body in content.puzzle_rows():
        outcomes.append(
            solve(client, child, session, puzzle_id, right(kind, body["ageBands"][band])).json()
        )
    return session, outcomes


# --- seed and publish ---


def test_seed_and_publish_create_the_area_its_puzzles_pickups_and_the_chest(river):
    region = WorldRegion.objects.get(region_id=REGION)
    assert region.location.slug == layout.PLACE_SLUG
    assert region.status == "PUBLISHED"
    assert region.age_bands == ["PATHFINDER", "EXPLORER"]  # not offered to Sprouts (FP2-O4)
    assert region.scene["fp2LavaRiverVersion"] == layout.RIVER_VERSION
    assert sorted(AreaPuzzle.objects.filter(region=region).values_list("puzzle_id", flat=True)) == (
        sorted(r[0] for r in content.puzzle_rows())
    )
    assert all(p.status == "PUBLISHED" for p in AreaPuzzle.objects.filter(region=region))
    chest = TreasureChest.objects.get(region=region)
    assert chest.world_change_key == layout.K["safe"]
    assert chest.required_world_change_key == layout.K["samples"]
    assert chest.reward_rule.rule_id == content.CHEST_REWARD_RULE_ID
    assert set(chest.reward_rule.items.values_list("item_id", flat=True)) == REWARD_ITEMS
    # The shipped Firepeak Places were not created or changed by this seed.
    assert (
        WorldRegion.objects.filter(region_id__in=["firepeak-heart", "firepeak-volcano"]).count()
        == 0
    )


def test_the_npcs_are_placed_with_tam_and_dr_sol_new_and_basalt_shipped(river):
    region = WorldRegion.objects.get(region_id=REGION)
    placed = {p.npc.npc_id for p in region.placements.filter(kind="NPC")}
    assert placed == {"tam-okafor", "dr-mira-sol", "professor-basalt"}


def test_ember_samples_are_doubloon_pickups_and_the_geode_grants_a_specimen(river):
    region = WorldRegion.objects.get(region_id=REGION)
    samples = WorldObjectPlacement.objects.filter(region=region, pickup_category="DOUBLOON")
    assert samples.count() == 20
    assert not samples.exclude(pickup_reward_rule=None).exists()
    geode = WorldObjectPlacement.objects.get(region=region, entity_id="fp2-river-geode")
    assert geode.pickup_category == "" and geode.pickup_reward_rule.rule_id == content.GEODE_RULE_ID


def test_the_seed_is_create_only_and_idempotent(river):
    with override_settings(DEBUG=True):
        assert seed.seed_fp2_lava_river() == []


def test_a_layout_upgrade_keeps_authored_copy_and_staff_tuning(river):
    region = WorldRegion.objects.get(region_id=REGION)
    scene = dict(region.scene)
    scene["fp2LavaRiverVersion"] = 0
    scene["copy"] = {**scene["copy"], "loading": "Staff words."}
    scene["platformTuning"] = {"fp2-raft-1": {"speed": 0.5}}
    scene["colliders"] = []
    region.scene = scene
    region.save()
    assert seed.upgrade_fp2_lava_river(region) is True
    region.refresh_from_db()
    assert region.scene["copy"]["loading"] == "Staff words."
    assert region.scene["platformTuning"] == {"fp2-raft-1": {"speed": 0.5}}
    assert region.scene["colliders"] == layout.colliders()
    assert region.scene["platformingBySetting"] == layout.PLATFORMING_BY_SETTING
    assert seed.upgrade_fp2_lava_river(region) is False


# --- play, for the bands the Area offers ---


@pytest.mark.parametrize("band", BANDS)
def test_all_four_puzzles_in_order_open_the_chest_with_the_reward(river, api, band):
    child = as_band(river.a1, band)
    client = api(river.a)
    session = start(client, child)
    rows = content.puzzle_rows()

    # The server keeps the story order: the valves wait for the slab, and so on.
    second = rows[1]
    locked = solve(client, child, session, second[0], right(second[1], second[3]["ageBands"][band]))
    assert locked.json()["error"]["code"] == "puzzle_locked"
    assert chest_state(client, child)["isOpen"] is False

    for puzzle_id, kind, _entities, body in rows:
        params = body["ageBands"][band]
        before = keys(child)
        miss = solve(client, child, session, puzzle_id, wrong(kind, params)).json()
        assert miss["correct"] is False and miss["solvedNow"] is False
        assert keys(child) == before  # a wrong try opens nothing and costs nothing
        outcome = solve(client, child, session, puzzle_id, right(kind, params)).json()
        assert outcome["correct"] and outcome["solvedNow"], (puzzle_id, outcome)

    assert set(layout.K.values()) <= keys(child)
    assert REWARD_ITEMS <= owned(child)
    assert chest_state(client, child)["isOpen"] is True


def test_the_chest_stays_locked_by_the_puzzle_until_the_last_one_is_solved(river, api):
    child = as_band(river.a1, "PATHFINDER")
    client = api(river.a)
    session = start(client, child)
    for puzzle_id, kind, _e, body in content.puzzle_rows()[:3]:
        solve(client, child, session, puzzle_id, right(kind, body["ageBands"]["PATHFINDER"]))
    state = chest_state(client, child)
    assert state["isOpen"] is False and state["lockReason"] == "PUZZLE"
    assert not REWARD_ITEMS & owned(child)


def test_the_reward_is_granted_once_through_granted_rule_and_replay_grants_nothing(river, api):
    child = as_band(river.a1, "EXPLORER")
    client = api(river.a)
    session, outcomes = play_all(client, child, "EXPLORER")
    assert outcomes[-1]["solvedNow"] is True
    assert {i["itemId"] for i in outcomes[-1]["newItems"]} == REWARD_ITEMS
    assert (
        GrantedRule.objects.filter(child=child, rule__rule_id=content.CHEST_REWARD_RULE_ID).count()
        == 1
    )
    changes = WorldChange.objects.filter(child=child).count()
    grants = GrantedRule.objects.filter(child=child).count()
    items = InventoryItem.objects.filter(child=child).count()
    for puzzle_id, kind, _e, body in content.puzzle_rows():
        params = body["ageBands"]["EXPLORER"]
        again = solve(client, child, session, puzzle_id, right(kind, params)).json()
        assert again["newItems"] == [] and again["solvedNow"] is False
        if kind == "VALVE_SEQUENCE":  # not a practice kind: already solved, nothing recorded
            assert again["alreadySolved"] is True
            continue
        assert again["practice"] is True
        miss = solve(client, child, session, puzzle_id, wrong(kind, params)).json()
        assert miss["practice"] is True and miss["correct"] is False
    # A second visit grants nothing twice either.
    session = start(client, child)
    last = content.puzzle_rows()[-1]
    again = solve(client, child, session, last[0], right(last[1], last[3]["ageBands"]["EXPLORER"]))
    assert again.json()["newItems"] == []
    assert WorldChange.objects.filter(child=child).count() == changes
    assert GrantedRule.objects.filter(child=child).count() == grants
    assert InventoryItem.objects.filter(child=child).count() == items


def test_a_wrong_valve_order_records_nothing_and_the_right_one_opens_the_next(river, api):
    child = as_band(river.a1, "EXPLORER")
    client = api(river.a)
    session = start(client, child)
    rows = content.puzzle_rows()
    slab = rows[0]
    solve(client, child, session, slab[0], right(slab[1], slab[3]["ageBands"]["EXPLORER"]))
    valves = rows[1]
    params = valves[3]["ageBands"]["EXPLORER"]
    decoy = next(
        v["id"] for v in params["valves"] if v["id"] not in right(valves[1], params)["sequence"]
    )
    miss = solve(client, child, session, valves[0], {"sequence": [decoy]}).json()
    assert miss["correct"] is False and layout.K["steam"] not in keys(child)
    hit = solve(client, child, session, valves[0], right(valves[1], params)).json()
    assert hit["correct"] is True and layout.K["steam"] in keys(child)


# --- Ember Samples ---


def test_picking_up_an_ember_sample_is_recorded_once_and_never_rewards(river, api):
    child = as_band(river.a1, "PATHFINDER")
    client = api(river.a)
    session = start(client, child)
    url = f"{base(child)}sessions/{session}/pickups/fp2-river-sample-01/"
    first = post(client, url)
    assert first.status_code == 201 and first.json()["pickedUp"] is True
    assert first.json()["newItems"] == []
    again = post(client, url)
    assert again.status_code == 200 and again.json()["pickedUp"] is False
    assert WorldChange.objects.filter(child=child, change_key="FP2_RIVER_SAMPLE_01").count() == 1
    body = client.get(f"{base(child)}regions/{REGION}/").json()
    assert body["doubloons"] == {"found": 1, "total": 20}
    assert not owned(child) & {"fp2-geode"}


def test_the_geode_grants_the_specimen_once(river, api):
    child = as_band(river.a1, "EXPLORER")
    client = api(river.a)
    session = start(client, child)
    url = f"{base(child)}sessions/{session}/pickups/fp2-river-geode/"
    first = post(client, url)
    assert first.status_code == 201
    assert [i["itemId"] for i in first.json()["newItems"]] == ["fp2-geode"]
    assert post(client, url).json()["newItems"] == []
    assert InventoryItem.objects.filter(child=child, item__item_id="fp2-geode").count() == 1


# --- who may play, and who may write what ---


def test_a_sprout_is_not_offered_the_area_and_cannot_start_a_session(river, api):
    child = as_band(river.a1, "SPROUT")
    response = post(api(river.a), f"{base(child)}regions/{REGION}/session/")
    assert response.status_code != 201
    assert keys(child) == set()


def test_another_familys_child_gets_404_and_no_token_gets_401(river, api):
    other = api(river.b)
    assert other.get(f"{base(river.a1)}regions/{REGION}/").status_code == 404
    assert post(other, f"{base(river.a1)}regions/{REGION}/session/").status_code == 404
    anonymous = api()
    assert anonymous.get(f"{base(river.a1)}regions/{REGION}/").status_code == 401
    session = start(api(river.a), as_band(river.a1, "PATHFINDER"))
    pid, kind, _e, body = content.puzzle_rows()[0]
    submission = right(kind, body["ageBands"]["PATHFINDER"])
    assert solve(other, river.a1, session, pid, submission).status_code == 404
    assert solve(anonymous, river.a1, session, pid, submission).status_code == 401
    assert keys(river.a1) == set()


def _forge(client, child, key):
    body = {"locationSlug": layout.PLACE_SLUG, "changeType": "UNLOCK", "changeKey": key}
    return client.post(
        f"/api/v1/children/{child.pk}/world-changes/", json.dumps(body), "application/json"
    )


def server_written_keys() -> set[str]:
    """Every key this Area's chest, puzzles and pickups record: Django writes them all."""
    region = WorldRegion.objects.get(region_id=REGION)
    found = set(AreaPuzzle.objects.filter(region=region).values_list("world_change_key", flat=True))
    found |= set(region.chests.values_list("world_change_key", flat=True))
    found |= set(
        region.placements.exclude(pickup_change_key="").values_list("pickup_change_key", flat=True)
    )
    return found - {""}


def test_only_the_server_writes_fp2_river_route_safe_and_every_other_fp2_key(river, api):
    """Passes today (finding 9: any key a puzzle, chest or pickup records is refused) and after
    LAI 06 adds the `FP2_` prefix to `protected_changes.py`: both refuse the generic write."""
    child = river.a1
    client = api(river.a)
    written = server_written_keys()
    assert layout.K["safe"] in written
    assert {f"FP2_RIVER_SAMPLE_{n:02d}" for n in range(1, 21)} <= written
    assert set(layout.K.values()) <= written and "FP2_RIVER_GEODE" in written
    for key in sorted(written):
        response = _forge(client, child, key)
        assert response.status_code == 400, (key, response.json())
        assert response.json()["error"]["code"] == "protected_change_key"
    assert keys(child) == set()  # nothing was written
    # The same refusal holds with the child's own live session as the "source".
    session = start(client, as_band(child, "PATHFINDER"))
    body = {
        "locationSlug": layout.PLACE_SLUG,
        "changeType": "UNLOCK",
        "changeKey": layout.K["safe"],
        "sourceSessionId": str(session),
    }
    forged = client.post(
        f"/api/v1/children/{child.pk}/world-changes/", json.dumps(body), "application/json"
    )
    assert forged.status_code == 400 and layout.K["safe"] not in keys(child)
    assert not REWARD_ITEMS & owned(child)


def test_the_route_safe_key_only_appears_when_the_server_grades_the_last_puzzle(river, api):
    child = as_band(river.a1, "PATHFINDER")
    client = api(river.a)
    session = start(client, child)
    for puzzle_id, kind, _e, body in content.puzzle_rows()[:-1]:
        solve(client, child, session, puzzle_id, right(kind, body["ageBands"]["PATHFINDER"]))
    assert layout.K["safe"] not in keys(child)
    pid, kind, _e, body = content.puzzle_rows()[-1]
    solve(client, child, session, pid, right(kind, body["ageBands"]["PATHFINDER"]))
    assert layout.K["safe"] in keys(child)


def test_the_bootstrap_serves_the_engine_bridge_and_the_first_puzzle_open(river, api):
    client = api(river.a)
    for band in BANDS:
        child = as_band(river.a1, band)
        body = client.get(f"{base(child)}regions/{REGION}/").json()
        scene = body["region"]["scene"]
        assert scene["engineBridge"] == layout.engine_bridge()
        assert scene["platformingBySetting"] == layout.PLATFORMING_BY_SETTING
        states = {p["puzzleId"]: p for p in body["puzzles"]}
        assert states["fp2-river-slab"]["locked"] is False
        assert all(
            states[p]["locked"]
            for p in ("fp2-river-valves", "fp2-river-samples", "fp2-river-stones")
        )
