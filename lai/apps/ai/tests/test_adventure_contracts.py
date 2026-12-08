"""The Django mirror of the AI Adventure Engine contracts v1 (LAI-AI-02).

Same golden vectors as `game/src/contracts/adventureDirector.test.ts`, so the two validators
cannot drift apart unnoticed. No database, no network.
"""

import json
from pathlib import Path

import pytest

from apps.ai.adventure import contracts

GOLDEN = json.loads(
    (
        Path(__file__).resolve().parents[4] / "tests" / "contracts" / "adventure-director-v1.json"
    ).read_text(encoding="utf-8")
)


def paths(issues):
    return [issue.path for issue in issues]


@pytest.mark.parametrize("vector", GOLDEN["signals"]["valid"], ids=lambda v: v["name"])
def test_accepts_every_valid_signal_vector(vector):
    assert contracts.validate_signal(vector["signal"]) == []


@pytest.mark.parametrize("vector", GOLDEN["signals"]["invalid"], ids=lambda v: v["name"])
def test_rejects_every_invalid_signal_vector_at_the_same_path(vector):
    assert vector["issuePath"] in paths(contracts.validate_signal(vector["signal"]))


@pytest.mark.parametrize("vector", GOLDEN["decisions"]["valid"], ids=lambda v: v["name"])
def test_accepts_every_valid_decision_vector(vector):
    assert contracts.validate_decision(vector["decision"]) == []


@pytest.mark.parametrize("vector", GOLDEN["decisions"]["invalid"], ids=lambda v: v["name"])
def test_rejects_every_invalid_decision_vector_at_the_same_path(vector):
    assert vector["issuePath"] in paths(contracts.validate_decision(vector["decision"]))


def test_the_vectors_cover_every_signal_type_and_match_the_constants():
    covered = {v["signal"]["type"] for v in GOLDEN["signals"]["valid"]}
    assert covered == set(contracts.SIGNAL_TYPES)
    assert GOLDEN["version"] == contracts.VERSION


def test_a_boolean_is_not_version_one():
    signal = dict(GOLDEN["signals"]["valid"][0]["signal"], version=True)
    assert "version" in paths(contracts.validate_signal(signal))


def test_a_line_longer_than_any_band_allows_is_rejected():
    decision = json.loads(json.dumps(GOLDEN["decisions"]["valid"][0]["decision"]))
    decision["component"]["lines"] = ["a" * (contracts.MAX_DECISION_LINE_LENGTH + 1)]
    assert "component.lines" in paths(contracts.validate_decision(decision))


def test_no_decision_key_could_carry_authority():
    """Scoring, unlocks and physics have no field in the wire shape at all."""
    keys = {k.lower() for k in contracts.DECISION_KEYS + contracts.COMPONENT_KEYS}
    for word in (
        "point",
        "score",
        "reward",
        "unlock",
        "xp",
        "level",
        "progress",
        "mastery",
        "gravity",
        "speed",
        "physics",
        "position",
        "quest",
    ):
        assert not any(word in key for key in keys), word


# --- the model's choice ------------------------------------------------------------------------

ELIGIBLE = {
    "a": {"componentId": "a", "spokenText": "Line A.", "safetyDisposition": "ALLOW"},
    "b": {"componentId": "b", "spokenText": "Line B.", "safetyDisposition": "ALLOW"},
}
DEFAULT = ELIGIBLE["a"]


def choose(raw):
    return contracts.validate_choice(raw, eligible=ELIGIBLE, default_turn=DEFAULT)


def test_a_valid_pick_returns_the_authored_turn_not_the_model_text():
    result = choose({"componentId": "b", "safetyDisposition": "ALLOW"})
    assert result.valid and result.turn == ELIGIBLE["b"]


@pytest.mark.parametrize(
    "raw",
    [
        None,
        [],
        {"componentId": "c", "safetyDisposition": "ALLOW"},
        {"componentId": "B", "safetyDisposition": "ALLOW"},
        {"componentId": "b ", "safetyDisposition": "ALLOW"},
        {"componentId": 1, "safetyDisposition": "ALLOW"},
        {"componentId": "b", "safetyDisposition": "MAYBE"},
        {"componentId": "b"},
        {"componentId": "b", "safetyDisposition": "ALLOW", "spokenText": "Hi!"},
        {"componentId": "b", "safetyDisposition": "ALLOW", "points": 10},
    ],
)
def test_anything_but_an_eligible_id_is_invalid(raw):
    assert not choose(raw).valid


@pytest.mark.parametrize("disposition", ["REDIRECT", "STOP"])
def test_redirect_and_stop_are_valid_and_carry_the_default(disposition):
    result = choose({"componentId": "", "safetyDisposition": disposition})
    assert result.valid
    assert result.turn == {**DEFAULT, "safetyDisposition": disposition}
