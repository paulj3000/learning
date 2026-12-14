"""OD-38 (owner, 2026-12-14): SPROUT is removed from light-the-harbor's age bands, because its SOLVE
adventure `the-dark-lighthouse-groups` serves PATHFINDER and EXPLORER only. The adventure is not
changed. A Sprout's progress already recorded is kept: nothing is deleted, the progress list and
state writes still serve it, and the content import never removes it.
"""

import pytest
from django.utils import timezone

from apps.catalog import authoring
from apps.catalog.importer import import_content
from apps.catalog.models import Adventure, Quest
from apps.progression.tests.shared import imported_content  # noqa: F401
from apps.quests import assembly
from apps.quests.models import QuestProgress, QuestStatus
from apps.quests.plan_validator import current_catalog_version, validate_band_plan
from apps.quests.services import QuestUnavailable, refresh_active_quests, start_quest

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

QUEST = "light-the-harbor"
ADVENTURE = "the-dark-lighthouse-groups"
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


def harbor():
    return Quest.objects.get(slug=QUEST)


# --- offered only where its adventure serves -------------------------------------------------


def test_the_quest_bands_are_exactly_its_adventures_bands(content):
    adventure = Adventure.objects.get(slug=ADVENTURE)
    assert list(harbor().age_bands) == ["PATHFINDER", "EXPLORER"]
    assert list(harbor().age_bands) == list(adventure.age_bands)  # the adventure is unchanged


@pytest.mark.parametrize("band", ["PATHFINDER", "EXPLORER"])
def test_the_remaining_bands_may_start_it(content, band):
    progress, created = start_quest(as_band(content.a1, band), harbor())
    assert created and progress.status == QuestStatus.ACTIVE


def test_a_sprout_is_no_longer_offered_it(content, api):
    sprout = as_band(content.a1, "SPROUT")
    with pytest.raises(QuestUnavailable):
        start_quest(sprout, harbor())
    listed = api(content.a).get(url(sprout, "content/quests/")).json()
    assert QUEST not in [quest["id"] for quest in listed["quests"]]


# --- assembly accepts it for the remaining bands ---------------------------------------------


def test_assembly_now_has_valid_candidates_for_every_remaining_band(content):
    version = current_catalog_version()
    found = assembly.candidates(harbor(), SEED, version)
    assert found, "light-the-harbor should have assembly candidates after OD-38"
    for candidate in found:
        for band in ("PATHFINDER", "EXPLORER"):
            assert validate_band_plan(candidate.plan, band, version) == []


def test_the_base_plan_is_valid_for_each_remaining_band(content):
    version = current_catalog_version()
    plan = assembly.plan_of(authoring.current_body(harbor()), seed=SEED, catalog_version=version)
    for band in ("PATHFINDER", "EXPLORER"):
        assert validate_band_plan(plan, band, version) == []


# --- a Sprout's recorded progress is preserved -----------------------------------------------


@pytest.fixture
def sprout_progress(content):
    """A Sprout who accepted the quest before OD-38 and heard the Harbor Master out. They could
    never have finished it: the SOLVE adventure already refused Sprouts."""
    sprout = as_band(content.a1, "SPROUT")
    now = timezone.now()
    progress = QuestProgress.objects.create(
        child=sprout,
        quest=harbor(),
        status=QuestStatus.ACTIVE,
        current_stage_id="hear-the-harbor-master-out",
        completed_objective_ids=["lighthouse-talk-to-harbor-master"],
        started_at=now,
        last_updated_at=now,
    )
    return sprout, progress


def test_the_progress_row_survives_a_content_import(sprout_progress):
    sprout, progress = sprout_progress
    import_content()
    kept = QuestProgress.objects.get(pk=progress.pk)
    assert (kept.status, kept.current_stage_id, list(kept.completed_objective_ids)) == (
        QuestStatus.ACTIVE,
        "hear-the-harbor-master-out",
        ["lighthouse-talk-to-harbor-master"],
    )


def test_the_progress_list_still_serves_it(sprout_progress, content, api):
    sprout, _ = sprout_progress
    listed = api(content.a).get(url(sprout, "quests/")).json()["quests"]
    assert [quest["questId"] for quest in listed if quest["questId"] == QUEST] == [QUEST]


def test_start_is_idempotent_and_returns_the_kept_progress(sprout_progress):
    sprout, progress = sprout_progress
    again, created = start_quest(sprout, harbor())
    assert (again.pk, created) == (progress.pk, False)


def test_a_same_state_write_still_succeeds(sprout_progress, content, api):
    sprout, _ = sprout_progress
    response = api(content.a).put(
        url(sprout, f"quests/{QUEST}/"),
        {
            "status": "ACTIVE",
            "currentStageId": "hear-the-harbor-master-out",
            "completedStageIds": [],
            "completedObjectiveIds": ["lighthouse-talk-to-harbor-master"],
        },
        "application/json",
    )
    assert response.status_code == 200, response.content


def test_refreshing_active_quests_keeps_it(sprout_progress):
    sprout, progress = sprout_progress
    refresh_active_quests(sprout)
    assert QuestProgress.objects.filter(pk=progress.pk, status=QuestStatus.ACTIVE).exists()
