"""EML registry (`apps.regions.mechanics`): the flag, the registration rules, the §7 definition,
jumping, and parity with the three graders it wraps. The shared vectors are in
`test_mechanics_contract.py`. No database."""

import dataclasses
import json
from pathlib import Path

import pytest

from apps.adventures import engine as step_engine
from apps.education import challenges
from apps.regions import mechanics, puzzles
from apps.regions.mechanics_testing import FakeRegistry
from apps.regions.models import PuzzleKind

REPO = Path(__file__).resolve().parents[4]
GOLDEN = REPO / "tests" / "golden" / "adventure-engine.json"
STEP_IDS = {"step:number-input", "step:matching", "step:ordering"}


@pytest.fixture
def on(settings):
    settings.LAI_EML_ENABLED = True


def valid(**changes):
    base = mechanics.puzzle_definition(
        PuzzleKind.CHOOSE_ANSWER, "LOGIC", "Choose the answer.", ["observation"]
    )
    return dataclasses.replace(base, **changes)


def always_correct(config, submission):
    return mechanics.CORRECT


# --- the flag ---------------------------------------------------------------------------------


def test_the_library_is_off_by_default(settings):
    assert getattr(settings, "LAI_EML_ENABLED", False) is False
    assert mechanics.enabled() is False


@pytest.mark.parametrize(
    "call",
    [
        mechanics.registry,
        lambda: mechanics.definition("step:matching"),
        lambda: mechanics.check_answer("step:number-input", {}, {}),
    ],
)
def test_every_read_refuses_while_the_flag_is_off(settings, call):
    settings.LAI_EML_ENABLED = False
    with pytest.raises(mechanics.MechanicsDisabled):
        call()


# --- registration (§7 registration interface) ---------------------------------------------------


def test_a_valid_new_mechanic_registers_without_touching_other_code(on):
    fake = FakeRegistry()
    added = fake.register(valid(), mechanics.puzzle_grader(PuzzleKind.CHOOSE_ANSWER))
    assert fake.definition("puzzle:CHOOSE_ANSWER") is added


@pytest.mark.parametrize(
    ("changes", "message"),
    [
        ({"mechanic_id": "racing:CAR"}, "known family"),
        ({"mechanic_id": "CHOOSE_ANSWER"}, "known family"),
        ({"mechanic_id": "puzzle:BALANCE_SCALE"}, "no PuzzleRules"),
        ({"mechanic_id": "step:short-essay"}, "does not grade"),
        ({"mechanic_id": "challenge:DIVIDE"}, "challenge operation"),
        ({"mechanic_version": "1.0"}, "MAJOR.MINOR.PATCH"),
        ({"age_bands": ()}, "ageBands"),
        ({"age_bands": ("TEEN",)}, "ageBands"),
        ({"subject": "COOKING"}, "subject"),
        ({"objective": " "}, "objective"),
        ({"skill_codes": ()}, "skillCodes"),
        ({"skill_codes": ("Counts well",)}, "skillCodes"),
        ({"outcomes": ("won",)}, "outcomes"),
        ({"hints": ""}, "hints"),
    ],
)
def test_an_invalid_definition_is_refused(on, changes, message):
    fake = FakeRegistry()
    before = [d.mechanic_id for d in fake.registry()]
    with pytest.raises(mechanics.RegistrationError, match=message):
        fake.register(valid(**changes), always_correct)
    assert [d.mechanic_id for d in fake.registry()] == before


def test_a_duplicate_id_is_refused(on):
    with pytest.raises(mechanics.RegistrationError, match="already registered"):
        FakeRegistry().register(
            mechanics.step_definition("matching", "LOGIC", "o", ["classification"]),
            mechanics.step_grader("matching"),
        )


def test_a_grader_must_be_callable(on):
    with pytest.raises(mechanics.RegistrationError, match="not callable"):
        FakeRegistry().register(valid(), "grade")


# --- jumping (owner decision 2026-12-16, PR #529) ---------------------------------------------


def test_every_mechanic_keeps_the_non_jump_panel_route(on):
    for d in mechanics.registry():
        interactions = d.as_dict()["requiredInteractions"]
        assert interactions["required"] == [mechanics.PANEL], d.mechanic_id
        for route in interactions["routes"]:
            assert route["equalCredit"] is True
            if route["jump"]:
                assert route["optional"] and route["nonJumpEquivalent"] == mechanics.PANEL


PANEL_ROUTE = mechanics.Interaction(mechanics.PANEL)


@pytest.mark.parametrize(
    "interactions",
    [
        (mechanics.Interaction("LAND", True, mechanics.PANEL),),  # no PANEL route at all
        (mechanics.Interaction(mechanics.PANEL, True, mechanics.PANEL),),  # PANEL as a jump
        (PANEL_ROUTE, mechanics.Interaction("LAND", True, None)),
        (PANEL_ROUTE, mechanics.Interaction("LAND", True, "BOUNCE")),
        (PANEL_ROUTE, mechanics.Interaction("LAND", True, "WALK")),
    ],
)
def test_a_jump_route_needs_a_declared_non_jump_equivalent(on, interactions):
    with pytest.raises(mechanics.RegistrationError, match="PANEL|non-jump"):
        FakeRegistry().register(valid(required_interactions=interactions), always_correct)


