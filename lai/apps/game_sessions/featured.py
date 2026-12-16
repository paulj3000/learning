"""AP-05: what the child Home dashboard features, chosen by staff in Django Admin.

`FeaturedDestination` points at a 3D Area or a catalog Adventure. This module only decides
which record, if any, THIS child is offered now. It has no access rules of its own: it reuses
the rules the routes that open each destination already apply, so the dashboard never
advertises something the child would be refused (contract R5, deny by default):

- a 3D Area: it must be in the child's home `region_entries` (published, active Place and
  Island, the child's band, an unlocked secret Place, not hidden by a season:
  `discovery.visible_regions`), playable for the band, its prerequisites met, and
  `discovery.region_entry_open` (Island unlock, seasons), as `POST regions/<id>/session/`
  checks. An Area the child already has open is offered too (a save is never taken away; the
  dashboard shows Continue for it first).
- an Adventure: `lifecycle_views.may_start_new`, the rule the Adventure entry gate
  (`GET adventures/<slug>/entry/`, entry contract v1) uses for START: `adventure_views._in_play`
  (the adventure, its Place and Island are active) and `adventure_views._may_start` (the child's
  band and `discovery.entry_open`: Island active, band, seasons, travel requirement; Place
  active, seasons, `unlockRequirement`, with the story-chapter exception).

The staff schedule (`enabled`, `starts_at`, `ends_at`) is applied on top; `order` decides
between several eligible records.
"""

from __future__ import annotations

from dataclasses import dataclass

from django.db.models import Q
from django.utils import timezone

from apps.catalog.models import Adventure
from apps.regions.models import FeaturedDestination

from . import lifecycle
from .discovery import RegionEntry, region_entry_open
from .lifecycle_views import may_start_new


@dataclass(frozen=True)
class FeaturedAdventure:
    adventure: Adventure
    #: The entry gate's state (`lifecycle.state_of`): NEW, IN_PROGRESS, COMPLETED or
    #: COMPLETED_WITH_ACTIVE_REPLAY. The client shows an open attempt as Continue.
    state: str


@dataclass(frozen=True)
class Featured:
    slot: FeaturedDestination
    region: RegionEntry | None = None
    adventure: FeaturedAdventure | None = None


def scheduled(now=None):
    """Enabled records whose window covers `now`, lowest `order` first.

    Not capped: eligibility is per child (`featured_destination`), so a fixed slice taken before
    it could let ineligible records crowd out an eligible one. Staff keep a handful at most, and
    `featured_destination` stops at the first eligible record.
    """
    now = now or timezone.now()
    return (
        FeaturedDestination.objects.filter(enabled=True)
        .filter(Q(starts_at__isnull=True) | Q(starts_at__lte=now))
        .filter(Q(ends_at__isnull=True) | Q(ends_at__gt=now))
        .select_related("adventure__location__world", "adventure__world")
        .order_by("order", "pk")
    )


def area_open_to(child, entry: RegionEntry | None) -> bool:
    if entry is None:  # not visible to this child at all (see the module docstring)
        return False
    if entry.open_session is not None:
        return True
    return (
        entry.playable
        and not entry.missing_prerequisites
        and region_entry_open(child, entry.region)
    )


def adventure_open_to(child, adventure: Adventure) -> bool:
    """Exactly the entry gate's START rule, so a featured Adventure is one the gate would open."""
    return may_start_new(child, adventure)


def featured_destination(child, entries: list[RegionEntry], now=None) -> Featured | None:
    """The first scheduled record this child may enter now, or None (deny by default)."""
    by_region = {entry.region.pk: entry for entry in entries}
    for slot in scheduled(now).iterator(chunk_size=20):
        if slot.region_id is not None:
            entry = by_region.get(slot.region_id)
            if area_open_to(child, entry):
                return Featured(slot, region=entry)
        elif slot.adventure_id is not None and adventure_open_to(child, slot.adventure):
            state = lifecycle.state_of(child, slot.adventure)
            return Featured(slot, adventure=FeaturedAdventure(slot.adventure, state))
    return None
