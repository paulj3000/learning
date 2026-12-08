"""EML-04 (ADR-084; owner D4 and D11): a retried puzzle submission is safe for evidence too.

A solve request may carry a `clientAttemptId`. A repeat returns the recorded outcome with
`replayed: true` and writes nothing: no second `PuzzleAttempt`, no second `SkillEvidence`, no
mastery change, no world change, reward or quest update. Reused for another puzzle or
submission it is a 409 `request_conflict`. A request without it behaves exactly as before. The
server also records the variant it graded. Conditions from LAI 06's assessment review.
"""

import json
import uuid

import pytest
from django.core.management import call_command
from django.db import IntegrityError, transaction

from apps.education.models import SkillEvidence, SkillProgress
from apps.game_sessions.models import AdventureSession, PuzzleAttempt
from apps.game_sessions.tests.test_gameplay_submissions import record
from apps.game_sessions.tests.test_treasure_cove_stages import (
    Play,
    play_every_stage,
    publish_stages,
)
from apps.inventory.models import GrantedRule

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

QUIZ = "cove-treasure-map"


@pytest.fixture
def cove(treasure):
    publish_stages()
    return treasure


class IdPlay(Play):
    """A client that sends a `clientAttemptId` with every answer (EML-04)."""

    def send(self, puzzle_id, submission, attempt_id, **extra):
        url = f"{self.base}sessions/{self.session}/puzzles/{puzzle_id}/solve/"
        body = {"submission": submission, "clientAttemptId": str(attempt_id), **extra}
        return self.client.post(url, json.dumps(body), content_type="application/json")

    def submit(self, puzzle_id, submission):
        return self.send(puzzle_id, submission, uuid.uuid4())


def at_quiz(play) -> None:
    play.accept()
    for n in (1, 2, 3):
        play.solve(f"cove-map-piece-{n}")


def writes(child, session_id) -> dict:
    return {
        "attempts": PuzzleAttempt.objects.filter(child=child).count(),
        "evidence": SkillEvidence.objects.filter(child=child).count(),
        "progress": list(
            SkillProgress.objects.filter(child=child).order_by("learning_objective_code").values()
        ),
        "rules": GrantedRule.objects.filter(child=child).count(),
        "activity": AdventureSession.objects.get(pk=session_id).last_activity_at,
    }


def test_a_repeated_wrong_answer_is_not_a_second_failure(cove, api):
    """LAI 06: wrong, the same wrong replayed, then right: one failure, attempt 2, support 1."""
    play = IdPlay(api(cove.families.a), cove.families.a1)
    at_quiz(play)
    wrong_id = uuid.uuid4()
    first = play.send(QUIZ, play.wrong(QUIZ), wrong_id).json()
    before = writes(play.child, play.session)
    again = play.send(QUIZ, play.wrong(QUIZ), wrong_id).json()
    assert writes(play.child, play.session) == before
    assert again == {**first, "replayed": True}
    solved = play.send(QUIZ, play.right(QUIZ), uuid.uuid4()).json()
    assert (solved["correct"], solved["solvedNow"], solved["replayed"]) == (True, True, False)
    attempts = PuzzleAttempt.objects.filter(child=play.child, puzzle_key=QUIZ)
    assert sorted(attempts.values_list("attempt_number", "correct")) == [(1, False), (2, True)]
    rows = list(
        SkillEvidence.objects.filter(child=play.child, puzzle_attempt__puzzle_key=QUIZ)
        .order_by("observed_at")
        .values_list("result", "support_level")
    )
    assert rows == [("INCORRECT", rows[0][1]), ("CORRECT", 1)]


def test_a_repeated_right_answer_returns_its_outcome_and_grants_nothing_again(cove, api):
    play = IdPlay(api(cove.families.a), cove.families.a1)
    at_quiz(play)
    attempt_id = uuid.uuid4()
    first = play.send(QUIZ, play.right(QUIZ), attempt_id).json()
    assert (first["correct"], first["solvedNow"], first["replayed"]) == (True, True, False)
    before = writes(play.child, play.session)
    again = play.send(QUIZ, play.right(QUIZ), attempt_id).json()
    assert writes(play.child, play.session) == before
    # The recorded attempt, not `alreadySolved`; one-time results are not announced again.
    assert again["attemptId"] == first["attemptId"] and again["replayed"] is True
    assert (again["correct"], again["solvedNow"], again["alreadySolved"]) == (True, False, False)
    assert again["newItems"] == [] and again["rewardMessage"] is None
    assert again["questUpdates"] == []


def test_a_repeat_with_other_hints_or_commit_method_keeps_the_recorded_values(cove, api):
    play = IdPlay(api(cove.families.a), cove.families.a1)
    at_quiz(play)
    attempt_id = uuid.uuid4()
    play.send(QUIZ, play.wrong(QUIZ), attempt_id, hintsUsed=0)  # the panel: no commitMethod
    again = play.send(QUIZ, play.wrong(QUIZ), attempt_id, hintsUsed=2, commitMethod="LAND")
    assert again.status_code == 200 and again.json()["replayed"] is True
    attempt = PuzzleAttempt.objects.get(client_attempt_id=attempt_id)
    assert (attempt.hints_used, attempt.commit_method) == (0, "")


