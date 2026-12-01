"""The Enchanted Gardens through the play API (SC-R13-01/-02, increment 1): load_content, seed,
publish, then the four literacy puzzles in order for every band; locks, kind wrong tries, practice
replay, the seed's create-only upgrade, who may open the Area, and the shipped castle unchanged
(Castle 1.0 is the accepted baseline)."""

import json

import pytest
from django.core.management import call_command
from django.test import override_settings

from apps.catalog.importer import import_content
from apps.catalog.models import Location
from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression.models import WorldChange
from apps.regions import castle_gardens_content as content
from apps.regions import castle_gardens_layout as layout
from apps.regions import castle_gardens_seed as seed
from apps.regions.models import AreaPuzzle, TreasureChest, WorldRegion

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REGION = seed.REGION_ID
BANDS = ("SPROUT", "PATHFINDER", "EXPLORER")


def _seed_gardens():
    import_content()
    with override_settings(DEBUG=True):
        call_command("seed_castle_gardens", stdout=None)
        call_command("publish_castle_gardens", stdout=None)


@pytest.fixture(scope="module")
def gardens_content(module_content):
    """`_seed_gardens()` once for the module (lai/conftest.py, "Module content baseline")."""
    return module_content.seed("castle-enchanted-gardens", _seed_gardens)


@pytest.fixture
def gardens(gardens_content, families):
    if not gardens_content.has("castle-enchanted-gardens"):
        _seed_gardens()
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


def right(kind, params, index=0):
    variant = params["variants"][index]
    if kind == "CHOOSE_ANSWER":
        return {"variantId": variant["id"], "choice": variant["answer"]}
    return {"variantId": variant["id"], "order": variant["answer"]}


def wrong(kind, params):
    variant = params["variants"][0]
    if kind == "CHOOSE_ANSWER":
        other = next(o["id"] for o in variant["options"] if o["id"] != variant["answer"])
        return {"variantId": variant["id"], "choice": other}
    return {"variantId": variant["id"], "order": list(reversed(variant["answer"]))}


def keys(child) -> set[str]:
    return set(WorldChange.objects.filter(child=child).values_list("change_key", flat=True))


def test_seed_and_publish_create_the_area_and_its_four_puzzles(gardens):
    region = WorldRegion.objects.get(region_id=REGION)
    assert region.location.slug == layout.PLACE_SLUG
    assert region.status == "PUBLISHED"
    assert region.scene["castleGardensVersion"] == layout.GARDENS_VERSION
    puzzles = AreaPuzzle.objects.filter(region=region).order_by("sort_order")
    assert [p.puzzle_id for p in puzzles] == list(content.PUZZLE_IDS)
    assert all(p.status == "PUBLISHED" for p in puzzles)
    assert not TreasureChest.objects.filter(region=region).exists()  # CD-9: no keepsake


def test_the_shipped_castle_is_untouched_by_the_seed(gardens):
    # The castle stays a bundled manifest: no Django 3D Area appears for it, and its Place keeps
    # its exported identity.
    assert not WorldRegion.objects.filter(location__slug="storykeeper-castle").exists()
    castle = Location.objects.get(slug="storykeeper-castle")
    assert castle.title == "Storykeeper Castle" and castle.active
    gardens_place = Location.objects.get(slug=layout.PLACE_SLUG)
    assert gardens_place.world_id == castle.world_id


def test_the_seed_is_create_only_and_idempotent(gardens):
    with override_settings(DEBUG=True):
        assert seed.seed_castle_gardens() == []


def test_a_layout_upgrade_keeps_authored_copy_and_staff_tuning(gardens):
    region = WorldRegion.objects.get(region_id=REGION)
    scene = dict(region.scene)
    scene["castleGardensVersion"] = 0
    scene["copy"] = {**scene["copy"], "loading": "Staff words."}
    scene["platformTuning"] = {"gd-spring-1": {"bounceHeight": 1.5}}
    scene["colliders"] = []
    region.scene = scene
    region.save()
    assert seed.upgrade_castle_gardens(region) is True
    region.refresh_from_db()
    assert region.scene["copy"]["loading"] == "Staff words."
    assert region.scene["platformTuning"] == {"gd-spring-1": {"bounceHeight": 1.5}}
    assert region.scene["colliders"] == layout.colliders()
    assert seed.upgrade_castle_gardens(region) is False


