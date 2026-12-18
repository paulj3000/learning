"""ALE's consumer of `lai.mechanic-outcome` v0 records: idempotent evidence, never a duplicate.

Real play flows make the attempts (Treasure Cove chests, the Firepeak Heart puzzles, a Dark
Lighthouse step). "Missing" evidence is made by switching the existing writer off for one play,
so the consumer's rows can be compared with the rows the writer makes for a sibling.
"""

import logging
import sys
import types
import uuid

import pytest
from django.db import DatabaseError

from apps.catalog.importer import import_content
from apps.catalog.models import Adventure
from apps.education import outcome_evidence
from apps.education.models import LearningPreferences, SkillEvidence, SkillProgress
from apps.education.outcome_evidence import Processed, consume
from apps.game_sessions import services as sessions
from apps.game_sessions.models import AdventureAction, PuzzleAttempt
from apps.game_sessions.play import (
    issue_chest_challenge,
    start_or_resume_region_session,
    submit_chest_answer,
)

from .test_puzzle_evidence import heart, heart_content, play_all  # noqa: F401 - fixtures

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

NOW = "2026-12-17T10:00:00Z"
LIGHTHOUSE = "the-dark-lighthouse-counting"


@pytest.fixture(autouse=True)
def ale_on(settings):
    settings.LAI_ALE_ENABLED = True


def record(ref, outcome="correct", codes=("addition-within-ten",), support=0, mechanic=None):
    family = ref.split("-", 1)[0]
    return {
        "contract": "lai.mechanic-outcome",
        "version": 0,
        "mechanicId": mechanic
        or {"chest": "challenge:ADD", "puzzle": "puzzle:CHOOSE_ANSWER"}.get(family, "step:choice"),
        "mechanicVersion": "1.0.0",
        "outcome": outcome,
        "skillCodes": list(codes),
        "supportLevel": support,
        "attemptRef": ref,
        "occurredAt": NOW,
    }


def progress(child):
    return sorted(
        SkillProgress.objects.filter(child=child).values_list(
            "learning_objective_code",
            "exposure_count",
            "independent_success_count",
            "supported_success_count",
            "consecutive_independent_correct",
            "recent_level",
            "error_pattern",
        )
    )


def evidence(child):
    return sorted(
        SkillEvidence.objects.filter(child=child).values_list(
            "learning_objective_code", "evidence_type", "result", "support_level", "duration_ms"
        )
    )


# --- chests -------------------------------------------------------------------------------------


def chest(treasure, child, *, hint=2, right=True):
    session, _ = start_or_resume_region_session(child, treasure.region)
    attempt, _ = issue_chest_challenge(session, treasure.chest, seed=3)
    answer = attempt.answer if right else attempt.answer + 1
    submit_chest_answer(child, attempt.pk, answer, hint_level=hint, duration_ms=1500)
    attempt.refresh_from_db()
    return attempt


def chest_record(attempt, **kwargs):
    kwargs.setdefault("support", attempt.hint_level)
    kwargs.setdefault("codes", (attempt.skill_id,))
    return record(f"chest-{attempt.pk}", **kwargs)


def test_a_chest_record_finds_the_writers_evidence_and_writes_nothing(treasure):
    attempt = chest(treasure, treasure.families.a1)
    before = (evidence(attempt.child), progress(attempt.child))
    assert consume(chest_record(attempt)) is Processed.ALREADY_RECORDED
    assert (evidence(attempt.child), progress(attempt.child)) == before
    assert SkillEvidence.objects.filter(challenge_attempt=attempt).count() == 1


def test_a_missing_chest_row_is_written_once_exactly_as_the_writer_would(treasure, monkeypatch):
    sibling = chest(treasure, treasure.families.a2)  # the writer's row, for comparison
    monkeypatch.setattr("apps.game_sessions.play.record_attempt_evidence", lambda attempt: None)
    attempt = chest(treasure, treasure.families.a1)
    assert not SkillEvidence.objects.filter(challenge_attempt=attempt).exists()

    assert consume(chest_record(attempt)) is Processed.RECORDED
    assert consume(chest_record(attempt)) is Processed.ALREADY_RECORDED
    row = SkillEvidence.objects.get(challenge_attempt=attempt)
    assert row.observed_at == attempt.answered_at and row.child == attempt.child
    assert evidence(attempt.child) == evidence(sibling.child)
    assert progress(attempt.child) == progress(sibling.child)


