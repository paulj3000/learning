"""The Great Toy Workshop's 3D Area, placements, chest and puzzles (North Pole 2.0, NP2-02, #169).

The Crocodile Creek pattern (`crocodile_creek_seed.py`), kept apart as ADR-047 requires:

- **Layout** (code, ADR-033, LAI-0805): `np2_toy_workshop_layout.py`. The scene carries
  `np2ToyWorkshopVersion`; `upgrade_np2_toy_workshop` rewrites only the spatial keys when the
  layout changes, never authored copy, environment or staff platform tuning.
- **Authored content**: the four puzzles' per-band parameters (`np2_toy_workshop_content.py`),
  recorded as their first published revisions (origin SEED). Re-running never overwrites an edit.

The Place, the three characters, the items and the reward rules are catalogue content from the
export (`np2ToyWorkshopContent.ts`): run `load_content` first. Rows are created DRAFT;
`publish_np2_toy_workshop` (development only) publishes them. Nothing in the shipped North Pole
(`north-pole-village`) is read for its layout or changed; the shipped seed's own asset definitions
are reused so either seed may run first.

Create-only: a seeded placement or chest is never moved or overwritten here.
"""

# ruff: noqa: E402
from __future__ import annotations

import json
import os
from pathlib import Path

if __name__ == "__main__":  # `python -m apps.regions.np2_toy_workshop_seed` rewrites the snapshot
    import django

    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.local")
    django.setup()

from django.db import transaction

from apps.catalog.models import AssetOrigin, ContentAsset, Location, NpcDefinition, RewardRule
from apps.education.models import ChallengeSpec
from apps.users.models import AgeBand

from . import np2_toy_workshop_content as content
from . import np2_toy_workshop_layout as layout
from .engine_bridge import engine_bridge_problems
from .models import PlacementKind, SpawnPoint, TreasureChest, WorldObjectPlacement, WorldRegion
from .north_pole_assets import ASSETS as NORTH_POLE_ASSETS
from .north_pole_assets import content_asset_defaults
from .platforming import layout_problems
from .seeding import record_seed_revision, seed_puzzle

REGION_ID = layout.REGION_ID
PLACE_SLUG = layout.PLACE_SLUG
LAYOUT_VERSION = layout.LAYOUT_VERSION
ASSET_TAG = "np2-toy-workshop"
SPAWN_ID = "np2-cp-doors"
SPAWN = {"label": "the workshop doors", "x": -17.0, "z": 15.0, "yaw": layout.FACING_NORTH}

# The chest's question for each band. Asked only if the build puzzle is ever unpublished (then the
# chest falls back to it, as the cove's chests do); otherwise the chest opens by itself.
CHEST_SPECS = {
    AgeBand.SPROUT: ("counting-sets", 1, 5, "CHOICE", 3),
    AgeBand.PATHFINDER: ("counting-sets", 3, 10, "CHOICE", 4),
    AgeBand.EXPLORER: ("addition-within-ten", 2, 10, "CHOICE", 4),
}

NPC_IDS = sorted({spec[0] for spec in layout.IDLE_NPCS.values()})
REQUIRED_RULE_IDS = (content.CHEST_REWARD_RULE_ID, content.VAULT_REWARD_RULE_ID)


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
    "platformingBySetting",
)


def course_problems() -> list[str]:
    """Everything that would make the course unsafe or unpublishable (empty when it is fine)."""
    return layout_problems(layout.authored_course(), bounds=layout.BOUNDS) + engine_bridge_problems(
        layout.engine_bridge()
    )


def upgrade_np2_toy_workshop(region: WorldRegion) -> bool:
    """Write the layout when it is missing or older than `LAYOUT_VERSION`. Returns whether it did.

    Only spatial keys change: authored copy and environment (ADR-047 revisions) and staff
    `platformTuning` are kept.
    """
    scene = dict(region.scene) if isinstance(region.scene, dict) else {}
    if scene.get("np2ToyWorkshopVersion", 0) >= LAYOUT_VERSION:
        return False
    problems = course_problems()
    if problems:
        raise ValueError(f"The Great Toy Workshop layout is invalid: {problems}")
    fresh = layout.scene()
    for key in SPATIAL_KEYS:
        scene[key] = fresh[key]
    for key in ("copy", "environment"):
        scene.setdefault(key, fresh[key])
    scene["np2ToyWorkshopVersion"] = LAYOUT_VERSION
    region.scene = scene
    region.version += 1
    region.save(update_fields=["scene", "version", "updated_at"])
    return True