@pytest.mark.parametrize("band", BANDS)
def test_all_four_puzzles_in_order_restore_the_page(gardens, api, band):
    child = gardens.a1
    child.age_band = band
    child.save()
    client = api(gardens.a)
    session = start(client, child)
    rows = content.puzzle_rows()

    # The server keeps the story order: Letter Leap waits for the Flower Gate.
    second = rows[1]
    locked = solve(client, child, session, second[0], right(second[1], second[3]["ageBands"][band]))
    assert locked.json()["error"]["code"] == "puzzle_locked"

    for puzzle_id, kind, _entities, body in rows:
        params = body["ageBands"][band]
        before = keys(child)
        miss = solve(client, child, session, puzzle_id, wrong(kind, params)).json()
        assert miss["correct"] is False and miss["solvedNow"] is False
        assert keys(child) == before  # a wrong try opens nothing and costs nothing
        outcome = solve(client, child, session, puzzle_id, right(kind, params)).json()
        assert outcome["correct"] and outcome["solvedNow"], (puzzle_id, outcome)
        assert outcome["newItems"] == []

    assert set(layout.K.values()) <= keys(child)
    # Every record lands at the garden, never at the castle or its storybook pages.
    places = set(WorldChange.objects.filter(child=child).values_list("location_slug", flat=True))
    assert places == {layout.PLACE_SLUG}


def test_the_great_storybook_is_unchanged_by_the_garden(gardens, api):
    child = gardens.a1
    client = api(gardens.a)
    book = f"{base(child)}castle/storybook/"
    before = client.get(book).json()
    session = start(client, child)
    for puzzle_id, kind, _e, body in content.puzzle_rows():
        solve(client, child, session, puzzle_id, right(kind, body["ageBands"]["PATHFINDER"]))
    assert client.get(book).json() == before


def test_replay_is_practice_and_grants_nothing_twice(gardens, api):
    child = gardens.a1
    client = api(gardens.a)
    session = start(client, child)
    rows = content.puzzle_rows()
    for puzzle_id, kind, _e, body in rows:
        solve(client, child, session, puzzle_id, right(kind, body["ageBands"]["PATHFINDER"]))
    changes = WorldChange.objects.filter(child=child).count()
    grants = GrantedRule.objects.filter(child=child).count()
    items = InventoryItem.objects.filter(child=child).count()
    for puzzle_id, kind, _e, body in rows:
        params = body["ageBands"]["PATHFINDER"]
        again = solve(client, child, session, puzzle_id, right(kind, params, index=1)).json()
        assert again["practice"] is True and again["newItems"] == []
    assert WorldChange.objects.filter(child=child).count() == changes
    assert GrantedRule.objects.filter(child=child).count() == grants
    assert InventoryItem.objects.filter(child=child).count() == items


def test_another_familys_child_gets_404_and_no_token_gets_401(gardens, api):
    other = api(gardens.b)
    assert other.get(f"{base(gardens.a1)}regions/{REGION}/").status_code == 404
    assert post(other, f"{base(gardens.a1)}regions/{REGION}/session/").status_code == 404
    anonymous = api()
    assert anonymous.get(f"{base(gardens.a1)}regions/{REGION}/").status_code == 401
    assert post(anonymous, f"{base(gardens.a1)}regions/{REGION}/session/").status_code == 401
    session = start(api(gardens.a), gardens.a1)
    pid, kind, _e, body = content.puzzle_rows()[0]
    submission = right(kind, body["ageBands"]["PATHFINDER"])
    assert solve(other, gardens.a1, session, pid, submission).status_code == 404
    assert solve(anonymous, gardens.a1, session, pid, submission).status_code == 401
    assert keys(gardens.a1) == set()


def test_the_bootstrap_serves_the_engine_bridge_and_every_band(gardens, api):
    client = api(gardens.a)
    for band in BANDS:
        child = gardens.a1
        child.age_band = band
        child.save()
        body = client.get(f"{base(child)}regions/{REGION}/").json()
        assert body["region"]["scene"]["engineBridge"] == layout.engine_bridge()
        states = {p["puzzleId"]: p for p in body["puzzles"]}
        assert states["garden-flower-gate"]["locked"] is False
        for later in content.PUZZLE_IDS[1:]:
            assert states[later]["locked"] is True


@pytest.mark.parametrize("key", sorted(layout.K.values()))
def test_no_garden_key_can_be_forged_through_the_generic_world_change_write(gardens, api, key):
    """Each key opens a hedge or unlocks the next puzzle, so only graded play may record it
    (`is_region_play_key`, TR2-06 P0)."""
    response = post(
        api(gardens.a),
        f"{base(gardens.a1)}world-changes/",
        {"locationSlug": layout.PLACE_SLUG, "changeType": "UNLOCK", "changeKey": key},
    )
    assert response.status_code == 400, response.content
    assert key not in keys(gardens.a1)

