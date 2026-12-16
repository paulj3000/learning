"""EML registry (NGE-00, `apps.regions.mechanics`): flag, registration rules, read-only
descriptors and server-side answer checking through the existing graders. No database."""

import json
from pathlib import Path

import pytest

from apps.adventures import engine as step_engine
from apps.regions import mechanics, puzzles
from apps.regions.models import PuzzleKind
from apps.regions.tests.test_interactive_puzzle_kinds import RIGHT_SORT, SORT, WRONG_SORT

GOLDEN = Path(__file__).resolve().parents[4] / "tests" / "golden" / "adventure-engine.json"
INITIAL = {
    "puzzle:ORDER_SEQUENCE",
    "puzzle:SORT_ITEMS",
    "step:matching",
    "step:number-input",
    "step:ordering",
}


@pytest.fixture
def on(settings):
    settings.LAI_EML_ENABLED = True


def step(kind, **presentation):
    return {"id": "s", "presentation": {"kind": kind, "prompt": "?", **presentation}}


COUNT = step("number-input", correctValue=4)
ORDER = step("ordering", items=[], correctOrder=["a", "b", "c"])
MATCH = step("matching", pairs=[{"leftId": "a", "rightId": "1"}, {"leftId": "b", "rightId": "2"}])


# --- the flag ---------------------------------------------------------------------------------


def test_the_library_is_off_by_default(settings):
    assert not hasattr(settings, "LAI_EML_ENABLED") or settings.LAI_EML_ENABLED is False
    assert mechanics.enabled() is False


@pytest.mark.parametrize(
    "call",
    [
        lambda: mechanics.mechanic_ids(),
        lambda: mechanics.describe("step:matching"),
        lambda: mechanics.describe_all(),
        lambda: mechanics.check_answer("step:number-input", COUNT, {"kind": "number-input"}),
    ],
)
def test_every_entry_point_refuses_while_the_flag_is_off(settings, call):
    settings.LAI_EML_ENABLED = False
    with pytest.raises(mechanics.MechanicsDisabled):
        call()


# --- the registry -----------------------------------------------------------------------------


def test_the_initial_library_is_the_small_set_that_already_ships(on):
    assert set(mechanics.mechanic_ids()) == INITIAL


def test_every_mechanic_keeps_the_accessible_panel_route(on):
    for mid in mechanics.mechanic_ids():
        assert puzzles.PANEL in mechanics.describe(mid)["commitMethods"], mid


def test_filter_by_skill_family(on):
    ids = {d["mechanicId"] for d in mechanics.describe_all("ordering")}
    assert ids == {"step:ordering", "puzzle:ORDER_SEQUENCE"}
    assert {d["mechanicId"] for d in mechanics.describe_all("counting")} == {"step:number-input"}


def test_unknown_mechanic(on):
    with pytest.raises(mechanics.UnknownMechanic):
        mechanics.describe("puzzle:NOT_A_KIND")


#: A kind with a grader that the initial library does not register.
FREE = {"family": mechanics.FAMILY_PUZZLE, "kind": "CHOOSE_ANSWER"}


def _mechanic(**changes):
    base = {
        "family": mechanics.FAMILY_STEP,
        "kind": "matching",
        "title": "t",
        "skill_families": frozenset({"matching"}),
        "check": lambda config, submission: mechanics.CORRECT,
        "descriptor": dict,
        "subject": "LOGIC",
        "objective": "o",
    }
    return mechanics.Mechanic(**{**base, **changes})


