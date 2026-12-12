"""Region play keys cannot be forged through the generic world-change write (TR2-06 P0, #135).

A 3D Area's chests, puzzles and pickups record their world change keys only when Django grades
the play (`game_sessions/play.py`). Those keys open chests, mark puzzles solved, unlock the next
chest or puzzle and feed quest objectives and scoring, so the generic `POST world-changes/` must
refuse them. Uses the shared `treasure` fixture: the real content export with Treasure Cove,
Pip's quest and Pirate's Leap seeded and published, and two families.
"""

import json

import pytest

from apps.core.content_status import ContentStatus
from apps.game_sessions.tests.test_treasure_cove_stages import Play, play_every_stage
from apps.inventory.models import InventoryItem
from apps.progression.client_changes import ProtectedKey, record_client_world_change
from apps.progression.models import WorldChange
from apps.quests.models import QuestProgress, QuestStatus
from apps.regions import pirates_leap_seed as leap
from apps.regions import treasure_cove_stages as stages
from apps.regions.models import (
    AreaPuzzle,
    ChestPresentation,
    TreasureChest,
    WorldObjectPlacement,
)
from apps.regions.pips_treasure_seed import (
    BEACH_CHEST_KEY,
    FINAL_CHEST_KEY,
    GROVE_CHEST_KEY,
    KEY_FOUND_KEY,
    LANDING_CHEST_KEY,
    PIPS_QUEST_ID,
    PUZZLE_SOLVED_KEY,
    QUEST_COMPLETE_KEY,
)

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REGION = "treasure-rush-cove"
EXPLORER_BADGE = "treasure-cove-explorer"

CHEST_KEYS = [LANDING_CHEST_KEY, GROVE_CHEST_KEY, BEACH_CHEST_KEY, FINAL_CHEST_KEY]
PUZZLE_KEYS = [PUZZLE_SOLVED_KEY, *stages.MAP_PIECE_KEYS, *stages.CARVING_KEYS]
PICKUP_KEYS = [KEY_FOUND_KEY, leap.LEAP_SHELL_KEY, leap.LEAP_FEATHER_KEY]
LEAP_KEYS = [leap.LEAP_CHEST_KEY, leap.LEAP_RIDDLE_KEY]


@pytest.fixture
def cove(treasure):
    """The cove with its stage puzzles published, as `publish_treasure_rush` leaves it."""
    AreaPuzzle.objects.filter(region__region_id=REGION).update(status=ContentStatus.PUBLISHED)
    return treasure


def location(key: str) -> str:
    """The Place that records `key` in play (the cove and Pirate's Leap share the bay today)."""
    for model, field in (
        (TreasureChest, "world_change_key"),
        (AreaPuzzle, "world_change_key"),
        (WorldObjectPlacement, "pickup_change_key"),
    ):
        row = model.objects.select_related("region__location").filter(**{field: key}).first()
        if row is not None:
            return row.region.location.slug
    raise AssertionError(f"{key} is recorded by no chest, puzzle or pickup")


def forge(client, child, key, *, at=None, source=None):
    body = {"locationSlug": at or location(key), "changeType": "UNLOCK", "changeKey": key}
    if source is not None:
        body["sourceSessionId"] = str(source)
    return client.post(
        f"/api/v1/children/{child.pk}/world-changes/", json.dumps(body), "application/json"
    )


def recorded(child, key) -> bool:
    return WorldChange.objects.filter(child=child, change_key=key).exists()


def region_play_keys() -> set[str]:
    """Every key a chest, puzzle or pickup of any region records in play."""
    return (
        set(
            TreasureChest.objects.exclude(presentation=ChestPresentation.REPLAY).values_list(
                "world_change_key", flat=True
            )
        )
        | set(AreaPuzzle.objects.values_list("world_change_key", flat=True))
        | set(
            WorldObjectPlacement.objects.exclude(pickup_change_key="").values_list(
                "pickup_change_key", flat=True
            )
        )
    ) - {""}


# --- the keys named in the audit --------------------------------------------------------------


@pytest.mark.parametrize("key", [*CHEST_KEYS, *PUZZLE_KEYS, *PICKUP_KEYS, *LEAP_KEYS])
def test_a_forged_region_play_key_is_refused_and_writes_nothing(cove, api, key):
    child = cove.families.a1
    response = forge(api(cove.families.a), child, key)
    assert response.status_code == 400, response.json()
    assert response.json()["error"]["code"] == "protected_change_key"
    assert not recorded(child, key)


@pytest.mark.parametrize("key", [GROVE_CHEST_KEY, KEY_FOUND_KEY, PUZZLE_SOLVED_KEY])
def test_a_forged_region_play_key_is_refused_at_any_location(cove, api, key):
    child = cove.families.a1
    response = forge(api(cove.families.a), child, key, at="wonderwild-forest")
    assert response.status_code == 400, response.json()
    assert not recorded(child, key)


