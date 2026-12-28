"""The Educational Mechanics Library (EML), contract `eml.v0`: one registry over existing graders.

NGE-00 (owner directive, 2026-12-16, section 7); contract v0 section 5.3
(`docs/engineering/integration/next-generation-engines.md`, LAI-14); ADR-088 (Proposed)
extends ADR-082 (Accepted). Behind `LAI_EML_ENABLED`, off by default:
nothing in the product calls this module yet, so the release does not depend on it.

It adds no grader, model or content. Three existing server graders become registered mechanics:

| Family | Kinds | Grader |
|---|---|---|
| `puzzle` | `PuzzleKind` (`puzzles.RULES`) | `puzzles.grade` |
| `step` | adventure step presentation kinds | `adventures.engine.validate_step_answer` |
| `challenge` | chest math operations | `education.challenges.grade_answer` |

The v0 functions are `registry`, `definition`, `register(definition, grader)` and `check_answer`;
`outcome_record` builds the `lai.mechanic-outcome` v0 server record. `Registry` holds the state, so
`mechanics_testing.FakeRegistry` is the same code without the flag or the global instance, and
cannot drift from it. Docs: `docs/eml/mechanic-library.md`.
"""

import datetime
import logging
import re
from collections import OrderedDict
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from typing import Any

from django.conf import settings
from django.db import transaction

from apps.adventures import engine as step_engine
from apps.core import content_schema
from apps.education import challenges
from apps.users.models import AgeBand

from . import puzzles
from .models import PuzzleKind

CONTRACT = "eml.v0"
FLAG = "LAI_EML_ENABLED"
OUTCOME_CONTRACT, OUTCOME_VERSION = "lai.mechanic-outcome", 0

FAMILY_PUZZLE, FAMILY_STEP, FAMILY_CHALLENGE = "puzzle", "step", "challenge"
FAMILIES = (FAMILY_PUZZLE, FAMILY_STEP, FAMILY_CHALLENGE)

CORRECT, INCORRECT, PARTIAL, NOT_APPLICABLE = (
    step_engine.CORRECT,
    step_engine.INCORRECT,
    step_engine.PARTIAL,
    step_engine.NOT_APPLICABLE,
)
OUTCOMES = frozenset({CORRECT, INCORRECT, PARTIAL, NOT_APPLICABLE})

#: The panel buttons: the route every mechanic has, for equal credit (ADR-076).
PANEL = puzzles.PANEL
#: Gameplay commits that need a jump, all from the shared Game Engine controller (ADR-063;
#: `game/src/components/targetCommits.ts`, capability `gameplay.targets`). Owner decision,
#: 2026-12-16 (PR #529): jumping is optional, with a declared non-jump equivalent, and never
#: blocks an educational objective.
JUMP_COMMITS = frozenset({"LAND", "BOUNCE", "BUMP"})
#: The approved non-jump alternatives a jump route may name (jumping standard, owner decision
#: 2026-12-16): the panel, which earns equal credit and needs no movement skill.
APPROVED_NON_JUMP_ROUTES = frozenset({PANEL})
#: Highest support (hint) level an outcome reports: the step engine's ceiling.
MAX_SUPPORT_LEVEL = step_engine.MAX_HINT_LEVEL

_SEMVER = re.compile(r"^\d+\.\d+\.\d+$")
_SKILL_CODE = re.compile(r"^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$")
_ID = re.compile(r"^(?P<family>[a-z]+):(?P<kind>[A-Za-z0-9_-]+)$")
_ATTEMPT_REF = re.compile(r"^[A-Za-z0-9_-]{1,64}$")

#: The §7 fields of a definition, in the directive's order, as `as_dict` names them.
DEFINITION_FIELDS = (
    "mechanicId",
    "mechanicVersion",
    "ageBands",
    "subject",
    "objective",
    "skillCodes",
    "difficultyLevels",
    "configSchema",
    "requiredAssets",
    "requiredInteractions",
    "completion",
    "scoring",
    "hints",
    "accessibility",
    "outcomeReporting",
)

Grader = Callable[[dict, object], str]
#: `(config, band) -> problems`: an authored config's problems, empty when it is valid.
ConfigCheck = Callable[[Any, "str | None"], list[str]]

logger = logging.getLogger(__name__)


class MechanicsDisabled(LookupError, RuntimeError):
    """`LAI_EML_ENABLED` is off: the library is not part of the running product. A LookupError,
    so a caller (DAD's plan validator) reads it as "not registered" and refuses the mechanic."""


class UnknownMechanic(LookupError):
    """The typed not-found error of `definition` and `check_answer`."""


class RegistrationError(ValueError):
    """`register` refused a duplicate id or an invalid definition."""


class InvalidAnswer(ValueError):
    """The submission does not fit the mechanic: refused, never graded as wrong."""


@dataclass(frozen=True)
class Interaction:
    """One way a child can commit an answer. A jump route is optional and names its non-jump
    equivalent; every route earns equal credit."""

    commit: str
    jump: bool = False
    non_jump_equivalent: str | None = None

    def as_dict(self) -> dict[str, Any]:
        return {
            "commit": self.commit,
            "jump": self.jump,
            "optional": self.jump,
            "nonJumpEquivalent": self.non_jump_equivalent,
            "equalCredit": True,
        }


def interactions_for(commits: Iterable[str]) -> tuple[Interaction, ...]:
    """Declared interactions for commit methods: a jump commit gets `PANEL` as its equivalent."""
    return tuple(
        Interaction(c, True, PANEL) if c in JUMP_COMMITS else Interaction(c)
        for c in sorted(commits)
    )


