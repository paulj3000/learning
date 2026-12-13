"""NAV-ENGINE-02a: one server rule decides navigation access, and the routes agree with it.

The content is the real export plus the Treasure Cove seed (`treasure`); the families' children
are Pathfinders. Locks are applied the way `test_navigation_unlock_gates.py` applies them.
"""

import json

import pytest

from apps.catalog.models import Location, World
from apps.core.content_status import ContentStatus
from apps.game_sessions import discovery
from apps.game_sessions.destination_access import (
    ISLAND_LOCKED,
    PREREQUISITE,
    ChildAccess,
    child_destinations,
    place_access,
    region_access,
)
from apps.progression.services import record_world_change
from apps.regions.models import WorldRegion

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REGION = "treasure-rush-cove"
HEART = "firepeak-heart"
VOLCANO_DONE = "FIREPEAK_VOLCANO_AWAKENED"
LOCK_KEY = "NAV_ENGINE_02_TEST_LOCK"


def url(child) -> str:
    return f"/api/v1/children/{child.pk}/destinations/"


def lock_place(location: Location) -> None:
    location.source = {**(location.source or {}), "unlockRequirement": {"changeKey": LOCK_KEY}}
    location.save(update_fields=["source"])


def lock_island(world: World) -> None:
    world.is_home = False
    world.source = {
        **(world.source or {}),
        "travelRequirement": {"anyOfChangeKeys": [LOCK_KEY], "lockedHint": "Not yet."},
    }
    world.save(update_fields=["is_home", "source"])


def unlock(child, key=LOCK_KEY, place="pirate-builder-bay"):
    record_world_change(child, location_slug=place, change_type="CREATE", change_key=key)


@pytest.fixture
def heart(treasure):
    WorldRegion.objects.get_or_create(
        region_id=HEART,
        defaults={
            "location": Location.objects.get(slug="firepeak-heart"),
            "title": "Heart of Firepeak",
            "status": ContentStatus.PUBLISHED,
            "age_bands": ["PATHFINDER", "EXPLORER"],
        },
    )
    return treasure


def body(client, child):
    response = client.get(url(child))
    assert response.status_code == 200
    return response.json()


def area_row(data, region_id):
    return next((a for a in data["areas"] if a["regionId"] == region_id), None)


def place_row(data, slug):
    return next((p for p in data["places"] if p["slug"] == slug), None)


# --- parity: the routes' own rules give the same open/closed answer --------------------------


def region_visible(child, region) -> bool:
    try:
        discovery.visible_region(child, region.region_id)
    except discovery.RegionNotVisible:
        return False
    return True


def assert_parity(child):
    access = ChildAccess(child)
    for place in Location.objects.select_related("world"):
        decision = access.place(place)
        opened = decision is not None and decision.open
        assert opened == discovery.entry_open(child, place), place.slug
    for region in WorldRegion.objects.select_related("location__world"):
        decision = access.area(region)
        opened = decision is not None and decision.open
        expected = region_visible(child, region) and discovery.region_entry_open(child, region)
        assert opened == expected, region.region_id
        # Hidden here means the Area bootstrap would not show it either.
        if decision is None and region.location.active and region.location.world.active:
            assert not expected, region.region_id


@pytest.mark.parametrize(
    "state", ["as-shipped", "place-locked", "island-locked", "unlocked", "sprout"]
)
def test_the_rule_agrees_with_entry_open_and_the_area_bootstrap(heart, state):
    child = heart.families.a1
    if state in ("place-locked", "unlocked"):
        lock_place(heart.region.location)
    if state == "island-locked":
        lock_island(heart.region.location.world)
    if state == "unlocked":
        unlock(child)
    if state == "sprout":
        child.age_band = "SPROUT"
        child.save(update_fields=["age_band"])
    assert_parity(child)


