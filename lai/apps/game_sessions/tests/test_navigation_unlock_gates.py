"""LAI-NAV-06: a direct route or deep link cannot start what the map keeps locked.

Starting a NEW session (a 3D Area session, a step Adventure session, or an Adventure from a
launch point) applies the same unlock rules `islands/` reports: the Island's travel requirement
and the Place's `unlockRequirement`. A step Adventure is also only started for the child's age
band. Resuming the child's open session is never refused, so an existing save is never lost.
Refusals use the existing shapes: the Area bootstrap is 404 (as for another age band), and a
session start is 409 `content_unavailable` (as for any unavailable content).

The families' children are Pathfinders; the content is the real export plus the Treasure Cove
seed (`treasure`).
"""

import json

import pytest

from apps.catalog.models import Adventure, Location, World
from apps.core.content_status import ContentStatus
from apps.game_sessions.models import AdventureSession, SessionKind, SessionStatus
from apps.progression.services import record_world_change
from apps.regions.models import WorldRegion
from apps.users.models import ChildProfile

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REGION = "treasure-rush-cove"
LAUNCH = "signpost-repair-the-moonlight-bridge"
COVE_ADVENTURE = "the-morning-care-round"  # Creature Care Cove, Pathfinder
SPROUT_ADVENTURE = "three-planks-for-the-bridge"
LOCK_KEY = "NAV06_TEST_LOCK"


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


def post(client, url):
    return client.post(url, json.dumps({}), content_type="application/json")


@pytest.fixture
def a(treasure, api):
    return api(treasure.families.a), treasure.families.a1, treasure.region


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


def region_sessions(child):
    return AdventureSession.objects.filter(child=child, kind=SessionKind.REGION)


# --- (1) a locked Place or Island deep link starts nothing ---------------------------------------


@pytest.mark.parametrize("lock", ["place", "island"])
def test_a_locked_area_deep_link_neither_loads_nor_starts_a_session(a, lock):
    client, child, region = a
    lock_place(region.location) if lock == "place" else lock_island(region.location.world)

    assert client.get(f"{base(child)}regions/{REGION}/").status_code == 404
    refused = post(client, f"{base(child)}regions/{REGION}/session/")
    assert refused.status_code == 409
    assert refused.json()["error"]["code"] == "content_unavailable"
    assert not region_sessions(child).exists()


@pytest.mark.parametrize("lock", ["place", "island"])
def test_a_locked_place_launch_point_does_not_start_its_adventure(a, lock):
    client, child, region = a
    lock_place(region.location) if lock == "place" else lock_island(region.location.world)
    response = post(client, f"{base(child)}regions/{REGION}/launch-points/{LAUNCH}/start/")
    assert response.status_code in (404, 409)
    assert not AdventureSession.objects.filter(child=child, kind=SessionKind.ADVENTURE).exists()


def test_the_area_opens_once_the_unlock_world_change_exists(a):
    client, child, region = a
    lock_place(region.location)
    record_world_change(
        child, location_slug=region.location.slug, change_type="CREATE", change_key=LOCK_KEY
    )
    assert client.get(f"{base(child)}regions/{REGION}/").status_code == 200
    assert post(client, f"{base(child)}regions/{REGION}/session/").status_code == 201


def test_another_childs_unlock_does_not_open_the_area(a):
    client, child, region = a
    lock_place(region.location)
    sibling = ChildProfile.objects.filter(parent=child.parent).exclude(pk=child.pk).first()
    if sibling is None:
        pytest.skip("the family fixture has one child")
    record_world_change(
        sibling, location_slug=region.location.slug, change_type="CREATE", change_key=LOCK_KEY
    )
    assert post(client, f"{base(child)}regions/{REGION}/session/").status_code == 409


# --- (2) Creature Care Cove cannot start before the cove unlocks -------------------------------


def test_a_cove_adventure_cannot_start_before_the_cove_unlocks(a):
    client, child, _region = a
    response = post(client, f"{base(child)}adventures/{COVE_ADVENTURE}/session/")
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "content_unavailable"
    assert not AdventureSession.objects.filter(child=child, adventure__slug=COVE_ADVENTURE).exists()


