"""The Educational Mechanics Library (EML) registry: one read-only view over the existing graders.

NGE-00 (owner directive, 2026-12-16), behind `LAI_EML_ENABLED` (default off; nothing in the
product calls this module yet, so the release does not depend on it). ADR-082 (Accepted) makes
the `PuzzleRules` registry the library. This module adds the documented registration interface
and describes, beside it, the adventure step kinds that already grade counting, matching and
ordering in `apps.adventures.engine`. It adds no grader, model or content: each mechanic checks
an answer by calling the grader that already exists, on the server (the engine never grades).

Design notes (docs/eml/mechanic-library.md):

- A mechanic id is `<family>:<kind>`, for example `puzzle:SORT_ITEMS` or `step:matching`.
  The kind is never renamed, so stored content ids and revisions stay valid.
- `describe` is JSON-safe and never carries a grader, an answer or authored content.
- `check_answer` returns a typed `MechanicOutcome`. It is not an event: the outcome event shape
  waits for the NGE shared contract v0 and ADR-083 (Proposed), and this module emits nothing.
- Every mechanic declares the `PANEL` commit, the accessible route with equal credit (ADR-076).
  Jumping and other gameplay commits are optional extras, never the only route.
"""

from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from typing import Any

from django.conf import settings

from apps.adventures import engine as step_engine
from apps.users.models import AgeBand

from . import puzzles
from .models import PuzzleKind

#: The library's own version: a new mechanic or optional field is a minor bump.
LIBRARY_VERSION = "0.1.0"
FLAG = "LAI_EML_ENABLED"

FAMILY_PUZZLE = "puzzle"
FAMILY_STEP = "step"
FAMILIES = (FAMILY_PUZZLE, FAMILY_STEP)

#: Outcomes, the same words the step engine uses. A puzzle grader is boolean, so it gives only
#: `correct` or `incorrect`.
CORRECT, INCORRECT, PARTIAL, NOT_APPLICABLE = (
    step_engine.CORRECT,
    step_engine.INCORRECT,
    step_engine.PARTIAL,
    step_engine.NOT_APPLICABLE,
)
OUTCOMES = frozenset({CORRECT, INCORRECT, PARTIAL, NOT_APPLICABLE})

#: Gameplay commits that need a jump, all through the shared Game Engine controller (ADR-063;
#: `game/src/components/targetCommits.ts`, capability `gameplay.targets`): landing on a target,
#: bouncing on it, or bumping it from below. Owner decision, 2026-12-16 (PR #529): jumping is
#: optional, with a declared non-jump equivalent, and never blocks an educational objective.
JUMP_COMMITS = frozenset({"LAND", "BOUNCE", "BUMP"})
#: The non-jump equivalent every jump commit declares: the panel buttons, for equal credit.
NON_JUMP_EQUIVALENT = puzzles.PANEL

#: Learning families a mechanic serves (what the child practises), for selection by the
#: director and the adaptive engine. Deliberately small; grows with the library.
SKILL_FAMILIES = frozenset({"counting", "matching", "sorting", "ordering"})


class MechanicsDisabled(RuntimeError):
    """`LAI_EML_ENABLED` is off: the library is not part of the running product."""


class UnknownMechanic(LookupError):
    pass


class RegistrationError(ValueError):
    """A mechanic definition breaks a library rule (see `register`)."""


class InvalidAnswer(ValueError):
    """The submission does not fit the mechanic's shape: refused, never graded as wrong."""


@dataclass(frozen=True)
class MechanicOutcome:
    """The server's verdict on one answer. Carries no answer, config or child data."""

    mechanic_id: str
    outcome: str

    @property
    def solved(self) -> bool:
        return self.outcome == CORRECT


@dataclass(frozen=True)
class Mechanic:
    """One registered mechanic. `check` is the server-side grader; it is never exported."""

    family: str
    kind: str
    title: str
    skill_families: frozenset[str]
    check: Callable[[dict, object], str]
    descriptor: Callable[[], dict[str, Any]]
    #: Directive section 7 fields the existing descriptors do not hold (see `definition`).
    subject: str
    objective: str
    version: str = "1.0.0"
    commit_methods: frozenset[str] = field(default_factory=lambda: frozenset({puzzles.PANEL}))

    @property
    def mechanic_id(self) -> str:
        return f"{self.family}:{self.kind}"


