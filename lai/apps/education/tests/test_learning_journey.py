"""The Learning Journey (AP-05, LAI-CORE-T74): a child-scoped, read-only skill pathway.

Uses the Director's small catalog: a Pathfinder home island with Count Crates (counting-sets),
Add Shells (addition-within-ten) and Measure Masts (comparing-lengths, measurement), a closed far
island, and the base quest `repair`, which spans Count Crates.
"""

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.catalog.models import ContentRelease, LearningObjective, Quest
from apps.education import journey
from apps.education.tests.test_director import NOW, catalog, play, progress  # noqa: F401
from apps.game_sessions.models import SessionStatus
from apps.question_studio.models import QuestionPool
from apps.question_studio.tests.conftest import (  # noqa: F401 - re-exported fixtures
    publish_questions,
    publisher,
    reviewer,
)
from apps.quests.models import QuestProgress, QuestStatus

pytestmark = [pytest.mark.postgres, pytest.mark.usefixtures("catalog")]

PATHFINDER_SKILLS = [
    "counting-sets",
    "comparing-lengths",
    "addition-within-ten",
    "patterns",
    "measurement",
    "subtraction-within-ten",
    "observation",
    "classification",
    "cause-and-effect",
    "animal-science",
]


def by_skill(result):
    return {s["skillId"]: s for s in result["skills"]}


def quest_state(child, status, minutes_ago=5):
    at = NOW - timedelta(minutes=minutes_ago)
    return QuestProgress.objects.create(
        child=child,
        quest=Quest.objects.get(slug="repair"),
        status=status,
        current_stage_id="s1",
        started_at=at,
        last_updated_at=at,
        completed_at=at if status == QuestStatus.COMPLETED else None,
    )


# --- the pathway --------------------------------------------------------------------------------


def test_a_new_child_sees_an_age_banded_pathway_with_nothing_claimed(families):
    result = journey.learning_journey(families.a1, now=NOW)
    assert result["ageBand"] == "PATHFINDER"
    assert [s["skillId"] for s in result["skills"]] == PATHFINDER_SKILLS
    assert result["summary"] == {"skillCount": 10, "practicedCount": 0, "masteredCount": 0}
    skills = by_skill(result)
    # No evidence: never practised, never mastered; prerequisites still lock dependants.
    assert all(not s["practiced"] and s["lastPracticedAt"] is None for s in result["skills"])
    assert skills["counting-sets"]["status"] == "INTRODUCED"
    assert skills["addition-within-ten"]["status"] == "LOCKED"
    assert skills["addition-within-ten"]["prerequisiteSkillIds"] == ["counting-sets"]
    assert result["resume"] == {"adventure": None, "quest": None, "skillId": None}


def test_the_pathway_lists_every_in_band_prerequisite_first(families):
    for band in ("SPROUT", "PATHFINDER", "EXPLORER"):
        families.a1.age_band = band
        skills = journey.learning_journey(families.a1, now=NOW)["skills"]
        order = [s["skillId"] for s in skills]
        for index, skill in enumerate(skills):
            for prerequisite in skill["prerequisiteSkillIds"]:
                if prerequisite in order:
                    assert order.index(prerequisite) < index


def test_the_band_changes_the_pathway(families):
    families.a1.age_band = "SPROUT"
    sprout = journey.learning_journey(families.a1, now=NOW)
    assert [s["skillId"] for s in sprout["skills"]] == [
        "counting-sets",
        "observation",
        "classification",
        "cause-and-effect",
        "animal-science",
    ]
    # Sprout Sorting is the only Sprout adventure; it practises classification.
    assert [a["adventureSlug"] for a in by_skill(sprout)["classification"]["adventures"]] == [
        "sprout-only"
    ]
    families.a1.age_band = "EXPLORER"
    explorer = [s["skillId"] for s in journey.learning_journey(families.a1, now=NOW)["skills"]]
    assert "multiplication-facts" in explorer and "counting-sets" not in explorer


def test_status_comes_from_server_evidence_with_decay_and_unlocks(families):
    progress(families.a1, "counting-sets", exposure=5, independent=5, streak=5)
    progress(
        families.a1,
        "comparing-lengths",
        exposure=5,
        independent=5,
        streak=5,
        practiced=NOW - timedelta(days=30),
    )
    result = journey.learning_journey(families.a1, now=NOW)
    skills = by_skill(result)
    assert skills["counting-sets"]["status"] == "MASTERED"
    assert skills["counting-sets"]["needsReview"] is False
    # Mastered long ago: shown one step down and flagged for review, still unlocking measurement.
    assert skills["comparing-lengths"]["status"] == "PROFICIENT"
    assert skills["comparing-lengths"]["needsReview"] is True
    assert skills["measurement"]["status"] == "INTRODUCED"
    assert skills["addition-within-ten"]["status"] == "INTRODUCED"
    assert result["summary"] == {"skillCount": 10, "practicedCount": 2, "masteredCount": 1}
    # The most recent practised skill that is not mastered is where learning resumes.
    assert result["resume"]["skillId"] == "comparing-lengths"


def test_completing_adventures_and_quests_never_raises_a_skill(families):
    play(families.a1, "count-crates")
    quest_state(families.a1, QuestStatus.COMPLETED)
    result = journey.learning_journey(families.a1, now=NOW)
    counting = by_skill(result)["counting-sets"]
    assert counting["status"] == "INTRODUCED" and counting["practiced"] is False
    assert counting["adventures"] == [
        {"adventureSlug": "count-crates", "title": "Count Crates", "completed": True}
    ]
    assert counting["quests"] == [
        {"questSlug": "repair", "title": "Repair it", "status": "COMPLETED"}
    ]
    assert result["summary"]["practicedCount"] == 0
    assert result["summary"]["masteredCount"] == 0