@pytest.mark.parametrize("change", ["submission", "puzzle"])
def test_an_id_reused_for_something_else_is_a_conflict_and_records_nothing(cove, api, change):
    play = IdPlay(api(cove.families.a), cove.families.a1)
    at_quiz(play)
    attempt_id = uuid.uuid4()
    play.send(QUIZ, play.wrong(QUIZ), attempt_id)
    count = PuzzleAttempt.objects.filter(child=play.child).count()
    if change == "submission":
        response = play.send(QUIZ, play.right(QUIZ), attempt_id)
    else:
        response = play.send("cove-map-piece-1", {}, attempt_id)
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "request_conflict"
    assert PuzzleAttempt.objects.filter(child=play.child).count() == count


def test_a_retry_after_the_session_closed_still_gets_the_recorded_outcome(cove, api):
    play = IdPlay(api(cove.families.a), cove.families.a1)
    at_quiz(play)
    attempt_id = uuid.uuid4()
    first = play.send(QUIZ, play.wrong(QUIZ), attempt_id).json()
    AdventureSession.objects.filter(pk=play.session).update(status="ABANDONED")
    again = play.send(QUIZ, play.wrong(QUIZ), attempt_id)
    assert again.status_code == 200 and again.json() == {**first, "replayed": True}


def test_a_sibling_reusing_the_id_gets_its_own_attempt(cove, api):
    """The id is unique per session, and a session is one child's: no cross-child replay."""
    attempt_id = uuid.uuid4()
    first = IdPlay(api(cove.families.a), cove.families.a1)
    second = IdPlay(api(cove.families.a), cove.families.a2)
    for play in (first, second):
        at_quiz(play)
    one = first.send(QUIZ, first.wrong(QUIZ), attempt_id).json()
    two = second.send(QUIZ, second.right(QUIZ), attempt_id).json()
    assert two["replayed"] is False and two["correct"] is True
    assert two["attemptId"] != one["attemptId"]
    assert PuzzleAttempt.objects.filter(client_attempt_id=attempt_id).count() == 2


def test_without_an_id_play_records_exactly_as_before(cove, api):
    """An older client never sends the id: the same play records the same things."""
    older = Play(api(cove.families.a), cove.families.a1)
    newer = IdPlay(api(cove.families.a), cove.families.a2)
    play_every_stage(older, wrong_first=True)
    play_every_stage(newer, wrong_first=True)
    assert record(newer.child) == record(older.child)
    assert record(older.child)["evidence"]
    assert not PuzzleAttempt.objects.filter(
        child=older.child, client_attempt_id__isnull=False
    ).exists()
    assert not PuzzleAttempt.objects.filter(child=newer.child, client_attempt_id=None).exists()


def test_the_server_records_the_variant_it_graded(cove, api):
    play = Play(api(cove.families.a), cove.families.a1)
    at_quiz(play)
    answer = play.right(QUIZ)
    play.submit(QUIZ, answer)
    attempt = PuzzleAttempt.objects.get(child=play.child, puzzle_key=QUIZ)
    assert attempt.variant_id == answer["variantId"] != ""
    # Kinds without variants record none.
    assert set(
        PuzzleAttempt.objects.filter(
            child=play.child, puzzle_key__startswith="cove-map-piece-"
        ).values_list("variant_id", flat=True)
    ) == {""}


def test_the_database_allows_one_attempt_per_id_per_session_and_any_number_without(cove, api):
    play = Play(api(cove.families.a), cove.families.a1)
    at_quiz(play)  # three attempts without an id in one session: allowed
    attempt = PuzzleAttempt.objects.filter(child=play.child).first()
    attempt_id = uuid.uuid4()
    PuzzleAttempt.objects.filter(pk=attempt.pk).update(client_attempt_id=attempt_id)
    clone = PuzzleAttempt.objects.get(pk=attempt.pk)
    clone.pk = None
    with pytest.raises(IntegrityError), transaction.atomic():
        clone.save()


def test_the_migration_is_additive_and_matches_the_models():
    from importlib import import_module

    from django.db import migrations

    module = import_module("apps.game_sessions.migrations.0011_puzzle_attempt_client_attempt_id")
    operations = module.Migration.operations
    assert {type(op) for op in operations} == {migrations.AddField, migrations.AddConstraint}
    fields = {op.name: op.field for op in operations if isinstance(op, migrations.AddField)}
    assert fields["client_attempt_id"].null is True
    assert fields["variant_id"].default == ""  # no backfill: old rows read as blank
    call_command("makemigrations", "game_sessions", "--check", "--dry-run", verbosity=0)
