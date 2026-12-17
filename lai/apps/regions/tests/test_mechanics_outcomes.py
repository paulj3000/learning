"""EML outcome reporting (`lai.mechanic-outcome` v0) through the three server grading paths.

The slots (agreed with LAI-10, owner of `game_sessions`) sit after each evidence write:
- with `LAI_EML_ENABLED` off, responses and rows are identical (production independence);
- with it on, one graded row gives exactly one record, delivered after commit;
- replays and rolled-back attempts emit nothing, and a failure never reaches gameplay.
"""

import uuid

import pytest
from django.db import connection, transaction

from apps.core.content_status import ContentStatus
from apps.education.models import SkillEvidence
from apps.game_sessions import play, services
from apps.game_sessions.models import AdventureAction, PuzzleAttempt
from apps.regions import mechanics
from apps.regions.models import AreaPuzzle, PuzzleKind
from apps.regions.seeding import seed_puzzle
from apps.regions.tests.test_interactive_puzzle_kinds import RIGHT_SORT, SORT, WRONG_SORT
from apps.regions.tests.test_puzzles import puzzle_body

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

COUNT_ANSWER = {"kind": "number-input", "value": 3}  # `fix-bridge` step "count"


@pytest.fixture
def records():
    got: list[dict] = []
    mechanics._delivered.clear()
    mechanics.subscribe(got.append)
    yield got
    mechanics.unsubscribe(got.append)
    mechanics._delivered.clear()


@pytest.fixture
def sorting(treasure):
    seed_puzzle(
        treasure.region,
        puzzle_id="sort-cargo",
        kind=PuzzleKind.SORT_ITEMS,
        entity_ids=[],
        body=puzzle_body("sort-cargo", PuzzleKind.SORT_ITEMS, "COVE_CARGO_SORTED", SORT),
    )
    AreaPuzzle.objects.update(status=ContentStatus.PUBLISHED)
    return treasure


def solve(treasure, child, submission, hints=1):
    session, _ = play.start_or_resume_region_session(child, treasure.region)
    return play.solve_puzzle(child, session.pk, "sort-cargo", submission, hints_used=hints)


def answer_chest(treasure, child, *, right=True):
    session, _ = play.start_or_resume_region_session(child, treasure.region)
    attempt, _ = play.issue_chest_challenge(session, treasure.chest, seed=7)
    value = attempt.answer if right else next(c for c in attempt.choices if c != attempt.answer)
    return attempt, play.submit_chest_answer(child, attempt.pk, value)


def answer_step(catalog, child, answer=COUNT_ANSWER, request_id=None):
    session, _ = services.start_or_resume_session(child, catalog.bridge)
    return services.submit_answer(
        child, session.pk, step_id="count", answer=answer, request_id=request_id or uuid.uuid4()
    )


def puzzle_shape(outcome):
    return (outcome.correct, outcome.solved_now, outcome.failed_attempts, outcome.practice)


def evidence_shape(child):
    return sorted(
        SkillEvidence.objects.filter(child=child).values_list("learning_objective_code", "result")
    )


# --- production independence: flag off changes nothing ------------------------------------------


def test_flag_off_puzzle_path_is_unchanged(sorting, settings, records):
    settings.LAI_EML_ENABLED = False
    off, on = sorting.families.a1, sorting.families.a2
    shapes = []
    for child, flag in ((off, False), (on, True)):
        settings.LAI_EML_ENABLED = flag
        shapes.append(
            (
                [puzzle_shape(solve(sorting, child, s)) for s in (WRONG_SORT, RIGHT_SORT)],
                sorted(
                    PuzzleAttempt.objects.filter(child=child).values_list(
                        "correct", "attempt_number", "hints_used", "submission"
                    )
                ),
                evidence_shape(child),
            )
        )
    assert shapes[0] == shapes[1]
    assert records == []  # the test transaction never commits; nothing was delivered


def test_flag_off_chest_path_is_unchanged(treasure, settings):
    shapes = []
    for child, flag in ((treasure.families.a1, False), (treasure.families.a2, True)):
        settings.LAI_EML_ENABLED = flag
        attempt, outcome = answer_chest(treasure, child)
        attempt.refresh_from_db()
        shapes.append(
            (outcome.correct, outcome.chest_opened, attempt.correctness, evidence_shape(child))
        )
    assert shapes[0] == shapes[1]


