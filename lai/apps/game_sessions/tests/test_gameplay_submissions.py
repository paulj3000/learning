"""The gameplay submission contract (TR2-06, #135; ADR-NNN; learning design section 3).

Only a deliberate learning action is graded; movement never is. The client turns a deliberate
commit (LAND, BOUNCE, BUMP, CARRY, PRESS, ACTION) into the same submission the panel UI sends, and
may say which commit it was in `commitMethod`. These tests prove, on PostgreSQL, through the play
API:

- identical play records identically whatever `commitMethod` says (grading, evidence and its
  support levels, world changes, items, rewards and scoring facts);
- `commitMethod` is stored on the attempt and read by nothing else;
- an unknown method, a partial sequence or a malformed submission records nothing;
- falls, recoveries, jumps and course events never become evidence: they never reach a grader,
  the engine contract classifies none of them as a server record, and only the graded paths
  write `SkillEvidence`.
"""

import ast
import json
from pathlib import Path

import pytest

from apps.education.models import SkillEvidence
from apps.game_sessions.models import CommitMethod, PuzzleAttempt
from apps.game_sessions.tests.test_treasure_cove_stages import (
    Play,
    items,
    keys,
    play_every_stage,
    publish_stages,
)
from apps.inventory.models import GrantedRule
from apps.scoring import collectors
from apps.scoring.contracts import SourceKind
from apps.scoring.engine_events import Disposition, classify, validate

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

METHODS = [m.value for m in CommitMethod]
_LAI = Path(__file__).resolve().parents[3]
_ROOT = _LAI.parent
VECTORS = json.loads((_ROOT / "tests" / "contracts" / "gameplay-events-v1.json").read_text())


class CommitPlay(Play):
    """A child whose game client sends a `commitMethod` with every answer, cycling through all
    six so each one is used."""

    def __init__(self, client, child):
        super().__init__(client, child)
        self.sent = 0

    def submit(self, puzzle_id, submission):
        method = METHODS[self.sent % len(METHODS)]
        self.sent += 1
        url = f"{self.base}sessions/{self.session}/puzzles/{puzzle_id}/solve/"
        body = {"submission": submission, "commitMethod": method}
        return self.client.post(url, json.dumps(body), content_type="application/json")


def record(child) -> dict:
    """Everything a child's play produced that grading, learning or rewards could depend on."""
    evidence = sorted(
        SkillEvidence.objects.filter(child=child).values_list(
            "learning_objective_code", "evidence_type", "result", "support_level", "difficulty"
        )
    )
    attempts = sorted(
        PuzzleAttempt.objects.filter(child=child).values_list(
            "puzzle_key", "attempt_number", "correct", "hints_used"
        )
    )
    facts = sorted(
        (str(f.source_kind), f.source_ref, f.scope_key) for f in collectors.collect(child)
    )
    return {
        "attempts": attempts,
        "evidence": evidence,
        "keys": sorted(keys(child)),
        "items": items(child),
        "rules": sorted(GrantedRule.objects.filter(child=child).values_list("rule_id", flat=True)),
        "facts": facts,
    }


@pytest.fixture
def cove(treasure):
    publish_stages()
    return treasure


def test_identical_play_records_identically_whatever_the_commit_method(cove, api):
    panel = Play(api(cove.families.a), cove.families.a1)  # no commitMethod: the panel UI
    gameplay = CommitPlay(api(cove.families.a), cove.families.a2)  # every method, in turn
    play_every_stage(panel, wrong_first=True)
    play_every_stage(gameplay, wrong_first=True)
    assert gameplay.sent >= len(METHODS)  # every method was really sent
    assert record(gameplay.child) == record(panel.child)
    assert record(panel.child)["evidence"]  # the comparison is not of two empty records
    assert set(
        PuzzleAttempt.objects.filter(child=gameplay.child).values_list("commit_method", flat=True)
    ) == set(METHODS)
    assert set(
        PuzzleAttempt.objects.filter(child=panel.child).values_list("commit_method", flat=True)
    ) == {""}


@pytest.mark.parametrize("method", METHODS)
def test_each_method_grades_a_wrong_then_right_answer_the_same(cove, api, method):
    play = Play(api(cove.families.a), cove.families.a1)
    play.accept()
    for n in (1, 2, 3):
        play.solve(f"cove-map-piece-{n}")
    puzzle = "cove-treasure-map"
    url = f"{play.base}sessions/{play.session}/puzzles/{puzzle}/solve/"

    def send(submission):
        body = {"submission": submission, "commitMethod": method}
        return play.client.post(url, json.dumps(body), content_type="application/json").json()

    missed = send(play.wrong(puzzle))
    solved = send(play.right(puzzle))
    assert (missed["correct"], solved["correct"], solved["solvedNow"]) == (False, True, True)
    rows = list(
        SkillEvidence.objects.filter(child=play.child, puzzle_attempt__puzzle_key=puzzle)
        .order_by("observed_at")
        .values_list("result", "support_level")
    )
    assert [r for r, _ in rows] == ["INCORRECT", "CORRECT"]
    assert rows[1][1] >= 1  # supported after an earlier wrong try, as for every client
    attempts = PuzzleAttempt.objects.filter(child=play.child, puzzle_key=puzzle)
    assert set(attempts.values_list("commit_method", flat=True)) == {method}