_REGISTRY: dict[str, Mechanic] = {}


def enabled() -> bool:
    return bool(getattr(settings, FLAG, False))


def _require_enabled() -> None:
    if not enabled():
        raise MechanicsDisabled(f"{FLAG} is off.")


def register(mechanic: Mechanic) -> Mechanic:
    """Add a mechanic to the library. Refuses, with `RegistrationError`:

    - an unknown family, or a duplicate id (a kind is registered once and never replaced);
    - a puzzle kind with no `PuzzleRules` entry, or a step kind the step engine does not grade;
    - a mechanic without the `PANEL` commit (the accessible route, ADR-076);
    - a skill family outside `SKILL_FAMILIES`, or none.

    Registration happens at import time, in this module. A new mechanic is a new grader in its
    own module first (`puzzles.RULES` or the step engine) and then one `register` call here.
    """
    if mechanic.family not in FAMILIES:
        raise RegistrationError(f"Unknown family {mechanic.family!r}.")
    if mechanic.mechanic_id in _REGISTRY:
        raise RegistrationError(f"{mechanic.mechanic_id} is already registered.")
    if mechanic.family == FAMILY_PUZZLE and mechanic.kind not in puzzles.RULES:
        raise RegistrationError(f"{mechanic.kind} has no PuzzleRules entry.")
    if mechanic.family == FAMILY_STEP and mechanic.kind not in STEP_KINDS:
        raise RegistrationError(f"The step engine does not grade {mechanic.kind!r}.")
    if puzzles.PANEL not in mechanic.commit_methods:
        raise RegistrationError(f"{mechanic.mechanic_id} has no PANEL commit (ADR-076).")
    if not mechanic.skill_families or not mechanic.skill_families <= SKILL_FAMILIES:
        raise RegistrationError(f"{mechanic.mechanic_id} has unknown or no skill families.")
    if mechanic.subject not in puzzles.SUBJECTS or not mechanic.objective.strip():
        raise RegistrationError(f"{mechanic.mechanic_id} needs a known subject and an objective.")
    _REGISTRY[mechanic.mechanic_id] = mechanic
    return mechanic


def mechanic_ids() -> list[str]:
    _require_enabled()
    return sorted(_REGISTRY)


def get(mechanic_id: str) -> Mechanic:
    _require_enabled()
    try:
        return _REGISTRY[mechanic_id]
    except KeyError:
        raise UnknownMechanic(mechanic_id) from None


def describe(mechanic_id: str) -> dict[str, Any]:
    """The family's own descriptor, plus `definition`: the directive's standard definition."""
    mechanic = get(mechanic_id)
    descriptor = mechanic.descriptor()
    return {
        "mechanicId": mechanic.mechanic_id,
        "libraryVersion": LIBRARY_VERSION,
        "family": mechanic.family,
        "title": mechanic.title,
        "skillFamilies": sorted(mechanic.skill_families),
        **descriptor,
        "definition": _definition(mechanic, descriptor),
    }


#: The standard definition (directive section 7): the fifteen fields, in the directive's order.
DEFINITION_FIELDS = (
    "id",
    "version",
    "ageRanges",
    "subject",
    "objective",
    "requiredSkills",
    "difficultyLevels",
    "parameters",
    "requiredAssets",
    "requiredInteractions",
    "completionConditions",
    "scoringIntegration",
    "hintSupport",
    "accessibility",
    "outcomeReporting",
)

_FAMILY_DEFINITION: dict[str, dict[str, Any]] = {
    FAMILY_PUZZLE: {
        # One AreaPuzzle revision holds parameters per age band: the band sets the difficulty.
        "difficulty": "band parameters (AreaPuzzle revision body, one per age band)",
        "completion": "the server grader marks the submission correct (PuzzleAttempt solved)",
        "scoring": "PuzzleAttempt, then SkillEvidence when evidence is 'skill', then the "
        "scoring collector PUZZLE_SOLVED (apps.scoring.collectors)",
        "hints": "band 'hints' (0 to 4), shown on request and offered after hintAfterAttempts",
    },
    FAMILY_STEP: {
        "difficulty": "the adventure's age band (one authored adventure per band)",
        "completion": "the step is answered correct, or guided completion at the highest hint "
        "level (apps.adventures.engine.decide_submission)",
        "scoring": "AdventureAction, then the scoring collector ANSWER_CORRECT "
        "(apps.scoring.collectors)",
        "hints": "step 'hintPolicy', hint levels 0 to 5 (apps.adventures.engine)",
    },
}