def test_flag_off_step_path_is_unchanged(families, content_catalog, settings):
    shapes = []
    for child, flag in ((families.a1, False), (families.a2, True)):
        settings.LAI_EML_ENABLED = flag
        outcome = answer_step(content_catalog, child)
        action = AdventureAction.objects.get(session__child=child)
        shapes.append(
            (
                outcome.correctness,
                outcome.support_level,
                outcome.action,
                outcome.next_step_id,
                (action.correctness, action.hint_level, action.normalized_answer),
                evidence_shape(child),
            )
        )
    assert shapes[0] == shapes[1]


def test_flag_off_emits_nothing(sorting, settings, records, django_capture_on_commit_callbacks):
    settings.LAI_EML_ENABLED = False
    with django_capture_on_commit_callbacks(execute=True):
        solve(sorting, sorting.families.a1, RIGHT_SORT)
    assert records == []


# --- flag on: one record per graded row, after commit -------------------------------------------


def test_a_graded_puzzle_attempt_emits_one_record_after_commit(
    sorting, settings, records, django_capture_on_commit_callbacks
):
    settings.LAI_EML_ENABLED = True
    child = sorting.families.a1
    with django_capture_on_commit_callbacks(execute=True):
        solve(sorting, child, WRONG_SORT)
        solve(sorting, child, RIGHT_SORT)
        assert records == []  # not before commit
    wrong, right = PuzzleAttempt.objects.filter(child=child).order_by("attempt_number")
    for attempt in (wrong, right):  # the record adds no evidence: one row per graded attempt
        assert SkillEvidence.objects.filter(puzzle_attempt=attempt).count() == 1
    assert [r["attemptRef"] for r in records] == [f"puzzle-{wrong.pk}", f"puzzle-{right.pk}"]
    assert [r["outcome"] for r in records] == ["incorrect", "correct"]
    record = records[1]
    assert record["mechanicId"] == "puzzle:SORT_ITEMS"
    assert record["supportLevel"] == 1
    assert record["skillCodes"] == sorted({code for code, _ in evidence_shape(child)})
    assert set(record) == {
        "contract",
        "version",
        "mechanicId",
        "mechanicVersion",
        "outcome",
        "skillCodes",
        "supportLevel",
        "attemptRef",
        "occurredAt",
    }


def test_a_solved_puzzle_replay_emits_nothing(
    sorting, settings, records, django_capture_on_commit_callbacks
):
    settings.LAI_EML_ENABLED = True
    child = sorting.families.a1
    with django_capture_on_commit_callbacks(execute=True):
        solve(sorting, child, RIGHT_SORT)
    with django_capture_on_commit_callbacks(execute=True):
        assert solve(sorting, child, RIGHT_SORT).already_solved
    assert len(records) == 1


def test_a_chest_answer_emits_one_record_and_a_replay_none(
    treasure, settings, records, django_capture_on_commit_callbacks
):
    settings.LAI_EML_ENABLED = True
    child = treasure.families.a1
    with django_capture_on_commit_callbacks(execute=True):
        attempt, outcome = answer_chest(treasure, child)
    assert outcome.correct
    [record] = records
    attempt.refresh_from_db()
    assert record["attemptRef"] == f"chest-{attempt.pk}"
    assert record["mechanicId"] == f"challenge:{attempt.challenge().operation}"
    assert record["outcome"] == "correct"
    assert record["skillCodes"] == [attempt.skill_id]
    with (
        django_capture_on_commit_callbacks(execute=True),
        pytest.raises(play.AttemptAlreadyAnswered),
    ):
        play.submit_chest_answer(child, attempt.pk, attempt.answer)
    assert len(records) == 1


def test_a_step_answer_emits_one_record_and_a_replay_none(
    families, content_catalog, settings, records, django_capture_on_commit_callbacks
):
    settings.LAI_EML_ENABLED = True
    child, request_id = families.a1, uuid.uuid4()
    with django_capture_on_commit_callbacks(execute=True):
        outcome = answer_step(content_catalog, child, request_id=request_id)
    action = AdventureAction.objects.get(session__child=child)
    [record] = records
    assert record["attemptRef"] == f"step-{action.pk}"
    assert record["mechanicId"] == "step:number-input"
    assert record["outcome"] == outcome.correctness.lower()
    assert record["supportLevel"] == outcome.support_level
    # Exactly the codes the evidence got: a step objective the catalog lacks is in neither.
    assert record["skillCodes"] == sorted({code for code, _ in evidence_shape(child)})
    with django_capture_on_commit_callbacks(execute=True):
        replay = services.submit_answer(
            child, action.session_id, step_id="count", answer=COUNT_ANSWER, request_id=request_id
        )
    assert replay.replayed
    assert len(records) == 1