@dataclass(frozen=True)
class MechanicDefinition:
    """The standard definition (directive section 7, contract v0 section 5.3). JSON-safe through
    `as_dict`; it never carries a grader, an answer or authored content."""

    mechanic_id: str
    mechanic_version: str
    age_bands: tuple[str, ...]
    subject: str
    objective: str
    skill_codes: tuple[str, ...]
    difficulty_levels: dict[str, Any]
    config_schema: dict[str, Any]
    required_assets: dict[str, Any]
    required_interactions: tuple[Interaction, ...]
    completion: str
    scoring: str
    hints: str
    outcomes: tuple[str, ...] = (CORRECT, INCORRECT)
    engine_capabilities: tuple[str, ...] = ()
    #: Config paths that hold the answer: a client view of the config must withhold them.
    secret_fields: tuple[str, ...] = ()

    @property
    def family(self) -> str:
        return self.mechanic_id.split(":", 1)[0]

    @property
    def kind(self) -> str:
        return self.mechanic_id.split(":", 1)[1]

    def as_dict(self) -> dict[str, Any]:
        interactions = [i.as_dict() for i in self.required_interactions]
        return {
            "mechanicId": self.mechanic_id,
            "mechanicVersion": self.mechanic_version,
            "ageBands": list(self.age_bands),
            "subject": self.subject,
            "objective": self.objective,
            "skillCodes": list(self.skill_codes),
            "difficultyLevels": dict(self.difficulty_levels),
            "configSchema": {**self.config_schema, "secretFields": list(self.secret_fields)},
            "requiredAssets": dict(self.required_assets),
            "requiredInteractions": {
                "routes": interactions,
                "required": [i["commit"] for i in interactions if not i["optional"]],
                "jumpSupported": any(i["jump"] for i in interactions),
                # Gameplay runs in the shared Game Engine only; the library has no physics.
                "engine": "game engine shared controller (ADR-063)",
                "engineCapabilities": list(self.engine_capabilities),
            },
            "completion": self.completion,
            "scoring": self.scoring,
            "hints": self.hints,
            "accessibility": {
                "equalCreditRoute": PANEL,
                "timeLimit": None,
                "motorSkillDecidesMastery": False,
            },
            "outcomeReporting": {
                "contract": OUTCOME_CONTRACT,
                "version": OUTCOME_VERSION,
                "outcomes": list(self.outcomes),
            },
        }


@dataclass(frozen=True)
class MechanicOutcome:
    """The server's verdict on one answer. Carries no answer, config or child data."""

    mechanic_id: str
    outcome: str

    @property
    def solved(self) -> bool:
        return self.outcome == CORRECT


def definition_problems(d: MechanicDefinition) -> list[str]:
    """Why `d` is not a valid definition; empty when it is."""
    match = _ID.match(d.mechanic_id)
    if not match or match["family"] not in FAMILIES:
        return [f"mechanicId {d.mechanic_id!r} is not '<family>:<kind>' with a known family"]
    problems = []
    family, kind = match["family"], match["kind"]
    if family == FAMILY_PUZZLE and kind not in puzzles.RULES:
        problems.append(f"{kind} has no PuzzleRules entry")
    if family == FAMILY_STEP and kind not in STEP_KINDS:
        problems.append(f"the step engine does not grade {kind!r}")
    if family == FAMILY_CHALLENGE and kind not in challenges.Operation.__members__:
        problems.append(f"{kind} is not a challenge operation")
    if not _SEMVER.match(d.mechanic_version):
        problems.append("mechanicVersion must be MAJOR.MINOR.PATCH")
    if not d.age_bands or not set(d.age_bands) <= set(AgeBand.values):
        problems.append("ageBands must be known age bands")
    if d.subject not in puzzles.SUBJECTS:
        problems.append(f"subject must be one of {sorted(puzzles.SUBJECTS)}")
    if not d.objective.strip():
        problems.append("objective is empty")
    if not all(isinstance(c, str) and _SKILL_CODE.match(c) for c in d.skill_codes):
        problems.append("skillCodes must be curriculum codes")
    elif not d.skill_codes and records_evidence(family, kind):
        # Empty only for a kind that records no skill evidence (contract v0 section 5.3).
        problems.append("skillCodes must be one or more codes for a kind that records evidence")
    commits = {i.commit for i in d.required_interactions}
    panel_ok = any(i.commit == PANEL and not i.jump for i in d.required_interactions)
    if not panel_ok:
        problems.append("requiredInteractions must include the non-jump PANEL route (ADR-076)")
    problems += jump_standard_problems(d)
    if family == FAMILY_PUZZLE and kind in puzzles.RULES:
        offered = set(puzzles.RULES[kind].commit_methods)
        if commits != offered:
            problems.append(
                f"requiredInteractions must be the commits the engine offers for {kind}: "
                f"{sorted(offered)}"
            )
    if not d.outcomes or not set(d.outcomes) <= OUTCOMES:
        problems.append("outcomes must be library outcomes")
    if not (d.completion.strip() and d.scoring.strip() and d.hints.strip()):
        problems.append("completion, scoring and hints must be described")
    return problems


