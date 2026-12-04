"""Crocodile Creek through the play API (#136, increment 1): load_content, seed, publish, then the
three puzzles in order for every band; locks, kind wrong tries, Snappy's chest opening by itself
with the existing Palm Grove Pearl (owner O-8), no second Pearl, practice replay, the seed's
create-only upgrade, and who may open the Area."""

import json

import pytest
from django.core.management import call_command
from django.test import override_settings

from apps.catalog.importer import import_content
from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression.models import WorldChange
from apps.regions import crocodile_creek_content as content
from apps.regions import crocodile_creek_layout as layout
from apps.regions import crocodile_creek_seed as seed
from apps.regions import treasure_rush_seed
from apps.regions.models import AreaPuzzle, TreasureChest, WorldRegion

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REGION = seed.REGION_ID
PEARL = "palm-grove-pearl"
BANDS = ("SPROUT", "PATHFINDER", "EXPLORER")


def _seed_creek():
    import_content()
    with override_settings(DEBUG=True):
        call_command("seed_crocodile_creek", stdout=None)
        call_command("publish_crocodile_creek", stdout=None)


@pytest.fixture(scope="module")
def creek_content(module_content):
    """`_seed_creek()` once for the module (lai/conftest.py, "Module content baseline")."""
    return module_content.seed("crocodile-creek", _seed_creek)


@pytest.fixture
def creek(creek_content, families):
    if not creek_content.has("crocodile-creek"):
        _seed_creek()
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
    variant = params["variants"][0]
    if kind == "CHOOSE_ANSWER":
        return {"variantId": variant["id"], "choice": variant["answer"]}
    return {"variantId": variant["id"], "order": variant["answer"]}


def wrong(kind, params):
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


def test_seed_and_publish_create_the_area_its_puzzles_and_the_chest(creek):
    region = WorldRegion.objects.get(region_id=REGION)
    assert region.location.slug == layout.PLACE_SLUG
    assert region.status == "PUBLISHED"
    assert region.scene["crocodileCreekVersion"] == layout.CREEK_VERSION
    assert sorted(AreaPuzzle.objects.filter(region=region).values_list("puzzle_id", flat=True)) == (
        sorted(r[0] for r in content.puzzle_rows())
    )
    assert all(p.status == "PUBLISHED" for p in AreaPuzzle.objects.filter(region=region))
    chest = TreasureChest.objects.get(region=region)
    assert chest.world_change_key == layout.K["chest"]
    assert chest.reward_rule.rule_id == content.CHEST_REWARD_RULE_ID
    assert list(chest.reward_rule.items.values_list("item_id", flat=True)) == [PEARL]
    # Nothing in Treasure Cove was created or changed by this seed.
    assert not WorldRegion.objects.filter(region_id="treasure-rush-cove").exists()


def test_the_seed_is_create_only_and_idempotent(creek):
    with override_settings(DEBUG=True):
        assert seed.seed_crocodile_creek() == []


def test_a_layout_upgrade_keeps_authored_copy_and_staff_tuning(creek):
    region = WorldRegion.objects.get(region_id=REGION)
    scene = dict(region.scene)
    scene["crocodileCreekVersion"] = 0
    scene["copy"] = {**scene["copy"], "loading": "Staff words."}
    scene["platformTuning"] = {"cc-raft-1": {"speed": 0.5}}
    scene["colliders"] = []
    region.scene = scene
    region.save()
    assert seed.upgrade_crocodile_creek(region) is True
    region.refresh_from_db()
    assert region.scene["copy"]["loading"] == "Staff words."
    assert region.scene["platformTuning"] == {"cc-raft-1": {"speed": 0.5}}
    assert region.scene["colliders"] == layout.colliders()
    assert seed.upgrade_crocodile_creek(region) is False


def test_the_back_link_leads_to_treasure_cove_and_reaches_an_older_region(creek):
    """#194: the creek's "Go back to Treasure Cove" opens the cove, not the harbor. A region
    seeded before gains the key on the next seed; staff wording stays."""
    assert layout.scene()["copy"]["altNavRegionId"] == treasure_rush_seed.REGION_ID
    region = WorldRegion.objects.get(region_id=REGION)
    copy = {k: v for k, v in region.scene["copy"].items() if k != "altNavRegionId"}
    region.scene = {**region.scene, "copy": {**copy, "altNavLabel": "Staff words."}}
    region.save()
    with override_settings(DEBUG=True):
        assert seed.seed_crocodile_creek() == [f"copy keys for {REGION}"]
        assert seed.seed_crocodile_creek() == []
    region.refresh_from_db()
    assert region.scene["copy"]["altNavRegionId"] == "treasure-rush-cove"
    assert region.scene["copy"]["altNavLabel"] == "Staff words."