@pytest.mark.parametrize("key", ["BRIDGE_REPAIRED", "TIDE_GATE_SET"])
def test_either_bay_world_change_opens_the_cove(a, key):
    client, child, _region = a
    record_world_change(
        child, location_slug="pirate-builder-bay", change_type="REPAIR", change_key=key
    )
    assert post(client, f"{base(child)}adventures/{COVE_ADVENTURE}/session/").status_code == 201


# --- (3) a child outside the age band is refused -------------------------------------------------


def test_a_step_adventure_for_another_age_band_is_refused(a):
    client, child, _region = a
    response = post(client, f"{base(child)}adventures/{SPROUT_ADVENTURE}/session/")
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "content_unavailable"
    assert not AdventureSession.objects.filter(
        child=child, adventure__slug=SPROUT_ADVENTURE
    ).exists()


def test_the_age_band_adventure_still_starts(a):
    client, child, _region = a
    ChildProfile.objects.filter(pk=child.pk).update(age_band="SPROUT")
    child.refresh_from_db()
    assert post(client, f"{base(child)}adventures/{SPROUT_ADVENTURE}/session/").status_code == 201


# --- (4) an open session still resumes, so a save is never lost ----------------------------------


def test_an_open_area_session_resumes_after_its_place_locks(a):
    client, child, region = a
    first = post(client, f"{base(child)}regions/{REGION}/session/")
    assert first.status_code == 201
    lock_place(region.location)

    assert client.get(f"{base(child)}regions/{REGION}/").status_code == 200
    again = post(client, f"{base(child)}regions/{REGION}/session/")
    assert again.status_code == 200
    assert again.json()["sessionId"] == first.json()["sessionId"]
    assert region_sessions(child).count() == 1


def test_a_paused_area_session_resumes_after_its_island_locks(a):
    client, child, region = a
    first = post(client, f"{base(child)}regions/{REGION}/session/").json()
    region_sessions(child).update(status=SessionStatus.PAUSED)
    lock_island(region.location.world)
    again = post(client, f"{base(child)}regions/{REGION}/session/")
    assert again.status_code == 200
    assert again.json()["sessionId"] == first["sessionId"]


def test_an_active_adventure_session_resumes_whatever_the_lock_or_band(a):
    client, child, _region = a
    record_world_change(
        child,
        location_slug="pirate-builder-bay",
        change_type="REPAIR",
        change_key="BRIDGE_REPAIRED",
    )
    first = post(client, f"{base(child)}adventures/{COVE_ADVENTURE}/session/")
    assert first.status_code == 201
    adventure = Adventure.objects.get(slug=COVE_ADVENTURE)
    lock_place(adventure.location)
    ChildProfile.objects.filter(pk=child.pk).update(age_band="EXPLORER")

    again = post(client, f"{base(child)}adventures/{COVE_ADVENTURE}/session/")
    assert again.status_code == 200
    assert AdventureSession.objects.filter(child=child, adventure=adventure).count() == 1


def test_a_launch_point_resumes_its_open_adventure_after_the_place_locks(a):
    client, child, region = a
    url = f"{base(child)}regions/{REGION}/launch-points/{LAUNCH}/start/"
    assert post(client, url).status_code == 201
    lock_place(region.location)
    assert post(client, url).status_code == 200


# --- the Heart of Firepeak opens once Firepeak Volcano is finished (owner, 2026-12-06) -------

HEART = "firepeak-heart"
VOLCANO_DONE = "FIREPEAK_VOLCANO_AWAKENED"


@pytest.fixture
def heart(a):
    client, child, _region = a
    WorldRegion.objects.get_or_create(
        region_id=HEART,
        defaults={
            "location": Location.objects.get(slug="firepeak-heart"),
            "title": "Heart of Firepeak",
            "status": ContentStatus.PUBLISHED,
            "age_bands": ["PATHFINDER", "EXPLORER"],
        },
    )
    return client, child


def test_the_heart_cannot_start_before_firepeak_is_finished(heart):
    client, child = heart
    assert client.get(f"{base(child)}regions/{HEART}/").status_code == 404
    refused = post(client, f"{base(child)}regions/{HEART}/session/")
    assert refused.status_code == 409
    assert refused.json()["error"]["code"] == "content_unavailable"
    assert not region_sessions(child).filter(region_id=HEART).exists()