def jump_standard_problems(d: MechanicDefinition) -> list[str]:
    """The jumping standard (owner decision 2026-12-16): a jump is never required. Every jump
    route is a shared-controller jump commit (ADR-063), is optional, and names an approved
    non-jump alternative that the mechanic also declares, for equal credit."""
    problems = []
    commits = {i.commit for i in d.required_interactions}
    for i in d.required_interactions:
        if i.commit in JUMP_COMMITS and not i.jump:
            problems.append(f"{i.commit} needs a jump: declare it as an optional jump route")
        if not i.jump:
            continue
        if i.commit not in JUMP_COMMITS:
            problems.append(f"{i.commit} is not a shared-controller jump commit")
        equivalent = i.non_jump_equivalent
        if equivalent not in APPROVED_NON_JUMP_ROUTES or equivalent not in commits:
            problems.append(
                f"jump route {i.commit} must name a declared, approved non-jump alternative "
                f"({', '.join(sorted(APPROVED_NON_JUMP_ROUTES))})"
            )
    return problems


def records_evidence(family: str, kind: str) -> bool:
    """Whether a kind can record skill evidence: a puzzle kind in `puzzles.EVIDENCE_KINDS`, every
    graded step kind (a creative choice is never graded), and every chest challenge."""
    if family == FAMILY_PUZZLE:
        return kind in puzzles.EVIDENCE_KINDS
    if family == FAMILY_STEP:
        return NOT_APPLICABLE not in STEP_KINDS.get(kind, {}).get("outcomes", ())
    return True


class Registry:
    """The registry state and the v0 functions. The module's instance is flag-gated."""

    def __init__(self) -> None:
        self._entries: dict[str, tuple[MechanicDefinition, Grader]] = {}
        self._config_checks: dict[str, ConfigCheck] = {}

    def _check_enabled(self) -> None:
        return None

    def register(
        self,
        definition: MechanicDefinition,
        grader: Grader,
        config_check: ConfigCheck | None = None,
    ) -> MechanicDefinition:
        """The registration interface (§7). A new mechanic is a grader in its own module plus
        one call; no engine, movement, collision, NPC, scoring or asset code changes. Refuses a
        duplicate id (a kind is registered once and never replaced) or an invalid definition."""
        if definition.mechanic_id in self._entries:
            raise RegistrationError(f"{definition.mechanic_id} is already registered.")
        problems = definition_problems(definition)
        if problems:
            raise RegistrationError(f"{definition.mechanic_id}: " + "; ".join(problems))
        if not callable(grader):
            raise RegistrationError(f"{definition.mechanic_id}: the grader is not callable")
        if config_check is not None and not callable(config_check):
            raise RegistrationError(f"{definition.mechanic_id}: the config check is not callable")
        self._entries[definition.mechanic_id] = (definition, grader)
        if config_check is not None:
            self._config_checks[definition.mechanic_id] = config_check
        return definition

    def registry(self) -> list[MechanicDefinition]:
        self._check_enabled()
        return [self._entries[mid][0] for mid in sorted(self._entries)]

    def definition(self, mechanic_id: str) -> MechanicDefinition:
        self._check_enabled()
        try:
            return self._entries[mechanic_id][0]
        except KeyError:
            raise UnknownMechanic(mechanic_id) from None

    def check_answer(self, mechanic_id: str, config: dict, submission: object) -> MechanicOutcome:
        """Grade one answer on the server with the mechanic's existing grader. `config` is the
        authored, validated configuration: a puzzle band's parameters, a step record, or a
        served chest challenge (`challenge_config`)."""
        self._check_enabled()
        if mechanic_id not in self._entries:
            raise UnknownMechanic(mechanic_id)
        definition, grader = self._entries[mechanic_id]
        outcome = grader(config, submission)
        if outcome not in definition.outcomes:  # a grader contract break, never a child's mistake
            raise RuntimeError(f"{mechanic_id} returned {outcome!r}.")
        return MechanicOutcome(mechanic_id, outcome)

    def config_problems(self, mechanic_id: str, config: Any, band: str | None = None) -> list[str]:
        """Why an authored config cannot be served; empty when it is valid. The mechanic's own
        existing validator decides (a puzzle band's `band_problems`, the content schema's
        `adventureStep`, the chest challenge's arithmetic), never a second copy of it."""
        definition = self.definition(mechanic_id)
        if band is not None and band not in definition.age_bands:
            return [f"{mechanic_id} does not serve the {band} age band"]
        check = self._config_checks.get(mechanic_id)
        if check is None:
            return [f"{mechanic_id} declares no config check"]
        return check(config, band)

    def submission_problems(self, mechanic_id: str, submission: object) -> list[str]:
        """Why a submission does not fit the mechanic's published `submissionSchema` (shape only;
        the grader still decides validity against the config)."""
        schema = self.definition(mechanic_id).config_schema["submissionSchema"]
        try:
            content_schema.validate_record(
                "submission", submission, schema={"$defs": {"submission": schema}}
            )
        except content_schema.ContentSchemaError as error:
            return list(error.errors)
        return []

    def audit(self) -> list[str]:
        """Every registered definition re-checked against the library rules, the jumping
        standard included; empty when the registry is sound."""
        problems = []
        for mechanic_id in sorted(self._entries):
            problems += [
                f"{mechanic_id}: {p}" for p in definition_problems(self._entries[mechanic_id][0])
            ]
        return problems


class _FlaggedRegistry(Registry):
    def _check_enabled(self) -> None:
        if not enabled():
            raise MechanicsDisabled(f"{FLAG} is off.")


def enabled() -> bool:
    return bool(getattr(settings, FLAG, False))