def test_the_v2_upgrade_adds_stone_landing_and_marks_to_a_v1_region(creek):
    """A region seeded at v1 (PR #147) gains the stone targets and the marks on upgrade."""
    region = WorldRegion.objects.get(region_id=REGION)
    scene = dict(region.scene)
    scene["crocodileCreekVersion"] = 1
    scene.pop("answerMarks", None)
    scene["engineBridge"] = {
        **scene["engineBridge"],
        "capabilities": [
            c for c in scene["engineBridge"]["capabilities"] if c["id"] != "gameplay.targets"
        ],
    }
    region.scene = scene
    region.save()
    assert seed.upgrade_crocodile_creek(region) is True
    region.refresh_from_db()
    ids = [c["id"] for c in region.scene["engineBridge"]["capabilities"]]
    assert "gameplay.targets" in ids
    assert region.scene["answerMarks"] == layout.answer_marks()


def test_the_v7_upgrade_gives_a_v6_region_the_ravine_checkpoint_and_box_walls(creek):
    """A region already at v6 (LAI 05's acceptance database) gains both acceptance fixes."""
    region = WorldRegion.objects.get(region_id=REGION)
    scene = dict(region.scene)
    scene["crocodileCreekVersion"] = 6
    scene["effects"] = {
        **scene["effects"],
        "standIns": [
            {**s, "shape": "ROCK"} if s["entityId"].endswith("-rock") else s
            for s in scene["effects"]["standIns"]
        ],
    }
    region.scene = scene
    region.save()
    assert seed.upgrade_crocodile_creek(region) is True
    region.refresh_from_db()
    caps = {c["id"]: c["config"] for c in region.scene["engineBridge"]["capabilities"]}
    assert "cc-cp-ravine" in {c["id"] for c in caps["gameplay.checkpoints"]["checkpoints"]}
    assert caps["gameplay.rollers"]["rollers"][0]["checkpointId"] == "cc-cp-ravine"
    rocks = [s for s in region.scene["effects"]["standIns"] if s["entityId"].endswith("-rock")]
    assert rocks and all(s["shape"] == "BOX" for s in rocks)


@pytest.mark.parametrize("band", BANDS)
def test_all_three_puzzles_in_order_open_snappys_chest_with_the_pearl(creek, api, band):
    child = creek.a1
    child.age_band = band
    child.save()
    client = api(creek.a)
    session = start(client, child)
    rows = content.puzzle_rows()

    # The server keeps the story order: the pads wait for the stones, the bells for the pads.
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

    assert {layout.K["stones"], layout.K["pads"], layout.K["chest"]} <= keys(child)
    assert PEARL in owned(child)
    state = chest_state(client, child)
    assert state["isOpen"] is True


def test_the_chest_never_asks_its_own_question_while_the_bells_puzzle_is_published(creek, api):
    child = creek.a1
    client = api(creek.a)
    session = start(client, child)
    for puzzle_id, kind, _e, body in content.puzzle_rows()[:2]:
        solve(client, child, session, puzzle_id, right(kind, body["ageBands"]["PATHFINDER"]))
    state = chest_state(client, child)
    assert state["isOpen"] is False and state["lockReason"] == "PUZZLE"


def test_a_child_who_already_owns_the_pearl_gets_no_second_one(creek, api):
    from apps.catalog.models import ItemDefinition

    child = creek.a1
    InventoryItem.objects.create(child=child, item=ItemDefinition.objects.get(item_id=PEARL))
    client = api(creek.a)
    session = start(client, child)
    last = None
    for puzzle_id, kind, _e, body in content.puzzle_rows():
        last = solve(client, child, session, puzzle_id, right(kind, body["ageBands"]["PATHFINDER"]))
    outcome = last.json()
    assert outcome["solvedNow"] is True
    assert PEARL not in outcome["newItems"]
    assert InventoryItem.objects.filter(child=child, item__item_id=PEARL).count() == 1


