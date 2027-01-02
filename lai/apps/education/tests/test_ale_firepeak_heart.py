"""Firepeak Heart through ALE (LAI-10, plan step 3, the Cove's `test_ale_treasure_cove.py`
pattern against the Heart's real content).

The Heart has no `TreasureChest`: every puzzle is an `AreaPuzzle`, solved through
`solve_puzzle` (here, its real HTTP route), not `issue_chest_challenge`/`submit_chest_answer`.
So the chest-specific adaptive-recommend scenarios (hint escalation across re-opened chests,
`ale.recommend`'s objective choice) have no chest to drive them here -- but the thing they
prove, that `record_puzzle_evidence`'s write (unconditional, `play.py` inside `solve_puzzle`)
is what ALE reads, is exactly as general as the chest path: one puzzle with an authored skill
(`fh-emberwood-pattern`, skill `patterns`) drives it the same way.

`patterns` is LOCKED for a brand-new Pathfinder or Explorer behind its own curriculum
prerequisite (`counting-sets`), the same NO_CANDIDATE situation as the Cove's
`addition-within-ten` behind `counting` -- so this module's M1 scenarios mirror the Cove's
exactly, on a puzzle instead of a chest.

Modes, as in the Cove file (nge.v0 S12.1): M1 every NGE flag on; M0 every NGE flag off.
"""

import json
import logging

import pytest
from django.core.management import call_command
from django.db import connection
from django.test import override_settings
from django.test.utils import CaptureQueriesContext

from apps.catalog.importer import import_content
from apps.education import ale
from apps.education.models import SkillEvidence, SkillProgress
from apps.progression.services import record_world_change
from apps.regions import firepeak_heart_content as content
from apps.regions import firepeak_heart_seed as seed

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REGION = seed.REGION_ID  # "firepeak-heart"
QUEST = seed.QUEST_ID
VOLCANO_DONE = "FIREPEAK_VOLCANO_AWAKENED"
OBJECTIVE = "patterns"  # fh-emberwood-pattern's authored skill, both bands (FPV-D10)
GATE_PUZZLE = "fh-landing-map"  # its change key opens fh-emberwood-pattern; carries no skill
PUZZLE = "fh-emberwood-pattern"
FLAGS = ("LAI_ALE_ENABLED", "LAI_WSE_ENABLED", "LAI_EML_ENABLED", "LAI_DAD_ENABLED")


def _seed_heart():
    import_content()
    with override_settings(DEBUG=True):
        call_command("seed_firepeak_heart", stdout=None)
        call_command("publish_firepeak_heart", stdout=None)


@pytest.fixture(scope="module")
def heart_content(module_content):
    return module_content.seed("heart", _seed_heart)


@pytest.fixture
def heart(heart_content, families):
    if not heart_content.has("heart"):
        _seed_heart()
    for child in (families.a1, families.a2, families.b1, families.b2):
        record_world_change(
            child, location_slug="firepeak-volcano", change_type="UNLOCK", change_key=VOLCANO_DONE
        )
    return families


@pytest.fixture
def m1(settings):
    for flag in FLAGS:
        setattr(settings, flag, True)
    settings.LAI_AI_PROVIDER = "fake"
    return settings


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def start(client, child):
    response = post(client, f"{base(child)}regions/{REGION}/session/")
    assert response.status_code in (200, 201), response.content
    return response.json()["sessionId"]


def solve(client, child, session_id, puzzle_id, submission):
    url = f"{base(child)}sessions/{session_id}/puzzles/{puzzle_id}/solve/"
    return post(client, url, {"submission": submission})


def right_answer(kind, params):
    if kind == "OBSERVE_FEATURES":
        return {"observed": [f["id"] for f in params["features"]]}
    if kind == "CHOOSE_ANSWER":
        variant = params["variants"][0]
        return {"variantId": variant["id"], "choice": variant["answer"]}
    return {}


def wrong_answer(kind, params):
    if kind == "CHOOSE_ANSWER":
        variant = params["variants"][0]
        other = next(o["id"] for o in variant["options"] if o["id"] != variant["answer"])
        return {"variantId": variant["id"], "choice": other}
    return None


def _params(puzzle_id, band):
    row = next(r for r in content.puzzle_rows() if r[0] == puzzle_id)
    _puzzle_id, kind, _entities, body = row
    return kind, body["ageBands"][band]


def open_the_pattern_puzzle(client, child, band="PATHFINDER") -> str:
    """Through the entry gate, to the one puzzle with a skill: every attempt on it from here on
    is a fresh `PuzzleAttempt` on the *same* puzzle (unlike the Cove's chest, reopened per try;
    here the puzzle simply stays unsolved until a right answer lands)."""
    child.age_band = band
    child.save(update_fields=["age_band"])
    session_id = start(client, child)
    kind, params = _params(GATE_PUZZLE, band)
    outcome = solve(client, child, session_id, GATE_PUZZLE, right_answer(kind, params))
    assert outcome.json()["correct"]
    return session_id


def miss(client, child, session_id, band="PATHFINDER") -> dict:
    kind, params = _params(PUZZLE, band)
    outcome = solve(client, child, session_id, PUZZLE, wrong_answer(kind, params)).json()
    assert outcome["correct"] is False
    return outcome


def hit(client, child, session_id, band="PATHFINDER") -> dict:
    kind, params = _params(PUZZLE, band)
    outcome = solve(client, child, session_id, PUZZLE, right_answer(kind, params)).json()
    assert outcome["correct"] and outcome["solvedNow"]
    return outcome


def ask(child):
    return ale.recommend(child, {"objectives": [OBJECTIVE]})


