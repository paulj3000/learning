"""Crocodile Creek's 3D Area, placements, chest and puzzles (Treasure Rush 2.0, GitHub #136).

The Heart of Firepeak pattern (`firepeak_heart_seed.py`), kept apart as ADR-047 requires:

- **Layout** (code, ADR-033, LAI-0805): `crocodile_creek_layout.py`. The scene carries
  `crocodileCreekVersion`; `upgrade_crocodile_creek` rewrites only the spatial keys when the layout
  changes, never authored copy, environment or staff platform tuning.
- **Authored content**: the three puzzles' per-band parameters (`crocodile_creek_content.py`),
  recorded as their first published revisions (origin SEED). Re-running never overwrites an edit.

The Place and its reward rule are catalogue content from the export (`crocodileCreekContent.ts`):
run `load_content` first. Rows are created DRAFT; `publish_crocodile_creek` (development only)
publishes them. Nothing in Treasure Cove is read or changed: its stages, chests and saves stay as
they are, and the cove's creek ford gets its trail portal only in a later, flagged layout change.

Create-only: a seeded placement or chest is never moved or overwritten here.
"""

# ruff: noqa: E402
from __future__ import annotations

import json
import os
from pathlib import Path

if __name__ == "__main__":  # `python -m apps.regions.crocodile_creek_seed` rewrites the snapshot
    import django

    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.local")
    django.setup()

from django.db import transaction

from apps.assets import model_packs
from apps.catalog.models import AssetOrigin, ContentAsset, Location, RewardRule
from apps.education.models import ChallengeSpec
from apps.users.models import AgeBand

from . import crocodile_creek_content as content
from . import crocodile_creek_layout as layout
from .engine_bridge import engine_bridge_problems
from .models import PlacementKind, SpawnPoint, TreasureChest, WorldObjectPlacement, WorldRegion
from .platforming import layout_problems
from .seeding import record_seed_revision, seed_puzzle

REGION_ID = layout.REGION_ID
PLACE_SLUG = layout.PLACE_SLUG
CREEK_VERSION = layout.CREEK_VERSION
ASSET_TAG = "crocodile-creek"
# The model packs that deliver the creek's models (`model_packs.TR2_CREEK_PACKS`).
PACK_GROUP = "tr2-creek"
SPAWN_ID = "cc-cp-trailhead"
SPAWN = {"label": "the trailhead", "x": 0.0, "z": 28.0, "yaw": layout.FACING_NORTH}

# The chest's question for each band. Asked only if the grotto bells puzzle is ever unpublished
# (then the chest falls back to it, as the cove's chests do); otherwise the chest opens by itself.
CHEST_SPECS = {
    AgeBand.SPROUT: ("counting-sets", 1, 5, "CHOICE", 3),
    AgeBand.PATHFINDER: ("counting-sets", 3, 10, "CHOICE", 4),
    AgeBand.EXPLORER: ("addition-within-ten", 2, 10, "CHOICE", 4),
}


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
    "instancedPickups",
    "platformingBySetting",
)


def course_problems() -> list[str]:
    """Everything that would make the course unsafe or unpublishable (empty when it is fine)."""
    return layout_problems(layout.authored_course(), bounds=layout.BOUNDS) + engine_bridge_problems(
        layout.engine_bridge()
    )


def upgrade_crocodile_creek(region: WorldRegion) -> bool:
    """Write the layout when it is missing or older than `CREEK_VERSION`. Returns whether it did.

    Only spatial keys change: authored copy and environment (ADR-047 revisions) and staff
    `platformTuning` are kept.
    """
    scene = dict(region.scene) if isinstance(region.scene, dict) else {}
    if scene.get("crocodileCreekVersion", 0) >= CREEK_VERSION:
        return False
    problems = course_problems()
    if problems:
        raise ValueError(f"Crocodile Creek layout is invalid: {problems}")
    fresh = layout.scene()
    for key in SPATIAL_KEYS:
        scene[key] = fresh[key]
    for key in ("copy", "environment"):
        scene.setdefault(key, fresh[key])
    scene["crocodileCreekVersion"] = CREEK_VERSION
    region.scene = scene
    region.version += 1
    region.save(update_fields=["scene", "version", "updated_at"])
    return True


def fill_missing_copy(region: WorldRegion) -> bool:
    """Add copy keys the layout has and the region lacks (#194's `altNavRegionId`).

    Never changes a key that exists, so staff wording (ADR-047) stays. Returns whether it wrote.
    """
    scene = dict(region.scene) if isinstance(region.scene, dict) else {}
    copy = scene.get("copy") if isinstance(scene.get("copy"), dict) else {}
    missing = {k: v for k, v in layout.scene()["copy"].items() if k not in copy}
    if not missing:
        return False
    scene["copy"] = {**copy, **missing}
    region.scene = scene
    region.version += 1
    region.save(update_fields=["scene", "version", "updated_at"])
    return True