def outcome_record(
    outcome: MechanicOutcome,
    *,
    mechanic_version: str,
    skill_codes: Iterable[str],
    support_level: int,
    attempt_ref: str,
    occurred_at: datetime.datetime,
) -> dict[str, Any]:
    """The `lai.mechanic-outcome` v0 server record, built by the play orchestrator after the
    server grades and handed in process to ALE. No child id (the attempt is child-scoped), no
    answer and no free text: `attempt_ref` is the server's attempt id, and `skill_codes` the
    configured content's curriculum codes."""
    codes = list(skill_codes)
    if outcome.outcome not in OUTCOMES:
        raise ValueError("unknown outcome")
    if not _SEMVER.match(mechanic_version):
        raise ValueError("mechanicVersion must be MAJOR.MINOR.PATCH")
    if not all(isinstance(c, str) and _SKILL_CODE.match(c) for c in codes):
        raise ValueError("skillCodes must be curriculum codes")
    if isinstance(support_level, bool) or not isinstance(support_level, int):
        raise ValueError("supportLevel must be an integer")
    if not 0 <= support_level <= MAX_SUPPORT_LEVEL:
        raise ValueError(f"supportLevel must be 0 to {MAX_SUPPORT_LEVEL}")
    if not isinstance(attempt_ref, str) or not _ATTEMPT_REF.match(attempt_ref):
        raise ValueError("attemptRef must be a server attempt id")
    if occurred_at.tzinfo is None:
        raise ValueError("occurredAt must be timezone-aware")
    when = occurred_at.astimezone(datetime.UTC).replace(microsecond=0)
    return {
        "contract": OUTCOME_CONTRACT,
        "version": OUTCOME_VERSION,
        "mechanicId": outcome.mechanic_id,
        "mechanicVersion": mechanic_version,
        "outcome": outcome.outcome,
        "skillCodes": codes,
        "supportLevel": support_level,
        "attemptRef": attempt_ref,
        "occurredAt": when.isoformat().replace("+00:00", "Z"),
    }


# --- graders: thin wrappers over the existing ones -----------------------------------------------


def puzzle_grader(kind: str) -> Grader:
    def check(params: dict, submission: object) -> str:
        try:
            return CORRECT if puzzles.grade(kind, params, submission) else INCORRECT
        except puzzles.InvalidSubmission as error:
            raise InvalidAnswer(str(error) or kind) from None

    return check


def step_grader(kind: str) -> Grader:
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


def challenge_config(challenge: challenges.MathChallenge) -> dict[str, Any]:
    """A served chest challenge as a config (server only: it holds the answer)."""
    return {
        "skillId": challenge.skill_id,
        "operation": str(challenge.operation),
        "operands": list(challenge.operands),
        "answer": challenge.answer,
        "responseMode": str(challenge.response_mode),
        "choices": list(challenge.choices),
    }


def challenge_grader(operation: str) -> Grader:
    def check(config: dict, submission: object) -> str:
        if not isinstance(config, dict) or config.get("operation") != operation:
            raise InvalidAnswer(f"The challenge is not a {operation} challenge.")
        try:
            challenge = challenges.MathChallenge(
                skill_id=str(config["skillId"]),
                operation=challenges.Operation(config["operation"]),
                operands=tuple(config["operands"]),
                answer=config["answer"],
                response_mode=challenges.ResponseMode(config["responseMode"]),
                choices=tuple(config.get("choices", ())),
            )
        except (KeyError, TypeError, ValueError) as error:
            raise InvalidAnswer(f"The {operation} challenge cannot be checked.") from error
        try:
            return str(challenges.grade_answer(challenge, submission))
        except challenges.InvalidAnswer as error:
            raise InvalidAnswer(str(error)) from None

    return check


# --- config checks: the existing validators, one per family ---------------------------------------


def puzzle_config_check(kind: str) -> ConfigCheck:
    """A puzzle config is one age band's parameters, checked by the kind's `band_problems`."""

    def check(params: Any, band: str | None) -> list[str]:
        if not isinstance(params, dict):
            return ["$: a puzzle band config must be a JSON object"]
        return puzzles.RULES[kind].band_problems(params, f"$.ageBands.{band or 'band'}")

    return check


def step_config_check(kind: str) -> ConfigCheck:
    """A step config is one adventure step record, checked by the content schema's
    `adventureStep` (the definition the export and Django Admin revisions already use)."""

    def check(step: Any, band: str | None) -> list[str]:
        try:
            content_schema.validate_record("adventureStep", step)
        except content_schema.ContentSchemaError as error:
            return list(error.errors)
        if step["presentation"].get("kind") != kind:
            return [f"$.presentation.kind: must be {kind}"]
        return []

    return check


def challenge_config_check(operation: str) -> ConfigCheck:
    """A chest config is a served challenge (`challenge_config`): its operation, its exact
    arithmetic (the Question Studio `compute`), and its offered choices."""

    def check(config: Any, band: str | None) -> list[str]:
        if not isinstance(config, dict):
            return ["$: a chest challenge config must be a JSON object"]
        missing = sorted(
            {"skillId", "operation", "operands", "answer", "responseMode"} - set(config)
        )
        if missing:
            return [f"$: missing {', '.join(missing)}"]
        if config["operation"] != operation:
            return [f"$.operation: must be {operation}"]
        operands, answer = config["operands"], config["answer"]
        if not isinstance(operands, list) or not all(type(n) is int for n in operands):
            return ["$.operands: must be a list of whole numbers"]
        if type(answer) is not int:
            return ["$.answer: must be a whole number"]
        if operation == "COUNT":
            exact = operands[:1] == [answer] and len(operands) == 1
        else:
            from apps.question_studio.validation import compute  # the Question Studio arithmetic

            exact = len(operands) == 2 and compute(operation, *operands) == answer
        problems = [] if exact else ["$.answer: does not match the operands"]
        mode, choices = config["responseMode"], config.get("choices", [])
        if mode not in challenges.ResponseMode.__members__:
            problems.append("$.responseMode: unknown response mode")
        elif mode == challenges.ResponseMode.CHOICE and answer not in choices:
            problems.append("$.choices: must offer the answer")
        return problems

    return check


