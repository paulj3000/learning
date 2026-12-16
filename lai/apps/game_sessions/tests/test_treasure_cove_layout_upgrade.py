"""OD-24 (owner decision, 2026-12-13): the Treasure Cove layout upgrade from version 10 to 11
(ASSET-LIC-07, #417: generated vegetation ids) keeps every child's progress and the adventure
working.

The upgrade is `upgrade_cove_layout`, which `seed_treasure_rush` runs on deploy. It replaces the
seed-owned `scene["layout"]` only. These tests take a region as version 10 left it (the
Quaternius vegetation ids, `layoutVersion` 10), let a child play half the adventure through the
play API, upgrade the region mid-session, and then check:

- progress: opened chests, collected items, quest progress, world changes, puzzle and challenge
  attempts and skill evidence are unchanged, row for row;
- what the child is shown: the region's chests and puzzle states read the same;
- function: the same session, and a new one, finish the adventure and complete the quest;
- the upgrade itself: only the vegetation ids change, once.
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
from apps.regions.treasure_cove_layout import LAYOUT_VERSION, cove_layout
from apps.regions.treasure_rush_seed import seed_treasure_rush

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

#: Version 10's vegetation ids (the quarantined Quaternius nature pack), by their replacements.
VERSION_10_IDS = {
    "foliage-bush-small": "nature-bush-small",
    "foliage-bush-medium": "nature-bush-medium",
    "foliage-bush-large": "nature-bush-large",
    "foliage-flower-yellow": "nature-flower-tropical-yellow",
    "foliage-flower-blue": "nature-flower-tropical-blue",
    "foliage-flower-pink": "nature-flower-tropical-pink",
    "foliage-flower-purple": "nature-flower-tropical-purple",
    "foliage-grass-short": "nature-grass-short",
    "foliage-grass-medium": "nature-grass-medium",
    "foliage-grass-tall": "nature-grass-tall",
}


def version_10_layout() -> dict:
    layout = cove_layout()
    for plant in layout["vegetation"]:
        plant["assetId"] = VERSION_10_IDS[plant["assetId"]]
    return layout


def as_version_10(region: WorldRegion) -> None:
    region.refresh_from_db()
    region.scene = {**region.scene, "layoutVersion": 10, "layout": version_10_layout()}
    region.save(update_fields=["scene"])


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
    """What the child is shown of their own state: chests and puzzle states."""
    region = play.region()
    return {
        "chests": {c["entityId"]: c["isOpen"] for c in region["chests"]},
        "puzzles": {p["puzzleId"]: p.get("solved") for p in region["puzzles"]},
    }


def play_first_half(play) -> None:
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
    as_version_10(treasure.region)
    return Play(api(treasure.families.a), treasure.families.a1)


def upgrade() -> list[str]:
    created = seed_treasure_rush()
    assert created == [f"WorldRegion {REGION} layout v{LAYOUT_VERSION}"], created
    return created


def test_the_upgrade_changes_only_the_vegetation_ids_once(play):
    region = WorldRegion.objects.get(region_id=REGION)
    before = region.scene
    # 12 (#400) moved the grove boulders too; this test's version 10 is built from today's layout.
    assert before["layoutVersion"] == 10 and LAYOUT_VERSION >= 11
    upgrade()
    region.refresh_from_db()
    after = region.scene
    assert after["layoutVersion"] == LAYOUT_VERSION
    assert {k: v for k, v in before.items() if k not in ("layout", "layoutVersion")} == {
        k: v for k, v in after.items() if k not in ("layout", "layoutVersion")
    }
    old, new = before["layout"], after["layout"]
    assert {k: v for k, v in old.items() if k != "vegetation"} == {
        k: v for k, v in new.items() if k != "vegetation"
    }
    assert [{**p, "assetId": VERSION_10_IDS[p["assetId"]]} for p in new["vegetation"]] == old[
        "vegetation"
    ]
    assert seed_treasure_rush() == []  # once


def test_mid_adventure_progress_survives_the_upgrade_and_the_same_session_finishes(play):
    play_first_half(play)
    kept, seen = progress(play.child), shown(play)
    assert kept["items"] and kept["changes"] and kept["puzzles"]  # there is progress to keep
    assert any(seen["chests"].values())  # and at least one chest already open

    upgrade()

    assert progress(play.child) == kept
    assert shown(play) == seen
    finale = play_second_half(play)  # the session opened before the upgrade
    assert finale["solvedNow"] is True and finale["newItems"]
    assert all(play.chests()[entity_id]["isOpen"] for entity_id in STAGE_CHESTS)
    play.talk()
    quest = QuestProgress.objects.get(child=play.child, quest__slug=PIPS_QUEST_ID)
    assert quest.status == QuestStatus.COMPLETED
    assert QUEST_COMPLETE_KEY in keys(play.child)


def test_a_child_returning_after_the_upgrade_continues_where_they_left_off(play):
    play_first_half(play)
    play.leave()
    kept, seen = progress(play.child), shown(play)
    held = items(play.child)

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


def test_the_upgraded_region_serves_the_generated_vegetation_as_deliverable(play):
    upgrade()
    body = play.region()
    vegetation = body["region"]["scene"]["layout"]["vegetation"]
    assert {p["assetId"] for p in vegetation} == set(VERSION_10_IDS)
    catalog = {a["assetId"]: a for a in body["catalog"]["assets"]}
    assert all(catalog[asset_id]["deliverable"] for asset_id in VERSION_10_IDS)
    assert not set(VERSION_10_IDS.values()) & set(catalog)
