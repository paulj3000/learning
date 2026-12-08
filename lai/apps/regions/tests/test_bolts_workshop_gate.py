"""D1 (owner, 2026-12-08): Bolt's Workshop has a server destination record and a Django-enforced
unlock, `ROBOT_RESCUE_COMPLETE`, before the 3D workshop is finished.

The 3D Area row (`bolts_workshop_seed`) puts the workshop under the LAI-NAV-06 G1 gate: the
bootstrap answers 404 and a session start 409 `content_unavailable` until the robot-rescue story
is finished, for a direct URL, a refresh or a replayed request alike. The key is protected and
story-produced, so the client cannot write it. The families' children are Pathfinders.
"""

import json

import pytest
from django.core.management import call_command
from django.test import override_settings

from apps.catalog.models import Location
from apps.core.content_status import ContentStatus
from apps.game_sessions.models import AdventureSession, SessionKind
from apps.progression import protected_changes
from apps.progression.models import WorldChange
from apps.progression.services import record_world_change
from apps.regions.bolts_workshop_publish import publish_bolts_workshop
from apps.regions.bolts_workshop_seed import (
    PLACE_SLUG,
    REGION_ID,
    UNLOCK_KEY,
    seed_bolts_workshop,
)
from apps.regions.models import WorldRegion
from apps.regions.treasure_rush_publish import PublishRefused

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

STORY_PLACE = "robot-repair-reef"  # where the robot-rescue story records its completion


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def published_workshop() -> WorldRegion:
    seed_bolts_workshop()
    WorldRegion.objects.filter(region_id=REGION_ID).update(status=ContentStatus.PUBLISHED)
    return WorldRegion.objects.get(region_id=REGION_ID)


def finish_robot_rescue(child) -> None:
    """What the server records when the child finishes the robot-rescue story."""
    record_world_change(
        child, location_slug=STORY_PLACE, change_type="STORY_COMPLETED", change_key=UNLOCK_KEY
    )


@pytest.fixture
def workshop(treasure, api):
    published_workshop()
    return api(treasure.families.a), treasure.families.a1


def sessions(child):
    return AdventureSession.objects.filter(
        child=child, kind=SessionKind.REGION, region_id=REGION_ID
    )


# --- the record -------------------------------------------------------------------------------


def test_the_area_is_filed_under_the_place_with_the_robot_rescue_unlock(treasure):
    seed_bolts_workshop()
    region = WorldRegion.objects.select_related("location").get(region_id=REGION_ID)
    assert region.location.slug == PLACE_SLUG
    assert region.status == ContentStatus.DRAFT
    assert region.location.source["unlockRequirement"] == {"changeKey": UNLOCK_KEY}
    assert region.age_bands == []  # every band the Island supports


def test_the_seed_is_create_only_and_keeps_an_administrators_edits(treasure):
    assert seed_bolts_workshop()  # creates the Area and its spawn point
    region = WorldRegion.objects.get(region_id=REGION_ID)
    region.title = "Bolt's Busy Workshop"
    region.save(update_fields=["title"])
    assert seed_bolts_workshop() == []
    assert WorldRegion.objects.get(region_id=REGION_ID).title == "Bolt's Busy Workshop"


def test_the_seed_command_needs_the_place(treasure, monkeypatch):
    from django.core.management.base import CommandError

    from apps.regions import bolts_workshop_seed

    monkeypatch.setattr(bolts_workshop_seed, "PLACE_SLUG", "no-such-place")
    with pytest.raises(CommandError):
        call_command("seed_bolts_workshop")
    assert not WorldRegion.objects.filter(region_id=REGION_ID).exists()


def test_publishing_is_refused_outside_local_development(treasure):
    seed_bolts_workshop()
    with override_settings(DEBUG=False, LAI_DEV_BOOTSTRAP_PUBLISH=False):
        with pytest.raises(PublishRefused):
            publish_bolts_workshop()
    assert WorldRegion.objects.get(region_id=REGION_ID).status == ContentStatus.DRAFT


def test_publish_passes_the_admin_area_checks(treasure):
    seed_bolts_workshop()
    with override_settings(DEBUG=True, LAI_DEV_BOOTSTRAP_PUBLISH=True):
        assert publish_bolts_workshop() == [REGION_ID]
        assert publish_bolts_workshop() == []
    assert WorldRegion.objects.get(region_id=REGION_ID).status == ContentStatus.PUBLISHED


# --- the lock ---------------------------------------------------------------------------------


