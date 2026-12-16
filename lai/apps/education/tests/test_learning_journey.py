"""The Learning Journey (AP-05, LAI-CORE-T74): a child-scoped, read-only, informational pathway.

Uses the Director's small catalog: a Pathfinder home island with Count Crates (counting-sets),
Add Shells (addition-within-ten) and Measure Masts (comparing-lengths, measurement), a closed far
island, and the base quest `repair`, which spans Count Crates.

Owner conditions (2026-12-16) pinned here: no write path and no gating side effect; statuses read
from the canonical `SkillProgress` row; a prerequisite in another age band (or in this one) never
makes a skill locked or changes its status.
"""

import logging
import re
from datetime import timedelta
from pathlib import Path

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from apps.catalog.models import ContentRelease, LearningObjective, Quest
from apps.education import director, journey, learning_profile, mastery
from apps.education.models import SkillProgress
from apps.education.tests.test_director import NOW, catalog, play  # noqa: F401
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
JOURNEY_STATUSES = {"NOT_STARTED", "INTRODUCED", "DEVELOPING", "PROFICIENT", "MASTERED"}


def by_skill(result):
    return {s["skillId"]: s for s in result["skills"]}


def practised(child, skill, *, exposure, independent, streak, practiced=NOW):
    """A `SkillProgress` row as `mastery.apply_evidence` leaves it (stored level included)."""
    counts = {
        "exposureCount": exposure,
        "independentSuccessCount": independent,
        "supportedSuccessCount": 0,
        "consecutiveIndependentCorrect": streak,
        "lastPracticedAt": practiced.isoformat(),
    }
    return SkillProgress.objects.create(
        child=child,
        learning_objective_code=skill,
        exposure_count=exposure,
        independent_success_count=independent,
        consecutive_independent_correct=streak,
        recent_level=mastery.compute_skill_status(counts, True),
        last_practiced_at=practiced,
    )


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


def test_a_new_child_sees_an_age_banded_pathway_with_nothing_claimed_or_locked(families):
    result = journey.learning_journey(families.a1, now=NOW)
    assert result["ageBand"] == "PATHFINDER"
    assert [s["skillId"] for s in result["skills"]] == PATHFINDER_SKILLS
    assert result["summary"] == {"skillCount": 10, "practicedCount": 0, "masteredCount": 0}
    for skill in result["skills"]:
        assert skill["status"] == "NOT_STARTED"
        assert skill["practiced"] is False and skill["lastPracticedAt"] is None
    assert by_skill(result)["addition-within-ten"]["buildsOn"] == [
        {
            "relation": "BUILDS_ON",
            "skillId": "counting-sets",
            "title": "Counting sets of objects",
            "sameAgeBand": True,
            "status": "NOT_STARTED",
        }
    ]
    assert result["resume"] == {"adventure": None, "quest": None, "skillId": None}


def test_the_pathway_lists_every_in_band_prerequisite_first(families):
    for band in ("SPROUT", "PATHFINDER", "EXPLORER"):
        families.a1.age_band = band
        skills = journey.learning_journey(families.a1, now=NOW)["skills"]
        order = [s["skillId"] for s in skills]
        for index, skill in enumerate(skills):
            for relation in skill["buildsOn"]:
                if relation["sameAgeBand"]:
                    assert order.index(relation["skillId"]) < index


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


