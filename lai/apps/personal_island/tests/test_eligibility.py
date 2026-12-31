"""MLI-04: island eligibility reads server state only (CONTRACTS.md sections 3 and 8).

The real content export and two families. Eligibility is the Treasure Cove pair held once on the
lighthouse definition: a recorded (pirate-builder-bay, TREASURE_COVE_QUEST_COMPLETE) world change
and a COMPLETED `pips-missing-treasure` QuestProgress.
"""

import pytest
from django.utils import timezone

from apps.catalog.models import Quest
from apps.personal_island.eligibility import evaluate
from apps.personal_island.models import IslandImprovementDefinition, Status
from apps.personal_island.seed import COVE_ELIGIBILITY, seed_island
from apps.progression.models import WorldChange
from apps.progression.services import record_world_change
from apps.progression.tests.shared import imported_content  # noqa: F401
from apps.quests.models import QuestProgress, QuestStatus
from apps.users.models import AgeBand

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

LOCATION = "pirate-builder-bay"
KEY = "TREASURE_COVE_QUEST_COMPLETE"
QUEST = "pips-missing-treasure"


@pytest.fixture
def content(imported_content, families):  # noqa: F811
    return families


def finish_quest(child, slug=QUEST, status=QuestStatus.COMPLETED):
    now = timezone.now()
    return QuestProgress.objects.create(
        child=child,
        quest=Quest.objects.get(slug=slug),
        status=status,
        current_stage_id="return-to-pip",
        started_at=now,
        last_updated_at=now,
        completed_at=now if status == QuestStatus.COMPLETED else None,
    )


def record_cove(child, location=LOCATION, key=KEY):
    return record_world_change(child, location_slug=location, change_type="UNLOCK", change_key=key)


def test_the_rule_is_read_from_the_seeded_definition_not_repeated_here(content):
    seed_island()
    lighthouse = IslandImprovementDefinition.objects.get(
        slot_id="lighthouse", variant_key="default", status=Status.PUBLISHED
    )
    assert lighthouse.eligibility == COVE_ELIGIBILITY
    child = content.a1
    assert evaluate(child, lighthouse.eligibility) is False
    record_cove(child)
    finish_quest(child)
    assert evaluate(child, lighthouse.eligibility) is True


def test_both_conditions_are_required(content):
    child = content.a1
    assert evaluate(child, COVE_ELIGIBILITY) is False
    record_cove(child)
    assert evaluate(child, COVE_ELIGIBILITY) is False  # the world change alone
    other = content.a2
    finish_quest(other)
    assert evaluate(other, COVE_ELIGIBILITY) is False  # the finished quest alone
    finish_quest(child)
    assert evaluate(child, COVE_ELIGIBILITY) is True


def test_an_unfinished_quest_does_not_count(content):
    child = content.a1
    record_cove(child)
    finish_quest(child, status=QuestStatus.ACTIVE)
    assert evaluate(child, COVE_ELIGIBILITY) is False


def test_the_same_key_at_another_location_does_not_count(content):
    child = content.a1
    record_cove(child, location="treasure-rush-cove")
    finish_quest(child)
    assert evaluate(child, COVE_ELIGIBILITY) is False


@pytest.mark.parametrize("band", [AgeBand.SPROUT, AgeBand.PATHFINDER, AgeBand.EXPLORER])
def test_every_age_band_that_can_play_the_quest_can_qualify(content, band):
    child = content.a1
    child.age_band = band
    child.save(update_fields=["age_band"])
    assert band in Quest.objects.get(slug=QUEST).age_bands
    record_cove(child)
    finish_quest(child)
    assert evaluate(child, COVE_ELIGIBILITY) is True


def test_one_childs_progress_is_not_a_siblings_or_another_familys(content):
    record_cove(content.a1)
    finish_quest(content.a1)
    for other in (content.a2, content.b1, content.b2):
        assert evaluate(other, COVE_ELIGIBILITY) is False


def test_reading_writes_nothing_and_repeating_it_gives_the_same_answer(content):
    child = content.a1
    record_cove(child)
    finish_quest(child)
    before = (WorldChange.objects.count(), QuestProgress.objects.count())
    assert [evaluate(child, COVE_ELIGIBILITY) for _ in range(3)] == [True, True, True]
    assert (WorldChange.objects.count(), QuestProgress.objects.count()) == before


