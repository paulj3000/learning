"""The Enchanted Gardens' 3D Area, placements and puzzles (Storykeeper Castle 2.0, SC-R13-01/-02).

The Crocodile Creek pattern (`crocodile_creek_seed.py`), kept apart as ADR-047 requires:

- **Layout** (code, ADR-033, LAI-0805): `castle_gardens_layout.py`. The scene carries
  `castleGardensVersion`; `upgrade_castle_gardens` rewrites only the spatial keys when the layout
  changes, never authored copy, environment or staff platform tuning.
- **Authored content**: the four puzzles' per-band parameters (`castle_gardens_content.py`),
  recorded as their first published revisions (origin SEED). Re-running never overwrites an edit.

The Place is catalogue content from the export (`castleGardensContent.ts`): run `load_content`
first. Rows are created DRAFT; `publish_castle_gardens` (development only) publishes them. Nothing
in the shipped castle is read or changed: it has no Django Area (its layout is a bundled
TypeScript manifest), and its rooms, the Great Storybook and every child's castle progress stay as
they are. There is no chest: the restored page is the reward (decision CD-9, recommended).

Create-only: a seeded placement is never moved or overwritten here.
"""

# ruff: noqa: E402
from __future__ import annotations

import json
import os
from pathlib import Path

if __name__ == "__main__":  # `python -m apps.regions.castle_gardens_seed` rewrites the snapshot
    import django

    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.local")
    django.setup()

from django.db import transaction

from apps.catalog.models import AssetOrigin, ContentAsset, Location

from . import castle_gardens_content as content
from . import castle_gardens_layout as layout
from .engine_bridge import engine_bridge_problems
from .models import PlacementKind, SpawnPoint, WorldObjectPlacement, WorldRegion
from .platforming import layout_problems
from .seeding import record_seed_revision, seed_puzzle

REGION_ID = layout.REGION_ID
PLACE_SLUG = layout.PLACE_SLUG
GARDENS_VERSION = layout.GARDENS_VERSION
ASSET_TAG = "castle-enchanted-gardens"
SPAWN_ID = "gd-cp-door"
SPAWN = {"label": "the garden door", "x": 0.0, "z": 29.0, "yaw": layout.FACING_NORTH}


class SeedPrerequisiteMissing(LookupError):
    pass


SPATIAL_KEYS = (
    "bounds",
    "groundAssetId",
    "colliders",
    "layout",
    "effects",
    "platforming",
    "engineBridge",
    "answerMarks",
)


def course_problems() -> list[str]:
    """Everything that would make the course unsafe or unpublishable (empty when it is fine)."""
    return layout_problems(layout.authored_course(), bounds=layout.BOUNDS) + engine_bridge_problems(
        layout.engine_bridge()
    )


def upgrade_castle_gardens(region: WorldRegion) -> bool:
    """Write the layout when it is missing or older than `GARDENS_VERSION`. Returns whether it did.

    Only spatial keys change: authored copy and environment (ADR-047 revisions) and staff
    `platformTuning` are kept.
    """
    scene = dict(region.scene) if isinstance(region.scene, dict) else {}
    if scene.get("castleGardensVersion", 0) >= GARDENS_VERSION:
        return False
    problems = course_problems()
    if problems:
        raise ValueError(f"Enchanted Gardens layout is invalid: {problems}")
    fresh = layout.scene()
    for key in SPATIAL_KEYS:
        scene[key] = fresh[key]
    for key in ("copy", "environment"):
        scene.setdefault(key, fresh[key])
    scene["castleGardensVersion"] = GARDENS_VERSION
    region.scene = scene
    region.version += 1
    region.save(update_fields=["scene", "version", "updated_at"])
    return True


@transaction.atomic
def seed_castle_gardens() -> list[str]:
    """Create the rows that do not exist yet. Returns what was created."""
    created: list[str] = []

    def get_or_create(model, lookup: dict, values: dict):
        row, was_created = model.objects.get_or_create(**lookup, defaults=values)
        if was_created:
            created.append(f"{model.__name__} {row}")
        return row

    try:
        place = Location.objects.get(slug=PLACE_SLUG)
    except Location.DoesNotExist as error:
        raise SeedPrerequisiteMissing(
            f"Run load_content first (the Enchanted Gardens export is missing: {error})."
        ) from error

    for asset_id, (kind, category, name) in layout.ASSET_DEFS.items():
        get_or_create(
            ContentAsset,
            {"asset_id": asset_id},
            {
                "kind": kind,
                "origin": AssetOrigin.DJANGO,
                "category": category,
                "display_name": name,
                "description": (
                    "Enchanted Gardens model. Not delivered yet; the game draws a stand-in."
                ),
                "tags": [ASSET_TAG],
            },
        )

    region = get_or_create(
        WorldRegion,
        {"region_id": REGION_ID},
        {"location": place, "title": "The Enchanted Gardens", "scene": layout.scene()},
    )
    if upgrade_castle_gardens(region):
        created.append(f"layout v{GARDENS_VERSION} for {REGION_ID}")
    get_or_create(
        SpawnPoint,
        {"region": region, "checkpoint_id": SPAWN_ID},
        {**SPAWN, "is_default": True},
    )

    for spec in layout.placements():
        width, height, depth = spec["size"]
        get_or_create(
            WorldObjectPlacement,
            {"region": region, "entity_id": spec["entity_id"]},
            {
                "kind": PlacementKind(spec["kind"]),
                "label": spec["label"],
                "asset_id": spec["asset"],
                "x": spec["x"],
                "z": spec["z"],
                "elevation": spec["elevation"],
                "rotation_y": spec["rotation_y"],
                "placeholder_width": width,
                "placeholder_height": height,
                "placeholder_depth": depth,
            },
        )

    for order, (puzzle_id, kind, entity_ids, puzzle_body) in enumerate(content.puzzle_rows()):
        _, was_created = seed_puzzle(
            region,
            puzzle_id=puzzle_id,
            kind=kind,
            entity_ids=entity_ids,
            body=puzzle_body,
            sort_order=order,
        )
        if was_created:
            created.append(f"AreaPuzzle {REGION_ID}:{puzzle_id}")

    record_seed_revision(region)
    return created


# --- snapshot for the frontend tests (kept equal to the seed by the layout tests) ---------------

SNAPSHOT_PATH = Path(__file__).with_name("castle_gardens_scene.json")


def snapshot() -> dict:
    """What the Vitest region test loads: the scene, spawn, placements, puzzles, assets."""
    return {
        "scene": layout.scene(),
        "spawn": {"checkpointId": SPAWN_ID, **SPAWN},
        "placements": layout.placements(),
        "puzzles": [
            {
                "puzzleId": pid,
                "kind": kind,
                "title": b["title"],
                "entityIds": entities,
                "ageBands": b["ageBands"],
            }
            for pid, kind, entities, b in content.puzzle_rows()
        ],
        "assets": [
            {"assetId": asset_id, "kind": kind}
            for asset_id, (kind, _c, _n) in layout.ASSET_DEFS.items()
        ],
    }


def write_snapshot() -> None:
    SNAPSHOT_PATH.write_text(json.dumps(snapshot(), indent=1, sort_keys=True) + "\n")


if __name__ == "__main__":
    write_snapshot()  # silent: application code does not print (test_privacy_logging)
