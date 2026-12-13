"""The Django mirror of the bounded director decision v3 (LAI-AI-06 slice D4, owner decision OD-30).

Same golden vectors as `game/src/contracts/adventureDirectorV3.test.ts`, so the two validators
cannot drift apart unnoticed. v1 and v2 are unchanged. No database, no network.
"""

import json
from pathlib import Path

import pytest

from apps.ai.adventure import contracts, contracts_v2, contracts_v3
from apps.ai.adventure.contracts import Issue

GOLDEN = json.loads(
    (
        Path(__file__).resolve().parents[4] / "tests" / "contracts" / "adventure-director-v3.json"
    ).read_text(encoding="utf-8")
)


def paths(issues):
    return [issue.path for issue in issues]


@pytest.mark.parametrize("vector", GOLDEN["decisions"]["valid"], ids=lambda v: v["name"])
def test_accepts_every_valid_v3_vector(vector):
    assert contracts_v3.validate_decision_v3(vector["decision"]) == []


@pytest.mark.parametrize("vector", GOLDEN["decisions"]["invalid"], ids=lambda v: v["name"])
def test_rejects_every_invalid_v3_vector_at_the_same_path(vector):
    issues = contracts_v3.validate_decision_v3(vector["decision"])
    assert vector["issuePath"] in paths(issues)
    if "issueMessage" in vector:
        assert Issue(vector["issuePath"], vector["issueMessage"]) in issues


def test_the_vectors_match_the_constants():
    assert GOLDEN["version"] == contracts_v3.VERSION == 3
    assert (contracts.VERSION, contracts_v2.VERSION) == (1, 2)  # unchanged


@pytest.mark.parametrize("vector", GOLDEN["decisions"]["valid"], ids=lambda v: v["name"])
def test_v1_and_v2_refuse_every_v3_decision(vector):
    """No v1 or v2 host can be handed a v3 decision by accident."""
    assert contracts.validate_decision(vector["decision"]) != []
    assert contracts_v2.validate_decision_v2(vector["decision"]) != []


def test_v3_is_v2_plus_one_field():
    assert contracts_v3.DECISION_KEYS == (*contracts_v2.DECISION_KEYS, "routeVariant")
    assert contracts_v3.ROUTE_VARIANT_KEYS == ("questId", "objectiveId")


def test_a_missing_shared_key_is_reported_once():
    decision = dict(GOLDEN["decisions"]["valid"][0]["decision"])
    del decision["pacing"]
    issues = contracts_v3.validate_decision_v3(decision)
    assert issues.count(Issue("pacing", "is required")) == 1


@pytest.mark.parametrize("raw", [None, [], "decision", 3])
def test_rejects_a_non_object_without_raising(raw):
    assert contracts_v3.validate_decision_v3(raw) == [Issue("", "must be an object")]


def test_the_contract_states_a_variant_never_moves_the_child():
    source = Path(contracts_v3.__file__).read_text(encoding="utf-8")
    assert "A route variant never moves the child" in source
