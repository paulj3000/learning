"""Which published NPCs a child can reach (LAI-NAV-D1-F1, REV-05 P3-3). Owner: LAI 06.

A character placed only inside places or 3D Areas the child may not enter yet reveals nothing:
it is left out of the catalog, and its lines are not spoken. A placement counts only where the
child's own routes would serve it:
- a Place-level placement, at an active Place the child has unlocked (`discovery.place_open_to`);
- a 3D Area placement, in an Area of `discovery.visible_regions(child)`.

A character with no placement at all is not tied to any Place, so this rule leaves it to the band
rule alone, as before.
"""

from __future__ import annotations

from apps.catalog.models import Location
from apps.game_sessions import discovery

from . import published


class Reach:
    """One child's reachable scopes, computed once per request."""

    def __init__(self, child):
        self.child = child
        self._areas: set[str] | None = None
        self._places: dict[str, bool] = {}

    def _area_open(self, region_id: str) -> bool:
        if self._areas is None:
            self._areas = {r.region_id for r in discovery.visible_regions(self.child)}
        return region_id in self._areas

    def _place_open(self, slug: str) -> bool:
        if slug not in self._places:
            place = Location.objects.filter(slug=slug, active=True, world__active=True).first()
            self._places[slug] = place is not None and discovery.place_open_to(self.child, place)
        return self._places[slug]

    def placement_open(self, placement: dict) -> bool:
        area = placement.get("area")
        if area:
            return self._area_open(area)
        return self._place_open(placement.get("place") or "")

    def character_open(self, release: published.PublishedRelease, npc_id: str) -> bool:
        placed = [p for p in release.snapshot["placements"] if p["npcId"] == npc_id]
        return not placed or any(self.placement_open(p) for p in placed)