def test_a_rolled_back_attempt_emits_nothing(
    sorting, settings, records, django_capture_on_commit_callbacks
):
    settings.LAI_EML_ENABLED = True
    with django_capture_on_commit_callbacks(execute=True):
        with pytest.raises(RuntimeError), transaction.atomic():
            solve(sorting, sorting.families.a1, RIGHT_SORT)
            raise RuntimeError("the request failed after grading")
    assert records == []
    assert not PuzzleAttempt.objects.exists()


# --- failures never reach gameplay ---------------------------------------------------------------


def test_a_build_failure_is_logged_and_gameplay_is_unchanged(
    sorting, settings, records, monkeypatch, caplog, django_capture_on_commit_callbacks
):
    settings.LAI_EML_ENABLED = True

    def broken(*args, **kwargs):
        raise ValueError("Pip")  # must never be logged

    monkeypatch.setattr(mechanics, "puzzle_attempt_record", broken)
    with django_capture_on_commit_callbacks(execute=True):
        outcome = solve(sorting, sorting.families.a1, RIGHT_SORT)
    assert outcome.correct and outcome.solved_now
    assert records == []
    assert "eml.outcome.build_failed" in caplog.text
    assert "Pip" not in caplog.text


def test_a_failing_consumer_never_reaches_gameplay(
    treasure, settings, records, caplog, django_capture_on_commit_callbacks
):
    settings.LAI_EML_ENABLED = True

    def failing(record):
        raise RuntimeError("consumer down")

    mechanics.subscribe(failing)
    try:
        with django_capture_on_commit_callbacks(execute=True):
            _, outcome = answer_chest(treasure, treasure.families.a1)
    finally:
        mechanics.unsubscribe(failing)
    assert outcome.correct
    assert len(records) == 1  # the other consumer still got it
    assert "eml.outcome.consumer_failed" in caplog.text


def test_delivery_drops_a_reference_it_has_already_delivered(records):
    record = {"attemptRef": "puzzle-1", "mechanicId": "puzzle:SORT_ITEMS"}
    mechanics._deliver(record)
    mechanics._deliver(dict(record))
    assert len(records) == 1


def test_subscribing_twice_delivers_once(records):
    mechanics.subscribe(records.append)
    mechanics._deliver({"attemptRef": "chest-1", "mechanicId": "challenge:ADD"})
    assert len(records) == 1


def test_a_failed_query_in_the_build_never_aborts_the_answer(
    families, content_catalog, settings, records, monkeypatch, django_capture_on_commit_callbacks
):
    """LAI-10 R1: on Postgres a failed query poisons the transaction even when caught. The build
    runs in a savepoint, so the answer and every write after the slot still commit."""
    settings.LAI_EML_ENABLED = True

    def failing_lookup(step, outcome):
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1 / 0")  # a real database error, not a Python one

    monkeypatch.setattr(mechanics, "_step_evidence_codes", failing_lookup)
    child = families.a1
    with django_capture_on_commit_callbacks(execute=True):
        outcome = answer_step(content_catalog, child)
    assert outcome.correctness == "CORRECT"
    assert outcome.completion is not None  # the writes after the slot ran
    assert AdventureAction.objects.filter(session__child=child).count() == 1
    assert records == []


def test_a_puzzle_record_carries_the_support_its_evidence_got(
    sorting, settings, records, django_capture_on_commit_callbacks
):
    """LAI-09: a correct answer after a wrong one, with no hints, is supported (1) in evidence,
    and so in the record."""
    settings.LAI_EML_ENABLED = True
    child = sorting.families.a1
    with django_capture_on_commit_callbacks(execute=True):
        solve(sorting, child, WRONG_SORT, hints=0)
        solve(sorting, child, RIGHT_SORT, hints=0)
    evidence = {
        f"puzzle-{e.puzzle_attempt_id}": (e.learning_objective_code, e.support_level)
        for e in SkillEvidence.objects.filter(child=child)
    }
    assert [r["supportLevel"] for r in records] == [0, 1]
    for record in records:
        code, support = evidence[record["attemptRef"]]
        assert (record["skillCodes"], record["supportLevel"]) == ([code], support)
