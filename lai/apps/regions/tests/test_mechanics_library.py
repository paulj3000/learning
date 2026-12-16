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
    """Every graded kind is in the library already, so a bare registry stands in for a new one."""
    registry = mechanics.Registry()
    added = registry.register(valid(), mechanics.puzzle_grader(PuzzleKind.CHOOSE_ANSWER))
    assert registry.definition("puzzle:CHOOSE_ANSWER") is added


def test_a_kind_without_skill_evidence_may_have_no_skill_codes(on):
    no_evidence = mechanics.puzzle_definition(PuzzleKind.COLLECT_OBJECT, "LOGIC", "Find it.", ())
    mechanics.Registry().register(no_evidence, always_correct)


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
        ({"skill_codes": ()}, "one or more codes"),
        ({"skill_codes": ("Counts well",)}, "skillCodes"),
        ({"outcomes": ("won",)}, "outcomes"),
        ({"hints": ""}, "hints"),
    ],
)
def test_an_invalid_definition_is_refused(on, changes, message):
    registry = mechanics.Registry()
    with pytest.raises(mechanics.RegistrationError, match=message):
        registry.register(valid(**changes), always_correct)
    assert registry.registry() == []


def test_a_duplicate_id_is_refused(on):
    with pytest.raises(mechanics.RegistrationError, match="already registered"):
        FakeRegistry().register(
            mechanics.step_definition("matching", "LOGIC", "o", ["classification"]),
            mechanics.step_grader("matching"),
        )


def test_a_grader_must_be_callable(on):
    with pytest.raises(mechanics.RegistrationError, match="not callable"):
        mechanics.Registry().register(valid(), "grade")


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
        mechanics.Registry().register(valid(required_interactions=interactions), always_correct)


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


# --- every graded kind is registered (contract v0 section 5.3) --------------------------------


def test_every_kind_the_server_grades_is_registered(on):
    ids = {d.mechanic_id for d in mechanics.registry()}
    assert {f"puzzle:{kind}" for kind in puzzles.RULES} <= ids
    graded_steps = {"number-input", "choice", "ordering", "matching", "short-response"}
    assert {f"step:{kind}" for kind in graded_steps | {"creative-choice"}} <= ids
    served = {str(op) for op in challenges.Operation}
    assert {f"challenge:{op}" for op in served} <= ids


def test_kinds_with_no_skill_evidence_carry_no_skill_codes(on):
    for kind in puzzles.RULES:
        evidence = puzzles.describe(kind)["evidence"]
        codes = mechanics.definition(f"puzzle:{kind}").skill_codes
        if evidence != "skill":
            assert codes == (), kind


def _puzzle_parity_cases():
    from apps.regions.tests import test_interactive_puzzle_kinds as interactive
    from apps.regions.tests import test_puzzle_kinds as quiz
    from apps.regions.tests import test_puzzles as base

    malformed = {"unexpected": True}
    yield (
        PuzzleKind.OBSERVE_FEATURES,
        base.OBSERVE,
        [
            {"observed": ["crater", "vent"]},
            {"observed": ["crater"]},
            malformed,
        ],
    )
    yield (
        PuzzleKind.PLACE_PLATFORMS,
        base.PLATFORMS,
        [
            {"placements": {"gap-a": "middle", "gap-b": "big"}},
            {"placements": {"gap-a": "big", "gap-b": "middle"}},
            malformed,
        ],
    )
    yield (
        PuzzleKind.VALVE_SEQUENCE,
        base.VALVES,
        [
            {"sequence": ["red", "blue", "green"]},
            {"sequence": ["blue", "red", "green"]},
            malformed,
        ],
    )
    yield PuzzleKind.COLLECT_OBJECT, {"discoveryMessage": "Found it."}, [{}, malformed]
    yield PuzzleKind.RETURN_TO_NPC, {"npcEntityId": "npc-pip"}, [{}, malformed]
    yield PuzzleKind.CHOOSE_ANSWER, quiz.CHOOSE, [quiz.RIGHT_CHOOSE, quiz.WRONG_CHOOSE, malformed]
    yield PuzzleKind.ORDER_SEQUENCE, quiz.ORDER, [quiz.RIGHT_ORDER, quiz.WRONG_ORDER, malformed]
    yield (
        PuzzleKind.NAVIGATE_ROUTE,
        interactive.ROUTE,
        [
            interactive.RIGHT_ROUTE,
            interactive.WRONG_ROUTE,
            malformed,
        ],
    )
    yield (
        PuzzleKind.SORT_ITEMS,
        interactive.SORT,
        [
            interactive.RIGHT_SORT,
            interactive.WRONG_SORT,
            malformed,
        ],
    )
    yield (
        PuzzleKind.SHARE_ITEMS,
        interactive.SHARE,
        [
            interactive.RIGHT_SHARE,
            interactive.WRONG_SHARE,
            malformed,
        ],
    )