def test_the_unlock_key_is_protected_and_story_produced():
    entry = protected_changes.lookup(UNLOCK_KEY)
    assert protected_changes.is_protected(UNLOCK_KEY)
    assert entry.location_slug == STORY_PLACE
    assert [p.kind for p in entry.producers] == [protected_changes.STORY]


def test_a_draft_workshop_is_closed_to_everyone(treasure, api):
    seed_bolts_workshop()
    client, child = api(treasure.families.a), treasure.families.a1
    finish_robot_rescue(child)
    assert client.get(f"{base(child)}regions/{REGION_ID}/").status_code == 404
    # The same not-found answer as an unknown 3D Area: an unpublished one is not revealed.
    assert post(client, f"{base(child)}regions/{REGION_ID}/session/").status_code == 404
    assert not sessions(child).exists()


def test_a_locked_workshop_deep_link_neither_loads_nor_starts(workshop):
    client, child = workshop
    for _ in range(2):  # a refresh or a replayed request gets the same answer
        assert client.get(f"{base(child)}regions/{REGION_ID}/").status_code == 404
        refused = post(client, f"{base(child)}regions/{REGION_ID}/session/")
        assert refused.status_code == 409
        assert refused.json()["error"]["code"] == "content_unavailable"
    assert not sessions(child).exists()


def test_the_client_cannot_write_the_unlock_key(workshop):
    client, child = workshop
    for place in (STORY_PLACE, PLACE_SLUG):
        forged = post(
            client,
            f"{base(child)}world-changes/",
            {"locationSlug": place, "changeType": "STORY_COMPLETED", "changeKey": UNLOCK_KEY},
        )
        assert forged.status_code == 400
    assert not WorldChange.objects.filter(child=child, change_key=UNLOCK_KEY).exists()
    assert client.get(f"{base(child)}regions/{REGION_ID}/").status_code == 404


def test_the_key_at_another_place_does_not_unlock(workshop):
    client, child = workshop
    record_world_change(
        child, location_slug=PLACE_SLUG, change_type="STORY_COMPLETED", change_key=UNLOCK_KEY
    )
    assert client.get(f"{base(child)}regions/{REGION_ID}/").status_code == 404


def test_the_workshop_opens_once_the_robot_is_rescued(workshop):
    client, child = workshop
    finish_robot_rescue(child)
    assert client.get(f"{base(child)}regions/{REGION_ID}/").status_code == 200
    first = post(client, f"{base(child)}regions/{REGION_ID}/session/")
    assert first.status_code == 201
    again = post(client, f"{base(child)}regions/{REGION_ID}/session/")
    assert again.status_code == 200  # re-entry resumes the same session
    assert again.json()["sessionId"] == first.json()["sessionId"]
    assert sessions(child).count() == 1


def test_one_childs_unlock_opens_nothing_for_a_sibling(workshop, treasure):
    client, child = workshop
    finish_robot_rescue(child)
    sibling = treasure.families.a2
    assert client.get(f"{base(sibling)}regions/{REGION_ID}/").status_code == 404
    assert post(client, f"{base(sibling)}regions/{REGION_ID}/session/").status_code == 409


def test_another_familys_child_is_not_found(workshop, treasure, api):
    _client, child = workshop
    finish_robot_rescue(child)
    other = api(treasure.families.b)
    assert other.get(f"{base(child)}regions/{REGION_ID}/").status_code == 404
    assert post(other, f"{base(child)}regions/{REGION_ID}/session/").status_code == 404
    assert not sessions(child).exists()


def test_an_inactive_place_closes_the_workshop(workshop):
    client, child = workshop
    finish_robot_rescue(child)
    Location.objects.filter(slug=PLACE_SLUG).update(active=False)
    assert client.get(f"{base(child)}regions/{REGION_ID}/").status_code == 404


def workshop_area(client, child) -> dict | None:
    response = client.get(f"{base(child)}islands/")
    assert response.status_code == 200
    for island in response.json()["islands"]:
        for place in island["places"]:
            if place["placeId"] == PLACE_SLUG:
                return place
    return None


def test_islands_lists_the_secret_place_and_its_area_only_once_unlocked(workshop):
    client, child = workshop
    assert workshop_area(client, child) is None  # a secret Place stays hidden until unlocked
    finish_robot_rescue(child)
    opened = workshop_area(client, child)
    assert opened is not None
    assert opened["area"]["regionId"] == REGION_ID
    assert opened["area"]["available"] is True
