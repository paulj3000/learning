"""Phase 4, the Treasure Cove reference: ALE's part, on the existing Cove content (nge.v0 §12).

Real chest play (`issue_chest_challenge`, `submit_chest_answer`), with EML's outcome delivery
executed after commit, against the real `ale.v0` port. Each Cove chest's objective is the age
band's authored spec skill (`addition-within-ten` for the Pathfinder `families` children), so
ALE recommends on that objective and its hint level; it never reorders the chests (Pip's story,
enforced by the chest locks) and never navigates.

Modes (§12.1): M1 every NGE flag on and adaptive play on; M2 as M1 with adaptive play off; M3 as
M1 with the AI provider disabled; M0 every NGE flag off.
"""

import logging

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.education import ale, outcome_evidence
from apps.education.models import LearningPreferences, SkillEvidence, SkillProgress
from apps.game_sessions.models import ChallengeAttempt
from apps.game_sessions.play import (
    AttemptAlreadyAnswered,
    issue_chest_challenge,
    start_or_resume_region_session,
    submit_chest_answer,
)

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

OBJECTIVE = "addition-within-ten"  # the Pathfinder Cove spec (treasure_rush_seed)
REALM = "treasure-rush-cove"
FLAGS = ("LAI_ALE_ENABLED", "LAI_WSE_ENABLED", "LAI_EML_ENABLED", "LAI_DAD_ENABLED")


@pytest.fixture
def m1(settings):
    for flag in FLAGS:
        setattr(settings, flag, True)
    settings.LAI_AI_PROVIDER = "fake"
    return settings


@pytest.fixture
def delivered(monkeypatch):
    """What ALE's consumer did with each record EML delivered (the subscribed `consume` calls
    `process`, so wrapping `process` observes the real delivery)."""
    seen = []
    real = outcome_evidence.process
    monkeypatch.setattr(
        outcome_evidence, "process", lambda record: seen.append(real(record)) or seen[-1]
    )
    return seen


def play(treasure, child, capture, *, right: bool, hint: int = 0) -> ChallengeAttempt:
    """One chest answer, committed, with EML's after-commit delivery executed."""
    session, _ = start_or_resume_region_session(child, treasure.region)
    attempt, _ = issue_chest_challenge(session, treasure.chest, seed=3)
    answer = attempt.answer if right else next(c for c in attempt.choices if c != attempt.answer)
    with capture(execute=True):
        submit_chest_answer(child, attempt.pk, answer, hint_level=hint, duration_ms=900)
    attempt.refresh_from_db()
    return attempt


def ask(child):
    return ale.recommend(child, {"objectives": [OBJECTIVE]})


def cove_rows(child):
    return SkillEvidence.objects.filter(child=child, challenge_attempt__isnull=False)


# --- M1 ----------------------------------------------------------------------------------------


def test_m1_a_new_child_gets_no_candidate_so_the_authored_chest_objective_stands(treasure, m1):
    """For a new Pathfinder, addition is LOCKED behind its curriculum prerequisite (counting), so
    ALE offers no candidate and DAD keeps the chest's authored objective (its only-ENGINE-and-
    offered rule). ALE never blocks the chest: rule 5, progression is information only.
    Kept by decision (manager, 2026-12-17): ALE does not recommend past a curriculum prerequisite;
    recommending an offered locked objective is listed for the owner as a later change."""
    answer = ask(treasure.families.a1)
    assert answer["source"] == "ENGINE"
    rec = answer["recommendation"]
    assert rec["objective"] is None and rec["reasons"] == ["NO_CANDIDATE"]
    assert rec["startingHintLevel"] == 0


def test_m1_after_a_cove_chest_ale_picks_the_coves_objective(
    treasure, m1, django_capture_on_commit_callbacks
):
    child = treasure.families.a1
    play(treasure, child, django_capture_on_commit_callbacks, right=True)
    rec = ask(child)["recommendation"]
    assert rec["objective"] == OBJECTIVE and rec["difficulty"] and rec["startingHintLevel"] == 0


def test_m1_chest_results_become_evidence_and_mastery_once_each(
    treasure, m1, delivered, django_capture_on_commit_callbacks
):
    child = treasure.families.a1
    attempts = [
        play(treasure, child, django_capture_on_commit_callbacks, right=False) for _ in range(3)
    ]
    # One row per graded attempt, written by the existing writer; the delivered record finds it.
    assert cove_rows(child).count() == 3
    assert delivered == [outcome_evidence.Processed.ALREADY_RECORDED] * 3
    progress = SkillProgress.objects.get(child=child, learning_objective_code=OBJECTIVE)
    assert progress.exposure_count == 3 and progress.independent_success_count == 0

    # Three misses in a row: ALE starts the next chest one hint in.
    rec = ask(child)["recommendation"]
    assert rec["objective"] == OBJECTIVE and rec["startingHintLevel"] == 1
    assert "REPEATED_MISTAKE" in rec["reasons"]

    # A replayed answer writes nothing; a second delivery of a record writes nothing.
    with pytest.raises(AttemptAlreadyAnswered):
        submit_chest_answer(child, attempts[0].pk, attempts[0].answer, hint_level=0)
    record = {
        "contract": "lai.mechanic-outcome",
        "version": 0,
        "mechanicId": "challenge:ADD",
        "mechanicVersion": "1.0.0",
        "outcome": "incorrect",
        "skillCodes": [OBJECTIVE],
        "supportLevel": 0,
        "attemptRef": f"chest-{attempts[0].pk}",
        "occurredAt": "2026-12-17T10:00:00Z",
    }
    assert outcome_evidence.consume(record) is outcome_evidence.Processed.ALREADY_RECORDED
    assert cove_rows(child).count() == 3

    # The opened chest is independent success; the run of misses is broken.
    play(treasure, child, django_capture_on_commit_callbacks, right=True)
    assert cove_rows(child).count() == 4
    rec = ask(child)["recommendation"]
    assert rec["startingHintLevel"] == 0 and "REPEATED_MISTAKE" not in rec["reasons"]


