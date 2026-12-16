"""The Adaptive Learning Engine interface `ale.v0` (NGE ALE): read-only, deterministic, isolated.

Evidence goes through the real path (`SkillEvidence` then `mastery.apply_evidence`), so every
status here is the one the rest of the server would read.
"""

import ast
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from django.db import DatabaseError, connection
from django.test.utils import CaptureQueriesContext

from apps.catalog.models import ContentRelease
from apps.education import ale, mastery
from apps.education.models import LearningPreferences, SkillEvidence, SkillProgress
from apps.game_sessions.models import AdventureSession, SessionKind, SessionStatus

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

NOW = datetime(2026, 12, 16, 12, 0, tzinfo=UTC)


@pytest.fixture(autouse=True)
def ale_on(settings):
    settings.LAI_ALE_ENABLED = True


@pytest.fixture
def release(db):
    return ContentRelease.objects.create(
        content_digest="0" * 64, schema_version=1, export_tool="test", files=[], report={}
    )


@pytest.fixture
def answer(release):
    """answer(child, code, result, support=0): one server-graded answer, folded into mastery."""
    sessions = {}
    clock = {"t": NOW - timedelta(hours=2)}

    def give(child, code, result, support=0):
        if child.pk not in sessions:
            sessions[child.pk] = AdventureSession.objects.create(
                child=child,
                kind=SessionKind.REGION,
                region_id="test-region",
                content_release=release,
                status=SessionStatus.PAUSED,
                started_at=clock["t"],
                last_activity_at=clock["t"],
                completed_at=None,
            )
        clock["t"] += timedelta(minutes=1)
        row = SkillEvidence.objects.create(
            child=child,
            adventure_session=sessions[child.pk],
            learning_objective_code=code,
            evidence_type="STEP",
            result=result,
            support_level=support,
            observed_at=clock["t"],
        )
        mastery.apply_evidence(row)

    return give


def by_skill(state):
    return {s["objective"]: s for s in state["skills"]}


# --- fallback and gates -----------------------------------------------------------------------


def test_with_the_flag_off_nothing_about_the_child_is_read(families, settings):
    settings.LAI_ALE_ENABLED = False
    with CaptureQueriesContext(connection) as queries:
        result = ale.recommend(families.a1, ["counting-sets", "patterns"], now=NOW)
    assert len(queries) == 0
    assert result["source"] == "FALLBACK" and result["reason"] == "DISABLED"
    assert result["version"] == "ale.v0"
    assert result["skills"] == [] and result["gaps"] == []
    assert result["recommendation"] == {
        "objective": "counting-sets",
        "difficulty": "EASY",
        "hint": {"level": 1, "offerOpenly": False},
        "reason": None,
    }


def test_the_flag_defaults_off(settings):
    del settings.LAI_ALE_ENABLED
    assert ale.enabled() is False


def test_the_parents_adaptive_switch_off_reads_no_evidence(families, answer):
    answer(families.a1, "counting-sets", "INCORRECT")
    LearningPreferences.objects.create(child=families.a1, adaptive_enabled=False)
    with CaptureQueriesContext(connection) as queries:
        state = ale.learner_state(families.a1, now=NOW)
    assert state["source"] == "FALLBACK" and state["reason"] == "ADAPTIVE_OFF"
    assert state["skills"] == []
    sql = " ".join(q["sql"] for q in queries)
    assert "education_skillprogress" not in sql and "education_skillevidence" not in sql


def test_a_database_error_is_the_fallback_never_an_exception(families, monkeypatch):
    def broken(*_args):
        raise DatabaseError("boom")

    monkeypatch.setattr(ale, "_skills", broken)
    assert ale.learner_state(families.a1, now=NOW)["reason"] == "UNAVAILABLE"
    result = ale.recommend(families.a1, ["patterns"], now=NOW)
    assert result["source"] == "FALLBACK" and result["reason"] == "UNAVAILABLE"
    assert result["recommendation"]["objective"] == "patterns"


# --- learner state ----------------------------------------------------------------------------


def test_a_new_child_has_the_band_skills_and_no_gaps(families):
    state = ale.learner_state(families.a1, now=NOW)
    assert state["source"] == "ALE" and state["version"] == "ale.v0"
    skills = by_skill(state)
    assert list(skills)[:3] == ["counting-sets", "comparing-lengths", "addition-within-ten"]
    assert "multiplication-facts" not in skills  # Explorer only
    assert skills["counting-sets"]["status"] == "INTRODUCED"
    assert skills["addition-within-ten"]["status"] == "LOCKED"  # prerequisite not yet known
    assert {s["understanding"] for s in skills.values()} == {"UNKNOWN"}
    assert state["gaps"] == []


