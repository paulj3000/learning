"""`tests/contracts/eml-v0.json` against both the real EML registry and `FakeRegistry`
(NGE-00 contract v0 sections 5.3 and 6), so the fake cannot drift from the real port."""

import datetime
import json
from pathlib import Path

import pytest

from apps.regions import mechanics
from apps.regions.mechanics_testing import FakeRegistry

VECTORS = json.loads(
    (Path(__file__).resolve().parents[4] / "tests" / "contracts" / "eml-v0.json").read_text()
)
ERRORS = {
    "InvalidAnswer": mechanics.InvalidAnswer,
    "UnknownMechanic": mechanics.UnknownMechanic,
    "MechanicsDisabled": mechanics.MechanicsDisabled,
}


class _Real:
    """The module's v0 functions, as one object."""

    registry = staticmethod(mechanics.registry)
    definition = staticmethod(mechanics.definition)
    check_answer = staticmethod(mechanics.check_answer)
    config_problems = staticmethod(mechanics.config_problems)
    submission_problems = staticmethod(mechanics.submission_problems)


@pytest.fixture(params=["real", "fake"])
def port(request, settings):
    settings.LAI_EML_ENABLED = True
    return _Real if request.param == "real" else FakeRegistry()


def _path(data, dotted):
    for key in dotted.split("."):
        data = data[key]
    return data


def test_the_vectors_name_this_contract():
    assert (VECTORS["contract"], VECTORS["version"]) == (mechanics.CONTRACT, 0)
    assert tuple(VECTORS["definitions"]["fields"]) == mechanics.DEFINITION_FIELDS


def test_registry_lists_exactly_the_vector_mechanics(port):
    ids = [d.mechanic_id for d in port.registry()]
    assert ids == VECTORS["definitions"]["mechanicIds"]


@pytest.mark.parametrize("mid", VECTORS["definitions"]["mechanicIds"])
def test_each_definition_matches_the_vectors(port, mid):
    spec = VECTORS["definitions"]
    data = port.definition(mid).as_dict()
    assert list(data) == spec["fields"]
    assert data["mechanicId"] == mid
    for dotted, value in spec["every"].items():
        assert _path(data, dotted) == value, dotted
    expect = spec["expect"][mid]
    assert data["subject"] == expect["subject"]
    assert data["skillCodes"] == expect["skillCodes"]
    assert data["ageBands"] == expect["ageBands"]
    assert data["outcomeReporting"]["outcomes"] == expect["outcomes"]
    interactions = data["requiredInteractions"]
    assert interactions["jumpSupported"] is expect["jumpSupported"]
    jumps = [r for r in interactions["routes"] if r["jump"]]
    assert sorted(r["commit"] for r in jumps) == spec["jumpRoutes"].get(mid, [])
    assert all(r["optional"] and r["nonJumpEquivalent"] == "PANEL" for r in jumps)
    json.dumps(data)  # JSON-safe: no grader, no callable


@pytest.mark.parametrize("case", VECTORS["checkAnswer"], ids=lambda c: c["name"])
def test_check_answer(port, case):
    expected = case["expected"]
    if isinstance(expected, dict):
        with pytest.raises(ERRORS[expected["error"]]):
            port.check_answer(case["mechanicId"], case["config"], case["submission"])
        return
    result = port.check_answer(case["mechanicId"], case["config"], case["submission"])
    assert (result.mechanic_id, result.outcome) == (case["mechanicId"], expected)


def _record(values):
    return mechanics.outcome_record(
        mechanics.MechanicOutcome(values["mechanicId"], values["outcome"]),
        mechanic_version=values["mechanicVersion"],
        skill_codes=values["skillCodes"],
        support_level=values["supportLevel"],
        attempt_ref=values["attemptRef"],
        occurred_at=datetime.datetime.fromisoformat(values["occurredAt"]),
    )


@pytest.mark.parametrize("case", VECTORS["outcomeRecord"]["valid"], ids=lambda c: c["name"])
def test_outcome_record(case):
    record = _record(case["input"])
    assert record == case["expected"]
    assert not set(record) & set(VECTORS["outcomeRecord"]["forbiddenKeys"])


@pytest.mark.parametrize("case", VECTORS["outcomeRecord"]["invalid"], ids=lambda c: c["name"])
def test_outcome_record_refuses(case):
    values = {**VECTORS["outcomeRecord"]["valid"][0]["input"], **case["change"]}
    with pytest.raises(ValueError):
        _record(values)


def test_the_fake_scripts_a_verdict_and_records_no_answer(settings):
    settings.LAI_EML_ENABLED = False  # the fake needs no flag
    fake = FakeRegistry()
    fake.script("step:matching", "partial")
    assert fake.check_answer("step:matching", {}, {"secret": "answer"}).outcome == "partial"
    assert fake.calls == [("step:matching", "partial")]
    with pytest.raises(ValueError):
        fake.script("step:number-input", "partial")  # never a verdict the mechanic reports
    with pytest.raises(mechanics.UnknownMechanic):
        fake.script("puzzle:BALANCE_SCALE", "correct")


def test_a_scripted_fake_never_changes_the_real_registry(settings):
    settings.LAI_EML_ENABLED = True
    fake = FakeRegistry()
    fake.script("step:number-input", "correct")
    count = {"id": "s", "presentation": {"kind": "number-input", "correctValue": 4}}
    wrong = {"kind": "number-input", "value": 5}
    assert fake.check_answer("step:number-input", count, wrong).outcome == "correct"
    assert mechanics.check_answer("step:number-input", count, wrong).outcome == "incorrect"


@pytest.mark.parametrize("case", VECTORS["lookup"]["cases"], ids=lambda c: c["name"])
def test_refused_reads_are_lookup_errors(port, settings, case):
    if not case["flag"]:
        if isinstance(port, FakeRegistry):
            pytest.skip("FakeRegistry has no flag")
        settings.LAI_EML_ENABLED = False
    call = getattr(port, case["call"])
    args = (case["mechanicId"],) if "mechanicId" in case else ()
    with pytest.raises(ERRORS[case["error"]]) as raised:
        call(*args)
    assert isinstance(raised.value, LookupError) is case["lookupError"]


@pytest.mark.parametrize("case", VECTORS["configCheck"], ids=lambda c: c["name"])
def test_config_check_vectors(port, case):
    problems = port.config_problems(case["mechanicId"], case["config"], case.get("band"))
    assert problems == case["problems"]


@pytest.mark.parametrize("case", VECTORS["submissionSchema"], ids=lambda c: str(c["submission"]))
def test_submission_schema_vectors(port, case):
    problems = port.submission_problems(case["mechanicId"], case["submission"])
    assert (problems == []) is case["fits"]
