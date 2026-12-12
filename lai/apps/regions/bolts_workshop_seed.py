"""Bolt's Workshop's server destination record (owner decision D1, option B, 2026-12-08).

The 3D Bolt's Workshop is a bundled Three.js world (LAI 04): its layout stays in the client
manifest until LAI-0805, like the other bundled worlds. What Django adds is the 3D Area row under
the existing Place `bolts-workshop`, so the server decides who may enter it with the same rules as
every other 3D Area (`game_sessions.discovery.region_entry_open`, LAI-NAV-06 G1):

- the Place's `unlockRequirement` (`ROBOT_RESCUE_COMPLETE`, recorded only when the child finishes
  the robot-rescue story: a protected, story-produced key, accepted from the client only with the
  child's own completed robot-rescue story as proof);
- the Island's travel rule, age band (Pathfinders and Explorers: `AGE_BANDS`) and seasonal
  visibility;
- the 3D Area's publication status.

`GET regions/bolts-workshop/` answers 404 and `POST regions/bolts-workshop/session/` 409
`content_unavailable` until the Place is open, so a direct URL or a refresh cannot bypass it. An
open session always resumes (owner, G1/G2).

The row is created DRAFT, with no placements: nothing changes for any child until it is
published, which `publish_bolts_workshop` does on a local development database only. Like every
seed it is create-only (ADR-047): once the Area exists, a re-run changes and creates nothing, so an
administrator's later edits (its spawn points included) are never overwritten.

Its spawn point is the bundled manifest's checkpoint `bolts-workshop:door` (LAI 04, 2026-12-08).
"""

from __future__ import annotations

from django.db import transaction

from apps.catalog.models import Location

from .models import SpawnPoint, WorldRegion
from .seeding import record_seed_revision

REGION_ID = "bolts-workshop"
PLACE_SLUG = "bolts-workshop"
UNLOCK_KEY = "ROBOT_RESCUE_COMPLETE"
TITLE = "Bolt's Workshop"
#: The bundled manifest's one checkpoint, `bolts-workshop:door` (LAI 04, 2026-12-08): open floor
#: inside the door, facing into the room toward Bolt. The server stores it without the region
#: prefix, as every SpawnPoint does (`str(spawn)` is `bolts-workshop:door`).
SPAWN_ID = "door"
SPAWN = {"label": "the workshop door", "x": -8.5, "z": 0.0, "yaw": 1.5708}
#: Pathfinders and Explorers only (owner, 2026-12-08, option a: ADR-008 is not waived here; the
#: Place page, its adventures and the Phaser walk-in are unchanged for every band).
AGE_BANDS = ("PATHFINDER", "EXPLORER")


class SeedPrerequisiteMissing(LookupError):
    pass


def scene() -> dict:
    """The non-spatial scene: the layout is the bundled manifest's (`bundledManifest`)."""
    return {
        "bundledManifest": REGION_ID,
        "copy": {"title": TITLE},
        "environment": {},
    }


@transaction.atomic
def seed_bolts_workshop() -> list[str]:
    """Create the rows that do not exist yet. Returns what was created."""
    created: list[str] = []
    try:
        place = Location.objects.get(slug=PLACE_SLUG)
    except Location.DoesNotExist:
        raise SeedPrerequisiteMissing(
            f"Place {PLACE_SLUG} is missing: run load_content first"
        ) from None
    if WorldRegion.objects.filter(region_id=REGION_ID).exists():
        # Create-only: once the Area exists, an administrator owns it and its spawn points
        # (renamed, moved or replaced); a re-run changes nothing and creates nothing.
        return created
    region = WorldRegion.objects.create(
        region_id=REGION_ID,
        location=place,
        title=TITLE,
        scene=scene(),
        age_bands=list(AGE_BANDS),
    )
    record_seed_revision(region)
    created.append(f"WorldRegion {region}")
    SpawnPoint.objects.create(
        region=region,
        checkpoint_id=SPAWN_ID,
        is_default=True,
        **SPAWN,
    )
    created.append(f"SpawnPoint {SPAWN_ID}")
    return created