def test_status_is_the_canonical_level_with_read_time_decay(families):
    practised(families.a1, "counting-sets", exposure=5, independent=5, streak=5)
    stale = practised(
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
    # Mastered long ago: shown one step down and flagged for review.
    assert skills["comparing-lengths"]["status"] == "PROFICIENT"
    assert skills["comparing-lengths"]["needsReview"] is True
    # The same reading as the parent's learning profile, not a second computation.
    assert skills["comparing-lengths"]["status"] == learning_profile.current_level(
        stale, NOW.isoformat()
    )
    profile = {
        s["objective"]: s["status"]
        for s in learning_profile.build_profile(families.a1, now=NOW.isoformat())["skills"]
    }
    for skill_id, status in profile.items():
        assert skills[skill_id]["status"] == status
    assert result["summary"] == {"skillCount": 10, "practicedCount": 2, "masteredCount": 1}
    # The most recent practised skill that is not mastered is where learning resumes.
    assert result["resume"]["skillId"] == "comparing-lengths"


def test_a_practised_skill_without_a_stored_level_reads_as_introduced(families):
    SkillProgress.objects.create(
        child=families.a1,
        learning_objective_code="counting-sets",
        exposure_count=1,
        last_practiced_at=NOW,
    )
    skill = by_skill(journey.learning_journey(families.a1, now=NOW))["counting-sets"]
    assert skill["status"] == "INTRODUCED" and skill["practiced"] is True


def test_completing_adventures_and_quests_never_raises_a_skill(families):
    play(families.a1, "count-crates")
    quest_state(families.a1, QuestStatus.COMPLETED)
    result = journey.learning_journey(families.a1, now=NOW)
    counting = by_skill(result)["counting-sets"]
    assert counting["status"] == "NOT_STARTED" and counting["practiced"] is False
    assert counting["adventures"] == [
        {"adventureSlug": "count-crates", "title": "Count Crates", "completed": True}
    ]
    assert counting["quests"] == [
        {"questSlug": "repair", "title": "Repair it", "status": "COMPLETED"}
    ]
    assert result["summary"]["practicedCount"] == 0
    assert result["summary"]["masteredCount"] == 0


# --- prerequisites are informational ------------------------------------------------------------


def test_a_cross_band_prerequisite_never_locks_a_skill(families):
    """Explorer: addition-within-ten and patterns build on counting-sets, a Sprout and Pathfinder
    skill. The Explorer pathway never shows them, or what builds on them, as locked."""
    families.a1.age_band = "EXPLORER"
    skills = by_skill(journey.learning_journey(families.a1, now=NOW))
    assert "counting-sets" not in skills
    for skill_id in ("addition-within-ten", "patterns"):
        assert skills[skill_id]["status"] == "NOT_STARTED"
        assert skills[skill_id]["buildsOn"] == [
            {
                "relation": "BUILDS_ON",
                "skillId": "counting-sets",
                "title": "Counting sets of objects",
                "sameAgeBand": False,
                "status": "NOT_STARTED",
            }
        ]
    # Transitively too: these build on addition-within-ten, in the band.
    for skill_id in ("subtraction-within-ten", "multiplication-facts"):
        assert skills[skill_id]["status"] == "NOT_STARTED"
        assert skills[skill_id]["buildsOn"][0]["sameAgeBand"] is True
    # Same state as a skill with no prerequisite at all.
    assert skills["comparing-lengths"]["status"] == "NOT_STARTED"
    assert skills["comparing-lengths"]["buildsOn"] == []


def test_a_cross_band_prerequisite_shows_its_own_status_without_changing_the_skill(families):
    families.a1.age_band = "EXPLORER"
    before = by_skill(journey.learning_journey(families.a1, now=NOW))
    # Practised as a Pathfinder, before the parent moved the child to Explorer.
    practised(families.a1, "counting-sets", exposure=2, independent=0, streak=0)
    after = by_skill(journey.learning_journey(families.a1, now=NOW))
    assert after["addition-within-ten"]["buildsOn"][0]["status"] == "INTRODUCED"
    assert after["addition-within-ten"]["status"] == before["addition-within-ten"]["status"]
    # The out-of-band skill is described, never added to the pathway or the summary.
    assert "counting-sets" not in after
    assert sum(s["practiced"] for s in after.values()) == 0


def test_no_prerequisite_progress_ever_changes_a_skills_status(families):
    """Any band, any prerequisite progress: a skill's status follows its own evidence only."""
    practised(families.a1, "addition-within-ten", exposure=1, independent=1, streak=1)
    for band in ("SPROUT", "PATHFINDER", "EXPLORER"):
        families.a1.age_band = band
        SkillProgress.objects.filter(learning_objective_code="counting-sets").delete()
        bare = by_skill(journey.learning_journey(families.a1, now=NOW))
        practised(families.a1, "counting-sets", exposure=5, independent=5, streak=5)
        mastered = by_skill(journey.learning_journey(families.a1, now=NOW))
        for skill_id, skill in bare.items():
            if skill_id == "counting-sets":
                continue
            assert mastered[skill_id]["status"] == skill["status"], (band, skill_id)


def test_the_journey_never_reports_locked_in_any_band_or_state(families):
    practised(families.a1, "observation", exposure=3, independent=0, streak=0)
    practised(families.a1, "measurement", exposure=4, independent=3, streak=1)
    for band in ("SPROUT", "PATHFINDER", "EXPLORER"):
        families.a1.age_band = band
        result = journey.learning_journey(families.a1, now=NOW)
        for skill in result["skills"]:
            assert skill["status"] in JOURNEY_STATUSES
            assert all(r["status"] in JOURNEY_STATUSES for r in skill["buildsOn"])
            assert all(r["relation"] == "BUILDS_ON" for r in skill["buildsOn"])
        assert "LOCKED" not in repr(result)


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
    practised(families.a1, "counting-sets", exposure=5, independent=5, streak=5)
    assert journey.learning_journey(families.a1, now=NOW)["resume"]["skillId"] is None


# --- no write, no gating ------------------------------------------------------------------------


def test_reading_the_journey_writes_nothing(families):
    practised(families.a1, "counting-sets", exposure=2, independent=1, streak=1)
    play(families.a1, "count-crates", status=SessionStatus.ACTIVE)
    quest_state(families.a1, QuestStatus.ACTIVE)
    with CaptureQueriesContext(connection) as queries:
        journey.learning_journey(families.a1, now=NOW)
    writes = [
        q["sql"]
        for q in queries.captured_queries
        if re.match(r"\s*(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP)\b", q["sql"], re.IGNORECASE)
    ]
    assert writes == []
    assert all("FOR UPDATE" not in q["sql"] for q in queries.captured_queries)


def test_nothing_gates_on_the_journey():
    """Only the read-only view imports the journey: no travel, island exit, adventure start,
    challenge, mastery or Director path can consult it."""
    apps_dir = Path(journey.__file__).resolve().parents[1]
    pattern = re.compile(
        r"(from\s+\S*\.?journey\s+import|import\s+\S*journey\b|from\s+\.\s+import[^\n]*\bjourney\b)"
    )
    importers = sorted(
        str(path.relative_to(apps_dir))
        for path in apps_dir.rglob("*.py")
        if "tests" not in path.parts
        and path != Path(journey.__file__).resolve()
        and pattern.search(path.read_text(encoding="utf-8"))
    )
    assert importers == ["education/views.py"]


def test_the_director_suggestions_are_unchanged_by_the_journey(families):
    before = director.next_learning_activity(families.a1, now=NOW)
    journey.learning_journey(families.a1, now=NOW)
    assert director.next_learning_activity(families.a1, now=NOW) == before


# --- isolation and the route --------------------------------------------------------------------


def test_another_family_or_a_sibling_never_changes_this_childs_journey(families):
    before = journey.learning_journey(families.a1, now=NOW)
    for other in (families.b1, families.a2):
        play(other, "count-crates", status=SessionStatus.ACTIVE)
        practised(other, "counting-sets", exposure=5, independent=5, streak=5)
        quest_state(other, QuestStatus.ACTIVE)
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
        "status",
        "practiced",
        "needsReview",
        "lastPracticedAt",
        "buildsOn",
        "adventures",
        "quests",
        "questionStudio",
    }
    # Never the child's nickname or anything about the sibling.
    assert families.a1.nickname not in response.content.decode()
    assert families.a2.nickname not in response.content.decode()


def test_the_route_is_deny_by_default_and_read_only(families, api):
    # Another family's child: the same 404 as an unknown child (LAI-0403).
    assert api(families.b).get(url(families.a1)).status_code == 404
    assert api().get(url(families.a1)).status_code == 401
    for method in ("post", "put", "patch", "delete"):
        assert getattr(api(families.a), method)(url(families.a1), {}).status_code == 405
    assert not SkillProgress.objects.for_child(families.a1).exists()
    assert not QuestProgress.objects.for_child(families.a1).exists()


def test_the_route_logs_no_child_data(families, api, caplog):
    practised(families.a1, "counting-sets", exposure=2, independent=1, streak=1)
    with caplog.at_level(logging.DEBUG):
        api(families.a).get(url(families.a1))
        api(families.b).get(url(families.a1))
    for record in caplog.records:
        message = record.getMessage()
        assert families.a1.nickname not in message
        assert str(families.a1.pk) not in message


def test_the_default_clock_is_now(families):
    assert journey.learning_journey(families.a1) == journey.learning_journey(
        families.a1, now=timezone.now()
    )
