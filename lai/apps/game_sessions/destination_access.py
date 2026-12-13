"""NAV-ENGINE-02a: the one server rule for whether a child may open a navigation destination.

Every child-facing way into a Place or a 3D Area (the map, a card, a portal, a deep link, a
"Back to" exit) asks the same question: may this child START something there now? Django answers
it here, from the rules the routes already apply, so a client never decides access (contract R5):

- the Island: active, for the child's age band, not hidden by a seasonal window
  (`SeasonalIndex.world_visible`), and its travel requirement met (`island_unlock`);
- the Place: active, not hidden by a seasonal window, and its own `unlockRequirement` met
  (`place_unlocked`);
- the 3D Area: published, for the child's age band (`WorldRegion.supports_band`), and its
  prerequisites met (`REGION_PREREQUISITES`, LAI-NAV-06).

Three answers, and nothing else:

- `None`: **hidden**. Unknown, retired, inactive, out of season, another age band, or a secret
  Place not earned yet. A caller treats it exactly like an id that does not exist (404, or left
  out of a list), so nobody can tell "locked" from "unknown" (no existence oracle).
- `Access(open=False, ...)`: **visible but locked**. The child may see it and be told what opens
  it: an Island travel lock (its authored hint), or an Area prerequisite (the missing keys).
- `Access(open=True)`: **open**.

Resuming an open session is never decided here: a save is never taken away (LAI-NAV-06).
`entry_open` and `region_entry_open` in `discovery.py` give the same open/closed answer;
`tests/test_destination_access.py` proves the parity for every Place and Area.
"""

from __future__ import annotations

from dataclasses import dataclass

from apps.catalog.models import Location, World
from apps.core.content_status import ContentStatus
from apps.progression.services import world_change_keys
from apps.regions.models import WorldRegion
from apps.seasons.availability import SeasonalIndex

from .discovery import (
    MAX_ISLANDS,
    MAX_PLACES,
    MAX_REGIONS,
    island_unlock,
    missing_region_prerequisites,
    place_unlocked,
)

#: The contract version of `GET children/<id>/destinations/` (bump on a breaking change).
DESTINATIONS_VERSION = 1

ISLAND_LOCKED = "ISLAND_LOCKED"
PREREQUISITE = "PREREQUISITE"


@dataclass(frozen=True)
class Access:
    open: bool
    #: Why a visible destination is locked: `ISLAND_LOCKED` or `PREREQUISITE`; None when open.
    reason: str | None = None
    #: Authored, child-facing copy for an Island lock; None otherwise.
    hint: str | None = None
    #: The world changes an Area still needs (`PREREQUISITE`), in authored order.
    missing: tuple[str, ...] = ()


OPEN = Access(open=True)


class ChildAccess:
    """The facts every decision for one child needs, read once (world changes, seasons)."""

    def __init__(self, child):
        self.child = child
        self.band = child.age_band
        self.keys = world_change_keys(child)
        self.seasons = SeasonalIndex()

    @classmethod
    def band_start(cls, band: str) -> ChildAccess:
        """The decisions for any child of `band` who has changed nothing yet: no world changes,
        so only what is open from the start is open. Reads no child (LAI-AI-07 assembly: a
        draft quest is checked against the start of play for every band it serves)."""
        access = cls.__new__(cls)
        access.child = None
        access.band = band
        access.keys = set()
        access.seasons = SeasonalIndex()
        return access

    def island(self, world: World) -> Access | None:
        if (
            not world.active
            or self.band not in (world.supported_age_bands or [])
            or not self.seasons.world_visible(world)
        ):
            return None
        unlocked, hint = island_unlock(world, self.keys)
        return OPEN if unlocked else Access(open=False, reason=ISLAND_LOCKED, hint=hint)

    def place(self, place: Location) -> Access | None:
        island = self.island(place.world)
        if (
            island is None
            or not place.active
            or not self.seasons.place_visible(place)
            or not place_unlocked(place, self.keys)
        ):
            return None
        return island

    def area(self, region: WorldRegion) -> Access | None:
        if region.status != ContentStatus.PUBLISHED or not region.supports_band(self.band):
            return None
        place = self.place(region.location)
        if place is None or not place.open:
            return place
        missing = missing_region_prerequisites(region, self.keys)
        return Access(open=False, reason=PREREQUISITE, missing=missing) if missing else OPEN


def region_access(child, region_id: str) -> Access | None:
    """The decision for one 3D Area by its id; None when hidden or unknown."""
    region = (
        WorldRegion.objects.select_related("location__world").filter(region_id=region_id).first()
    )
    return None if region is None else ChildAccess(child).area(region)


def place_access(child, place_slug: str) -> Access | None:
    """The decision for one Place by its slug; None when hidden or unknown."""
    place = Location.objects.select_related("world").filter(slug=place_slug).first()
    return None if place is None else ChildAccess(child).place(place)


@dataclass(frozen=True)
class PlaceDecision:
    place: Location
    access: Access


@dataclass(frozen=True)
class AreaDecision:
    region: WorldRegion
    access: Access


def child_destinations(child) -> tuple[list[PlaceDecision], list[AreaDecision]]:
    """Every Place and 3D Area this child may see, with its decision; hidden ones are left out.

    Bounded like `islands/` and `regions/` (`MAX_ISLANDS`, `MAX_PLACES` per Island,
    `MAX_REGIONS`), in a stable order. Three queries, whatever the content size.
    """
    access = ChildAccess(child)
    worlds = list(World.objects.filter(active=True).order_by("sort_order", "slug")[:MAX_ISLANDS])
    world_ids = {w.pk for w in worlds}
    places: list[PlaceDecision] = []
    per_world: dict[object, int] = {}
    for place in (
        Location.objects.select_related("world")
        .filter(world_id__in=world_ids, active=True)
        .order_by("world__sort_order", "world__slug", "sort_order", "slug")
    ):
        if per_world.get(place.world_id, 0) >= MAX_PLACES:
            continue
        per_world[place.world_id] = per_world.get(place.world_id, 0) + 1
        decision = access.place(place)
        if decision is not None:
            places.append(PlaceDecision(place, decision))
    areas: list[AreaDecision] = []
    for region in (
        WorldRegion.objects.select_related("location__world")
        .filter(status=ContentStatus.PUBLISHED, location__world_id__in=world_ids)
        .order_by("location__world__sort_order", "location__sort_order", "region_id")[:MAX_REGIONS]
    ):
        decision = access.area(region)
        if decision is not None:
            areas.append(AreaDecision(region, decision))
    return places, areas