def test_replay_is_practice_and_grants_nothing_twice(creek, api):
    child = creek.a1
    client = api(creek.a)
    session = start(client, child)
    rows = content.puzzle_rows()
    for puzzle_id, kind, _e, body in rows:
        solve(client, child, session, puzzle_id, right(kind, body["ageBands"]["PATHFINDER"]))
    changes = WorldChange.objects.filter(child=child).count()
    grants = GrantedRule.objects.filter(child=child).count()
    items = InventoryItem.objects.filter(child=child).count()
    for puzzle_id, kind, _e, body in rows:
        params = body["ageBands"]["PATHFINDER"]
        again = solve(client, child, session, puzzle_id, right(kind, params)).json()
        assert again["practice"] is True and again["newItems"] == []
        miss = solve(client, child, session, puzzle_id, wrong(kind, params)).json()
        assert miss["practice"] is True and miss["correct"] is False
    assert WorldChange.objects.filter(child=child).count() == changes
    assert GrantedRule.objects.filter(child=child).count() == grants
    assert InventoryItem.objects.filter(child=child).count() == items


def test_another_familys_child_gets_404_and_no_token_gets_401(creek, api):
    other = api(creek.b)
    assert other.get(f"{base(creek.a1)}regions/{REGION}/").status_code == 404
    assert post(other, f"{base(creek.a1)}regions/{REGION}/session/").status_code == 404
    anonymous = api()
    assert anonymous.get(f"{base(creek.a1)}regions/{REGION}/").status_code == 401
    assert post(anonymous, f"{base(creek.a1)}regions/{REGION}/session/").status_code == 401
    session = start(api(creek.a), creek.a1)
    pid, kind, _e, body = content.puzzle_rows()[0]
    submission = right(kind, body["ageBands"]["PATHFINDER"])
    assert solve(other, creek.a1, session, pid, submission).status_code == 404
    assert solve(anonymous, creek.a1, session, pid, submission).status_code == 401
    assert keys(creek.a1) == set()


def test_the_bootstrap_serves_the_engine_bridge_and_every_band(creek, api):
    client = api(creek.a)
    for band in BANDS:
        child = creek.a1
        child.age_band = band
        child.save()
        body = client.get(f"{base(child)}regions/{REGION}/").json()
        scene = body["region"]["scene"]
        assert scene["engineBridge"] == layout.engine_bridge()
        states = {p["puzzleId"]: p for p in body["puzzles"]}
        assert states["cc-number-stones"]["locked"] is False
        assert states["cc-pattern-pads"]["locked"] is True
        assert states["cc-grotto-bells"]["locked"] is True


# --- v4: the doubloons (TR2-06, O-5) -------------------------------------------------------------


def pick_up(client, child, session, entity_id):
    return post(client, f"{base(child)}sessions/{session}/pickups/{entity_id}/")


def test_a_doubloon_counts_once_and_grants_nothing(creek, api):
    child = creek.a1
    client = api(creek.a)
    session = start(client, child)
    before = client.get(f"{base(child)}regions/{REGION}/").json()
    assert before["doubloons"] == {"found": 0, "total": 20}
    items = owned(child)
    first = layout.DOUBLOON_IDS[0]
    assert pick_up(client, child, session, first).status_code in (200, 201)
    again = pick_up(client, child, session, first)  # a touch and a tap, or a retry
    assert again.status_code in (200, 201)
    after = client.get(f"{base(child)}regions/{REGION}/").json()
    assert after["doubloons"] == {"found": 1, "total": 20}
    assert owned(child) == items  # never a reward, never an item
    assert keys(child) == {layout.DOUBLOON_KEYS[0]}
    # Not a learning key: no gate opens and no puzzle unlocks.
    states = {p["puzzleId"]: p for p in after["puzzles"]}
    assert states["cc-pattern-pads"]["locked"] is True


def test_another_familys_child_cannot_pick_up_a_doubloon(creek, api):
    session = start(api(creek.a), creek.a1)
    other = api(creek.b)
    assert pick_up(other, creek.a1, session, layout.DOUBLOON_IDS[0]).status_code == 404
    assert keys(creek.a1) == set()


def test_the_v4_upgrade_adds_the_doubloon_collectibles(creek):
    region = WorldRegion.objects.get(region_id=REGION)
    scene = dict(region.scene)
    scene["crocodileCreekVersion"] = 3
    scene.pop("instancedPickups", None)
    scene["engineBridge"] = {
        **scene["engineBridge"],
        "capabilities": [
            c for c in scene["engineBridge"]["capabilities"] if c["id"] != "gameplay.collectibles"
        ],
    }
    region.scene = scene
    region.save()
    assert seed.upgrade_crocodile_creek(region) is True
    region.refresh_from_db()
    assert region.scene["instancedPickups"] is True
    assert region.scene["engineBridge"] == layout.engine_bridge()