def test_the_commit_method_is_not_echoed_or_reported(cove, api):
    play = Play(api(cove.families.a), cove.families.a1)
    play.accept()
    url = f"{play.base}sessions/{play.session}/puzzles/cove-map-piece-1/solve/"
    body = {"submission": {}, "commitMethod": "BUMP"}
    response = play.client.post(url, json.dumps(body), content_type="application/json")
    assert response.status_code == 200
    assert "BUMP" not in json.dumps(response.json())
    assert "BUMP" not in json.dumps(play.region())
    assert all("BUMP" not in json.dumps(f.attributes) for f in collectors.collect(play.child))


@pytest.mark.parametrize("method", ["FALL", "RECOVERED", "RESPAWN", "TIMEOUT", "land", "", None, 3])
def test_an_unknown_commit_method_is_refused_and_records_nothing(cove, api, method):
    play = Play(api(cove.families.a), cove.families.a1)
    play.accept()
    puzzle = "cove-map-piece-1"
    url = f"{play.base}sessions/{play.session}/puzzles/{puzzle}/solve/"
    body = {"submission": {}, "commitMethod": method}
    response = play.client.post(url, json.dumps(body), content_type="application/json")
    assert response.status_code == 400, response.json()
    assert not PuzzleAttempt.objects.filter(child=play.child).exists()
    assert not SkillEvidence.objects.filter(child=play.child).exists()
    assert "TREASURE_COVE_MAP_PIECE_1" not in keys(play.child)


def test_a_partial_sequence_is_never_graded(cove, api):
    """The client sends an ORDER_SEQUENCE only when `order` is full; a partial one from an older
    or broken client is refused, never graded as a wrong answer."""
    play = Play(api(cove.families.a), cove.families.a1)
    play.accept()
    for n in (1, 2, 3):
        play.solve(f"cove-map-piece-{n}")
    play.solve("cove-treasure-map")  # opens the landing chest, which unlocks the creek
    puzzle = "cove-crocodile-creek"
    state = play.puzzle(puzzle)
    assert (state["kind"], state["locked"], state["solved"]) == ("ORDER_SEQUENCE", False, False)
    variant = play.variant(puzzle)
    before = SkillEvidence.objects.filter(child=play.child).count()
    for partial in (variant["answer"][:1], variant["answer"][:-1], []):
        submission = {"variantId": variant["id"], "order": partial}
        body = {"submission": submission, "commitMethod": "LAND"}
        url = f"{play.base}sessions/{play.session}/puzzles/{puzzle}/solve/"
        response = play.client.post(url, json.dumps(body), content_type="application/json")
        assert response.status_code == 400, (partial, response.json())
    assert SkillEvidence.objects.filter(child=play.child).count() == before
    assert not PuzzleAttempt.objects.filter(child=play.child, puzzle_key=puzzle).exists()


# --- movement is never evidence -------------------------------------------------------------------

MOVEMENT_TYPES = (
    "jump.challenge.started",
    "jump.challenge.completed",
    "jump.alternative.used",
    "course.checkpoint.reached",
    "course.completed",
)


@pytest.mark.parametrize(
    "vector",
    [v for v in VECTORS["valid"] if v["event"]["type"] in MOVEMENT_TYPES],
    ids=lambda v: v["name"],
)
def test_jump_and_course_events_are_never_a_server_record(vector):
    """A jump or course claim is DEFERRED or INFORMATIONAL: nothing authoritative follows from it,
    and it is never a learning answer."""
    event = vector["event"]
    assert validate(event) == []
    disposition = classify(event)
    assert disposition.disposition != Disposition.SERVER_RECORD
    assert disposition.source_kind in (None, SourceKind.JUMP_CHALLENGE, SourceKind.PLATFORM_COURSE)


def test_every_movement_type_has_a_vector():
    assert {v["event"]["type"] for v in VECTORS["valid"]} >= set(MOVEMENT_TYPES)


@pytest.mark.parametrize("kind", ["player.recovered", "player.fell", "PlayerRecovered", "respawn"])
def test_falls_and_recoveries_are_not_gameplay_events(kind):
    """Falls and respawns are presentation events and not in the contract: a claim of one is
    invalid, so it can never be classified, stored or graded."""
    event = json.loads(json.dumps(VECTORS["valid"][0]["event"]))
    event["type"] = kind
    assert validate(event) != []


def test_a_visit_with_movement_and_pickups_but_no_answer_records_no_evidence(cove, api):
    """A child who explores, picks up the brass key and never commits an answer has no evidence:
    nothing but a graded submission produces it."""
    play = Play(api(cove.families.a), cove.families.a1)
    play.accept()
    play.pickup()
    play.talk()
    play.leave()
    assert not SkillEvidence.objects.filter(child=play.child).exists()
    assert not PuzzleAttempt.objects.filter(child=play.child).exists()
    kinds = {f.source_kind for f in collectors.collect(play.child)}
    assert not kinds & {SourceKind.JUMP_CHALLENGE, SourceKind.PLATFORM_COURSE}


#: The only code that writes SkillEvidence: graded chest challenges and Area puzzles
#: (education.services) and story reflections (progression.stories). A new writer, for example
#: one fed by engine events, must be reviewed against the gameplay submission contract.
EVIDENCE_WRITERS = {"apps/education/services.py", "apps/progression/stories.py"}


def test_only_the_graded_paths_write_skill_evidence():
    writers = set()
    for path in (_LAI / "apps").rglob("*.py"):
        if "/tests/" in str(path) or "/migrations/" in str(path):
            continue
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if (
                isinstance(node, ast.Call)
                and isinstance(node.func, ast.Attribute)
                and node.func.attr in {"create", "bulk_create", "get_or_create", "update_or_create"}
                and "SkillEvidence" in ast.unparse(node.func.value)
            ):
                writers.add(str(path.relative_to(_LAI)))
    assert writers == EVIDENCE_WRITERS
