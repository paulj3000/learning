"""OD-40 (owner, 2026-12-14): EXPLORER is removed from tell-a-story-together's age bands, because
its SOLVE adventure `the-storykeepers-tale` serves PATHFINDER only. The adventure is not changed.
Keeper Quill's offer dialogue mirrors the quest's bands (`npcs.quill_content.QUEST_AGE_BANDS`), so
a newly seeded Quill no longer offers it to an Explorer. An Explorer's progress already recorded is
kept: nothing is deleted, the progress list and state writes still serve it, and the content import
never removes it.
"""

import json
from io import StringIO

import pytest
from django.core.management import call_command
from django.utils import timezone

from apps.catalog import authoring
from apps.catalog.importer import import_content
from apps.catalog.models import Adventure, Quest
from apps.npcs import quill_content as quill
from apps.progression.tests.shared import imported_content  # noqa: F401
from apps.quests import assembly
from apps.quests.models import QuestProgress, QuestStatus
from apps.quests.plan_validator import current_catalog_version, validate_band_plan
from apps.quests.services import QuestUnavailable, refresh_active_quests, start_quest

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

QUEST = "tell-a-story-together"
ADVENTURE = "the-storykeepers-tale"
SEED = "0123456789abcdef"


@pytest.fixture
def content(imported_content, families):  # noqa: F811
    return families


def url(child, rest: str) -> str:
    return f"/api/v1/children/{child.pk}/{rest}"


def as_band(child, band):
    child.age_band = band
    child.save(update_fields=["age_band"])
    return child


def story():
    return Quest.objects.get(slug=QUEST)


# --- offered only where its adventure serves -------------------------------------------------


def test_the_quest_bands_are_exactly_its_adventures_bands(content):
    adventure = Adventure.objects.get(slug=ADVENTURE)
    assert list(story().age_bands) == ["PATHFINDER"]
    assert list(story().age_bands) == list(adventure.age_bands)  # the adventure is unchanged


def test_a_pathfinder_may_start_it(content):
    progress, created = start_quest(as_band(content.a1, "PATHFINDER"), story())
    assert created and progress.status == QuestStatus.ACTIVE


@pytest.mark.parametrize("band", ["SPROUT", "EXPLORER"])
def test_other_bands_are_not_offered_it(content, api, band):
    child = as_band(content.a1, band)
    with pytest.raises(QuestUnavailable):
        start_quest(child, story())
    listed = api(content.a).get(url(child, "content/quests/")).json()
    assert QUEST not in [quest["id"] for quest in listed["quests"]]


# --- assembly accepts it for its band --------------------------------------------------------


def test_assembly_now_has_valid_candidates(content):
    version = current_catalog_version()
    found = assembly.candidates(story(), SEED, version)
    assert found, "tell-a-story-together should have assembly candidates after OD-40"
    for candidate in found:
        assert validate_band_plan(candidate.plan, "PATHFINDER", version) == []


def test_the_base_plan_is_valid_for_its_band(content):
    version = current_catalog_version()
    plan = assembly.plan_of(authoring.current_body(story()), seed=SEED, catalog_version=version)
    assert validate_band_plan(plan, "PATHFINDER", version) == []


# --- Keeper Quill offers it only where it can be finished ------------------------------------


def test_quills_offer_bands_mirror_the_quest(content):
    assert quill.QUEST_AGE_BANDS == list(story().age_bands)


def _quill_talk(content, api, band):
    """Seed and publish Quill, then return a function that talks to him as a child of `band`."""
    call_command("seed_npc_quill", "--publish", stdout=StringIO())
    child = as_band(content.a1, band)
    client = api(content.a)
    talk = f"{url(child, f'places/{quill.PLACE_SLUG}/npcs/')}{quill.NPC_ID}/interactions/"

    def say(trigger: str) -> dict:
        response = client.post(talk, json.dumps({"trigger": trigger}), "application/json")
        assert response.status_code in (200, 201), response.content
        return response.json()

    return say


def _first_quill_dialogue(content, api, band) -> str:
    return _quill_talk(content, api, band)("on_interact")["dialogueKey"]


def test_a_newly_seeded_quill_offers_it_to_a_pathfinder(content, api):
    assert _first_quill_dialogue(content, api, "PATHFINDER") == "greeting-story-offer"


@pytest.mark.parametrize("band", ["SPROUT", "EXPLORER"])
def test_a_newly_seeded_quill_greets_other_bands_without_the_offer(content, api, band):
    assert _first_quill_dialogue(content, api, band) == "greeting"


