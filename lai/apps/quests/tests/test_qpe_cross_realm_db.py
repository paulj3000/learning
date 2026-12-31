"""QPE-13 engine slice, against a real database (Production Readiness package 7).

Acceptance criteria are section 8 of `docs/status/2026-12-17-QPE-00-owner-qa-checklist.md`:

- 8.1 `get_cross_realm_quest_state` returns child_id, quest_availabilities, active_chain_ids and
  next_suggested_quest_slug;
- 8.2 the North Pole chain is in `active_chain_ids` while it is in progress;
- 8.3 `next_suggested_quest_slug` is an ACTIVE quest if one exists;
- 8.4 and an AVAILABLE quest when none is active.

The earlier tests of this method use mocks only. These use the real catalog rows, the registry
registered at app start (`apps/quests/apps.py`) and real progress rows. They verify the engine
slice only: the cross-realm demonstration (a child moving through several realms) needs QPE-09
realm migration and is not covered here.
"""

import pytest
from django.utils import timezone

from apps.catalog.models import Quest
from apps.npcs.tests.helpers import content_release
from apps.quests.models import QuestProgress, QuestStatus
from apps.quests.qpe_service import CrossRealmQuestState, QuestAvailability, QuestProgressionEngine
from apps.quests.realm_integration import RealmQuestRegistry
from apps.users import services

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

NP1, NP2, NP3 = "np-q01-welcome", "np-q02-toy-workshop", "np-q03-candy-cane-forest"
CHAIN = "north-pole-main"


def quest(slug: str) -> Quest:
    return Quest.objects.create(
        last_seen_release=content_release(),
        slug=slug,
        age_bands=["PATHFINDER"],
        active=True,
        source={
            "title": slug,
            "summary": "",
            "entryStageId": "s1",
            "stages": [{"id": "s1", "title": "One", "objectives": []}],
        },
    )


def child(parent, nickname):
    return services.create_child_profile(
        parent,
        nickname=nickname,
        age_band="PATHFINDER",
        avatar_key="FOX",
        reading_mode="READ_ALONG",
        interests=[],
    )


def progress(kid, q, status):
    at = timezone.now()
    return QuestProgress.objects.create(
        child=kid,
        quest=q,
        status=status,
        current_stage_id="s1",
        started_at=at,
        last_updated_at=at,
        completed_at=at if status == QuestStatus.COMPLETED else None,
    )


@pytest.fixture
def world(families):
    quests = {slug: quest(slug) for slug in (NP1, NP2, NP3)}
    return families, quests


def state(kid) -> CrossRealmQuestState:
    return QuestProgressionEngine().get_cross_realm_quest_state(kid)


def test_the_north_pole_chain_is_registered_when_the_app_starts():
    chain = RealmQuestRegistry.get_chain(CHAIN)
    assert chain is not None and chain.quest_slugs[0] == NP1


def test_8_1_the_state_has_the_four_fields_for_the_asking_child(world):
    families, _ = world
    result = state(families.a1)
    assert isinstance(result, CrossRealmQuestState)
    assert result.child_id == str(families.a1.pk)
    assert isinstance(result.quest_availabilities, dict) and set(result.quest_availabilities) >= {
        NP1,
        NP2,
        NP3,
    }
    assert isinstance(result.active_chain_ids, list)
    assert result.next_suggested_quest_slug is None or isinstance(
        result.next_suggested_quest_slug, str
    )


def test_8_4_with_nothing_started_the_first_available_quest_is_suggested(world):
    families, _ = world
    result = state(families.a1)
    assert result.quest_availabilities[NP1] == QuestAvailability.AVAILABLE
    assert result.quest_availabilities[NP2] == QuestAvailability.LOCKED  # needs np-q01 first
    assert result.next_suggested_quest_slug == NP1


def test_8_2_and_8_3_an_active_quest_is_suggested_and_its_chain_is_active(world):
    families, quests = world
    progress(families.a1, quests[NP1], QuestStatus.ACTIVE)
    result = state(families.a1)
    assert result.quest_availabilities[NP1] == QuestAvailability.ACTIVE
    assert CHAIN in result.active_chain_ids
    assert result.next_suggested_quest_slug == NP1


def test_completing_a_quest_unlocks_the_next_and_moves_the_suggestion_on(world):
    families, quests = world
    progress(families.a1, quests[NP1], QuestStatus.COMPLETED)
    result = state(families.a1)
    assert result.quest_availabilities[NP1] == QuestAvailability.COMPLETED
    assert result.quest_availabilities[NP2] == QuestAvailability.AVAILABLE
    assert CHAIN in result.active_chain_ids
    assert result.next_suggested_quest_slug == NP2


def test_a_fully_completed_chain_is_no_longer_active(world):
    families, quests = world
    for slug in (NP1, NP2, NP3):
        progress(families.a1, quests[slug], QuestStatus.COMPLETED)
    result = state(families.a1)
    # The seeded catalog here holds only the first three of the nine chain quests, so the
    # remaining six are unknown to the catalog and count as locked: the chain is done.
    assert CHAIN not in result.active_chain_ids
    assert result.next_suggested_quest_slug is None


def test_one_childs_progress_never_moves_a_siblings_or_another_familys_state(world):
    families, quests = world
    progress(families.a1, quests[NP1], QuestStatus.COMPLETED)
    for other in (families.a2, families.b1):
        result = state(other)
        assert result.quest_availabilities[NP1] == QuestAvailability.AVAILABLE
        assert result.quest_availabilities[NP2] == QuestAvailability.LOCKED
        assert result.next_suggested_quest_slug == NP1
