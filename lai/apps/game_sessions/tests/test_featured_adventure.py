"""AP-05: a staff-featured catalog Adventure on the child Home dashboard (`home/` `featured`).

The adventure branch reuses the Adventure entry gate's START rule (`lifecycle_views.
may_start_new`: active adventure, Place and Island; the child's band; `discovery.entry_open`),
so it is featured exactly when `GET adventures/<slug>/entry/` would offer START. Built on the
real content export (`treasure` fixture); the families' children are Pathfinders, and
`repair-the-moonlight-bridge` is the Pathfinders' Pirate Builder Bay adventure.
"""

import json
import uuid
from datetime import timedelta

import pytest
from django.utils import timezone

from apps.catalog.models import Adventure, Location, World
from apps.game_sessions import services
from apps.game_sessions.featured import adventure_open_to
from apps.game_sessions.lifecycle_views import may_start_new
from apps.game_sessions.models import AdventureSession
from apps.progression.models import WorldChange
from apps.regions.models import FeaturedDestination
from apps.seasons.models import Availability, SeasonalEvent

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

SLUG = "repair-the-moonlight-bridge"
OTHER_BAND = "the-tide-gate-calculation"  # Explorers only


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


def home(client, child) -> dict:
    response = client.get(f"{base(child)}home/")
    assert response.status_code == 200
    return response.json()


def featured(client, child):
    return home(client, child)["featured"]


def entry(client, child, slug=SLUG):
    return client.get(f"{base(child)}adventures/{slug}/entry/")


@pytest.fixture
def a(treasure, api):
    """Only the bridge Adventure is featured (the seeded cove record is switched off)."""
    FeaturedDestination.objects.update(enabled=False)
    FeaturedDestination.objects.create(
        adventure=Adventure.objects.get(slug=SLUG), headline="Fix the bridge"
    )
    return api(treasure.families.a), treasure.families.a1


def assert_not_featured_and_gate_agrees(client, child, slug=SLUG):
    """Never advertised, and the entry gate refuses a NEW start too (same rule, no drift)."""
    assert featured(client, child) is None
    response = entry(client, child, slug)
    assert response.status_code == 404 or response.json()["mayStartNew"] is False


# --- the payload -------------------------------------------------------------------------------


def test_an_eligible_child_is_offered_the_adventure_with_the_places_slug_from_django(a):
    client, child = a
    body = featured(client, child)
    assert body == {
        "kind": "ADVENTURE",
        "headline": "Fix the bridge",
        "region": None,
        "adventure": {
            "adventureId": SLUG,
            "title": Adventure.objects.get(slug=SLUG).title,
            "ageBands": ["PATHFINDER"],
            "location": {"slug": "pirate-builder-bay", "title": "Pirate Builder Bay"},
            "available": True,
            "state": "NEW",
        },
    }
    # The entry gate the dashboard links to agrees: START is offered.
    gate = entry(client, child).json()
    assert gate["mayStartNew"] is True and "START" in gate["actions"]


def test_the_location_slug_is_the_adventures_own_stored_place_slug(a):
    client, child = a
    Adventure.objects.filter(slug=SLUG).update(location_slug="pirate-builder-bay")
    assert featured(client, child)["adventure"]["location"]["slug"] == (
        Adventure.objects.get(slug=SLUG).location_slug
    )


def test_an_open_attempt_is_reported_in_progress_so_the_dashboard_says_continue(a):
    client, child = a
    response = client.post(
        f"{base(child)}adventures/{SLUG}/entry/start/",
        json.dumps({"requestId": str(uuid.uuid4())}),
        content_type="application/json",
    )
    assert response.status_code in (200, 201), response.content
    assert featured(client, child)["adventure"]["state"] == "IN_PROGRESS"


def test_reading_home_never_starts_a_session(a):
    client, child = a
    featured(client, child)
    assert not AdventureSession.objects.for_child(child).exists()


# --- eligibility: one test per rule, each the entry gate's own ---------------------------------


def test_another_age_band_is_never_featured(a):
    client, child = a
    FeaturedDestination.objects.filter(adventure__isnull=False).update(
        adventure=Adventure.objects.get(slug=OTHER_BAND)
    )
    assert_not_featured_and_gate_agrees(client, child, OTHER_BAND)


def test_an_unpublished_adventure_is_never_featured(a):
    client, child = a
    Adventure.objects.filter(slug=SLUG).update(active=False)
    assert_not_featured_and_gate_agrees(client, child)


def test_an_inactive_place_or_island_is_never_featured(a):
    client, child = a
    Location.objects.filter(slug="pirate-builder-bay").update(active=False)
    assert_not_featured_and_gate_agrees(client, child)
    Location.objects.filter(slug="pirate-builder-bay").update(active=True)
    World.objects.filter(locations__slug="pirate-builder-bay").update(active=False)
    assert_not_featured_and_gate_agrees(client, child)