def _asset_rows(get_or_create) -> None:
    for asset_id, (kind, category, name, reuses) in layout.ASSET_DEFS.items():
        note = f" Reuse the shipped {reuses} model when it is delivered." if reuses else ""
        get_or_create(
            ContentAsset,
            {"asset_id": asset_id},
            {
                "kind": kind,
                "origin": AssetOrigin.DJANGO,
                "category": category,
                "display_name": name,
                "description": (
                    f"The Great Toy Workshop model. Not delivered yet; stand-in drawn.{note}"
                ),
                "tags": [ASSET_TAG],
            },
        )
    shipped = {asset.asset_id: asset for asset in NORTH_POLE_ASSETS}
    for asset_id in layout.REUSED_NORTH_POLE_ASSETS:
        get_or_create(
            ContentAsset, {"asset_id": asset_id}, content_asset_defaults(shipped[asset_id])
        )


@transaction.atomic
def seed_np2_toy_workshop() -> list[str]:
    """Create the rows that do not exist yet. Returns what was created."""
    created: list[str] = []

    def get_or_create(model, lookup: dict, values: dict):
        row, was_created = model.objects.get_or_create(**lookup, defaults=values)
        if was_created:
            created.append(f"{model.__name__} {row}")
        return row

    place = Location.objects.filter(slug=PLACE_SLUG).first()
    rules = {r.rule_id: r for r in RewardRule.objects.filter(rule_id__in=REQUIRED_RULE_IDS)}
    npcs = {n.npc_id: n for n in NpcDefinition.objects.filter(npc_id__in=NPC_IDS)}
    missing = []
    if place is None:
        missing.append(f"Place {PLACE_SLUG}")
    if set(rules) != set(REQUIRED_RULE_IDS):
        missing.append(f"reward rules {sorted(set(REQUIRED_RULE_IDS) - set(rules))}")
    if set(npcs) != set(NPC_IDS):
        missing.append(f"NPCs {sorted(set(NPC_IDS) - set(npcs))}")
    if missing:
        raise SeedPrerequisiteMissing(
            "Run load_content first (the Great Toy Workshop export is missing: "
            f"{'; '.join(missing)})."
        )

    _asset_rows(get_or_create)

    region = get_or_create(
        WorldRegion,
        {"region_id": REGION_ID},
        {"location": place, "title": "The Great Toy Workshop", "scene": layout.scene()},
    )
    if upgrade_np2_toy_workshop(region):
        created.append(f"layout v{LAYOUT_VERSION} for {REGION_ID}")
    get_or_create(
        SpawnPoint,
        {"region": region, "checkpoint_id": SPAWN_ID},
        {**SPAWN, "is_default": True},
    )

    for spec in layout.placements():
        width, height, depth = spec["size"]
        npc = npcs.get(spec.get("npc_id", ""))
        rule_id = spec.get("pickup_rule_id")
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
                "pickup_change_key": spec.get("pickup_change_key", ""),
                "pickup_category": spec.get("pickup_category", ""),
                "pickup_reward_rule": rules[rule_id] if rule_id else None,
            },
        )

    specs = {}
    for band, (skill, low, high, mode, choices) in CHEST_SPECS.items():
        specs[band] = get_or_create(
            ChallengeSpec,
            {"slug": f"np2-toy-workshop-chest-{band.lower()}"},
            {
                "title": f"The Great Toy Workshop chest: {skill}",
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
            "elevation": chest["elevation"],
            "sprout_challenge": specs[AgeBand.SPROUT],
            "pathfinder_challenge": specs[AgeBand.PATHFINDER],
            "explorer_challenge": specs[AgeBand.EXPLORER],
            "reward_rule": rules[content.CHEST_REWARD_RULE_ID],
            "world_change_key": layout.K["running"],
            "required_world_change_key": layout.K["pattern"],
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


# --- snapshot for the frontend tests (kept equal to the seed by the layout tests) ---

SNAPSHOT_PATH = Path(__file__).with_name("np2_toy_workshop_scene.json")


def snapshot() -> dict:
    """What the Vitest region test loads: the scene, spawn, placements, chest, puzzles, assets."""
    shipped = {a.asset_id: a.kind for a in NORTH_POLE_ASSETS}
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
            for asset_id, (kind, _c, _n, _r) in layout.ASSET_DEFS.items()
        ]
        + [{"assetId": a, "kind": shipped[a]} for a in layout.REUSED_NORTH_POLE_ASSETS],
    }


def write_snapshot() -> None:
    SNAPSHOT_PATH.write_text(json.dumps(snapshot(), indent=1, sort_keys=True) + "\n")


if __name__ == "__main__":
    write_snapshot()  # silent: application code does not print (test_privacy_logging)