def _interactions(descriptor: dict[str, Any]) -> dict[str, Any]:
    """Every route a child can use, so a non-jump route can be selected (owner, 2026-12-16)."""
    commits = descriptor["commitMethods"]
    routes = [
        {
            "commit": commit,
            "jump": commit in JUMP_COMMITS,
            "optional": commit in JUMP_COMMITS,
            "nonJumpEquivalent": NON_JUMP_EQUIVALENT if commit in JUMP_COMMITS else None,
            "equalCredit": True,
        }
        for commit in commits
    ]
    return {
        "routes": routes,
        "required": [r["commit"] for r in routes if not r["optional"]],
        "jumpSupported": any(r["jump"] for r in routes),
        # Gameplay runs in the shared Game Engine only; the library has no physics of its own.
        "engine": "game engine shared controller (ADR-063)",
        "engineCapabilities": descriptor.get("engineCapabilities", []),
    }


def _definition(mechanic: Mechanic, descriptor: dict[str, Any]) -> dict[str, Any]:
    family = _FAMILY_DEFINITION[mechanic.family]
    definition = {
        "id": mechanic.mechanic_id,
        "version": mechanic.version,
        "ageRanges": descriptor["ageBands"],
        "subject": mechanic.subject,
        "objective": mechanic.objective,
        "requiredSkills": sorted(mechanic.skill_families),
        "difficultyLevels": {"by": family["difficulty"], "levels": descriptor["ageBands"]},
        "parameters": {
            "submissionSchema": descriptor["submissionSchema"],
            "entitySlots": descriptor.get("entitySlots", []),
            "variants": descriptor.get("variants", False),
            # The declarative per-kind config schema is EML-03 (draft #343), not merged.
            "configSchema": None,
        },
        "requiredAssets": descriptor.get("assetSlots", {}),
        "requiredInteractions": _interactions(descriptor),
        "completionConditions": family["completion"],
        "scoringIntegration": family["scoring"],
        "hintSupport": family["hints"],
        "accessibility": {
            # Every mechanic can be finished with the large panel buttons, for equal credit; a
            # gameplay commit (jumping included) is an extra route, never the only one.
            "equalCreditRoute": puzzles.PANEL,
            "timeLimit": None,
            "motorSkillDecidesMastery": False,
        },
        "outcomeReporting": {
            "outcomes": descriptor.get("outcomes", [CORRECT, INCORRECT]),
            "carries": ["mechanicId", "outcome"],
            # The outcome event waits for the NGE shared contract v0 and ADR-083 (Proposed).
            "event": None,
        },
    }
    if tuple(definition) != DEFINITION_FIELDS:  # a library bug, caught by the tests
        raise RuntimeError("The mechanic definition does not match DEFINITION_FIELDS.")
    return definition


def describe_all(skill_family: str | None = None) -> list[dict[str, Any]]:
    return [
        describe(mid)
        for mid in mechanic_ids()
        if skill_family is None or skill_family in _REGISTRY[mid].skill_families
    ]


def check_answer(mechanic_id: str, config: dict, submission: object) -> MechanicOutcome:
    """Grade one answer on the server with the mechanic's existing grader. `config` is the
    authored, validated configuration (a puzzle band's parameters, or a step record)."""
    mechanic = get(mechanic_id)
    outcome = mechanic.check(config, submission)
    if outcome not in OUTCOMES:  # a grader contract break, never a child's mistake
        raise RuntimeError(f"{mechanic_id} returned {outcome!r}.")
    return MechanicOutcome(mechanic_id, outcome)


# --- puzzle family: `PuzzleRules` kinds -----------------------------------------------------------


def _puzzle_check(kind: str) -> Callable[[dict, object], str]:
    def check(params: dict, submission: object) -> str:
        try:
            return CORRECT if puzzles.grade(kind, params, submission) else INCORRECT
        except puzzles.InvalidSubmission as error:
            raise InvalidAnswer(str(error) or kind) from None

    return check