def test_a_replay_of_the_quest_does_not_change_the_answer_or_duplicate_records(content):
    child = content.a1
    record_cove(child)
    finish_quest(child)
    _, created = record_cove(child)  # the replay records the same pair again
    assert created is False
    assert WorldChange.objects.filter(child=child, change_key=KEY).count() == 1
    assert QuestProgress.objects.filter(child=child, quest__slug=QUEST).count() == 1
    assert evaluate(child, COVE_ELIGIBILITY) is True


def test_a_child_who_finished_before_the_island_existed_qualifies_without_a_backfill(content):
    child = content.a1
    record_cove(child)
    finish_quest(child)
    seed_island()  # the island arrives afterwards; nothing is written for the child
    assert evaluate(child, COVE_ELIGIBILITY) is True
    assert WorldChange.objects.filter(child=child).count() == 1


@pytest.mark.parametrize(
    "rule",
    [
        None,
        [],  # a definition-only slot has no rule: always undeveloped
        {},
        "world_change",
        [None],
        ["world_change"],
        [{}],
        [{"kind": "mystery"}],
        [{"kind": "world_change"}],
        [{"kind": "world_change", "locationSlug": LOCATION}],
        [{"kind": "world_change", "changeKey": KEY}],
        [{"kind": "world_change", "locationSlug": "", "changeKey": KEY}],
        [{"kind": "world_change", "locationSlug": [LOCATION], "changeKey": KEY}],
        [{"kind": "world_change", "locationSlug": LOCATION, "changeKey": {"k": KEY}}],
        [{"kind": "quest_completed"}],
        [{"kind": "quest_completed", "questSlug": ""}],
        [{"kind": "quest_completed", "questSlug": ["x"]}],
        [{"kind": "quest_completed", "questSlug": QUEST}, {"kind": "mystery"}],
    ],
)
def test_a_missing_or_malformed_rule_fails_closed_and_never_raises(content, rule):
    child = content.a1
    record_cove(child)
    finish_quest(child)
    assert evaluate(child, rule) is False


def test_an_unknown_quest_is_not_eligible(content):
    rule = [{"kind": "quest_completed", "questSlug": "no-such-quest"}]
    assert evaluate(content.a1, rule) is False


def test_the_check_costs_one_query_per_source(content, django_assert_num_queries):
    child = content.a1
    record_cove(child)
    finish_quest(child)
    with django_assert_num_queries(2):
        assert evaluate(child, COVE_ELIGIBILITY) is True


# --- a client cannot forge the world change (names the key: LAI-14 found no such test) -------


def post_world_change(client, child, location, key, kind="UNLOCK"):
    body = {"locationSlug": location, "changeType": kind, "changeKey": key}
    return client.post(f"/api/v1/children/{child.pk}/world-changes/", body, "application/json")


@pytest.mark.parametrize("location", [LOCATION, "treasure-rush-cove", "storykeeper-castle"])
def test_the_client_cannot_post_the_cove_key_so_it_cannot_make_a_child_eligible(
    content, api, location
):
    child = content.a1
    finish_quest(child)  # even with the quest row present, the world change must be server-made
    response = post_world_change(api(content.a), child, location, KEY)
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "protected_change_key"
    assert not WorldChange.objects.filter(child=child, change_key=KEY).exists()
    assert evaluate(child, COVE_ELIGIBILITY) is False


def test_the_registry_says_the_cove_key_is_server_only_at_the_bay_with_a_quest_producer(content):
    from apps.progression import protected_changes as protected

    entry = protected.lookup(KEY)
    assert entry is not None and entry.client_writable is False
    assert entry.location_slug == LOCATION
    assert [producer.slug for producer in entry.producers] == [f"quest:{QUEST}"]


# --- a quest-only rule must be scoped to the child (LAI-14: the world-change pair masked it) ----

QUEST_ONLY = [{"kind": "quest_completed", "questSlug": QUEST}]


def test_a_quest_only_rule_does_not_leak_from_a_sibling_or_another_family(content):
    finish_quest(content.a1)  # only this child finished the quest
    assert evaluate(content.a1, QUEST_ONLY) is True
    for other in (content.a2, content.b1, content.b2):
        assert evaluate(other, QUEST_ONLY) is False


def test_a_world_change_only_rule_does_not_leak_either(content):
    only_pair = [{"kind": "world_change", "locationSlug": LOCATION, "changeKey": KEY}]
    record_cove(content.a1)
    assert evaluate(content.a1, only_pair) is True
    for other in (content.a2, content.b1, content.b2):
        assert evaluate(other, only_pair) is False
