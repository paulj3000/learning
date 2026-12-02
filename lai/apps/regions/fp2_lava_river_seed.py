"""Lava River Crossing's 3D Area, placements, chest and puzzles (Firepeak 2.0 slice FP2-02, #180).

The Crocodile Creek pattern (`crocodile_creek_seed.py`), kept apart as ADR-047 requires:

- **Layout** (code, ADR-033, LAI-0805): `fp2_lava_river_layout.py`. The scene carries
  `fp2LavaRiverVersion`; `upgrade_fp2_lava_river` rewrites only the spatial keys when the layout
  changes, never authored copy, environment or staff platform tuning.
- **Authored content**: the four puzzles' per-band parameters (`fp2_lava_river_content.py`),
  recorded as their first published revisions (origin SEED). Re-running never overwrites an edit.

The Place, the two new NPCs, the items and the reward rules are catalogue content from the export
(`firepeak2LavaRiverContent.ts`): run `load_content` first. Rows are created DRAFT;
`publish_fp2_lava_river` (development only) publishes them. Nothing in the shipped Firepeak
(`firepeak-volcano`, `firepeak-heart`) is read or changed: its Areas, ids and saves stay.

The Area lists Pathfinders and Explorers only. Sprout variants are authored for every puzzle and the
accessible route is hazard-free, but the Area is not offered to Sprouts until the owner decides
FP2-O4 (`region.age_bands`).

Create-only: a seeded placement or chest is never moved or overwritten here.
"""

# ruff: noqa: E402
from __future__ import annotations

import json
import os
from pathlib import Path

if __name__ == "__main__":  # `python -m apps.regions.fp2_lava_river_seed` rewrites the snapshot
    import django

    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.local")
    django.setup()

from django.db import transaction

from apps.catalog.models import AssetOrigin, ContentAsset, Location, NpcDefinition, RewardRule
from apps.education.models import ChallengeSpec
from apps.users.models import AgeBand

from . import fp2_lava_river_content as content
from . import fp2_lava_river_layout as layout
from .engine_bridge import engine_bridge_problems
from .models import PlacementKind, SpawnPoint, TreasureChest, WorldObjectPlacement, WorldRegion
from .platforming import layout_problems
from .seeding import record_seed_revision, seed_puzzle

REGION_ID = layout.REGION_ID
PLACE_SLUG = layout.PLACE_SLUG
RIVER_VERSION = layout.RIVER_VERSION
ASSET_TAG = "fp2-lava-river"
NPC_IDS = ("tam-okafor", "dr-mira-sol", "professor-basalt")
SPAWN_ID = "fp2-cp-start"
SPAWN = {"label": "the south bank", "x": 0.0, "z": 28.0, "yaw": layout.FACING_NORTH}

# The chest's question for each band. Asked only if the cooling stones puzzle is ever unpublished
# (then the chest falls back to it, as the cove's chests do); otherwise the chest opens by itself.
CHEST_SPECS = {
    AgeBand.SPROUT: ("counting-sets", 1, 5, "CHOICE", 3),
    AgeBand.PATHFINDER: ("counting-sets", 3, 10, "CHOICE", 4),
    AgeBand.EXPLORER: ("addition-within-ten", 2, 10, "CHOICE", 4),
}


class SeedPrerequisiteMissing(LookupError):
    pass


def reward_rule_ids() -> set[str]:
    rules = {row[3]["rewardRuleId"] for row in content.puzzle_rows() if row[3]["rewardRuleId"]}
    rules |= {p["pickup_rule"] for p in layout.placements() if p.get("pickup_rule")}
    return rules


SPATIAL_KEYS = (
    "bounds",
    "groundAssetId",
    "colliders",
    "effects",
    "platforming",
    "platformingBySetting",
    "engineBridge",
    "answerMarks",
)


def course_problems() -> list[str]:
    """Everything that would make the course unsafe or unpublishable (empty when it is fine)."""
    return layout_problems(layout.authored_course(), bounds=layout.BOUNDS) + engine_bridge_problems(
        layout.engine_bridge()
    )


