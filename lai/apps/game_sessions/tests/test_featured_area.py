"""AP-05: the staff-featured 3D Area or Adventure on the child Home dashboard (`home/` `featured`).

Built on the real content export and the Treasure Cove seed (`treasure` fixture), which features
the cove, enabled (owner decision 2026-12-16), once. The families' children are Pathfinders.
"""

import json
from datetime import timedelta
from types import SimpleNamespace

import pytest
from django.contrib import admin
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import ProtectedError
from django.test import RequestFactory
from django.utils import timezone

from apps.catalog.models import Adventure, Location, World
from apps.core.content_status import ContentStatus
from apps.game_sessions.discovery import region_entries, visible_regions
from apps.progression.models import WorldChange
from apps.regions.admin import FeaturedDestinationAdmin
from apps.regions.models import FeaturedDestination, FeaturedSeedMarker, WorldRegion
from apps.regions.treasure_rush_seed import FEATURED_SEED_KEY, seed_treasure_rush

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REGION = "treasure-rush-cove"


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


@pytest.fixture
def a(treasure, api):
    return api(treasure.families.a), treasure.families.a1


def featured(client, child):
    response = client.get(f"{base(child)}home/")
    assert response.status_code == 200
    return response.json()["featured"]


def cove_slot() -> FeaturedDestination:
    return FeaturedDestination.objects.get(region__region_id=REGION)


def lock_the_bay(change_key: str = "AP05_TEST_OPEN") -> None:
    place = Location.objects.get(slug="pirate-builder-bay")
    place.source = {**(place.source or {}), "unlockRequirement": {"changeKey": change_key}}
    place.save(update_fields=["source"])


# --- the seed ----------------------------------------------------------------------------------


def test_the_seed_features_the_cove_enabled_once(treasure, api):
    slot = cove_slot()
    assert slot.enabled is True and slot.adventure is None and slot.headline == ""
    assert FeaturedSeedMarker.objects.filter(key=FEATURED_SEED_KEY).exists()
    client, child = api(treasure.families.a), treasure.families.a1
    body = featured(client, child)
    assert body["kind"] == "AREA" and body["adventure"] is None
    assert body["region"]["regionId"] == REGION


def test_once_featured_the_cove_is_offered_to_an_eligible_child(a):
    client, child = a
    body = featured(client, child)
    assert body["headline"] is None
    region = body["region"]
    assert region["regionId"] == REGION and region["title"] == "Treasure Cove"
    assert region["location"]["slug"] == "pirate-builder-bay"
    assert region["available"] is True and region["resume"] is None


def test_a_reseed_keeps_what_staff_changed(a):
    slot = cove_slot()
    slot.enabled = False
    slot.headline = "Pip needs you"
    slot.order = 7
    slot.save()
    seed_treasure_rush()
    seed_treasure_rush()
    assert FeaturedDestination.objects.filter(region__region_id=REGION).count() == 1
    slot.refresh_from_db()
    assert slot.enabled is False and slot.headline == "Pip needs you" and slot.order == 7


def test_a_reseed_never_recreates_a_record_staff_deleted(a):
    client, child = a
    FeaturedDestination.objects.all().delete()
    seed_treasure_rush()
    assert not FeaturedDestination.objects.exists()
    assert featured(client, child) is None


def test_a_reseed_keeps_a_record_staff_deleted_and_recreated(a, treasure):
    FeaturedDestination.objects.all().delete()
    mine = FeaturedDestination.objects.create(
        region=treasure.region, enabled=False, order=3, headline="Mine"
    )
    seed_treasure_rush()
    assert list(FeaturedDestination.objects.values_list("pk", "enabled", "order", "headline")) == [
        (mine.pk, False, 3, "Mine")
    ]


def test_without_the_marker_a_record_staff_already_made_is_kept_and_marked(a, treasure):
    # A database where staff featured the cove before the seed's marker existed.
    FeaturedSeedMarker.objects.all().delete()
    FeaturedDestination.objects.update(enabled=False, headline="Theirs")
    seed_treasure_rush()
    assert list(FeaturedDestination.objects.values_list("enabled", "headline")) == [
        (False, "Theirs")
    ]
    assert FeaturedSeedMarker.objects.filter(key=FEATURED_SEED_KEY).exists()


# --- what staff set in Django Admin ------------------------------------------------------------


def test_the_staff_headline_is_shown(a):
    client, child = a
    FeaturedDestination.objects.filter(pk=cove_slot().pk).update(headline="Find Pip's treasure")
    assert featured(client, child)["headline"] == "Find Pip's treasure"


def test_a_disabled_record_features_nothing(a):
    client, child = a
    FeaturedDestination.objects.update(enabled=False)
    assert featured(client, child) is None


def test_no_record_features_nothing(a):
    client, child = a
    FeaturedDestination.objects.all().delete()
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
    FeaturedDestination.objects.filter(pk=cove_slot().pk).update(
        starts_at=None if starts is None else now + timedelta(days=starts),
        ends_at=None if ends is None else now + timedelta(days=ends),
    )
    assert (featured(client, child) is not None) is shown