@pytest.mark.parametrize(
    ("changes", "message"),
    [
        ({}, "already registered"),
        ({"family": "racing"}, "Unknown family"),
        ({"family": mechanics.FAMILY_PUZZLE, "kind": "BALANCE_SCALE"}, "no PuzzleRules"),
        ({"kind": "short-essay"}, "does not grade"),
        ({**FREE, "commit_methods": frozenset({"LAND"})}, "no PANEL"),
        ({**FREE, "skill_families": frozenset()}, "skill families"),
        ({**FREE, "skill_families": frozenset({"racing"})}, "skill families"),
        ({**FREE, "subject": "COOKING"}, "known subject"),
        ({**FREE, "objective": " "}, "objective"),
    ],
)
def test_registration_rules(on, changes, message):
    before = set(mechanics.mechanic_ids())
    with pytest.raises(mechanics.RegistrationError, match=message):
        mechanics.register(_mechanic(**changes))
    assert set(mechanics.mechanic_ids()) == before


# --- descriptors: read-only, never an answer ----------------------------------------------------


def test_a_puzzle_descriptor_is_the_eml02_descriptor_unchanged(on):
    described = mechanics.describe("puzzle:SORT_ITEMS")
    eml02 = puzzles.describe(PuzzleKind.SORT_ITEMS)
    assert {k: described[k] for k in eml02} == eml02
    assert described["family"] == "puzzle" and described["skillFamilies"] == ["sorting"]


@pytest.mark.parametrize("mid", sorted(INITIAL))
def test_a_descriptor_is_json_and_carries_no_grader_or_answer(on, mid):
    described = mechanics.describe(mid)
    text = json.dumps(described)  # JSON-safe: no callables
    for secret in ("correctValue", "correctOrder", '"answer"', "rightId"):
        assert secret not in text.replace("presentation.correctValue", "").replace(
            "presentation.correctOrder", ""
        ), (mid, secret)
    assert described["grading"] == "server"


def test_step_descriptors_name_the_fields_a_client_must_not_see(on):
    assert mechanics.describe("step:number-input")["secretFields"] == ["presentation.correctValue"]
    assert mechanics.describe("step:ordering")["secretFields"] == ["presentation.correctOrder"]
    assert mechanics.describe("step:matching")["secretFields"] == ["presentation.pairs"]


# --- the standard definition (directive section 7) ------------------------------------------------


@pytest.mark.parametrize("mid", sorted(INITIAL))
def test_every_mechanic_has_the_fifteen_definition_fields(on, mid):
    definition = mechanics.describe(mid)["definition"]
    assert tuple(definition) == mechanics.DEFINITION_FIELDS
    assert len(mechanics.DEFINITION_FIELDS) == 15
    assert definition["id"] == mid
    assert definition["ageRanges"] == ["EXPLORER", "PATHFINDER", "SPROUT"]
    assert definition["subject"] in puzzles.SUBJECTS and definition["objective"]
    assert definition["requiredSkills"]
    assert definition["completionConditions"] and definition["scoringIntegration"]
    assert definition["hintSupport"]


@pytest.mark.parametrize("mid", sorted(INITIAL))
def test_the_definition_keeps_the_accessible_route_and_no_time_limit(on, mid):
    definition = mechanics.describe(mid)["definition"]
    assert definition["accessibility"] == {
        "equalCreditRoute": puzzles.PANEL,
        "timeLimit": None,
        "motorSkillDecidesMastery": False,
    }
    interactions = definition["requiredInteractions"]
    assert interactions["required"] == [puzzles.PANEL]
    for route in interactions["routes"]:
        assert route["equalCredit"] is True
        if route["jump"]:
            assert route["optional"] is True
            assert route["nonJumpEquivalent"] == puzzles.PANEL


def test_jump_routes_are_declared_optional_with_a_non_jump_equivalent(on):
    """Owner decision 2026-12-16 (PR #529): jump-based challenges and non-jump alternatives."""
    ordering = mechanics.describe("puzzle:ORDER_SEQUENCE")["definition"]["requiredInteractions"]
    assert ordering["jumpSupported"] is True
    jumps = {r["commit"] for r in ordering["routes"] if r["jump"]}
    assert jumps == {"LAND", "BOUNCE", "BUMP"} == set(mechanics.JUMP_COMMITS)
    assert "gameplay.targets" in ordering["engineCapabilities"]
    counting = mechanics.describe("step:number-input")["definition"]["requiredInteractions"]
    assert counting["jumpSupported"] is False
    assert [r["commit"] for r in counting["routes"]] == [puzzles.PANEL]