def test_the_heart_parity_before_and_after_the_volcano(heart):
    child = heart.families.a1
    assert_parity(child)
    unlock(child, VOLCANO_DONE, place="firepeak-volcano")
    assert_parity(child)


# --- the endpoint: deny by default ------------------------------------------------------------


def test_another_familys_child_is_not_found(treasure, api):
    other = api(treasure.families.b)
    assert other.get(url(treasure.families.a1)).status_code == 404


def test_an_anonymous_request_is_refused(treasure, client):
    assert client.get(url(treasure.families.a1)).status_code in (401, 403)


def test_an_open_area_and_its_place(treasure, api):
    data = body(api(treasure.families.a), treasure.families.a1)
    assert data["version"] == 1
    assert area_row(data, REGION) == {
        "regionId": REGION,
        "place": treasure.region.location.slug,
        "open": True,
    }
    assert place_row(data, treasure.region.location.slug)["open"] is True


def test_a_secret_place_not_earned_is_absent_like_an_unknown_one(treasure, api):
    lock_place(treasure.region.location)
    data = body(api(treasure.families.a), treasure.families.a1)
    assert place_row(data, treasure.region.location.slug) is None
    assert area_row(data, REGION) is None
    assert region_access(treasure.families.a1, REGION) is None
    assert region_access(treasure.families.a1, "no-such-area") is None
    assert place_access(treasure.families.a1, "no-such-place") is None


def test_the_secret_place_opens_for_the_child_who_earned_it_only(treasure, api):
    lock_place(treasure.region.location)
    unlock(treasure.families.a2)  # the sibling
    data = body(api(treasure.families.a), treasure.families.a1)
    assert area_row(data, REGION) is None
    unlock(treasure.families.a1)
    data = body(api(treasure.families.a), treasure.families.a1)
    assert area_row(data, REGION)["open"] is True


def test_an_island_travel_lock_is_visible_with_its_hint(treasure, api):
    lock_island(treasure.region.location.world)
    data = body(api(treasure.families.a), treasure.families.a1)
    row = place_row(data, treasure.region.location.slug)
    assert row["open"] is False
    assert row["reason"] == ISLAND_LOCKED
    assert row["hint"] == "Not yet."
    assert area_row(data, REGION)["reason"] == ISLAND_LOCKED


def test_the_heart_is_locked_with_what_it_needs_until_the_volcano_is_done(heart, api):
    client, child = api(heart.families.a), heart.families.a1
    row = area_row(body(client, child), HEART)
    assert row == {
        "regionId": HEART,
        "place": "firepeak-heart",
        "open": False,
        "reason": PREREQUISITE,
        "missing": [VOLCANO_DONE],
    }
    unlock(child, VOLCANO_DONE, place="firepeak-volcano")
    assert area_row(body(client, child), HEART)["open"] is True


def test_an_area_for_another_age_band_is_absent(heart, api):
    child = heart.families.a1
    child.age_band = "SPROUT"
    child.save(update_fields=["age_band"])
    data = body(api(heart.families.a), child)
    assert area_row(data, HEART) is None


def test_an_unpublished_area_is_absent(treasure, api):
    WorldRegion.objects.filter(region_id=REGION).update(status=ContentStatus.DRAFT)
    data = body(api(treasure.families.a), treasure.families.a1)
    assert area_row(data, REGION) is None


def test_the_answer_carries_no_child_data(treasure, api):
    child = treasure.families.a1
    text = json.dumps(body(api(treasure.families.a), child))
    for value in (child.nickname, str(child.pk), "Secret-Interest"):
        assert value not in text


def test_the_decisions_are_bounded_and_stable(treasure):
    first = child_destinations(treasure.families.a1)
    second = child_destinations(treasure.families.a1)
    assert [d.place.slug for d in first[0]] == [d.place.slug for d in second[0]]
    assert [d.region.region_id for d in first[1]] == [d.region.region_id for d in second[1]]
    assert len(first[1]) <= discovery.MAX_REGIONS