def test_three_misses_in_a_row_are_a_repeated_mistake_and_a_gap(families, answer):
    for _ in range(3):
        answer(families.a1, "counting-sets", "INCORRECT")
    skill = by_skill(ale.learner_state(families.a1, now=NOW))["counting-sets"]
    assert skill["repeatedMistake"] is True
    assert skill["recentSupport"] == "NEEDED_HINTS"
    assert skill["understanding"] == "NOT_YET"
    assert skill["errorPattern"] == "STALLED"
    assert ale.learner_state(families.a1, now=NOW)["gaps"] == ["counting-sets"]


def test_a_success_breaks_the_run(families, answer):
    answer(families.a1, "counting-sets", "INCORRECT")
    answer(families.a1, "counting-sets", "INCORRECT")
    answer(families.a1, "counting-sets", "CORRECT")
    skill = by_skill(ale.learner_state(families.a1, now=NOW))["counting-sets"]
    assert skill["repeatedMistake"] is False
    assert skill["recentSupport"] == "MIXED"
    assert skill["understanding"] == "EMERGING"


def test_independent_mastery_reads_as_secure_and_unlocks_the_next_skill(families, answer):
    for _ in range(5):
        answer(families.a1, "counting-sets", "CORRECT")
    skills = by_skill(ale.learner_state(families.a1, now=NOW))
    assert skills["counting-sets"]["status"] == "MASTERED"
    assert skills["counting-sets"]["understanding"] == "SECURE"
    assert skills["addition-within-ten"]["status"] == "INTRODUCED"


def test_review_decay_applies_at_read_time(families, answer):
    for _ in range(5):
        answer(families.a1, "counting-sets", "CORRECT")
    later = NOW + timedelta(days=mastery.REVIEW_DECAY_DAYS + 1)
    assert by_skill(ale.learner_state(families.a1, now=later))["counting-sets"]["status"] == (
        "PROFICIENT"
    )


# --- recommendation ---------------------------------------------------------------------------


def test_a_locked_skill_is_never_recommended(families):
    rec = ale.recommend(families.a1, ["addition-within-ten", "counting-sets"], now=NOW)
    assert rec["recommendation"]["objective"] == "counting-sets"
    assert rec["recommendation"]["difficulty"] == "EASY"
    assert rec["recommendation"]["reason"] == "NEEDS_PRACTICE"


def test_a_repeated_mistake_aims_one_rung_easier_with_a_concrete_hint(families, answer):
    answer(families.a1, "counting-sets", "CORRECT")  # one independent success: DEVELOPING
    for _ in range(3):
        answer(families.a1, "counting-sets", "INCORRECT")
    rec = ale.recommend(families.a1, ["observation", "counting-sets"], now=NOW)["recommendation"]
    # observation is INTRODUCED (weight 3) and outranks DEVELOPING counting-sets (weight 2).
    assert rec["objective"] == "observation"
    rec = ale.recommend(families.a1, ["counting-sets"], now=NOW)["recommendation"]
    assert rec == {
        "objective": "counting-sets",
        "difficulty": "EASY",  # DEVELOPING aims MEDIUM; relieved one rung
        "hint": {"level": 2, "offerOpenly": True},
        "reason": "REPEATED_MISTAKE",
    }


def test_a_mastered_skill_aims_hard_and_keeps_practising(families, answer):
    for _ in range(5):
        answer(families.a1, "counting-sets", "CORRECT")
    rec = ale.recommend(families.a1, ["counting-sets"], now=NOW)["recommendation"]
    assert rec == {
        "objective": "counting-sets",
        "difficulty": "HARD",
        "hint": {"level": 1, "offerOpenly": False},
        "reason": "KEEP_PRACTISING",
    }


def test_unknown_or_out_of_band_objectives_are_no_candidate(families):
    rec = ale.recommend(families.a1, ["no-such-skill", "multiplication-facts", ""], now=NOW)
    assert rec["source"] == "ALE"
    assert rec["recommendation"]["objective"] is None
    assert rec["recommendation"]["reason"] == "NO_CANDIDATE"


def test_the_answer_is_deterministic_and_follows_the_callers_order_on_ties(families):
    first = ale.recommend(families.a1, ["observation", "counting-sets"], now=NOW)
    assert first == ale.recommend(families.a1, ["observation", "counting-sets"], now=NOW)
    assert first["recommendation"]["objective"] == "observation"
    swapped = ale.recommend(families.a1, ["counting-sets", "observation"], now=NOW)
    assert swapped["recommendation"]["objective"] == "counting-sets"