# --- links --------------------------------------------------------------------------------------


def test_skills_link_to_reachable_adventures_and_island_quests(families):
    skills = by_skill(journey.learning_journey(families.a1, now=NOW))
    # The far island is closed, so Cove Count is not linked; Sprout Sorting is another band.
    assert [a["adventureSlug"] for a in skills["counting-sets"]["adventures"]] == ["count-crates"]
    assert skills["counting-sets"]["quests"] == [
        {"questSlug": "repair", "title": "Repair it", "status": "NOT_STARTED"}
    ]
    assert [a["adventureSlug"] for a in skills["measurement"]["adventures"]] == ["measure-masts"]
    assert skills["measurement"]["quests"] == []
    assert skills["classification"]["adventures"] == []
    Quest.objects.filter(slug="repair").update(active=False)
    assert by_skill(journey.learning_journey(families.a1, now=NOW))["counting-sets"]["quests"] == []


def test_skills_link_to_published_question_studio_questions_for_the_band(
    families,
    reviewer,  # noqa: F811 - fixture
    publisher,  # noqa: F811 - fixture
):
    LearningObjective.objects.create(
        code="addition-within-ten",
        domain="numeracy",
        title="Addition within ten",
        source={},
        last_seen_release=ContentRelease.objects.latest("imported_at"),
    )
    add = {"topic": "addition", "operation": "ADD", "skill": "addition-within-ten"}
    publish_questions(reviewer, publisher, 2, grade="2", **add)
    # Grade 3 serves Explorers only, so a Pathfinder is never served it.
    publish_questions(reviewer, publisher, 1, grade="3", start=6, **add)
    QuestionPool.objects.create(
        name="Cove adds", enabled=True, region_id="treasure-cove", skill_code="addition-within-ten"
    )
    QuestionPool.objects.create(name="Any skill", enabled=True, region_id="firepeak")
    QuestionPool.objects.create(
        name="Off", enabled=False, region_id="north-pole", skill_code="addition-within-ten"
    )
    skills = by_skill(journey.learning_journey(families.a1, now=NOW))
    assert skills["addition-within-ten"]["questionStudio"] == {
        "publishedQuestionCount": 2,
        "poolRegionIds": ["treasure-cove"],
    }
    assert skills["addition-within-ten"]["domain"] == "numeracy"
    assert skills["counting-sets"]["questionStudio"] == {
        "publishedQuestionCount": 0,
        "poolRegionIds": [],
    }
    families.a1.age_band = "EXPLORER"
    explorer = by_skill(journey.learning_journey(families.a1, now=NOW))
    assert explorer["addition-within-ten"]["questionStudio"]["publishedQuestionCount"] == 3


# --- resume -------------------------------------------------------------------------------------


def test_resume_points_at_the_latest_active_adventure_and_quest(families):
    play(families.a1, "add-shells", status=SessionStatus.ACTIVE, minutes_ago=30)
    latest = play(families.a1, "measure-masts", status=SessionStatus.ACTIVE, minutes_ago=10)
    play(families.a1, "count-crates", status=SessionStatus.COMPLETED, minutes_ago=1)
    quest_state(families.a1, QuestStatus.ACTIVE)
    resume = journey.learning_journey(families.a1, now=NOW)["resume"]
    assert resume["adventure"] == {
        "adventureSlug": "measure-masts",
        "title": "Measure Masts",
        "sessionId": str(latest.pk),
        "lastActivityAt": latest.last_activity_at.isoformat(),
    }
    assert resume["quest"]["questSlug"] == "repair"
    assert resume["quest"]["currentStageId"] == "s1"


def test_a_mastered_skill_is_not_a_resume_point(families):
    progress(families.a1, "counting-sets", exposure=5, independent=5, streak=5)
    assert journey.learning_journey(families.a1, now=NOW)["resume"]["skillId"] is None


# --- isolation and the route --------------------------------------------------------------------


def test_another_familys_records_never_change_this_childs_journey(families):
    before = journey.learning_journey(families.a1, now=NOW)
    play(families.b1, "count-crates", status=SessionStatus.ACTIVE)
    progress(families.b1, "counting-sets", exposure=5, independent=5, streak=5)
    quest_state(families.b1, QuestStatus.ACTIVE)
    assert journey.learning_journey(families.a1, now=NOW) == before


def url(child):
    return f"/api/v1/children/{child.pk}/learning-journey/"


def test_the_route_answers_for_the_parents_own_child(families, api):
    response = api(families.a).get(url(families.a1))
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"ageBand", "skills", "summary", "resume"}
    assert set(body["skills"][0]) == {
        "skillId",
        "title",
        "description",
        "domain",
        "prerequisiteSkillIds",
        "status",
        "practiced",
        "needsReview",
        "lastPracticedAt",
        "adventures",
        "quests",
        "questionStudio",
    }


def test_the_route_is_child_scoped_and_read_only(families, api):
    assert api(families.b).get(url(families.a1)).status_code == 404
    assert api().get(url(families.a1)).status_code == 401
    for method in ("post", "put", "patch", "delete"):
        assert getattr(api(families.a), method)(url(families.a1), {}).status_code == 405


def test_reading_the_journey_writes_nothing(families):
    from apps.education.models import SkillProgress

    journey.learning_journey(families.a1)
    assert not SkillProgress.objects.for_child(families.a1).exists()
    assert not QuestProgress.objects.for_child(families.a1).exists()


def test_the_default_clock_is_now(families):
    assert journey.learning_journey(families.a1) == journey.learning_journey(
        families.a1, now=timezone.now()
    )