def test_outcome_reporting_names_only_what_an_outcome_carries(on):
    reporting = mechanics.describe("step:matching")["definition"]["outcomeReporting"]
    assert reporting == {
        "outcomes": ["correct", "partial", "incorrect"],
        "carries": ["mechanicId", "outcome"],
        "event": None,
    }
    sort = mechanics.describe("puzzle:SORT_ITEMS")["definition"]
    assert sort["outcomeReporting"]["outcomes"] == ["correct", "incorrect"]
    assert (
        sort["parameters"]["entitySlots"] == puzzles.describe(PuzzleKind.SORT_ITEMS)["entitySlots"]
    )


# --- answer checking: the existing graders, on the server ---------------------------------------


def test_counting(on):
    check = mechanics.check_answer
    assert check("step:number-input", COUNT, {"kind": "number-input", "value": 4}).solved
    wrong = check("step:number-input", COUNT, {"kind": "number-input", "value": 5})
    assert wrong.outcome == mechanics.INCORRECT and not wrong.solved


def test_matching_can_be_partly_right(on):
    pairs = [{"leftId": "a", "rightId": "1"}, {"leftId": "b", "rightId": "1"}]
    outcome = mechanics.check_answer("step:matching", MATCH, {"kind": "matching", "pairs": pairs})
    assert outcome.outcome == mechanics.PARTIAL


def test_ordering(on):
    right = {"kind": "ordering", "order": ["a", "b", "c"]}
    assert mechanics.check_answer("step:ordering", ORDER, right).solved
    wrong = {"kind": "ordering", "order": ["b", "a", "c"]}
    assert mechanics.check_answer("step:ordering", ORDER, wrong).outcome == mechanics.INCORRECT


def test_sorting_uses_the_puzzle_grader(on):
    check = mechanics.check_answer
    assert check("puzzle:SORT_ITEMS", SORT, RIGHT_SORT).solved
    assert check("puzzle:SORT_ITEMS", SORT, WRONG_SORT).outcome == mechanics.INCORRECT


@pytest.mark.parametrize(
    ("mid", "config", "submission"),
    [
        ("puzzle:SORT_ITEMS", SORT, {"variantId": "v1", "placements": {"crab": "bucket"}}),
        ("puzzle:SORT_ITEMS", SORT, {"variantId": "v1", "placements": ["conch"]}),
        ("step:number-input", COUNT, {"kind": "number-input", "value": "4"}),
        ("step:number-input", COUNT, {**FREE, "optionId": "x"}),
        ("step:number-input", ORDER, {"kind": "number-input", "value": 4}),
        ("step:matching", MATCH, {"kind": "matching", "pairs": [None]}),
        ("step:ordering", ORDER, "not an answer"),
    ],
)
def test_a_malformed_answer_is_refused_not_marked_wrong(on, mid, config, submission):
    with pytest.raises(mechanics.InvalidAnswer):
        mechanics.check_answer(mid, config, submission)


def test_an_outcome_carries_no_answer_or_config(on):
    outcome = mechanics.check_answer(
        "step:number-input", COUNT, {"kind": "number-input", "value": 4}
    )
    assert vars(outcome) == {"mechanic_id": "step:number-input", "outcome": "correct"}


def _golden_cases():
    suite = json.loads(GOLDEN.read_text())
    for case in suite["functions"]["validateStepAnswer"]["cases"]:
        kind = case["input"]["step"]["presentation"]["kind"]
        if f"step:{kind}" in INITIAL:
            yield pytest.param(kind, case, id=case["name"])


@pytest.mark.parametrize(("kind", "case"), list(_golden_cases()))
def test_step_mechanics_agree_with_the_engine_golden_vectors(on, kind, case):
    """The library adds no grading of its own: where the engine accepts the answer shape, the
    outcome is the TypeScript engine's recorded result; anything else is refused."""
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