def test_a_chest_record_naming_another_objective_changes_nothing(treasure, caplog):
    attempt = chest(treasure, treasure.families.a1)
    before = evidence(attempt.child)
    with caplog.at_level(logging.WARNING):
        assert consume(chest_record(attempt, codes=("counting-sets",))) is Processed.MISMATCH
    assert evidence(attempt.child) == before
    assert str(attempt.child.pk) not in caplog.text and attempt.child.nickname not in caplog.text


# --- puzzles ------------------------------------------------------------------------------------


def test_puzzle_records_rebuild_exactly_the_writers_evidence_and_mastery(heart, api, monkeypatch):  # noqa: F811
    _, expected, _ = play_all(api(heart.a), heart.a2)  # the writer, for comparison
    monkeypatch.setattr("apps.game_sessions.play.record_puzzle_evidence", lambda *a, **k: None)
    _, mine, _ = play_all(api(heart.a), heart.a1)
    assert mine == expected and not SkillEvidence.objects.filter(child=heart.a1).exists()

    attempts = {}
    for row in PuzzleAttempt.objects.filter(child=heart.a1).order_by("submitted_at", "pk"):
        attempts.setdefault(row.puzzle_key, []).append(row)
    done = []
    for puzzle_id, code, correct, support in mine:
        attempt = attempts[puzzle_id].pop(0) if correct is False else attempts[puzzle_id][-1]
        ref = f"puzzle-{attempt.pk}"
        outcome = "correct" if correct else "incorrect"
        sent = record(ref, outcome=outcome, codes=(code,), support=support)
        assert consume(sent) is Processed.RECORDED
        assert consume(sent) is Processed.ALREADY_RECORDED  # a second delivery writes nothing
        done.append(attempt.pk)
    assert evidence(heart.a1) == evidence(heart.a2)
    assert progress(heart.a1) == progress(heart.a2)
    assert SkillEvidence.objects.filter(child=heart.a1).count() == len(set(done))


# --- steps --------------------------------------------------------------------------------------


@pytest.fixture
def lighthouse(families):
    import_content()
    return families


def answer_step(api, child, parent):
    session, _ = sessions.start_or_resume_session(child, Adventure.objects.get(slug=LIGHTHOUSE))
    client = api(parent)
    for step, payload in [
        ("the-lamp-is-dark", {"kind": "narrative"}),
        ("count-the-slots", {"kind": "choice", "optionId": "three"}),
    ]:
        client.post(
            f"/api/v1/children/{child.pk}/sessions/{session.pk}/answers/",
            {"stepId": step, "answer": payload, "requestId": str(uuid.uuid4())},
            "application/json",
        )
    return AdventureAction.objects.get(session=session, step_id="count-the-slots")


def step_record(action, **kwargs):
    kwargs.setdefault("codes", ("counting-sets",))
    return record(f"step-{action.pk}", **kwargs)


@pytest.mark.usefixtures("module_content")
def test_a_step_record_finds_the_writers_evidence(lighthouse, api):
    action = answer_step(api, lighthouse.a1, lighthouse.a)
    before = (evidence(lighthouse.a1), progress(lighthouse.a1))
    assert consume(step_record(action)) is Processed.ALREADY_RECORDED
    assert (evidence(lighthouse.a1), progress(lighthouse.a1)) == before


@pytest.mark.usefixtures("module_content")
def test_a_missing_step_row_is_written_once_with_the_writers_mastery(lighthouse, api, monkeypatch):
    answer_step(api, lighthouse.a2, lighthouse.a)  # the writer, for comparison
    monkeypatch.setattr("apps.game_sessions.services.record_step_evidence", lambda *a, **k: 0)
    action = answer_step(api, lighthouse.a1, lighthouse.a)
    assert not SkillEvidence.objects.filter(child=lighthouse.a1).exists()

    assert consume(step_record(action)) is Processed.RECORDED
    assert consume(step_record(action)) is Processed.ALREADY_RECORDED
    row = SkillEvidence.objects.get(child=lighthouse.a1)
    assert row.observed_at == action.created_at and row.adventure_session_id == action.session_id
    assert progress(lighthouse.a1) == progress(lighthouse.a2)