def _step_submission_schema(kind: str) -> dict:
    """The step answer shape `is_step_answer` accepts, in the `content_schema` subset. Open, like
    the engine: extra keys are ignored, never graded."""
    fields = {
        name: {"const": kind} if name == "kind" else {"type": value}
        for name, value in STEP_KINDS[kind]["submission"].items()
    }
    return {"type": "object", "properties": fields, "required": sorted(fields)}


#: A chest answer is one whole number (`grade_answer` refuses a bool or a string).
CHALLENGE_SUBMISSION_SCHEMA = {"type": "integer"}


# --- the initial library: mechanics that already ship -------------------------------------------

ALL_BANDS = tuple(sorted(AgeBand.values))

#: Step presentation kinds the engine grades: answer shape, answer fields, possible outcomes.
STEP_KINDS: dict[str, dict[str, Any]] = {
    "number-input": {
        "submission": {"kind": "number-input", "value": "number"},
        "secret": ("presentation.correctValue",),
        "outcomes": (CORRECT, INCORRECT),
    },
    "ordering": {
        "submission": {"kind": "ordering", "order": "array"},
        "secret": ("presentation.correctOrder",),
        "outcomes": (CORRECT, INCORRECT),
    },
    "matching": {
        "submission": {"kind": "matching", "pairs": "array"},
        "secret": ("presentation.pairs",),
        "outcomes": (CORRECT, PARTIAL, INCORRECT),
    },
    "choice": {
        "submission": {"kind": "choice", "optionId": "string"},
        "secret": ("presentation.correctOptionId",),
        "outcomes": (CORRECT, INCORRECT),
    },
    "short-response": {
        "submission": {"kind": "short-response", "optionId": "string"},
        "secret": ("presentation.acceptedOptionIds",),
        "outcomes": (CORRECT, INCORRECT),
    },
    # A creative choice has no right answer: the engine records it as not_applicable.
    "creative-choice": {
        "submission": {"kind": "creative-choice", "optionId": "string"},
        "secret": (),
        "outcomes": (NOT_APPLICABLE,),
    },
}

_PUZZLE_TEXT = {
    "difficulty": "band parameters (AreaPuzzle revision body, one per age band)",
    "completion": "the server grader marks the submission correct (PuzzleAttempt solved)",
    "scoring": "PuzzleAttempt, then SkillEvidence when evidence is 'skill', then the scoring "
    "collector PUZZLE_SOLVED (apps.scoring.collectors)",
    "hints": "band 'hints' (0 to 4), shown on request and offered after hintAfterAttempts",
}
_STEP_TEXT = {
    "difficulty": "the adventure's age band (one authored adventure per band)",
    "completion": "the step is answered correct, or guided completion at the highest hint "
    "level (apps.adventures.engine.decide_submission)",
    "scoring": "AdventureAction, then the scoring collector ANSWER_CORRECT "
    "(apps.scoring.collectors)",
    "hints": "step 'hintPolicy', hint levels 0 to 5 (apps.adventures.engine)",
}
_CHALLENGE_TEXT = {
    "difficulty": "BAND_LIMITS and the admin-set value range (apps.education.challenges)",
    "completion": "the chest challenge is answered correct (protected claim)",
    "scoring": "the chest challenge attempt, then the scoring collector LEARNING_CHALLENGE "
    "(apps.scoring.collectors)",
    "hints": "none in the grader; the chest offers its authored support",
}


def puzzle_definition(
    kind: str, subject: str, objective: str, skills: Iterable[str]
) -> MechanicDefinition:
    eml02 = puzzles.describe(kind)
    return MechanicDefinition(
        mechanic_id=f"{FAMILY_PUZZLE}:{kind}",
        mechanic_version="1.0.0",
        age_bands=tuple(eml02["ageBands"]),
        subject=subject,
        objective=objective,
        skill_codes=tuple(skills),
        difficulty_levels={"by": _PUZZLE_TEXT["difficulty"], "levels": eml02["ageBands"]},
        config_schema={
            "configSchemaVersion": eml02["configSchemaVersion"],
            "config": "one age band's parameters of an AreaPuzzle revision body (ADR-082)",
            "configCheck": "the kind's PuzzleRules.band_problems",
            "submissionSchema": eml02["submissionSchema"],
            "descriptorVersion": eml02["descriptorVersion"],
            "entitySlots": eml02["entitySlots"],
            "variants": eml02["variants"],
            "presentations": eml02["presentations"],
            # The declarative per-kind band schema is EML-03 (draft #343), not merged.
            "bandSchema": None,
        },
        required_assets=eml02["assetSlots"],
        required_interactions=interactions_for(eml02["commitMethods"]),
        completion=_PUZZLE_TEXT["completion"],
        scoring=_PUZZLE_TEXT["scoring"],
        hints=_PUZZLE_TEXT["hints"],
        engine_capabilities=tuple(eml02["engineCapabilities"]),
        secret_fields=tuple(eml02["secretFields"]),
    )