def test_m1_the_cove_is_part_of_cross_realm_progress(
    treasure, m1, django_capture_on_commit_callbacks
):
    child = treasure.families.a1
    play(treasure, child, django_capture_on_commit_callbacks, right=True)
    state = ale.learner_state(child)
    skill = next(s for s in state["skills"] if s["objective"] == OBJECTIVE)
    assert REALM in skill["realms"]
    assert {"realm": REALM, "objectives": [OBJECTIVE], "known": 0} in state["realms"]


# --- M2: adaptive play off ---------------------------------------------------------------------


def test_m2_evidence_is_still_recorded_and_ale_falls_back_reading_no_evidence(
    treasure, m1, delivered, django_capture_on_commit_callbacks
):
    child = treasure.families.a1
    LearningPreferences.objects.create(child=child, adaptive_enabled=False)
    for _ in range(3):
        play(treasure, child, django_capture_on_commit_callbacks, right=False)
    assert cove_rows(child).count() == 3  # N3 switches off the use of evidence, not its record
    assert delivered == [outcome_evidence.Processed.ALREADY_RECORDED] * 3

    with CaptureQueriesContext(connection) as queries:
        answer = ask(child)
        adaptive = ale.adaptive_enabled(child)
    sql = " ".join(q["sql"] for q in queries)
    assert "education_skillprogress" not in sql and "education_skillevidence" not in sql
    assert answer == ale.fallback("ADAPTIVE_OFF", [OBJECTIVE], adaptive=False)
    assert answer["recommendation"]["startingHintLevel"] == 0 and adaptive is False


# --- M3: AI unavailable ------------------------------------------------------------------------


def test_m3_the_ai_provider_being_unavailable_changes_nothing(
    treasure, m1, django_capture_on_commit_callbacks
):
    child = treasure.families.a1
    for _ in range(3):
        play(treasure, child, django_capture_on_commit_callbacks, right=False)
    with_ai = ask(child)
    m1.LAI_AI_PROVIDER = "disabled"
    assert ask(child) == with_ai and with_ai["source"] == "ENGINE"


# --- M0: every NGE flag off --------------------------------------------------------------------


def test_m0_chest_evidence_is_as_on_main_and_ale_reads_nothing(
    treasure, settings, delivered, django_capture_on_commit_callbacks
):
    for flag in FLAGS:
        setattr(settings, flag, False)
    child = treasure.families.a1
    play(treasure, child, django_capture_on_commit_callbacks, right=False)
    assert cove_rows(child).count() == 1  # the existing writer, exactly as on main
    assert delivered == []  # EML off: no record is built or delivered
    with CaptureQueriesContext(connection) as queries:
        answer = ask(child)
    assert len(queries) == 0 and answer["reason"] == "DISABLED"
    assert ale.adaptive_enabled(child) is None


# --- parental controls, isolation, logs --------------------------------------------------------


def test_the_parents_ai_switch_does_not_change_ale_which_calls_no_model(
    treasure, m1, django_capture_on_commit_callbacks
):
    child = treasure.families.a1
    for _ in range(3):
        play(treasure, child, django_capture_on_commit_callbacks, right=False)
    before = ask(child)
    child.ai_enabled = False
    child.save(update_fields=["ai_enabled"])
    assert ask(child) == before


def test_a_siblings_or_another_familys_cove_misses_never_reach_this_child(
    treasure, m1, django_capture_on_commit_callbacks
):
    fam = treasure.families
    alone = ask(fam.a1)
    for other in (fam.a2, fam.b1):
        for _ in range(3):
            play(treasure, other, django_capture_on_commit_callbacks, right=False)
    assert ask(fam.a1) == alone
    assert not cove_rows(fam.a1).exists()
    assert ask(fam.a2)["recommendation"]["startingHintLevel"] == 1


def test_no_child_data_in_any_log_line_on_the_cove_path(
    treasure, m1, caplog, django_capture_on_commit_callbacks
):
    child = treasure.families.a1
    with caplog.at_level(logging.DEBUG):
        for right in (False, False, False, True):
            attempt = play(treasure, child, django_capture_on_commit_callbacks, right=right)
        ask(child)
        ale.learner_state(child)
    text = caplog.text
    for value in (str(child.pk), child.nickname, str(attempt.pk), str(attempt.answer)):
        assert value not in text
