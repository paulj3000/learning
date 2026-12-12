"""The Django mirror of the bounded director decision v2 (LAI-AI-26).

Same golden vectors as `game/src/contracts/adventureDirectorV2.test.ts`, so the two validators
cannot drift apart unnoticed. v1 (`test_adventure_contracts.py`) is unchanged. No database, no
network.
"""

import json
from pathlib import Path

import pytest

from apps.ai.adventure import contracts, contracts_v2

GOLDEN = json.loads(
    (
        Path(__file__).resolve().parents[4] / "tests" / "contracts" / "adventure-director-v2.json"
    ).read_text(encoding="utf-8")
)


def paths(issues):
    return [issue.path for issue in issues]


@pytest.mark.parametrize("vector", GOLDEN["decisions"]["valid"], ids=lambda v: v["name"])
def test_accepts_every_valid_v2_vector(vector):
    assert contracts_v2.validate_decision_v2(vector["decision"]) == []


@pytest.mark.parametrize("vector", GOLDEN["decisions"]["invalid"], ids=lambda v: v["name"])
def test_rejects_every_invalid_v2_vector_at_the_same_path(vector):
    assert vector["issuePath"] in paths(contracts_v2.validate_decision_v2(vector["decision"]))


def test_the_vectors_match_the_constants():
    assert GOLDEN["version"] == contracts_v2.VERSION == 2
    assert contracts.VERSION == 1  # v1 is unchanged


@pytest.mark.parametrize("vector", GOLDEN["decisions"]["valid"], ids=lambda v: v["name"])
def test_v1_refuses_every_v2_decision(vector):
    """No v1 host can be handed a v2 decision by accident."""
    assert contracts.validate_decision(vector["decision"]) != []


def test_no_pacing_value_hurries_a_child():
    assert contracts_v2.PACING == ("STEADY", "GENTLER", "PAUSE")


def test_no_v2_key_could_carry_authority():
    keys = {k.lower() for k in contracts_v2.DECISION_KEYS + contracts_v2.HINT_OFFER_KEYS}
    keys |= {k.lower() for k in contracts.COMPONENT_KEYS}
    for word in (
        "point",
        "score",
        "reward",
        "unlock",
        "xp",
        "level",
        "progress",
        "mastery",
        "answer",
        "gravity",
        "speed",
        "physics",
        "position",
        "quest",
        "timer",
    ):
        assert not any(word in key for key in keys), word


@pytest.mark.parametrize("raw", [None, [], "decision", 2])
def test_a_non_object_is_one_issue_and_never_raises(raw):
    assert paths(contracts_v2.validate_decision_v2(raw)) == [""]