def test_an_earlier_firepeak_step_does_not_open_the_heart(heart):
    client, child = heart
    record_world_change(
        child,
        location_slug="firepeak-volcano",
        change_type="REPAIR",
        change_key="FIREPEAK_CROSSING_REPAIRED",
    )
    assert post(client, f"{base(child)}regions/{HEART}/session/").status_code == 409


def test_the_heart_opens_once_the_volcano_quest_is_complete(heart):
    client, child = heart
    record_world_change(
        child, location_slug="firepeak-volcano", change_type="UNLOCK", change_key=VOLCANO_DONE
    )
    assert client.get(f"{base(child)}regions/{HEART}/").status_code == 200
    assert post(client, f"{base(child)}regions/{HEART}/session/").status_code == 201


def test_the_volcano_completion_key_cannot_be_claimed_by_the_client(heart):
    client, child = heart
    forged = client.post(
        f"{base(child)}world-changes/",
        json.dumps(
            {"locationSlug": "firepeak-volcano", "changeType": "UNLOCK", "changeKey": VOLCANO_DONE}
        ),
        content_type="application/json",
    )
    assert forged.status_code == 400
    assert post(client, f"{base(child)}regions/{HEART}/session/").status_code == 409


def test_an_open_heart_session_resumes(heart):
    client, child = heart
    record_world_change(
        child, location_slug="firepeak-volcano", change_type="UNLOCK", change_key=VOLCANO_DONE
    )
    first = post(client, f"{base(child)}regions/{HEART}/session/").json()
    # Even if the gate's key were later removed (a reset), the open session is not taken away.
    from apps.progression.models import WorldChange

    WorldChange.objects.filter(child=child, change_key=VOLCANO_DONE).delete()
    again = post(client, f"{base(child)}regions/{HEART}/session/")
    assert again.status_code == 200
    assert again.json()["sessionId"] == first["sessionId"]


# --- a story chapter filed under the Place its story unlocks still starts (M-SEC-1) ------------

DRAGON_CHAPTER = "dragon-chapter-1-broken-path"


def file_chapter_under_its_place(slug: str, place: str) -> Adventure:
    """LAI 03's M-SEC-1 move: the chapter's Adventure is filed under the secret Place."""
    adventure = Adventure.objects.get(slug=slug)
    adventure.location = Location.objects.get(slug=place)
    adventure.save(update_fields=["location"])
    return adventure


def test_a_chapter_starts_under_the_place_its_own_story_unlocks(a):
    client, child, _region = a
    file_chapter_under_its_place(DRAGON_CHAPTER, "dragons-sanctuary")
    response = post(client, f"{base(child)}adventures/{DRAGON_CHAPTER}/session/")
    assert response.status_code == 201


def test_a_non_chapter_adventure_under_a_locked_place_is_still_refused(a):
    client, child, _region = a
    adventure = file_chapter_under_its_place("repair-the-moonlight-bridge", "dragons-sanctuary")
    response = post(client, f"{base(child)}adventures/{adventure.slug}/session/")
    assert response.status_code == 409


def test_a_chapter_still_needs_its_island(a):
    client, child, _region = a
    adventure = file_chapter_under_its_place(DRAGON_CHAPTER, "dragons-sanctuary")
    lock_island(adventure.location.world)
    assert post(client, f"{base(child)}adventures/{DRAGON_CHAPTER}/session/").status_code == 409


def heart_area(client, child) -> dict:
    response = client.get(f"{base(child)}islands/")
    assert response.status_code == 200
    for island in response.json()["islands"]:
        for place in island["places"]:
            if place["placeId"] == "firepeak-heart":
                return place["area"]
    raise AssertionError("firepeak-heart is not listed")


def test_islands_reports_the_heart_locked_with_what_it_needs(heart):
    client, child = heart
    area = heart_area(client, child)
    assert area["available"] is False
    assert area["lockedReason"] == "PREREQUISITES_NOT_MET"
    assert area["prerequisites"] == [{"type": "WORLD_CHANGE_PRESENT", "changeKey": VOLCANO_DONE}]


def test_islands_drops_the_heart_prerequisite_once_firepeak_is_finished(heart):
    client, child = heart
    record_world_change(
        child, location_slug="firepeak-volcano", change_type="UNLOCK", change_key=VOLCANO_DONE
    )
    area = heart_area(client, child)
    assert area["lockedReason"] != "PREREQUISITES_NOT_MET"
    assert area["prerequisites"] == []
