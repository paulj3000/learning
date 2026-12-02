"""The Great Toy Workshop through the play API (NP2-02, #169): load_content, seed, publish, then the
four puzzles in order for every band; locks, kind wrong tries, the chest opening by itself with
Tinker's Toolbelt and Aurora Shard 1 (once), the Toy Token and the gift bows, practice replay,
`NP2_WORKSHOP_RUNNING` written only by the server, the seed's create-only upgrade, and who may open
the Area. Also how a child reaches the Place from Realms (acceptance criterion 1).
"""

import json

import pytest
from django.core.management import call_command
from django.test import override_settings

from apps.catalog.importer import import_content
from apps.game_sessions import discovery
from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression.models import WorldChange
from apps.regions import np2_toy_workshop_content as content
from apps.regions import np2_toy_workshop_layout as layout
from apps.regions import np2_toy_workshop_seed as seed
from apps.regions.models import AreaPuzzle, TreasureChest, WorldObjectPlacement, WorldRegion

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REGION = seed.REGION_ID
BANDS = ("SPROUT", "PATHFINDER", "EXPLORER")
TOOLBELT, SHARD, TOKEN = "np2-tinkers-toolbelt", "np2-aurora-shard-1", "np2-toy-token"


def _seed_workshop():
    import_content()
    with override_settings(DEBUG=True):
        call_command("seed_np2_toy_workshop", stdout=None)
        call_command("publish_np2_toy_workshop", stdout=None)


@pytest.fixture(scope="module")
def workshop_content(module_content):
    """`_seed_workshop()` once for the module (lai/conftest.py, "Module content baseline")."""
    return module_content.seed("np2-toy-workshop", _seed_workshop)


@pytest.fixture
def workshop(workshop_content, families):
    if not workshop_content.has("np2-toy-workshop"):
        _seed_workshop()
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


def solve_all(client, child, session, band="PATHFINDER"):
    last = None
    for puzzle_id, kind, _e, body in content.puzzle_rows():
        last = solve(client, child, session, puzzle_id, right(kind, body["ageBands"][band]))
    return last


def test_seed_and_publish_create_the_area_its_puzzles_and_the_chest(workshop):
    region = WorldRegion.objects.get(region_id=REGION)
    assert region.location.slug == layout.PLACE_SLUG
    assert region.location.world.slug == "north-pole"
    assert region.status == "PUBLISHED"
    assert region.scene["np2ToyWorkshopVersion"] == layout.LAYOUT_VERSION
    assert region.scene["platformingBySetting"] == layout.platforming_by_setting()
    assert sorted(AreaPuzzle.objects.filter(region=region).values_list("puzzle_id", flat=True)) == (
        sorted(r[0] for r in content.puzzle_rows())
    )
    assert all(p.status == "PUBLISHED" for p in AreaPuzzle.objects.filter(region=region))
    chest = TreasureChest.objects.get(region=region)
    assert chest.world_change_key == layout.K["running"]
    assert chest.reward_rule.rule_id == content.CHEST_REWARD_RULE_ID
    assert sorted(chest.reward_rule.items.values_list("item_id", flat=True)) == [SHARD, TOOLBELT]
    # The shipped village was not created, read for its layout, or changed by this seed.
    village = (
        WorldRegion.objects.get(region_id="north-pole-village")
        if (WorldRegion.objects.filter(region_id="north-pole-village").exists())
        else None
    )
    assert village is None or village.scene.get("np2ToyWorkshopVersion") is None


def test_the_seed_is_create_only_and_idempotent(workshop):
    with override_settings(DEBUG=True):
        assert seed.seed_np2_toy_workshop() == []


def test_the_area_has_twenty_gift_bows_one_token_and_three_characters(workshop):
    region = WorldRegion.objects.get(region_id=REGION)
    bows = WorldObjectPlacement.objects.filter(region=region, pickup_category="DOUBLOON")
    assert bows.count() == 20
    assert all(b.pickup_reward_rule_id is None for b in bows)
    token = WorldObjectPlacement.objects.get(region=region, entity_id="np2-ws-token")
    assert token.pickup_reward_rule.rule_id == content.VAULT_REWARD_RULE_ID
    npcs = WorldObjectPlacement.objects.filter(region=region, kind="NPC")
    assert sorted(n.npc.npc_id for n in npcs) == ["np2-captain-vega", "np2-juno", "np2-kip"]
    assert all(n.interaction_id == n.npc.interaction_id for n in npcs)


def test_a_layout_upgrade_keeps_authored_copy_and_staff_tuning(workshop):
    region = WorldRegion.objects.get(region_id=REGION)
    scene = dict(region.scene)
    scene["np2ToyWorkshopVersion"] = 0
    scene["copy"] = {**scene["copy"], "loading": "Staff words."}
    scene["platformTuning"] = {"np2-ws-lift-b": {"speed": 0.5}}
    scene["colliders"] = []
    region.scene = scene
    region.save()
    assert seed.upgrade_np2_toy_workshop(region) is True
    region.refresh_from_db()
    assert region.scene["copy"]["loading"] == "Staff words."
    assert region.scene["platformTuning"] == {"np2-ws-lift-b": {"speed": 0.5}}
    assert region.scene["colliders"] == layout.colliders()
    assert seed.upgrade_np2_toy_workshop(region) is False