def test_jump_commits_are_the_shared_controller_target_commits():
    """`TargetCommitVia` in the shared controller's target commits is the jump commit set."""
    source = (REPO / "game" / "src" / "components" / "targetCommits.ts").read_text()
    assert "export type TargetCommitVia = 'LAND' | 'BOUNCE' | 'BUMP';" in source
    assert mechanics.JUMP_COMMITS == {"LAND", "BOUNCE", "BUMP"}


# --- definitions carry no answer ----------------------------------------------------------------


@pytest.mark.parametrize(
    ("mid", "secrets"),
    [
        ("step:number-input", ["presentation.correctValue"]),
        ("step:ordering", ["presentation.correctOrder"]),
        ("step:matching", ["presentation.pairs"]),
        ("challenge:ADD", ["answer"]),
    ],
)
def test_a_definition_names_its_answer_fields(on, mid, secrets):
    assert mechanics.definition(mid).as_dict()["configSchema"]["secretFields"] == secrets


def test_a_puzzle_definition_keeps_the_eml02_descriptor(on):
    eml02 = puzzles.describe(PuzzleKind.SORT_ITEMS)
    schema = mechanics.definition("puzzle:SORT_ITEMS").as_dict()["configSchema"]
    for key in ("descriptorVersion", "submissionSchema", "entitySlots", "variants"):
        assert schema[key] == eml02[key]


# --- parity with the wrapped graders: no grading of its own -----------------------------------


def _golden_step_cases():
    suite = json.loads(GOLDEN.read_text())
    for case in suite["functions"]["validateStepAnswer"]["cases"]:
        kind = case["input"]["step"]["presentation"]["kind"]
        if f"step:{kind}" in STEP_IDS:
            yield pytest.param(kind, case, id=case["name"])


@pytest.mark.parametrize(("kind", "case"), list(_golden_step_cases()))
def test_step_mechanics_agree_with_the_engine_golden_vectors(on, kind, case):
    step_record, answer = case["input"]["step"], case["input"]["answer"]
    accepted = (
        step_engine.is_step_answer(answer)
        and answer.get("kind") == kind
        and isinstance(case.get("expected"), str)
    )
    if accepted:
        outcome = mechanics.check_answer(f"step:{kind}", step_record, answer)
        assert outcome.outcome == case["expected"]
    else:
        with pytest.raises(mechanics.InvalidAnswer):
            mechanics.check_answer(f"step:{kind}", step_record, answer)


@pytest.mark.parametrize(
    ("skill", "band", "mode"),
    [
        ("counting-sets", "SPROUT", "CHOICE"),
        ("counting-sets", "PATHFINDER", "NUMBER_INPUT"),
        ("addition-within-ten", "PATHFINDER", "CHOICE"),
        ("subtraction-within-ten", "EXPLORER", "NUMBER_INPUT"),
    ],
)
def test_challenge_mechanics_agree_with_grade_answer(on, skill, band, mode):
    """Challenges from the real generator: every answer 0 to 11 gets the grader's own verdict."""
    rule = challenges.SKILL_RULES[skill]
    mid = f"challenge:{rule.operation}"
    params = challenges.ChallengeParameters(
        skill, 1, 5, challenges.ResponseMode(mode), 3 if mode == "CHOICE" else 0
    )
    for seed in range(20):
        challenge = challenges.generate_challenge(params, band, seed)
        config = mechanics.challenge_config(challenge)
        for answer in [*range(12), True, "3"]:
            try:
                expected = str(challenges.grade_answer(challenge, answer))
            except challenges.InvalidAnswer:
                with pytest.raises(mechanics.InvalidAnswer):
                    mechanics.check_answer(mid, config, answer)
                continue
            assert mechanics.check_answer(mid, config, answer).outcome == expected


@pytest.mark.parametrize(
    "config",
    [
        "not a config",
        {"operation": "COUNT"},
        {
            "operation": "COUNT",
            "skillId": "x",
            "operands": [1],
            "answer": 1,
            "responseMode": "VOICE",
        },
    ],
)
def test_a_broken_challenge_config_is_refused(on, config):
    with pytest.raises(mechanics.InvalidAnswer):
        mechanics.check_answer("challenge:COUNT", config, 1)


def test_an_outcome_carries_no_answer_or_config(on):
    count = {"id": "s", "presentation": {"kind": "number-input", "correctValue": 4}}
    answer = {"kind": "number-input", "value": 4}
    outcome = mechanics.check_answer("step:number-input", count, answer)
    assert dataclasses.asdict(outcome) == {"mechanic_id": "step:number-input", "outcome": "correct"}