def seed_asset_rows() -> dict[str, dict]:
    """The ContentAsset rows the creek's placements need, by asset id. A model a pack delivers
    gets the definition the pack import would create (`model_packs.definition_fields`), so a
    later import keeps it and adds the file; every other model is a stand-in row (`ASSET_DEFS`)."""
    packs = model_packs.pack_models(PACK_GROUP)
    placed = {p["asset"] for p in layout.placements() if p["asset"]}
    rows = {
        asset_id: model_packs.definition_fields(*packs[asset_id])
        for asset_id in sorted(placed & packs.keys())
    }
    for asset_id, (kind, category, name) in layout.ASSET_DEFS.items():
        rows[asset_id] = {
            "kind": kind,
            "origin": AssetOrigin.DJANGO,
            "category": category,
            "display_name": name,
            "description": "Crocodile Creek model. Not delivered yet; the game draws a stand-in.",
            "tags": [ASSET_TAG],
        }
    return rows


@transaction.atomic
def seed_crocodile_creek() -> list[str]:
    """Create the rows that do not exist yet. Returns what was created."""
    created: list[str] = []

    def get_or_create(model, lookup: dict, values: dict):
        row, was_created = model.objects.get_or_create(**lookup, defaults=values)
        if was_created:
            created.append(f"{model.__name__} {row}")
        return row

    try:
        place = Location.objects.get(slug=PLACE_SLUG)
        rule = RewardRule.objects.get(rule_id=content.CHEST_REWARD_RULE_ID)
    except (Location.DoesNotExist, RewardRule.DoesNotExist) as error:
        raise SeedPrerequisiteMissing(
            f"Run load_content first (the Crocodile Creek export is missing: {error})."
        ) from error

    for asset_id, values in seed_asset_rows().items():
        get_or_create(ContentAsset, {"asset_id": asset_id}, values)

    region = get_or_create(
        WorldRegion,
        {"region_id": REGION_ID},
        {"location": place, "title": "Crocodile Creek", "scene": layout.scene()},
    )
    if upgrade_crocodile_creek(region):
        created.append(f"layout v{CREEK_VERSION} for {REGION_ID}")
    if fill_missing_copy(region):
        created.append(f"copy keys for {REGION_ID}")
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
                "pickup_change_key": spec.get("pickup_change_key", ""),
                "pickup_category": spec.get("pickup_category", ""),
            },
        )

    specs = {}
    for band, (skill, low, high, mode, choices) in CHEST_SPECS.items():
        specs[band] = get_or_create(
            ChallengeSpec,
            {"slug": f"crocodile-creek-chest-{band.lower()}"},
            {
                "title": f"Crocodile Creek chest: {skill}",
                "age_band": band,
                "skill_id": skill,
                "min_value": low,
                "max_value": high,
                "response_mode": mode,
                "choice_count": choices,
            },
        )
    chest = layout.CHEST
    get_or_create(
        TreasureChest,
        {"region": region, "entity_id": chest["entity_id"]},
        {
            "label": chest["label"],
            "x": chest["x"],
            "z": chest["z"],
            "sprout_challenge": specs[AgeBand.SPROUT],
            "pathfinder_challenge": specs[AgeBand.PATHFINDER],
            "explorer_challenge": specs[AgeBand.EXPLORER],
            "reward_rule": rule,
            "world_change_key": layout.K["chest"],
            "required_world_change_key": layout.K["pads"],
            "clue": chest["clue"],
            "sort_order": 0,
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

SNAPSHOT_PATH = Path(__file__).with_name("crocodile_creek_scene.json")


def snapshot() -> dict:
    """What the Vitest region test loads: the scene, spawn, placements, chest, puzzles, assets."""
    return {
        "scene": layout.scene(),
        "spawn": {"checkpointId": SPAWN_ID, **SPAWN},
        "placements": layout.placements(),
        "chest": layout.CHEST,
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
            {"assetId": asset_id, "kind": row["kind"]}
            for asset_id, row in sorted(seed_asset_rows().items())
        ],
    }


def write_snapshot() -> None:
    SNAPSHOT_PATH.write_text(json.dumps(snapshot(), indent=1, sort_keys=True) + "\n")


if __name__ == "__main__":
    write_snapshot()  # silent: application code does not print (test_privacy_logging)