def test_the_childs_own_region_session_does_not_unlock_a_region_play_key(cove, api):
    child = cove.families.a1
    client = api(cove.families.a)
    session = Play(client, child).session
    response = forge(client, child, GROVE_CHEST_KEY, source=session)
    assert response.status_code == 400, response.json()
    assert not recorded(child, GROVE_CHEST_KEY)


def test_pips_quest_completion_key_stays_server_only(cove, api):
    child = cove.families.a1
    response = forge(api(cove.families.a), child, QUEST_COMPLETE_KEY, at="pirate-builder-bay")
    assert response.status_code == 400, response.json()
    assert not recorded(child, QUEST_COMPLETE_KEY)


def test_every_region_play_key_on_main_is_refused(cove):
    """Not only the audit's list: every chest, puzzle and pickup key seeded today. A new course's
    doubloons and chests are covered the moment they are seeded."""
    child = cove.families.a1
    keys = region_play_keys()
    assert len(keys) > 15  # the cove and Pirate's Leap, at least
    accepted = []
    for key in sorted(keys):
        try:
            record_client_world_change(
                child, location_slug=location(key), change_type="UNLOCK", change_key=key
            )
        except ProtectedKey:
            continue
        accepted.append(key)
    assert accepted == []
    assert not WorldChange.objects.filter(child=child).exists()


# --- what a forged key would have bought ------------------------------------------------------


def test_forged_keys_never_open_chests_solve_puzzles_or_complete_pips_quest(cove, api):
    child = cove.families.a1
    client = api(cove.families.a)
    play = Play(client, child)
    play.accept()
    for key in [*CHEST_KEYS, *PUZZLE_KEYS, KEY_FOUND_KEY]:
        forge(client, child, key)

    chests = play.chests()
    assert not any(chests[c]["isOpen"] for c in ("cove-grove-chest", "cove-final-chest"))
    for puzzle in AreaPuzzle.objects.filter(world_change_key__in=PUZZLE_KEYS):
        assert play.puzzle(puzzle.puzzle_id)["solved"] is False, puzzle.puzzle_id
    play.talk()
    progress = QuestProgress.objects.get(child=child, quest__slug=PIPS_QUEST_ID)
    assert progress.status != QuestStatus.COMPLETED
    assert not recorded(child, QUEST_COMPLETE_KEY)
    assert not InventoryItem.objects.filter(child=child, item__item_id=EXPLORER_BADGE).exists()


def test_real_play_still_records_every_key_and_completes_the_quest(cove, api):
    """The protection is for the generic write only: the play API records the same keys."""
    play = Play(api(cove.families.a), cove.families.a1)
    play_every_stage(play)
    play.talk()
    for key in [*CHEST_KEYS, PUZZLE_SOLVED_KEY, KEY_FOUND_KEY, QUEST_COMPLETE_KEY]:
        assert recorded(play.child, key), key
    progress = QuestProgress.objects.get(child=play.child, quest__slug=PIPS_QUEST_ID)
    assert progress.status == QuestStatus.COMPLETED


def test_an_ordinary_runtime_key_is_still_accepted(cove, api):
    child = cove.families.a1
    response = forge(
        api(cove.families.a), child, "CLOCKWORK_LIGHTHOUSE_FIXED", at="clockwork-harbor"
    )
    assert response.status_code == 201, response.json()


def test_no_region_play_key_is_also_an_adventure_or_story_key(cove):
    """An adventure or story key is written through the generic POST with its proof of play. If a
    chest, puzzle or pickup shared it, that legitimate write would now be refused."""
    from apps.progression import protected_changes as protected

    shared = {
        key
        for key in region_play_keys()
        if (entry := protected.lookup(key)) is not None and entry.client_writable
    }
    assert shared == set()


@pytest.mark.parametrize("key", [KEY_FOUND_KEY, leap.LEAP_SHELL_KEY, leap.LEAP_FEATHER_KEY])
def test_a_forged_pickup_earns_no_scoring_fact_or_proof(cove, api, key):
    """Scoring reads a `COLLECTIBLE_FOUND` row of an authored pickup key as a pickup (coins, star
    goals) and as proof for a quest's BUILD key (`scoring.realms.proven_change_keys`). The generic
    write must never produce one."""
    from apps.scoring import collectors
    from apps.scoring.contracts import SourceKind
    from apps.scoring.realms import proven_change_keys

    child = cove.families.a1
    body = {"locationSlug": location(key), "changeType": "COLLECTIBLE_FOUND", "changeKey": key}
    response = api(cove.families.a).post(
        f"/api/v1/children/{child.pk}/world-changes/", json.dumps(body), "application/json"
    )
    assert response.status_code == 400, response.json()
    assert not any(f.source_kind == SourceKind.PICKUP_COLLECTED for f in collectors.collect(child))
    assert key not in proven_change_keys(child)