def test_the_parity_cases_cover_every_puzzle_kind():
    assert {kind for kind, _params, _subs in _puzzle_parity_cases()} == set(puzzles.RULES)


@pytest.mark.parametrize(
    ("kind", "params", "submissions"),
    list(_puzzle_parity_cases()),
    ids=lambda value: str(value) if isinstance(value, str) else "",
)
def test_puzzle_mechanics_agree_with_the_puzzle_grader(on, kind, params, submissions):
    verdicts = set()
    for submission in submissions:
        try:
            expected = mechanics.CORRECT if puzzles.grade(kind, params, submission) else "incorrect"
        except puzzles.InvalidSubmission:
            with pytest.raises(mechanics.InvalidAnswer):
                mechanics.check_answer(f"puzzle:{kind}", params, submission)
            verdicts.add("refused")
            continue
        assert mechanics.check_answer(f"puzzle:{kind}", params, submission).outcome == expected
        verdicts.add(expected)
    assert mechanics.CORRECT in verdicts  # each fixture reaches a real verdict


CHOICE_STEP = {"kind": "choice", "correctOptionId": "b"}
SHORT_STEP = {"kind": "short-response", "acceptedOptionIds": ["x", "y"]}
CREATIVE_STEP = {"kind": "creative-choice", "options": []}


@pytest.mark.parametrize(
    ("presentation", "option", "expected"),
    [
        (CHOICE_STEP, "b", "correct"),
        (CHOICE_STEP, "a", "incorrect"),
        (SHORT_STEP, "y", "correct"),
        (SHORT_STEP, "z", "incorrect"),
        (CREATIVE_STEP, "dragon", "not_applicable"),
    ],
)
def test_option_step_kinds(on, presentation, option, expected):
    kind = presentation["kind"]
    step_record = {"id": "s", "presentation": presentation}
    answer = {"kind": kind, "optionId": option}
    outcome = mechanics.check_answer(f"step:{kind}", step_record, answer)
    assert outcome.outcome == expected
    assert outcome.outcome == step_engine.validate_step_answer(step_record, answer)


def test_every_published_skill_code_is_a_catalog_learning_objective(on):
    """Codes are `LearningObjective` codes, the value SkillProgress stores; ALE reports an unknown
    code as MECHANICS_UNRESOLVED."""
    catalog = json.loads((REPO / "content" / "exported" / "adventures.json").read_text())
    known = {objective["code"] for objective in catalog["learningObjectives"]}
    for d in mechanics.registry():
        assert set(d.skill_codes) <= known, (d.mechanic_id, set(d.skill_codes) - known)


def test_only_kinds_without_evidence_have_no_skill_codes(on):
    empty = {d.mechanic_id for d in mechanics.registry() if not d.skill_codes}
    assert empty == {
        "puzzle:COLLECT_OBJECT",
        "puzzle:OBSERVE_FEATURES",
        "puzzle:RETURN_TO_NPC",
    }


def test_a_question_studio_multiplication_is_graded_by_the_chest_grader(on):
    """MULTIPLY reaches a child only through a published Question Studio revision, which becomes
    the same `MathChallenge`; the mechanic agrees with `grade_answer` on it."""
    challenge = challenges.MathChallenge(
        "multiplication-facts",
        challenges.Operation.MULTIPLY,
        (3, 4),
        12,
        challenges.ResponseMode.CHOICE,
        (8, 12, 16),
    )
    config = mechanics.challenge_config(challenge)
    for answer in (8, 12, 16):
        expected = str(challenges.grade_answer(challenge, answer))
        assert mechanics.check_answer("challenge:MULTIPLY", config, answer).outcome == expected
    with pytest.raises(mechanics.InvalidAnswer):
        mechanics.check_answer("challenge:MULTIPLY", config, 13)  # not an offered choice