def test_the_lowest_order_eligible_record_wins(a):
    client, child = a
    slot = cove_slot()
    FeaturedDestination.objects.filter(pk=slot.pk).update(order=5, headline="Second")
    FeaturedDestination.objects.create(region=slot.region, order=1, headline="First")
    assert featured(client, child)["headline"] == "First"
    # An ended record is skipped and the next eligible one is shown.
    FeaturedDestination.objects.filter(headline="First").update(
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


def make_the_cove_unplayable_for(band: str) -> None:
    """Keep the cove visible but give `band` nothing to play: no published chest challenge or
    puzzle for that band (`discovery.region_entries` then reports it not playable)."""
    region = WorldRegion.objects.get(region_id=REGION)
    for chest in region.chests.all():
        spec = chest.challenge_for(band)
        if spec is not None:
            type(spec).objects.filter(pk=spec.pk).update(status=ContentStatus.DRAFT)
    region.puzzles.update(status=ContentStatus.DRAFT)


def test_an_area_the_child_can_see_but_cannot_play_is_never_featured_by_the_server(a):
    """LAI-11 (#498): the server itself withholds it; the client's re-check is not relied on."""
    client, child = a
    make_the_cove_unplayable_for(child.age_band)
    entries = region_entries(child, visible_regions(child))
    cove = next(e for e in entries if e.region.region_id == REGION)
    assert cove.playable is False and cove.open_session is None  # visible, but not playable
    assert featured(client, child) is None


def test_ineligible_records_never_crowd_out_an_eligible_one(a, treasure):
    """The per-child filter runs before any cap: many earlier ineligible records still leave the
    eligible one featured."""
    client, child = a
    slot = cove_slot()
    slot.order = 1000
    slot.save(update_fields=["order"])
    blocked = list(Adventure.objects.order_by("pk")[:15])
    assert len(blocked) == 15
    Adventure.objects.filter(pk__in=[b.pk for b in blocked]).update(active=False)  # not startable
    FeaturedDestination.objects.bulk_create(
        FeaturedDestination(adventure=b, enabled=True, order=i) for i, b in enumerate(blocked)
    )
    body = featured(client, child)
    assert body is not None and body["region"]["regionId"] == REGION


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
    FeaturedDestination.objects.filter(pk=cove_slot().pk).update(headline="Only for family A")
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
    slot = FeaturedDestination(region=treasure.region, headline="Treasure — now")
    with pytest.raises(ValidationError) as error:
        slot.full_clean()
    assert "headline" in error.value.message_dict


def test_the_window_must_end_after_it_starts(treasure):
    now = timezone.now()
    slot = FeaturedDestination(
        region=treasure.region, starts_at=now, ends_at=now - timedelta(days=1)
    )
    with pytest.raises(ValidationError) as error:
        slot.full_clean()
    assert "ends_at" in error.value.message_dict


def test_the_database_refuses_a_window_that_ends_before_it_starts(treasure):
    now = timezone.now()
    with pytest.raises(IntegrityError), transaction.atomic():
        FeaturedDestination.objects.create(
            region=treasure.region, starts_at=now, ends_at=now - timedelta(days=1)
        )


@pytest.mark.parametrize(
    "headline",
    [
        "Treasure \u2013 now",
        "Treasure - now",
        " Treasure",
        "Visit https://example.com",
        "<b>Hi</b>",
    ],
)
def test_a_headline_that_is_not_plain_readable_copy_is_rejected(treasure, headline):
    slot = FeaturedDestination(region=treasure.region, headline=headline)
    with pytest.raises(ValidationError) as error:
        slot.full_clean()
    assert "headline" in error.value.message_dict


def test_a_hyphenated_word_is_fine(treasure):
    FeaturedDestination(region=treasure.region, headline="A tree-house adventure").full_clean()


def bridge():
    return Adventure.objects.get(slug="repair-the-moonlight-bridge")


def test_a_record_must_point_at_exactly_one_destination(treasure):
    with pytest.raises(ValidationError) as error:
        FeaturedDestination(region=treasure.region, adventure=bridge()).full_clean()
    assert "adventure" in error.value.message_dict
    with pytest.raises(ValidationError) as error:
        FeaturedDestination().full_clean()
    assert "region" in error.value.message_dict
    FeaturedDestination(region=treasure.region).full_clean()
    FeaturedDestination(adventure=bridge()).full_clean()


@pytest.mark.parametrize("both", [True, False])
def test_the_database_refuses_both_or_neither_destination(treasure, both):
    values = {"region": treasure.region, "adventure": bridge()} if both else {}
    with pytest.raises(IntegrityError) as error, transaction.atomic():
        FeaturedDestination.objects.create(**values)
    assert "featured_destination_exactly_one_target" in str(error.value)


def test_featured_content_cannot_be_deleted_from_under_the_record(treasure):
    FeaturedDestination.objects.create(adventure=bridge())
    with pytest.raises(ProtectedError), transaction.atomic():
        bridge().delete()
    with pytest.raises(ProtectedError), transaction.atomic():
        WorldRegion.objects.get(region_id=REGION).delete()


def _request(**user):
    request = RequestFactory().get("/admin/")
    request.user = SimpleNamespace(
        **{"is_authenticated": True, "is_active": True, "is_staff": False, "is_superuser": False}
        | user
    )
    return request


def test_staff_author_it_in_django_admin_and_nobody_else_can():
    assert isinstance(admin.site._registry[FeaturedDestination], FeaturedDestinationAdmin)
    model_admin = admin.site._registry[FeaturedDestination]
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