def test_an_unmet_place_prerequisite_is_never_featured_until_the_child_earns_it(a, treasure):
    client, child = a
    place = Location.objects.get(slug="pirate-builder-bay")
    place.source = {**(place.source or {}), "unlockRequirement": {"changeKey": "AP05_ADV_OPEN"}}
    place.save(update_fields=["source"])
    assert_not_featured_and_gate_agrees(client, child)
    # Another child's unlock does not count.
    WorldChange.objects.create(
        child=treasure.families.a2,
        location_slug="pirate-builder-bay",
        change_type="UNLOCK",
        change_key="AP05_ADV_OPEN",
        created_at=timezone.now(),
    )
    assert featured(client, child) is None
    WorldChange.objects.create(
        child=child,
        location_slug="pirate-builder-bay",
        change_type="UNLOCK",
        change_key="AP05_ADV_OPEN",
        created_at=timezone.now(),
    )
    assert featured(client, child)["adventure"]["adventureId"] == SLUG


def test_an_island_the_child_cannot_sail_to_yet_is_never_featured(a):
    client, child = a
    island = Location.objects.get(slug="pirate-builder-bay").world
    World.objects.filter(pk=island.pk).update(
        is_home=False,
        source={**(island.source or {}), "travelRequirement": {"anyOfChangeKeys": ["AP05_SAIL"]}},
    )
    assert_not_featured_and_gate_agrees(client, child)


def test_an_out_of_season_place_is_never_featured(a):
    client, child = a
    away = timezone.localdate() + timedelta(days=100)
    if (away.month, away.day) == (2, 29):
        away += timedelta(days=1)
    event = SeasonalEvent.objects.create(
        slug="ap05-off-season",
        title="Off season",
        availability=Availability.WINDOW_ONLY,
        window_start_month=away.month,
        window_start_day=away.day,
        window_end_month=away.month,
        window_end_day=away.day,
    )
    event.places.add(Location.objects.get(slug="pirate-builder-bay"))
    assert_not_featured_and_gate_agrees(client, child)


def test_another_familys_child_home_is_404_with_no_featured_leak(a, treasure, api):
    families = treasure.families
    response = api(families.a).get(f"{base(families.b1)}home/")
    assert response.status_code == 404
    assert "Fix the bridge" not in response.content.decode()


def test_the_rule_is_the_entry_gates_rule(a):
    """`adventure_open_to` is `may_start_new`, for every adventure in the export."""
    _, child = a
    for adventure in Adventure.objects.select_related("location__world", "world"):
        assert adventure_open_to(child, adventure) is may_start_new(child, adventure)


# --- schedule and order ------------------------------------------------------------------------


def test_the_window_applies_on_top(a):
    client, child = a
    now = timezone.now()
    FeaturedDestination.objects.filter(adventure__isnull=False).update(
        starts_at=now + timedelta(days=1)
    )
    assert featured(client, child) is None
    FeaturedDestination.objects.filter(adventure__isnull=False).update(
        starts_at=now - timedelta(days=2), ends_at=now - timedelta(days=1)
    )
    assert featured(client, child) is None


def test_the_lowest_order_eligible_record_wins_across_kinds(a, treasure):
    client, child = a
    FeaturedDestination.objects.filter(adventure__isnull=False).update(order=5)
    FeaturedDestination.objects.filter(region__isnull=False).update(enabled=True, order=1)
    assert featured(client, child)["kind"] == "AREA"
    FeaturedDestination.objects.filter(region__isnull=False).update(order=9)
    assert featured(client, child)["kind"] == "ADVENTURE"
    # An ineligible first choice falls through to the next eligible record.
    FeaturedDestination.objects.filter(adventure__isnull=False).update(order=0)
    Adventure.objects.filter(slug=SLUG).update(active=False)
    assert featured(client, child)["kind"] == "AREA"


def test_resume_still_comes_first_in_the_payload_order(a):
    """The server reports both; the client orders Continue, Featured, Return, Start."""
    client, child = a
    FeaturedDestination.objects.filter(region__isnull=False).update(enabled=True, order=9)
    client.post(
        f"{base(child)}regions/treasure-rush-cove/session/",
        json.dumps({}),
        content_type="application/json",
    )
    body = home(client, child)
    assert [r["regionId"] for r in body["resume"]] == ["treasure-rush-cove"]
    assert body["featured"]["kind"] == "ADVENTURE"


def test_services_start_is_not_called_by_home(a, monkeypatch):
    client, child = a

    def refuse(*args, **kwargs):  # pragma: no cover - fails the test if reached
        raise AssertionError("home must never start a session")

    monkeypatch.setattr(services, "start_or_resume_session", refuse)
    assert featured(client, child)["adventure"]["state"] == "NEW"