# OD-40 follow-up (manager ruling, 2026-12-14): the change is to the offer only, so an Explorer
# still hears Quill's story rules; and only the bands offered the quest are told their story is
# waiting. Every band hears exactly one line for each trigger.

TALES = {
    # band: (first meeting, then once the premise, then the line that repeats)
    "SPROUT": ("greeting", "the-damaged-book", "fallback"),
    "PATHFINDER": ("greeting-story-offer", "the-damaged-book", "story-rules"),
    "EXPLORER": ("greeting", "the-damaged-book", "story-rules"),
}
RETURNS = {
    "SPROUT": "welcome-back-visitor",
    "PATHFINDER": "welcome-back",
    "EXPLORER": "welcome-back-visitor",
}


@pytest.mark.parametrize("band", ["SPROUT", "PATHFINDER", "EXPLORER"])
def test_each_band_hears_its_one_line_at_each_talk(content, api, band):
    say = _quill_talk(content, api, band)
    heard = tuple(say("on_interact")["dialogueKey"] for _ in range(3))
    assert heard == TALES[band]
    assert say("on_interact")["dialogueKey"] == TALES[band][2]  # it repeats


@pytest.mark.parametrize("band", ["SPROUT", "PATHFINDER", "EXPLORER"])
def test_each_band_hears_one_return_line_and_only_pathfinders_hear_of_a_story(content, api, band):
    say = _quill_talk(content, api, band)
    say("on_interact")
    back = say("on_return_visit")
    assert back["dialogueKey"] == RETURNS[band]
    waiting = "Your story is waiting for you" in back["node"]["text"]
    assert waiting == (band in quill.QUEST_AGE_BANDS)
    if band not in quill.QUEST_AGE_BANDS:
        assert back["node"]["text"] == quill.LEGACY_LINES["quill-greeting"]


def test_every_band_has_exactly_one_return_line_by_its_conditions():
    returns = [d for d in quill.dialogues() if d.trigger == "on_return_visit"]
    for band in quill.ALL_BANDS:
        matching = [
            d.key
            for d in returns
            if all(c["type"] != "AGE_BAND" or band in c["in"] for c in d.conditions)
        ]
        assert len(matching) == 1, (band, matching)


# --- an Explorer's recorded progress is preserved --------------------------------------------


@pytest.fixture
def explorer_progress(content):
    """An Explorer who accepted the quest before OD-40 and met Quill."""
    explorer = as_band(content.a1, "EXPLORER")
    now = timezone.now()
    progress = QuestProgress.objects.create(
        child=explorer,
        quest=story(),
        status=QuestStatus.ACTIVE,
        current_stage_id="tell-the-tale",
        completed_objective_ids=["story-talk-to-quill"],
        started_at=now,
        last_updated_at=now,
    )
    return explorer, progress


def test_the_progress_row_survives_a_content_import(explorer_progress):
    _, progress = explorer_progress
    import_content()
    kept = QuestProgress.objects.get(pk=progress.pk)
    assert (kept.status, kept.current_stage_id, list(kept.completed_objective_ids)) == (
        QuestStatus.ACTIVE,
        "tell-the-tale",
        ["story-talk-to-quill"],
    )


def test_the_progress_list_still_serves_it(explorer_progress, content, api):
    explorer, _ = explorer_progress
    listed = api(content.a).get(url(explorer, "quests/")).json()["quests"]
    assert [quest["questId"] for quest in listed if quest["questId"] == QUEST] == [QUEST]


def test_start_is_idempotent_and_returns_the_kept_progress(explorer_progress):
    explorer, progress = explorer_progress
    again, created = start_quest(explorer, story())
    assert (again.pk, created) == (progress.pk, False)


def test_a_same_state_write_still_succeeds(explorer_progress, content, api):
    explorer, _ = explorer_progress
    response = api(content.a).put(
        url(explorer, f"quests/{QUEST}/"),
        {
            "status": "ACTIVE",
            "currentStageId": "tell-the-tale",
            "completedStageIds": [],
            "completedObjectiveIds": ["story-talk-to-quill"],
        },
        "application/json",
    )
    assert response.status_code == 200, response.content


def test_refreshing_active_quests_keeps_it(explorer_progress):
    explorer, progress = explorer_progress
    refresh_active_quests(explorer)
    assert QuestProgress.objects.filter(pk=progress.pk, status=QuestStatus.ACTIVE).exists()
