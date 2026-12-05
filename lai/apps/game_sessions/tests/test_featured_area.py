"""AP-05 (Trello #126): the staff-chosen featured 3D Area on the child Home dashboard.

Built on the real content export and the Treasure Cove seed (`treasure` fixture), which creates
the cove's featured record. The families' children are Pathfinders.
"""

import json
from datetime import timedelta

import pytest
from django.contrib import admin
from django.core.exceptions import ValidationError
from django.utils import timezone

from apps.catalog.models import Location
from apps.core.content_status import ContentStatus
from apps.progression.models import WorldChange
from apps.regions.models import FeaturedArea, WorldRegion
from apps.regions.treasure_rush_seed import seed_treasure_rush

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REGION = "treasure-rush-cove"


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


@pytest.fixture
def a(treasure, api):
    return api(treasure.families.a), treasure.families.a1


def featured(client, child):
    return client.get(f"{base(child)}home/").json()["featured"]


def cove_slot() -> FeaturedArea:
    return FeaturedArea.objects.get(region__region_id=REGION)


# --- the seed ----------------------------------------------------------------------------------


def test_the_seed_features_treasure_cove_for_an_eligible_child(a):
    client, child = a
    body = featured(client, child)
    assert body["headline"] is None
    region = body["region"]
    assert region["regionId"] == REGION and region["title"] == "Treasure Cove"
    assert region["location"]["slug"] == "pirate-builder-bay"
    assert region["available"] is True and region["resume"] is None


def test_the_seed_is_create_only_and_keeps_what_staff_changed(a):
    slot = cove_slot()
    slot.enabled = False
    slot.headline = "Pip needs you"
    slot.save()
    seed_treasure_rush()
    assert FeaturedArea.objects.filter(region__region_id=REGION).count() == 1
    slot.refresh_from_db()
    assert slot.enabled is False and slot.headline == "Pip needs you"


# --- what staff set in Django Admin ------------------------------------------------------------


def test_the_staff_headline_is_shown(a):
    client, child = a
    FeaturedArea.objects.filter(pk=cove_slot().pk).update(headline="Find Pip's treasure")
    assert featured(client, child)["headline"] == "Find Pip's treasure"


def test_a_disabled_record_features_nothing(a):
    client, child = a
    FeaturedArea.objects.update(enabled=False)
    assert featured(client, child) is None


def test_no_record_features_nothing(a):
    client, child = a
    FeaturedArea.objects.all().delete()
    assert featured(client, child) is None


@pytest.mark.parametrize(
    ("starts", "ends", "shown"),
    [
        (-1, None, True),
        (1, None, False),  # not started yet
        (None, -1, False),  # ended
        (-2, 2, True),
        (None, None, True),
    ],
)
def test_the_window_decides_when_it_is_shown(a, starts, ends, shown):
    client, child = a
    now = timezone.now()
    FeaturedArea.objects.filter(pk=cove_slot().pk).update(
        starts_at=None if starts is None else now + timedelta(days=starts),
        ends_at=None if ends is None else now + timedelta(days=ends),
    )
    assert (featured(client, child) is not None) is shown


def test_the_lowest_order_eligible_record_wins(a):
    client, child = a
    slot = cove_slot()
    FeaturedArea.objects.filter(pk=slot.pk).update(order=5, headline="Second")
    FeaturedArea.objects.create(region=slot.region, order=1, headline="First")
    assert featured(client, child)["headline"] == "First"
    # An ended record is skipped and the next eligible one is shown.
    FeaturedArea.objects.filter(headline="First").update(
        ends_at=timezone.now() - timedelta(hours=1)
    )
    assert featured(client, child)["headline"] == "Second"


# --- eligibility: locked or unpublished content is never offered --------------------------------


@pytest.mark.parametrize("status", [ContentStatus.DRAFT, ContentStatus.RETIRED])
def test_an_unpublished_area_is_never_featured(a, status):
    client, child = a
    WorldRegion.objects.filter(region_id=REGION).update(status=status)
    assert featured(client, child) is None


def test_an_area_outside_the_childs_age_band_is_never_featured(a):
    client, child = a
    WorldRegion.objects.filter(region_id=REGION).update(age_bands=["EXPLORER"])
    assert featured(client, child) is None


def test_an_inactive_place_is_never_featured(a):
    client, child = a
    Location.objects.filter(slug="pirate-builder-bay").update(active=False)
    assert featured(client, child) is None


def test_a_locked_place_is_featured_only_once_the_child_unlocks_it(a):
    client, child = a
    place = Location.objects.get(slug="pirate-builder-bay")
    place.source = {**(place.source or {}), "unlockRequirement": {"changeKey": "AP05_TEST_OPEN"}}
    place.save(update_fields=["source"])
    assert featured(client, child) is None
    WorldChange.objects.create(
        child=child,
        location_slug="pirate-builder-bay",
        change_type="UNLOCK",
        change_key="AP05_TEST_OPEN",
        created_at=timezone.now(),
    )
    assert featured(client, child)["region"]["regionId"] == REGION


def test_another_childs_unlock_does_not_feature_a_locked_place(a, treasure):
    client, child = a
    place = Location.objects.get(slug="pirate-builder-bay")
    place.source = {**(place.source or {}), "unlockRequirement": {"changeKey": "AP05_TEST_OPEN"}}
    place.save(update_fields=["source"])
    WorldChange.objects.create(
        child=treasure.families.a2,
        location_slug="pirate-builder-bay",
        change_type="UNLOCK",
        change_key="AP05_TEST_OPEN",
        created_at=timezone.now(),
    )
    assert featured(client, child) is None


# --- an open adventure ---------------------------------------------------------------------------


def test_an_open_session_is_reported_so_the_card_says_continue(a):
    client, child = a
    response = client.post(
        f"{base(child)}regions/{REGION}/session/", json.dumps({}), content_type="application/json"
    )
    session_id = response.json()["sessionId"]
    body = featured(client, child)
    assert body["region"]["resume"]["sessionId"] == session_id
    assert body["region"]["status"] == "IN_PROGRESS"


# --- the model and Django Admin -----------------------------------------------------------------


def test_a_headline_with_a_dash_is_rejected(treasure):
    slot = FeaturedArea(region=treasure.region, headline="Treasure — now")
    with pytest.raises(ValidationError) as error:
        slot.full_clean()
    assert "headline" in error.value.message_dict


def test_the_window_must_end_after_it_starts(treasure):
    now = timezone.now()
    slot = FeaturedArea(region=treasure.region, starts_at=now, ends_at=now - timedelta(days=1))
    with pytest.raises(ValidationError) as error:
        slot.full_clean()
    assert "ends_at" in error.value.message_dict


def test_staff_manage_it_in_django_admin():
    assert FeaturedArea in admin.site._registry