def heart_rows(child):
    return SkillEvidence.objects.filter(child=child, puzzle_attempt__isnull=False)


# --- M1 ------------------------------------------------------------------------------------------


def test_m1_a_new_child_gets_no_candidate_so_patterns_stays_locked(heart, m1, api):
    """Same shape as the Cove's equivalent: a fresh child has no evidence for `patterns`'s own
    prerequisite (`counting-sets`), so ALE offers no candidate (NO_CANDIDATE), before the Heart
    is even visited."""
    answer = ask(heart.a1)
    assert answer["source"] == "ENGINE"
    rec = answer["recommendation"]
    assert rec["objective"] is None and rec["reasons"] == ["NO_CANDIDATE"]
    assert rec["startingHintLevel"] == 0


def test_m1_after_solving_the_heart_puzzle_ale_picks_its_objective(heart, m1, api):
    client, child = api(heart.a), heart.a1
    session_id = open_the_pattern_puzzle(client, child)
    hit(client, child, session_id)
    rec = ask(child)["recommendation"]
    assert rec["objective"] == OBJECTIVE and rec["startingHintLevel"] == 0


def test_m1_heart_misses_become_evidence_and_mastery_once_each(heart, m1, api):
    client, child = api(heart.a), heart.a1
    session_id = open_the_pattern_puzzle(client, child)
    for _ in range(3):
        miss(client, child, session_id)
    # One row per graded attempt, written by the existing writer (FPV-D10), unconditionally.
    assert heart_rows(child).count() == 3
    progress = SkillProgress.objects.get(child=child, learning_objective_code=OBJECTIVE)
    assert progress.exposure_count == 3 and progress.independent_success_count == 0

    rec = ask(child)["recommendation"]
    assert rec["objective"] == OBJECTIVE and rec["startingHintLevel"] == 1
    assert "REPEATED_MISTAKE" in rec["reasons"]

    # The puzzle stays open after three misses (not locked out); solving it breaks the
    # REPEATED_MISTAKE run (its own newest-3-answers window; the hit is CORRECT). But unlike a
    # fresh chest, this success is a *retry of the same puzzle in the same visit*: FPV-D10 marks
    # any answer after an earlier miss in that visit as supported (support_level >= 1), never
    # independent -- so the longer-window `errorPattern` (SkillProgress, not the recent window)
    # stays STALLED, and `starting_hint_level` keeps offering a hint first until a later truly
    # independent success lands (a different visit, or a different puzzle on this skill).
    hit(client, child, session_id)
    assert heart_rows(child).count() == 4
    rec = ask(child)["recommendation"]
    assert rec["reasons"] == ["NEEDS_PRACTICE"] and rec["startingHintLevel"] == 1

    # Solved: a further submission is the practice/already-solved path, no new evidence.
    again = solve(
        client, child, session_id, PUZZLE, right_answer(*_params(PUZZLE, "PATHFINDER"))
    ).json()
    assert again["alreadySolved"] is True
    assert heart_rows(child).count() == 4


def test_m1_the_heart_is_part_of_cross_realm_progress(heart, m1, api):
    client, child = api(heart.a), heart.a1
    session_id = open_the_pattern_puzzle(client, child)
    hit(client, child, session_id)
    state = ale.learner_state(child)
    skill = next(s for s in state["skills"] if s["objective"] == OBJECTIVE)
    assert REGION in skill["realms"]
    assert {"realm": REGION, "objectives": [OBJECTIVE], "known": 0} in state["realms"]


# --- M0: every NGE flag off -----------------------------------------------------------------------


def test_m0_heart_evidence_is_as_on_main_and_ale_reads_nothing(heart, settings, api):
    for flag in FLAGS:
        setattr(settings, flag, False)
    client, child = api(heart.a), heart.a1
    session_id = open_the_pattern_puzzle(client, child)
    miss(client, child, session_id)
    assert heart_rows(child).count() == 1  # the existing writer, exactly as on main
    with CaptureQueriesContext(connection) as queries:
        answer = ask(child)
    assert len(queries) == 0 and answer["reason"] == "DISABLED"
    assert ale.adaptive_enabled(child) is None


# --- parental controls, isolation, logs --------------------------------------------------------


def test_the_parents_ai_switch_does_not_change_ale_which_calls_no_model(heart, m1, api):
    client, child = api(heart.a), heart.a1
    session_id = open_the_pattern_puzzle(client, child)
    for _ in range(3):
        miss(client, child, session_id)
    before = ask(child)
    child.ai_enabled = False
    child.save(update_fields=["ai_enabled"])
    assert ask(child) == before


def test_a_siblings_or_another_familys_heart_misses_never_reach_this_child(heart, m1, api):
    alone = ask(heart.a1)
    for other, parent in ((heart.a2, heart.a), (heart.b1, heart.b)):
        client = api(parent)
        session_id = open_the_pattern_puzzle(client, other)
        for _ in range(3):
            miss(client, other, session_id)
    assert ask(heart.a1) == alone
    assert not heart_rows(heart.a1).exists()
    assert ask(heart.a2)["recommendation"]["startingHintLevel"] == 1


def test_no_child_data_in_any_log_line_on_the_heart_path(heart, m1, api, caplog):
    client, child = api(heart.a), heart.a1
    with caplog.at_level(logging.DEBUG):
        session_id = open_the_pattern_puzzle(client, child)
        for _ in range(3):
            miss(client, child, session_id)
        outcome = hit(client, child, session_id)
        ask(child)
        ale.learner_state(child)
    text = caplog.text
    for value in (str(child.pk), child.nickname, str(outcome.get("attemptId") or "")):
        if value:
            assert value not in text
