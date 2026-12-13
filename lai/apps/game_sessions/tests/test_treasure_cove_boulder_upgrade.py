"""LAI-14-XRV-01 and OD-14: the Treasure Cove layout upgrade that moves the grove boulders keeps
every child's progress and the adventure working.

Version 10 had boulders 0 and 1 at (-28.6, 16.6) and (-27.4, 17.4). Version 11 (#400) moved
them 1 m south off the hiding place, and version 12 (OD-14) moved boulder 1 off the flower trail.
`seed_treasure_rush` runs `upgrade_cove_layout` on deploy, which replaces the seed-owned
`scene["layout"]` only. These tests take a region as version 10 left it, let a child play half
the adventure through the play API, upgrade mid-session, and check that progress is unchanged
row for row, that what the child is shown reads the same, and that the same session and a
returning child finish the adventure.
"""

import pytest

from apps.education.models import SkillEvidence
from apps.game_sessions.models import ChallengeAttempt, PuzzleAttempt
from apps.game_sessions.tests.test_treasure_cove_stages import (
    REGION,
    STAGE_CHESTS,
    Play,
    items,
    keys,
    publish_stages,
)
from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression.models import WorldChange
from apps.quests.models import QuestProgress, QuestStatus
from apps.regions.models import WorldRegion
from apps.regions.pips_treasure_seed import PIPS_QUEST_ID, QUEST_COMPLETE_KEY
from apps.regions.treasure_cove_layout import GROVE_BOULDERS, LAYOUT_VERSION, cove_layout
from apps.regions.treasure_rush_seed import seed_treasure_rush

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

#: Where version 10 stood the grove boulders (the third never moved).
VERSION_10_BOULDERS = [(-28.6, 16.6), (-27.4, 17.4), (-32.4, 18.8)]
HALF = 0.6  # the boulders' collider half-size


def version_10_layout() -> dict:
    layout = cove_layout()
    for cluster in layout["scenery"]:
        if cluster.get("id") == "cove-grove-boulders":
            for position, (x, z) in zip(cluster["positions"], VERSION_10_BOULDERS, strict=True):
                position["x"], position["z"] = x, z
    for collider in layout["colliders"]:
        rect = collider["rect"]
        if rect["id"].startswith("cove-grove-boulder-"):
            x, z = VERSION_10_BOULDERS[int(rect["id"].split("-")[-1].split(":")[0])]
            rect.update(minX=x - HALF, maxX=x + HALF, minZ=z - HALF, maxZ=z + HALF)
    return layout


def progress(child) -> dict:
    """Every child-owned row the cove's adventure writes, as comparable values."""
    return {
        "quests": sorted(
            QuestProgress.objects.filter(child=child).values_list(
                "quest__slug",
                "status",
                "current_stage_id",
                "completed_stage_ids",
                "last_updated_at",
            )
        ),
        "items": sorted(
            InventoryItem.objects.filter(child=child).values_list("item__item_id", "acquired_at")
        ),
        "rules": sorted(GrantedRule.objects.filter(child=child).values_list("pk", flat=True)),
        "changes": sorted(
            WorldChange.objects.filter(child=child).values_list("change_key", "created_at")
        ),
        "puzzles": sorted(PuzzleAttempt.objects.filter(child=child).values_list("pk", flat=True)),
        "challenges": sorted(
            ChallengeAttempt.objects.filter(child=child).values_list("pk", flat=True)
        ),
        "evidence": sorted(SkillEvidence.objects.filter(child=child).values_list("pk", flat=True)),
    }


def shown(play) -> dict:
    region = play.region()
    return {
        "chests": {c["entityId"]: c["isOpen"] for c in region["chests"]},
        "puzzles": {p["puzzleId"]: p.get("solved") for p in region["puzzles"]},
    }


def play_first_half(play) -> None:
    """The first stages, then a leave or an upgrade mid-adventure."""
    play.accept()
    for n in (1, 2, 3):
        play.solve(f"cove-map-piece-{n}")
    play.solve("cove-treasure-map")
    play.solve("cove-crocodile-creek")
    assert play.pickup().status_code in (200, 201)


def play_second_half(play) -> dict:
    play.solve("cove-supply-dock")
    for n in (1, 2, 3):
        play.solve(f"cove-cave-carving-{n}")
    play.solve("cove-forgotten-cave")
    return play.solve("cove-lost-treasure")


@pytest.fixture
def play(treasure, api):
    publish_stages()
    region = WorldRegion.objects.get(region_id=REGION)
    region.scene = {**region.scene, "layoutVersion": 10, "layout": version_10_layout()}
    region.save(update_fields=["scene"])
    return Play(api(treasure.families.a), treasure.families.a1)


def upgrade() -> None:
    created = seed_treasure_rush()
    assert created == [f"WorldRegion {REGION} layout v{LAYOUT_VERSION}"], created


def test_the_upgrade_moves_only_the_grove_boulders_once(play):
    region = WorldRegion.objects.get(region_id=REGION)
    before = region.scene
    upgrade()
    region.refresh_from_db()
    after = region.scene
    assert after["layoutVersion"] == LAYOUT_VERSION > 10
    assert {k: v for k, v in before.items() if k not in ("layout", "layoutVersion")} == {
        k: v for k, v in after.items() if k not in ("layout", "layoutVersion")
    }
    assert after["layout"] == cove_layout()
    boulders = next(c for c in after["layout"]["scenery"] if c.get("id") == "cove-grove-boulders")
    assert [(p["x"], p["z"]) for p in boulders["positions"]] == GROVE_BOULDERS
    assert before["layout"] == version_10_layout()
    assert seed_treasure_rush() == []  # once


def test_mid_adventure_progress_survives_the_upgrade_and_the_same_session_finishes(play):
    play_first_half(play)
    kept, seen = progress(play.child), shown(play)
    assert kept["items"] and kept["changes"] and kept["puzzles"]
    assert any(seen["chests"].values())

    upgrade()

    assert progress(play.child) == kept
    assert shown(play) == seen
    finale = play_second_half(play)
    assert finale["solvedNow"] is True and finale["newItems"]
    assert all(play.chests()[entity_id]["isOpen"] for entity_id in STAGE_CHESTS)
    play.talk()
    quest = QuestProgress.objects.get(child=play.child, quest__slug=PIPS_QUEST_ID)
    assert quest.status == QuestStatus.COMPLETED
    assert QUEST_COMPLETE_KEY in keys(play.child)


def test_a_child_returning_after_the_upgrade_continues_where_they_left_off(play):
    play_first_half(play)
    play.leave()
    kept, seen, held = progress(play.child), shown(play), items(play.child)

    upgrade()

    play.come_back()
    assert progress(play.child) == kept
    assert shown(play) == seen
    assert items(play.child) == held
    assert play_second_half(play)["solvedNow"] is True
    assert all(play.chests()[entity_id]["isOpen"] for entity_id in STAGE_CHESTS)


def test_a_finished_adventure_stays_finished(play):
    play_first_half(play)
    play_second_half(play)
    play.talk()
    play.leave()
    kept, seen = progress(play.child), shown(play)

    upgrade()

    play.come_back()
    assert progress(play.child) == kept
    assert shown(play) == seen
    quest = QuestProgress.objects.get(child=play.child, quest__slug=PIPS_QUEST_ID)
    assert quest.status == QuestStatus.COMPLETED