def step_definition(
    kind: str, subject: str, objective: str, skills: Iterable[str]
) -> MechanicDefinition:
    spec = STEP_KINDS[kind]
    return MechanicDefinition(
        mechanic_id=f"{FAMILY_STEP}:{kind}",
        mechanic_version="1.0.0",
        age_bands=ALL_BANDS,
        subject=subject,
        objective=objective,
        skill_codes=tuple(skills),
        difficulty_levels={"by": _STEP_TEXT["difficulty"], "levels": list(ALL_BANDS)},
        config_schema={
            "configSchemaVersion": 1,
            "config": "one adventure step record of an adventure revision (ADR-047)",
            "configCheck": "content schema $defs/adventureStep",
            "submissionSchema": _step_submission_schema(kind),
        },
        required_assets={},
        required_interactions=interactions_for({PANEL}),
        completion=_STEP_TEXT["completion"],
        scoring=_STEP_TEXT["scoring"],
        hints=_STEP_TEXT["hints"],
        outcomes=spec["outcomes"],
        secret_fields=spec["secret"],
    )


def challenge_definition(
    operation: str, objective: str, skill: str, bands: Iterable[str] | None = None
) -> MechanicDefinition:
    """A chest operation. Its bands are the generator's `SKILL_RULES` bands, or `bands` for an
    operation served only from Question Studio revisions, whose grade sets the band."""
    if bands is None:
        rule = challenges.SKILL_RULES[skill]
        if str(rule.operation) != operation:
            raise RegistrationError(f"{skill} is not a {operation} skill")
        bands = rule.age_bands
    bands = tuple(sorted(str(band) for band in bands))
    return MechanicDefinition(
        mechanic_id=f"{FAMILY_CHALLENGE}:{operation}",
        mechanic_version="1.0.0",
        age_bands=bands,
        subject="MATHEMATICS",
        objective=objective,
        skill_codes=(skill,),
        difficulty_levels={"by": _CHALLENGE_TEXT["difficulty"], "levels": list(bands)},
        config_schema={
            "configSchemaVersion": 1,
            "config": "a served chest challenge (challenge_config): skillId, operation, operands, "
            "answer, responseMode, choices",
            "configCheck": "the operation and its exact arithmetic (question_studio compute)",
            "submissionSchema": CHALLENGE_SUBMISSION_SCHEMA,
        },
        required_assets={},
        required_interactions=interactions_for({PANEL}),
        completion=_CHALLENGE_TEXT["completion"],
        scoring=_CHALLENGE_TEXT["scoring"],
        hints=_CHALLENGE_TEXT["hints"],
        secret_fields=("answer",),
    )


#: Skill codes are `LearningObjective` codes (`content/exported/adventures.json`), the value
#: `SkillProgress.learning_objective_code` stores. A kind lists the codes shipped content uses it
#: for (adventure step `objectiveIds`, puzzle band `skill`), most used first; where nothing ships
#: yet, the code its rules are built for. Empty only for a kind that records no skill evidence.
#: A configured puzzle or step names its own codes, and the outcome record carries those.

#: Every step kind the engine grades: (kind, subject, objective, skill codes).
STEP_LIBRARY = (
    (
        "number-input",
        "MATHEMATICS",
        "Count a set of objects and give how many there are.",
        ("counting-sets", "addition-within-ten", "measurement"),
    ),
    (
        "matching",
        "LOGIC",
        "Pair each thing with the one that belongs with it.",
        ("classification",),
    ),
    (
        "ordering",
        "LOGIC",
        "Arrange things in the right sequence.",
        ("sequencing", "comparing-lengths", "measurement"),
    ),
    (
        "choice",
        "LOGIC",
        "Choose the right option from a few.",
        ("phonemic-awareness", "cause-and-effect", "counting-sets", "following-instructions"),
    ),
    (
        "short-response",
        "LITERACY",
        "Answer a question by choosing an accepted response.",
        ("reading-comprehension",),
    ),
    (
        "creative-choice",
        "LITERACY",
        "Make a creative choice that shapes the story.",
        ("creative-storytelling",),
    ),
)

#: Every `PuzzleRules` kind: (kind, subject, objective, skill codes).
PUZZLE_LIBRARY = (
    (PuzzleKind.OBSERVE_FEATURES, "LOGIC", "Look closely at each feature of a place.", ()),
    (
        PuzzleKind.PLACE_PLATFORMS,
        "MATHEMATICS",
        "Compare sizes and place each stone in the gap it fits.",
        ("comparing-lengths",),
    ),
    (
        PuzzleKind.VALVE_SEQUENCE,
        "LOGIC",
        "Work out which valves send the steam where it needs to go.",
        ("cause-and-effect",),
    ),
    (PuzzleKind.COLLECT_OBJECT, "LOGIC", "Find and collect the object that is needed.", ()),
    (PuzzleKind.RETURN_TO_NPC, "LOGIC", "Bring what was found back to the character.", ()),
    (
        PuzzleKind.CHOOSE_ANSWER,
        "LOGIC",
        "Choose the right answer from a few.",
        ("patterns", "comparing-and-ordering-numbers", "multiplication-facts"),
    ),
    (
        PuzzleKind.ORDER_SEQUENCE,
        "LOGIC",
        "Arrange things in the right sequence.",
        ("sequencing", "patterns", "subtraction-within-ten"),
    ),
    (
        PuzzleKind.NAVIGATE_ROUTE,
        "MATHEMATICS",
        "Follow directions to find a route on a map.",
        ("position-and-direction",),
    ),
    (
        PuzzleKind.SORT_ITEMS,
        "LOGIC",
        "Classify objects by a shared property and place each in its group.",
        ("classification",),
    ),
    (
        PuzzleKind.SHARE_ITEMS,
        "MATHEMATICS",
        "Share things out so each group gets the same amount.",
        ("equal-sharing",),
    ),
)