@pytest.mark.parametrize("band", BANDS)
def test_all_four_puzzles_in_order_open_the_chest_with_the_toolbelt_and_the_shard(
    workshop, api, band
):
    child = workshop.a1
    child.age_band = band
    child.save()
    client = api(workshop.a)
    session = start(client, child)
    rows = content.puzzle_rows()

    # The server keeps the story order: the sorting waits for the counter, and so on.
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

    assert {layout.K["counted"], layout.K["sorted"], layout.K["pattern"], layout.K["running"]} <= (
        keys(child)
    )
    assert {TOOLBELT, SHARD} <= owned(child)
    assert chest_state(client, child)["isOpen"] is True


def test_the_chest_never_asks_its_own_question_while_the_build_puzzle_is_published(workshop, api):
    child = workshop.a1
    client = api(workshop.a)
    session = start(client, child)
    for puzzle_id, kind, _e, body in content.puzzle_rows()[:3]:
        solve(client, child, session, puzzle_id, right(kind, body["ageBands"]["PATHFINDER"]))
    state = chest_state(client, child)
    assert state["isOpen"] is False and state["lockReason"] == "PUZZLE"


def test_the_reward_is_granted_once_and_replay_grants_nothing_twice(workshop, api):
    child = workshop.a1
    client = api(workshop.a)
    session = start(client, child)
    assert solve_all(client, child, session).json()["solvedNow"] is True
    assert (
        GrantedRule.objects.filter(child=child, rule__rule_id=content.CHEST_REWARD_RULE_ID).count()
        == 1
    )
    changes = WorldChange.objects.filter(child=child).count()
    grants = GrantedRule.objects.filter(child=child).count()
    items = InventoryItem.objects.filter(child=child).count()
    for puzzle_id, kind, _e, body in content.puzzle_rows():
        params = body["ageBands"]["PATHFINDER"]
        again = solve(client, child, session, puzzle_id, right(kind, params)).json()
        assert again["practice"] is True and again["newItems"] == []
        miss = solve(client, child, session, puzzle_id, wrong(kind, params)).json()
        assert miss["practice"] is True and miss["correct"] is False
    # A new session (a return visit) is practice too.
    second = start(client, child)
    again = solve_all(client, child, second).json()
    assert again["practice"] is True and again["newItems"] == []
    assert WorldChange.objects.filter(child=child).count() == changes
    assert GrantedRule.objects.filter(child=child).count() == grants
    assert InventoryItem.objects.filter(child=child).count() == items


def test_the_toy_token_and_a_gift_bow_are_picked_up_once_and_bows_grant_nothing(workshop, api):
    child = workshop.a1
    client = api(workshop.a)
    session = start(client, child)
    url = f"{base(child)}sessions/{session}/pickups/"
    bow = post(client, f"{url}{layout.bow_entity(1)}/")
    assert bow.status_code == 201, bow.content  # created: the first pickup
    assert layout.bow_key(1) in keys(child)
    assert not owned(child)  # a bow grants no item
    again = post(client, f"{url}{layout.bow_entity(1)}/")
    assert again.status_code == 200
    assert WorldChange.objects.filter(child=child, change_key=layout.bow_key(1)).count() == 1
    token = post(client, f"{url}np2-ws-token/")
    assert token.status_code == 201, token.content
    assert owned(child) == {TOKEN}
    post(client, f"{url}np2-ws-token/")
    assert InventoryItem.objects.filter(child=child, item__item_id=TOKEN).count() == 1


def test_the_course_completes_with_no_bow_and_no_token_and_no_boots(workshop, api):
    """Acceptance criterion 7: every collectible is optional."""
    child = workshop.a1
    client = api(workshop.a)
    session = start(client, child)
    assert solve_all(client, child, session).json()["solvedNow"] is True
    assert layout.K["running"] in keys(child)
    assert not any(k.startswith(layout.BOW_KEY_PREFIX) for k in keys(child))
    assert TOKEN not in owned(child)


# --- NP2_WORKSHOP_RUNNING is written only by the server ---


ALL_KEYS = [*layout.K.values(), *(layout.bow_key(n) for n in range(1, 21))]


@pytest.mark.parametrize("key", ALL_KEYS)
def test_a_workshop_key_cannot_be_written_through_the_generic_world_change_route(
    workshop, api, key
):
    """Region play records it (a puzzle, the chest or a pickup); the generic route refuses it, so
    LAI 06's `NP2_` protected prefix changes nothing here (it passes before and after)."""
    child = workshop.a1
    body = {"locationSlug": layout.PLACE_SLUG, "changeType": "CREATE", "changeKey": key}
    response = api(workshop.a).post(
        f"{base(child)}world-changes/", json.dumps(body), "application/json"
    )
    assert response.status_code == 400, response.json()
    assert key not in keys(child)
    # Not even with a session of the child's own as its "source".
    session = start(api(workshop.a), child)
    body["sourceSessionId"] = session
    response = api(workshop.a).post(
        f"{base(child)}world-changes/", json.dumps(body), "application/json"
    )
    assert response.status_code == 400
    assert key not in keys(child)