def upgrade_fp2_lava_river(region: WorldRegion) -> bool:
    """Write the layout when it is missing or older than `RIVER_VERSION`. Returns whether it did.

    Only spatial keys change: authored copy and environment (ADR-047 revisions) and staff
    `platformTuning` are kept.
    """
    scene = dict(region.scene) if isinstance(region.scene, dict) else {}
    if scene.get("fp2LavaRiverVersion", 0) >= RIVER_VERSION:
        return False
    problems = course_problems()
    if problems:
        raise ValueError(f"Lava River Crossing layout is invalid: {problems}")
    fresh = layout.scene()
    for key in SPATIAL_KEYS:
        scene[key] = fresh[key]
    for key in ("copy", "environment"):
        scene.setdefault(key, fresh[key])
    scene["fp2LavaRiverVersion"] = RIVER_VERSION
    region.scene = scene
    region.version += 1
    region.save(update_fields=["scene", "version", "updated_at"])
    return True


@transaction.atomic
def seed_fp2_lava_river() -> list[str]:
    """Create the rows that do not exist yet. Returns what was created."""
    created: list[str] = []

    def get_or_create(model, lookup: dict, values: dict):
        row, was_created = model.objects.get_or_create(**lookup, defaults=values)
        if was_created:
            created.append(f"{model.__name__} {row}")
        return row

    try:
        place = Location.objects.get(slug=PLACE_SLUG)
        npcs = {npc_id: NpcDefinition.objects.get(npc_id=npc_id) for npc_id in NPC_IDS}
        wanted = reward_rule_ids()
        rules = {r.rule_id: r for r in RewardRule.objects.filter(rule_id__in=wanted)}
        if set(rules) != wanted:
            raise RewardRule.DoesNotExist(", ".join(sorted(wanted - set(rules))))
        rule = rules[content.CHEST_REWARD_RULE_ID]
    except (
        Location.DoesNotExist,
        NpcDefinition.DoesNotExist,
        RewardRule.DoesNotExist,
    ) as error:
        raise SeedPrerequisiteMissing(
            f"Run load_content first (the Lava River Crossing export is missing: {error})."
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
                    "Lava River Crossing model. Not delivered yet; the game draws a stand-in."
                ),
                "tags": [ASSET_TAG],
            },
        )

    region = get_or_create(
        WorldRegion,
        {"region_id": REGION_ID},
        {
            "location": place,
            "title": "Lava River Crossing",
            "scene": layout.scene(),
            # Pathfinders and Explorers only until the owner decides FP2-O4 (Sprouts).
            "age_bands": ["PATHFINDER", "EXPLORER"],
        },
    )
    if upgrade_fp2_lava_river(region):
        created.append(f"layout v{RIVER_VERSION} for {REGION_ID}")
    get_or_create(
        SpawnPoint,
        {"region": region, "checkpoint_id": SPAWN_ID},
        {**SPAWN, "is_default": True},
    )

    for spec in layout.placements():
        width, height, depth = spec["size"]
        npc = npcs[spec["npc"]] if spec["kind"] == "NPC" else None
        pickup_rule = rules[spec["pickup_rule"]] if spec.get("pickup_rule") else None
        get_or_create(
            WorldObjectPlacement,
            {"region": region, "entity_id": spec["entity_id"]},
            {
                "kind": PlacementKind(spec["kind"]),
                "label": spec["label"],
                "asset_id": spec["asset"],
                "npc": npc,
                "interaction_id": npc.interaction_id if npc else "",
                "x": spec["x"],
                "z": spec["z"],
                "elevation": spec["elevation"],
                "rotation_y": spec["rotation_y"],
                "placeholder_width": width,
                "placeholder_height": height,
                "placeholder_depth": depth,
                "pickup_change_key": spec.get("pickup_key", ""),
                "pickup_reward_rule": pickup_rule,
                "pickup_category": spec.get("pickup_category", ""),
            },
        )

    specs = {}
    for band, (skill, low, high, mode, choices) in CHEST_SPECS.items():
        specs[band] = get_or_create(
            ChallengeSpec,
            {"slug": f"fp2-lava-river-chest-{band.lower()}"},
            {
                "title": f"Lava River chest: {skill}",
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
            "world_change_key": layout.K["safe"],
            "required_world_change_key": layout.K["samples"],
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

SNAPSHOT_PATH = Path(__file__).with_name("fp2_lava_river_scene.json")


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
            {"assetId": asset_id, "kind": kind}
            for asset_id, (kind, _c, _n) in layout.ASSET_DEFS.items()
        ],
    }


def write_snapshot() -> None:
    SNAPSHOT_PATH.write_text(json.dumps(snapshot(), indent=1, sort_keys=True) + "\n")


if __name__ == "__main__":
    write_snapshot()  # silent: application code does not print (test_privacy_logging)
