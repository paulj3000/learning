"""AP-05: the staff-chosen featured 3D Area on the child Home dashboard (`home/` `featured`).

Built on the real content export and the Treasure Cove seed (`treasure` fixture), which creates
the cove's featured record disabled (an owner decision whether to feature it by default). The `a`
fixture enables it, as staff would in Django Admin. The families' children are Pathfinders.
"""

import json
from datetime import timedelta
from types import SimpleNamespace

import pytest
from django.contrib import admin
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.test import RequestFactory
from django.utils import timezone

from apps.catalog.models import Location, World
from apps.core.content_status import ContentStatus
from apps.progression.models import WorldChange
from apps.regions.admin import FeaturedAreaAdmin
from apps.regions.models import FeaturedArea, WorldRegion
from apps.regions.treasure_rush_seed import seed_treasure_rush

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REGION = "treasure-rush-cove"


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


@pytest.fixture
def a(treasure, api):
    FeaturedArea.objects.filter(region__region_id=REGION).update(enabled=True)
    return api(treasure.families.a), treasure.families.a1


def featured(client, child):
    response = client.get(f"{base(child)}home/")
    assert response.status_code == 200
    return response.json()["featured"]


def cove_slot() -> FeaturedArea:
    return FeaturedArea.objects.get(region__region_id=REGION)


def lock_the_bay(change_key: str = "AP05_TEST_OPEN") -> None:
    place = Location.objects.get(slug="pirate-builder-bay")
    place.source = {**(place.source or {}), "unlockRequirement": {"changeKey": change_key}}
    place.save(update_fields=["source"])


# --- the seed ----------------------------------------------------------------------------------


def test_the_seed_creates_the_cove_record_disabled_so_nothing_is_featured(treasure, api):
    assert cove_slot().enabled is False
    client, child = api(treasure.families.a), treasure.families.a1
    assert featured(client, child) is None


def test_once_staff_enable_it_the_cove_is_featured_for_an_eligible_child(a):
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


# --- eligibility: deny by default, locked or unpublished content is never offered ---------------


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


def test_an_island_the_child_cannot_sail_to_yet_is_never_featured(a):
    client, child = a
    island = Location.objects.get(slug="pirate-builder-bay").world
    World.objects.filter(pk=island.pk).update(
        is_home=False,
        source={**(island.source or {}), "travelRequirement": {"anyOfChangeKeys": ["AP05_SAIL"]}},
    )
    assert featured(client, child) is None


def test_a_locked_place_is_featured_only_once_the_child_unlocks_it(a):
    client, child = a
    lock_the_bay()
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
    lock_the_bay()
    WorldChange.objects.create(
        child=treasure.families.a2,
        location_slug="pirate-builder-bay",
        change_type="UNLOCK",
        change_key="AP05_TEST_OPEN",
        created_at=timezone.now(),
    )
    assert featured(client, child) is None


# --- authorization: a parent reads only their own child's home -----------------------------------


def test_another_familys_child_home_is_refused_with_no_featured_leak(treasure, api):
    families = treasure.families
    FeaturedArea.objects.filter(pk=cove_slot().pk).update(headline="Only for family A")
    response = api(families.a).get(f"{base(families.b1)}home/")
    assert response.status_code == 404
    body = response.content.decode()
    assert "Only for family A" not in body and "featured" not in body
    assert api().get(f"{base(families.a1)}home/").status_code == 401


# --- an open adventure -------------------------------------------------------------------------


def test_an_open_session_is_reported_so_the_dashboard_says_continue(a):
    client, child = a
    response = client.post(
        f"{base(child)}regions/{REGION}/session/", json.dumps({}), content_type="application/json"
    )
    session_id = response.json()["sessionId"]
    body = client.get(f"{base(child)}home/").json()
    assert body["featured"]["region"]["resume"]["sessionId"] == session_id
    assert body["featured"]["region"]["status"] == "IN_PROGRESS"
    # The same Area is in `resume`, which the client puts first.
    assert [r["regionId"] for r in body["resume"]] == [REGION]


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


def test_the_database_refuses_a_window_that_ends_before_it_starts(treasure):
    now = timezone.now()
    with pytest.raises(IntegrityError), transaction.atomic():
        FeaturedArea.objects.create(
            region=treasure.region, starts_at=now, ends_at=now - timedelta(days=1)
        )


def _request(**user):
    request = RequestFactory().get("/admin/")
    request.user = SimpleNamespace(
        **{"is_authenticated": True, "is_active": True, "is_staff": False, "is_superuser": False}
        | user
    )
    return request


def test_staff_author_it_in_django_admin_and_nobody_else_can():
    assert isinstance(admin.site._registry[FeaturedArea], FeaturedAreaAdmin)
    model_admin = admin.site._registry[FeaturedArea]
    staff = _request(is_staff=True)
    assert model_admin.has_view_permission(staff)
    assert model_admin.has_add_permission(staff)
    assert model_admin.has_change_permission(staff)
    for denied in (
        _request(),  # a signed-in non-staff account (a parent)
        _request(is_authenticated=False),
        _request(is_staff=True, is_active=False),
    ):
        assert not model_admin.has_view_permission(denied)
        assert not model_admin.has_add_permission(denied)
        assert not model_admin.has_change_permission(denied)
        assert not model_admin.has_delete_permission(denied)