# --- what is not evidence, and what is refused --------------------------------------------------


def test_the_flag_off_reads_and_writes_nothing(settings, django_assert_num_queries):
    settings.LAI_ALE_ENABLED = False
    with django_assert_num_queries(0):
        assert consume(record(f"chest-{uuid.uuid4()}")) is Processed.DISABLED


def test_an_invalid_record_is_refused_and_logged_without_its_values(caplog):
    with caplog.at_level(logging.WARNING):
        sent = {**record(f"chest-{uuid.uuid4()}"), "childId": "Ava"}
        assert consume(sent) is Processed.INVALID
    assert "Ava" not in caplog.text


def test_not_applicable_is_no_evidence(django_assert_num_queries):
    with django_assert_num_queries(0):
        assert consume(record(f"step-{uuid.uuid4()}", outcome="not_applicable")) is (
            Processed.NOT_EVIDENCE
        )


def test_codes_outside_the_catalog_are_never_written(treasure):
    attempt = chest(treasure, treasure.families.a1)
    sent = chest_record(attempt, codes=("math.sequence",))
    assert consume(sent) is Processed.NO_KNOWN_SKILL


# Fixed literals, never uuid4() at import: the ids must be the same in every xdist worker.
MISSING = "00000000-0000-4000-8000-000000000001"


@pytest.mark.parametrize(
    "ref",
    [
        f"chest-{MISSING}",
        f"puzzle-{MISSING}",
        f"step-{MISSING}",
        "chest-123",
        "step-x",
        f"quiz-{MISSING}",
        "chest",
    ],
)
def test_an_attempt_that_does_not_exist_is_unknown(treasure, ref):
    assert consume(record(ref)) is Processed.UNKNOWN_ATTEMPT
    assert not SkillEvidence.objects.exists()


def test_a_database_failure_is_logged_never_raised(monkeypatch):
    def broken(record):
        raise DatabaseError("boom")

    monkeypatch.setattr(outcome_evidence, "process", broken)
    assert consume(record(f"chest-{uuid.uuid4()}")) is Processed.FAILED


# --- isolation and N3 ---------------------------------------------------------------------------


def test_a_record_writes_only_to_its_attempts_own_child(treasure, monkeypatch):
    fam = treasure.families
    for other in (fam.a2, fam.b1):
        chest(treasure, other)
    others = {c.pk: (evidence(c), progress(c)) for c in (fam.a2, fam.b1)}
    monkeypatch.setattr("apps.game_sessions.play.record_attempt_evidence", lambda attempt: None)
    attempt = chest(treasure, fam.a1)
    assert consume(chest_record(attempt)) is Processed.RECORDED
    assert set(
        SkillEvidence.objects.filter(challenge_attempt=attempt).values_list("child", flat=True)
    ) == {fam.a1.pk}
    assert {c.pk: (evidence(c), progress(c)) for c in (fam.a2, fam.b1)} == others


def test_the_parents_adaptive_setting_does_not_stop_evidence(treasure, monkeypatch):
    """Recording what a child did is not adaptation: like the existing writers, N3 leaves it."""
    child = treasure.families.a1
    LearningPreferences.objects.create(child=child, adaptive_enabled=False)
    monkeypatch.setattr("apps.game_sessions.play.record_attempt_evidence", lambda attempt: None)
    attempt = chest(treasure, child)
    assert consume(chest_record(attempt)) is Processed.RECORDED


# --- subscription -------------------------------------------------------------------------------


def _port(monkeypatch, port):
    """Stand `port` in for EML's module, whether or not the real one is already imported."""
    import apps.regions

    monkeypatch.setitem(sys.modules, "apps.regions.mechanics", port)
    monkeypatch.setattr(apps.regions, "mechanics", port, raising=False)


def test_ale_subscribes_itself_to_eml_when_the_port_offers_it(monkeypatch):
    got = []
    port = types.ModuleType("apps.regions.mechanics")
    port.subscribe = got.append
    _port(monkeypatch, port)
    assert outcome_evidence.subscribe() is True and got == [consume]


def test_without_an_eml_subscribe_nothing_is_registered(monkeypatch):
    _port(monkeypatch, types.ModuleType("apps.regions.mechanics"))
    assert outcome_evidence.subscribe() is False