#: The chest challenge operations served today: (operation, objective, curriculum skill).
#: MULTIPLY is served only from published Question Studio revisions (ADR-046), turned into the
#: same `MathChallenge` and graded by the same `grade_answer`; the revision's grade decides the band
#: (`question_studio.taxonomy.GRADE_BANDS`), so every band is declared.
CHALLENGE_LIBRARY = (
    ("COUNT", "Count the objects in a group.", "counting-sets", None),
    ("ADD", "Add two small numbers.", "addition-within-ten", None),
    ("SUBTRACT", "Take a small number away from another.", "subtraction-within-ten", None),
    ("MULTIPLY", "Multiply two numbers.", "multiplication-facts", ALL_BANDS),
)


def build_initial(registry: Registry) -> Registry:
    """Register every kind the server already grades (contract v0 section 5.3): every
    `PuzzleRules` kind, every graded step kind and the served chest operations. No new grader.
    Shared by the module registry and `FakeRegistry`."""
    for kind, subject, objective, skills in STEP_LIBRARY:
        registry.register(
            step_definition(kind, subject, objective, skills),
            step_grader(kind),
            step_config_check(kind),
        )
    for kind, subject, objective, skills in PUZZLE_LIBRARY:
        registry.register(
            puzzle_definition(kind, subject, objective, skills),
            puzzle_grader(kind),
            puzzle_config_check(kind),
        )
    for operation, objective, skill, bands in CHALLENGE_LIBRARY:
        registry.register(
            challenge_definition(operation, objective, skill, bands),
            challenge_grader(operation),
            challenge_config_check(operation),
        )
    return registry


_REGISTRY = build_initial(_FlaggedRegistry())


# --- the v0 functions over the module registry ---------------------------------------------------


def registry() -> list[MechanicDefinition]:
    return _REGISTRY.registry()


def definition(mechanic_id: str) -> MechanicDefinition:
    return _REGISTRY.definition(mechanic_id)


def register(
    definition: MechanicDefinition, grader: Grader, config_check: ConfigCheck | None = None
) -> MechanicDefinition:
    """Registration needs no flag: it happens at import time, before settings are read."""
    return _REGISTRY.register(definition, grader, config_check)


def check_answer(mechanic_id: str, config: dict, submission: object) -> MechanicOutcome:
    return _REGISTRY.check_answer(mechanic_id, config, submission)


def config_problems(mechanic_id: str, config: Any, band: str | None = None) -> list[str]:
    return _REGISTRY.config_problems(mechanic_id, config, band)


def submission_problems(mechanic_id: str, submission: object) -> list[str]:
    return _REGISTRY.submission_problems(mechanic_id, submission)


def audit() -> list[str]:
    return _REGISTRY.audit()


# --- outcome reporting: lai.mechanic-outcome v0 from the play orchestrator ----------------------
# One call per server grading path (owner decision N4; slots agreed with LAI-10, the owner of
# `game_sessions`), right after the existing evidence write and inside its transaction. Each call:
# - does nothing unless `LAI_EML_ENABLED` (checked first);
# - builds the record from the persisted row only, so the record carries exactly what the
#   evidence got;
# - delivers it after commit (`transaction.on_commit`): a rolled-back attempt emits nothing;
# - never raises into gameplay: a failure is logged as a code, with no child id or answer.
# Idempotency: one graded row gives one record. The orchestrator's replay paths return before the
# slot, `attemptRef` ("<family>-<row id>") is the consumer's idempotency key, and delivery drops a
# reference it has already delivered in this process.

ATTEMPT_PREFIX_PUZZLE, ATTEMPT_PREFIX_CHEST, ATTEMPT_PREFIX_STEP = "puzzle", "chest", "step"
_DELIVERED_MEMORY = 4096

Consumer = Callable[[dict[str, Any]], None]
_consumers: list[Consumer] = []
_delivered: OrderedDict[str, None] = OrderedDict()


def subscribe(consumer: Consumer) -> None:
    """Add an in-process consumer of outcome records (ALE). Safe at import or `ready()` time
    whatever the flag: records are only emitted while `LAI_EML_ENABLED` is on. Subscribing the
    same consumer twice has no effect."""
    if not callable(consumer):
        raise TypeError("an outcome consumer must be callable")
    if consumer not in _consumers:
        _consumers.append(consumer)


def unsubscribe(consumer: Consumer) -> None:
    if consumer in _consumers:
        _consumers.remove(consumer)


def _deliver(record: dict[str, Any]) -> None:
    ref = record["attemptRef"]
    if ref in _delivered:
        return
    _delivered[ref] = None
    while len(_delivered) > _DELIVERED_MEMORY:
        _delivered.popitem(last=False)
    for consumer in list(_consumers):
        try:
            consumer(record)
        except Exception:
            logger.warning(
                "eml.outcome.consumer_failed", extra={"mechanicId": record["mechanicId"]}
            )