def test_a_hint_is_never_support_before_the_childs_own_attempt():
    """Every recommended hint is a first hint to show on asking or a miss (level 1 or 2), so an
    unaided, independent attempt, the only kind that raises mastery, always stays possible."""
    for pattern in ("NONE", "STALLED", "NEEDS_SUPPORT", "INCONSISTENT"):
        for support in ("NONE", "INDEPENDENT", "MIXED", "NEEDED_HINTS"):
            for mistake in (False, True):
                assert ale.hint_level(pattern, support, mistake)["level"] in (1, 2)


# --- read-only, isolation, separation ---------------------------------------------------------


def test_ale_writes_nothing(families, answer):
    for _ in range(3):
        answer(families.a1, "counting-sets", "INCORRECT")
    before = (SkillProgress.objects.count(), SkillEvidence.objects.count())
    with CaptureQueriesContext(connection) as queries:
        ale.recommend(families.a1, ["counting-sets"], now=NOW)
    statements = [q["sql"].lstrip().split()[0].upper() for q in queries]
    assert set(statements) <= {"SELECT"}
    assert (SkillProgress.objects.count(), SkillEvidence.objects.count()) == before


def test_a_sibling_or_another_family_never_changes_this_childs_answer(families, answer):
    alone = ale.recommend(families.a1, ["counting-sets", "observation"], now=NOW)
    for other in (families.a2, families.b1):
        for _ in range(3):
            answer(other, "counting-sets", "INCORRECT")
        for _ in range(5):
            answer(other, "observation", "CORRECT")
    assert ale.recommend(families.a1, ["counting-sets", "observation"], now=NOW) == alone
    assert by_skill(ale.learner_state(families.a2, now=NOW))["counting-sets"]["repeatedMistake"]


def test_the_output_names_no_child(families, answer):
    for _ in range(3):
        answer(families.a1, "counting-sets", "INCORRECT")
    text = repr(ale.recommend(families.a1, ["counting-sets"], now=NOW))
    for child in (families.a1, families.a2, families.b1):
        assert str(child.pk) not in text and child.nickname not in text
    assert "Secret-Interest" not in text


def test_ale_never_reads_the_game_score_or_calls_a_model():
    """Mastery stays separate from score: ALE imports nothing from `apps.scoring`, and nothing
    from the AI pipeline (it reads authored curriculum through the director only)."""
    tree = ast.parse(Path(ale.__file__).read_text())
    modules = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom):
            modules.add("." * node.level + (node.module or ""))
        elif isinstance(node, ast.Import):
            modules.update(alias.name for alias in node.names)
    assert not any("scoring" in m for m in modules), modules
    assert not any(m.startswith(("apps.ai", "boto3", "anthropic")) for m in modules), modules


def test_each_skill_carries_its_subject_progression_realms_and_recent_history(
    families, answer, release
):
    from apps.catalog.models import LearningObjective

    LearningObjective.objects.create(
        code="counting-sets",
        domain="math",
        title="Counting sets",
        source={},
        last_seen_release=release,
    )
    answer(families.a1, "counting-sets", "CORRECT")
    answer(families.a1, "counting-sets", "CORRECT", support=1)
    answer(families.a1, "counting-sets", "INCORRECT")
    skills = by_skill(ale.learner_state(families.a1, now=NOW))
    counting = skills["counting-sets"]
    assert counting["subject"] == "math"
    assert counting["prerequisites"] == []
    assert counting["realms"] == ["test-region"]  # cross-realm: every realm with evidence
    assert counting["history"] == {"independent": 1, "supported": 1, "missed": 1}
    assert skills["addition-within-ten"]["prerequisites"] == ["counting-sets"]
    assert skills["addition-within-ten"]["subject"] is None  # not in this catalog
    assert skills["addition-within-ten"]["history"] == {
        "independent": 0,
        "supported": 0,
        "missed": 0,
    }


def test_a_siblings_newer_misses_never_become_this_childs_repeated_mistake(families, answer):
    answer(families.a1, "counting-sets", "CORRECT")
    answer(families.a1, "counting-sets", "CORRECT")
    for other in (families.a2, families.b1):  # newer than a1's answers
        for _ in range(3):
            answer(other, "counting-sets", "INCORRECT")
    skill = by_skill(ale.learner_state(families.a1, now=NOW))["counting-sets"]
    assert skill["repeatedMistake"] is False
    assert skill["recentSupport"] == "INDEPENDENT"
    assert skill["history"] == {"independent": 2, "supported": 0, "missed": 0}


def test_only_locked_objectives_are_no_candidate(families):
    rec = ale.recommend(families.a1, ["addition-within-ten", "subtraction-within-ten"], now=NOW)
    assert rec["recommendation"]["objective"] is None
    assert rec["recommendation"]["reason"] == "NO_CANDIDATE"