def _puzzle(kind: str, title: str, skills: Iterable[str], subject: str, objective: str) -> Mechanic:
    """A `PuzzleRules` kind; its descriptor is EML-02's, unchanged."""
    return Mechanic(
        FAMILY_PUZZLE,
        str(kind),
        title,
        frozenset(skills),
        _puzzle_check(kind),
        lambda: puzzles.describe(kind),
        subject,
        objective,
        commit_methods=frozenset(puzzles.RULES[kind].commit_methods),
    )


# --- step family: `apps.adventures.engine` presentation kinds ------------------------------------

#: Step presentation kinds the engine grades, with the answer shape `is_step_answer` accepts and
#: the step fields that hold the answer (withheld from any client view of the step).
STEP_KINDS: dict[str, dict[str, Any]] = {
    "number-input": {
        "submissionSchema": {
            "type": "object",
            "properties": {"kind": {"const": "number-input"}, "value": {"type": "number"}},
            "required": ["kind", "value"],
        },
        "secretFields": ["presentation.correctValue"],
        "outcomes": [CORRECT, INCORRECT],
    },
    "ordering": {
        "submissionSchema": {
            "type": "object",
            "properties": {"kind": {"const": "ordering"}, "order": {"type": "array"}},
            "required": ["kind", "order"],
        },
        "secretFields": ["presentation.correctOrder"],
        "outcomes": [CORRECT, INCORRECT],
    },
    "matching": {
        "submissionSchema": {
            "type": "object",
            "properties": {"kind": {"const": "matching"}, "pairs": {"type": "array"}},
            "required": ["kind", "pairs"],
        },
        "secretFields": ["presentation.pairs"],
        "outcomes": [CORRECT, PARTIAL, INCORRECT],
    },
}


def _step_check(kind: str) -> Callable[[dict, object], str]:
    def check(step: dict, submission: object) -> str:
        presentation = step.get("presentation") if isinstance(step, dict) else None
        if not isinstance(presentation, dict) or presentation.get("kind") != kind:
            raise InvalidAnswer(f"The step is not a {kind} step.")
        if not step_engine.is_step_answer(submission) or submission.get("kind") != kind:
            raise InvalidAnswer(f"The answer is not a {kind} answer.")
        try:
            return step_engine.validate_step_answer(step, submission)
        except (step_engine.EngineError, KeyError, TypeError) as error:
            raise InvalidAnswer(f"The {kind} answer cannot be checked.") from error

    return check


def _step_descriptor(kind: str) -> dict[str, Any]:
    spec = STEP_KINDS[kind]
    return {
        "kind": kind,
        "submissionSchema": dict(spec["submissionSchema"]),
        "grading": "server",
        "outcomes": list(spec["outcomes"]),
        "hints": "step.hintPolicy",
        "commitMethods": [puzzles.PANEL],
        "secretFields": list(spec["secretFields"]),
        "ageBands": sorted(AgeBand.values),
    }


def _step(kind: str, title: str, skills: Iterable[str], subject: str, objective: str) -> Mechanic:
    return Mechanic(
        FAMILY_STEP,
        kind,
        title,
        frozenset(skills),
        _step_check(kind),
        lambda: _step_descriptor(kind),
        subject,
        objective,
    )


# --- the initial library (small on purpose: mechanics that already ship) --------------------------

for _mechanic in (
    _step(
        "number-input",
        "Count and enter a number",
        {"counting"},
        "MATHEMATICS",
        "Count a set of objects and give how many there are.",
    ),
    _step(
        "matching",
        "Match each pair",
        {"matching"},
        "LOGIC",
        "Pair each thing with the one that belongs with it.",
    ),
    _step(
        "ordering",
        "Put things in order",
        {"ordering"},
        "LOGIC",
        "Arrange things in the right sequence.",
    ),
    _puzzle(
        PuzzleKind.ORDER_SEQUENCE,
        "Put in order (puzzle)",
        {"ordering"},
        "LOGIC",
        "Arrange things in the right sequence.",
    ),
    _puzzle(
        PuzzleKind.SORT_ITEMS,
        "Sort items into groups",
        {"sorting"},
        "LOGIC",
        "Classify objects by a shared property and place each in its group.",
    ),
):
    register(_mechanic)