def _report(build: Callable[[], dict[str, Any] | None]) -> None:
    if not enabled():
        return
    try:
        # A savepoint: on Postgres a failed query aborts the whole transaction even when the
        # error is caught, so a failing build must roll back only itself, never the answer.
        with transaction.atomic():
            record = build()
        if record is not None:
            transaction.on_commit(lambda: _deliver(record))
    except Exception:
        logger.warning("eml.outcome.build_failed")


def _version_of(mechanic_id: str) -> str:
    """The registered version, read without the flag check (`_report` has already made it)."""
    return _REGISTRY._entries[mechanic_id][0].mechanic_version


def _support(level: object) -> int:
    value = int(level or 0)
    if value != level and level is not None:
        raise ValueError("supportLevel must be a whole number")
    return min(max(value, 0), MAX_SUPPORT_LEVEL)


def _codes(codes: Iterable[object]) -> list[str]:
    """The configured codes that are curriculum codes, once each, in order."""
    return list(dict.fromkeys(c for c in codes if isinstance(c, str) and _SKILL_CODE.match(c)))


def _puzzle_evidence(attempt: Any) -> tuple[list[str], int]:
    """What `record_puzzle_evidence` wrote for this attempt: its code and support level. With no
    row (a kind with no skill, or an objective the catalog lacks), no code, and the support the
    writer's own rule gives: the hints opened, and at least 1 after an earlier wrong answer."""
    from apps.education.models import SkillEvidence
    from apps.game_sessions.models import PuzzleAttempt

    row = (
        SkillEvidence.objects.filter(puzzle_attempt=attempt)
        .values_list("learning_objective_code", "support_level")
        .first()
    )
    if row is not None:
        return _codes([row[0]]), row[1]
    failed_before = PuzzleAttempt.objects.filter(
        session_id=attempt.session_id,
        puzzle_key=attempt.puzzle_key,
        attempt_number__lt=attempt.attempt_number,
        correct=False,
    ).exists()
    return [], max(attempt.hints_used or 0, 1 if failed_before else 0)


def puzzle_attempt_record(attempt: Any, kind: str, skill: str | None) -> dict[str, Any]:
    """The record of one graded `PuzzleAttempt`. Its code and support level are exactly what the
    attempt's evidence got (`skill` is the code the play path passed to the evidence writer)."""
    mechanic_id = f"{FAMILY_PUZZLE}:{kind}"
    codes, support = _puzzle_evidence(attempt)
    return outcome_record(
        MechanicOutcome(mechanic_id, CORRECT if attempt.correct else INCORRECT),
        mechanic_version=_version_of(mechanic_id),
        skill_codes=codes,
        support_level=_support(support),
        attempt_ref=f"{ATTEMPT_PREFIX_PUZZLE}-{attempt.pk}",
        occurred_at=attempt.submitted_at,
    )


def chest_attempt_record(attempt: Any) -> dict[str, Any]:
    """The record of one graded `ChallengeAttempt`, practice (REPLAY) chests included, matching
    the evidence they already record."""
    challenge = attempt.challenge()
    mechanic_id = f"{FAMILY_CHALLENGE}:{challenge.operation}"
    return outcome_record(
        MechanicOutcome(mechanic_id, str(attempt.correctness).lower()),
        mechanic_version=_version_of(mechanic_id),
        skill_codes=_codes([challenge.skill_id]),
        support_level=_support(attempt.hint_level),
        attempt_ref=f"{ATTEMPT_PREFIX_CHEST}-{attempt.pk}",
        occurred_at=attempt.answered_at,
    )


def _step_evidence_codes(step: dict, outcome: str) -> list[str]:
    """The codes `record_step_evidence` writes for this answer: the step's objectives that are
    catalog `LearningObjective` codes, none for a not_applicable answer."""
    from apps.catalog.models import LearningObjective

    codes = _codes(step.get("objectiveIds") or [])
    if outcome == NOT_APPLICABLE or not codes:
        return []
    known = set(LearningObjective.objects.filter(code__in=codes).values_list("code", flat=True))
    return [code for code in codes if code in known]


def step_action_record(action: Any, step: dict, support_level: object) -> dict[str, Any] | None:
    """The record of one graded adventure step answer (`AdventureAction`), or None for a step
    kind the library does not register (a narrative or world-change step). `support_level` is
    the grader's own value, the one the evidence got."""
    kind = (step.get("presentation") or {}).get("kind")
    mechanic_id = f"{FAMILY_STEP}:{kind}"
    if mechanic_id not in _REGISTRY._entries:
        return None
    return outcome_record(
        MechanicOutcome(mechanic_id, str(action.correctness).lower()),
        mechanic_version=_version_of(mechanic_id),
        skill_codes=_step_evidence_codes(step, str(action.correctness).lower()),
        support_level=_support(support_level),
        attempt_ref=f"{ATTEMPT_PREFIX_STEP}-{action.pk}",
        occurred_at=action.created_at,
    )


def report_puzzle_attempt(attempt: Any, kind: str, skill: str | None) -> None:
    """Slot in `play.solve_puzzle`, after `record_puzzle_evidence`."""
    _report(lambda: puzzle_attempt_record(attempt, kind, skill))


def report_chest_attempt(attempt: Any) -> None:
    """Slot in `play.submit_chest_answer`, after `record_attempt_evidence`."""
    _report(lambda: chest_attempt_record(attempt))


def report_step_action(action: Any, step: dict, support_level: object) -> None:
    """Slot in `services.submit_answer`, after `record_step_evidence`."""
    _report(lambda: step_action_record(action, step, support_level))