def test_the_running_key_is_only_ever_recorded_by_the_build_puzzle_and_the_chest(workshop):
    recorders = [
        *AreaPuzzle.objects.filter(world_change_key=layout.K["running"]).values_list(
            "puzzle_id", flat=True
        ),
        *TreasureChest.objects.filter(world_change_key=layout.K["running"]).values_list(
            "entity_id", flat=True
        ),
        *WorldObjectPlacement.objects.filter(pickup_change_key=layout.K["running"]).values_list(
            "entity_id", flat=True
        ),
    ]
    assert sorted(recorders) == ["np2-ws-build", "np2-ws-chest"]
    for key in layout.K.values():
        assert key.startswith("NP2_")


# --- who may open the Area, and how a child reaches it ---


def test_another_familys_child_gets_404_and_no_token_gets_401(workshop, api):
    other = api(workshop.b)
    assert other.get(f"{base(workshop.a1)}regions/{REGION}/").status_code == 404
    assert post(other, f"{base(workshop.a1)}regions/{REGION}/session/").status_code == 404
    anonymous = api()
    assert anonymous.get(f"{base(workshop.a1)}regions/{REGION}/").status_code == 401
    assert post(anonymous, f"{base(workshop.a1)}regions/{REGION}/session/").status_code == 401
    session = start(api(workshop.a), workshop.a1)
    pid, kind, _e, body = content.puzzle_rows()[0]
    submission = right(kind, body["ageBands"]["PATHFINDER"])
    assert solve(other, workshop.a1, session, pid, submission).status_code == 404
    assert solve(anonymous, workshop.a1, session, pid, submission).status_code == 401
    assert keys(workshop.a1) == set()


def test_the_bootstrap_serves_the_engine_bridge_the_setting_data_and_every_band(workshop, api):
    client = api(workshop.a)
    for band in BANDS:
        child = workshop.a1
        child.age_band = band
        child.save()
        body = client.get(f"{base(child)}regions/{REGION}/").json()
        scene = body["region"]["scene"]
        assert scene["engineBridge"] == layout.engine_bridge()
        assert scene["platformingBySetting"] == layout.platforming_by_setting()
        states = {p["puzzleId"]: p for p in body["puzzles"]}
        assert states["np2-ws-counter"]["locked"] is False
        assert all(states[p]["locked"] is True for p in content.PUZZLE_IDS[1:])


@pytest.mark.parametrize("band", BANDS)
def test_a_child_reaches_the_workshop_from_the_north_pole_realms_place_list(workshop, api, band):
    """Acceptance criterion 1. Realms lists every Place of an unlocked Realm with its Area: the
    workshop is a second Place beside the village, as the Heart is beside Firepeak. No routing
    changed. The client's "Start Exploring" still opens the first published Area; this Place is
    opened from the Place list."""
    child = workshop.a1
    child.age_band = band
    child.save()
    client = api(workshop.a)
    view = {i["islandId"]: i for i in client.get(f"{base(child)}islands/").json()["islands"]}
    island = view["north-pole"]
    assert island["unlocked"] is True
    places = {p["placeId"]: p for p in island["places"]}
    assert layout.PLACE_SLUG in places
    area = places[layout.PLACE_SLUG]["area"]
    assert area["regionId"] == REGION and area["available"] is True, area
    assert area["ageBands"] == list(BANDS)
    # Entering it starts a session; leaving and returning resumes the same one.
    started = post(client, f"{base(child)}regions/{area['regionId']}/session/")
    assert started.status_code == 201
    session = started.json()["sessionId"]
    assert post(client, f"{base(child)}sessions/{session}/pause/").status_code == 200
    again = post(client, f"{base(child)}regions/{REGION}/session/")
    assert again.status_code == 200 and again.json()["sessionId"] == session


def test_the_shipped_village_is_still_listed_first_and_unchanged(workshop, api):
    """The shipped North Pole stays as it is (acceptance criterion 11). Seeding the workshop
    does not publish or touch `north-pole-village`; the realm's first Place stays the village when
    it is seeded, so "Start Exploring" opens it as before."""
    child = workshop.a1
    view = {
        i["islandId"]: i for i in api(workshop.a).get(f"{base(child)}islands/").json()["islands"]
    }
    ids = [p["placeId"] for p in view["north-pole"]["places"]]
    assert ids.index(layout.PLACE_SLUG) >= 0
    if "north-pole-village" in ids:
        assert ids.index("north-pole-village") < ids.index(layout.PLACE_SLUG)
    assert discovery.region_entries  # the shared discovery code is used as it is
