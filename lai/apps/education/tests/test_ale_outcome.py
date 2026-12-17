"""ALE reads the `lai.mechanic-outcome` v0 record (nge.v0 §5.3) read-only.

Checked against ALE's own vectors (`tests/contracts/ale-v0.json`, `outcomes`) and, once EML's
vectors are on the branch, against `tests/contracts/eml-v0.json` `outcomeRecord`: every record EML
builds is read, and every record EML refuses is refused.
"""

import copy
import json
from datetime import UTC, datetime
from pathlib import Path
from types import SimpleNamespace

import pytest

from apps.education import ale
from apps.education.ale_testing import FakeAle

CONTRACTS = Path(__file__).resolve().parents[4] / "tests" / "contracts"
OUTCOMES = json.loads((CONTRACTS / "ale-v0.json").read_text())["outcomes"]
EML = CONTRACTS / "eml-v0.json"


def _changed(base, change):
    record = copy.deepcopy(base)
    record.update(change)
    return record


@pytest.mark.parametrize("case", OUTCOMES["valid"], ids=lambda c: c["name"])
def test_ale_reads_each_valid_record(case):
    assert ale.read_outcome(case["record"], known=OUTCOMES["known"]) == case["expected"]


@pytest.mark.parametrize("case", OUTCOMES["invalid"], ids=lambda c: c["name"])
def test_ale_refuses_each_invalid_record(case):
    with pytest.raises(ale.InvalidOutcome) as refused:
        ale.read_outcome(_changed(OUTCOMES["base"], case["change"]))
    # The message names the field, never a value that could be free text.
    assert "Ava" not in str(refused.value) and "Counts" not in str(refused.value)


@pytest.mark.parametrize("key", OUTCOMES["forbiddenKeys"])
def test_a_record_carrying_child_data_or_answers_is_refused(key):
    with pytest.raises(ale.InvalidOutcome):
        ale.read_outcome({**OUTCOMES["base"], key: "x"})


@pytest.mark.parametrize("missing", sorted(ale.OUTCOME_KEYS))
def test_a_record_missing_a_field_is_refused(missing):
    record = {k: v for k, v in OUTCOMES["base"].items() if k != missing}
    with pytest.raises(ale.InvalidOutcome):
        ale.read_outcome(record)


@pytest.mark.parametrize("record", [None, [], "lai.mechanic-outcome", 0])
def test_a_non_record_is_refused(record):
    with pytest.raises(ale.InvalidOutcome):
        ale.read_outcome(record)


def test_without_known_codes_nothing_is_filtered():
    record = {**OUTCOMES["base"], "skillCodes": ["sequencing", "math.sequence", "sequencing"]}
    reading = ale.read_outcome(record)
    assert [e["objective"] for e in reading["evidence"]] == ["sequencing", "math.sequence"]
    assert reading["unresolved"] == []


@pytest.mark.django_db
def test_reading_a_record_touches_no_database(django_assert_num_queries, settings):
    settings.LAI_ALE_ENABLED = True
    with django_assert_num_queries(0):
        ale.read_outcome(OUTCOMES["base"], known=OUTCOMES["known"])


def test_reading_never_mutates_the_record():
    record = copy.deepcopy(OUTCOMES["base"])
    ale.read_outcome(record, known=["counting-sets"])
    assert record == OUTCOMES["base"]


# --- against EML's own vectors (present once #530 is on the branch) -----------------------------


def _eml():
    if not EML.exists():
        pytest.skip("eml-v0.json arrives with EML #530")
    return json.loads(EML.read_text())["outcomeRecord"]


def test_every_record_eml_builds_is_read():
    for case in _eml()["valid"]:
        record = case["expected"]
        reading = ale.read_outcome(record)
        codes = [] if record["outcome"] == "not_applicable" else record["skillCodes"]
        assert [e["objective"] for e in reading["evidence"]] == codes
        assert {e["result"] for e in reading["evidence"]} <= {
            ale.OUTCOME_RESULTS[record["outcome"]]
        }
        assert reading["observedAt"] == record["occurredAt"]


def test_every_record_eml_refuses_is_refused():
    eml = _eml()
    base = eml["valid"][0]["expected"]
    for case in eml["invalid"]:
        with pytest.raises(ale.InvalidOutcome):
            ale.read_outcome(_changed(base, case["change"]))
    for key in eml["forbiddenKeys"]:
        with pytest.raises(ale.InvalidOutcome):
            ale.read_outcome({**base, key: "x"})


# --- the fake consumes the same records -------------------------------------------------------


def test_the_fake_takes_an_outcome_as_the_evidence_it_stands_for():
    child = SimpleNamespace(pk="c", age_band="PATHFINDER")
    now = datetime(2026, 12, 16, 13, tzinfo=UTC)
    by_record, by_answer = FakeAle(catalog=["sequencing"]), FakeAle(catalog=["sequencing"])
    for minute, outcome in enumerate(["incorrect", "incorrect", "incorrect"]):
        at = f"2026-12-16T12:0{minute}:00Z"
        record = {**OUTCOMES["base"], "outcome": outcome, "supportLevel": 0, "occurredAt": at}
        by_record.record_outcome(child, record)
        by_answer.answer(child, "sequencing", "INCORRECT", 0, at=datetime.fromisoformat(at))
    state = by_record.learner_state(child, now=now)
    assert state == by_answer.learner_state(child, now=now)
    sequencing = next(s for s in state["skills"] if s["objective"] == "sequencing")
    assert sequencing["repeatedMistake"] is True


def test_the_fake_leaves_out_codes_outside_its_catalog():
    child = SimpleNamespace(pk="c", age_band="SPROUT")
    fake = FakeAle()
    reading = fake.record_outcome(child, {**OUTCOMES["base"], "skillCodes": ["math.sequence"]})
    assert reading["unresolved"] == ["math.sequence"]
    assert fake.learner_state(child)["skills"] == FakeAle().learner_state(child)["skills"]


def test_the_fake_refuses_what_the_port_refuses():
    with pytest.raises(ale.InvalidOutcome):
        FakeAle().record_outcome(
            SimpleNamespace(pk="c", age_band="SPROUT"), {**OUTCOMES["base"], "childId": "1"}
        )


def test_the_outcome_values_and_ceiling_match_the_step_engine():
    """ALE defines them locally (it imports no engine); they must stay the step engine's, which
    is what EML reports and the evidence services grade against."""
    from apps.adventures import engine as step_engine
    from apps.game_sessions.models import Correctness

    assert set(ale.OUTCOME_RESULTS) == {
        step_engine.CORRECT,
        step_engine.INCORRECT,
        step_engine.PARTIAL,
        step_engine.NOT_APPLICABLE,
    }
    assert set(ale.OUTCOME_RESULTS.values()) == set(Correctness.values)
    assert ale.NOT_EVIDENCE == {step_engine.NOT_APPLICABLE}
    assert ale.MAX_SUPPORT_LEVEL == step_engine.MAX_HINT_LEVEL


def test_a_not_applicable_outcome_is_no_evidence_even_with_skill_codes():
    record = {**OUTCOMES["base"], "outcome": "not_applicable"}
    reading = ale.read_outcome(record, known=OUTCOMES["known"])
    assert reading["evidence"] == [] and reading["unresolved"] == []
