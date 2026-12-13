"""AI-07 quest assembly (LAI-AI-07, plan tests T7-3 to T7-7; OD-29; manager rulings 2026-12-13).

Assembly is an **administrator action**, never a runtime or child path. From one authored quest it
makes a **draft** `Quest` revision (ADR-047) that an administrator reviews and publishes as any
other draft; nothing here publishes.

Selection, not invention:

1. **Candidates.** The base quest's own published body with exactly one more *optional*
   objective in one stage, copied unchanged (references and authored label) from an optional
   objective of an active authored quest. The order is the seed's (`random.Random(seed)`), so
   the same seed and catalog give the same candidates.
2. **Validation.** Each candidate, as a `lai.quest-plan` v1, must pass Validator Q1 in the
   band-start context (`validate_band_plan`) for **every** band the quest serves: a draft of
   one quest serves all its bands, and only what is open from the start of play may appear.
   Invalid candidates are dropped; at most `MAX_CANDIDATES` valid ones are kept.
3. **Choice.** At most one model call per assembly picks one candidate id. The call follows the
   Question Studio staff path (#434), because `run_turn` is child-scoped (child limits and a
   child-keyed `AIInteractionAudit`) and assembly has no child: the AIServiceControl kill switch,
   Studio's switch and daily staff token cap (`StudioLimits`), the routed client (approved
   models, outbound privacy review, provider fallback) and its circuit breaker. The prompt holds
   only catalog ids and authored copy, never child data. AI off, any gate closed or any failure
   gives the deterministic first valid candidate.
4. **Draft.** `authoring.create_draft`, so EDIT permission is required (deny by default) and the
   draft's own validation report is the publishing check. The authored consequences of the base
   quest (world changes, NPC memory flags) are kept, because the candidate only adds an
   optional objective; rewards stay the authored `RewardRule`s. The note records the base quest,
   seed, catalog version, validator and plan versions, and the choice.

The `lai.ai.assembly` log line holds only ids, versions, the outcome and token counts: no prompt
text and no model output.
"""

from __future__ import annotations

import copy
import json
import logging
import random
import secrets
from dataclasses import dataclass

from django.conf import settings

from apps.ai.providers import get_routed_client
from apps.ai.providers.base import (
    ContentPart,
    InvalidModelResponse,
    ModelRequest,
    ProviderConfigurationError,
    TurnBudgetExceeded,
)
from apps.ai.providers.privacy import PrivacyReviewError
from apps.ai.providers.routing import CircuitOpen, RoutedModelClient
from apps.ai.services import circuit
from apps.ai.services.pipeline import breaker_open, record_breaker
from apps.ai.services.usage import model_calls_enabled
from apps.catalog import authoring
from apps.catalog.models import ContentRevision, Quest

from . import plan_validator
from .plan_validator import (
    CONSEQUENCES,
    SCHEMA,
    SEED,
    VALIDATOR_VERSION,
    VERSION,
    current_catalog_version,
    validate_band_plan,
)
from .services import PROVABLE_OBJECTIVES

logger = logging.getLogger("lai.ai.assembly")

#: The model route; `LAI_AI_MODEL_ROUTES` may name its models like any other route's.
ROUTE = "quest-assembly"
#: At most this many valid candidates are offered to the model.
MAX_CANDIDATES = 6
#: At most this many quests in one admin action (one model call each).
MAX_PER_ACTION = 5
ASSEMBLY_PROMPT_VERSION = 1
SYSTEM_PROMPT = (
    "You help a content designer at a learning game for children aged 3 to 8. You are given one "
    "authored quest and a numbered list of candidate variants. Each variant adds one optional "
    "objective, already written by the designers, to one stage. Pick the variant that fits the "
    "quest's story and place best for young children. Reply only with the JSON object "
    '{"candidateId": "<one of the given ids>"}. Never write new text.'
)


class AssemblyRefused(Exception):
    """No draft was made. `code` is closed: NO_CATALOG, NO_CANDIDATE or SEED."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


@dataclass(frozen=True)
class Candidate:
    id: str
    stage_id: str
    objective: dict
    body: dict
    plan: dict


@dataclass(frozen=True)
class Choice:
    candidate: Candidate
    source: str  # "AI" or "FALLBACK"
    reason: str  # why the fallback was used, "" for AI
    called: bool
    model_id: str = ""
    input_tokens: int | None = None
    output_tokens: int | None = None


def may_assemble(user) -> bool:
    """Deny by default: an active staff account with the content EDIT permission."""
    return bool(
        user is not None
        and getattr(user, "is_active", False)
        and getattr(user, "is_staff", False)
        and user.has_perm(authoring.EDIT_PERMISSION)
    )


# --- candidates ----------------------------------------------------------------------------------


def _without_consequences(value):
    if isinstance(value, dict):
        return {k: _without_consequences(v) for k, v in value.items() if k not in CONSEQUENCES}
    if isinstance(value, list):
        return [_without_consequences(v) for v in value]
    return value


def plan_of(body: dict, *, seed: str, catalog_version: str) -> dict:
    """The `lai.quest-plan` v1 for a quest body: the body less its authored consequences."""
    return {
        "schema": SCHEMA,
        "version": VERSION,
        "seed": seed,
        "catalogVersion": catalog_version,
        "baseQuestId": body.get("id"),
        "mechanics": [],
        "quest": _without_consequences(body),
    }


def optional_pool() -> list[dict]:
    """Every optional objective of a provable kind in an active authored quest, in a stable
    order, with no duplicate reference."""
    pool, seen = [], set()
    for source in (
        Quest.objects.filter(active=True).order_by("slug").values_list("source", flat=True)
    ):
        for stage in (source or {}).get("stages", []):
            for objective in stage.get("objectives", []):
                if not isinstance(objective, dict) or objective.get("optional") is not True:
                    continue
                if objective.get("kind") not in PROVABLE_OBJECTIVES:
                    continue
                try:
                    ref = plan_validator.reference(objective)
                    hash(ref)
                except TypeError:
                    continue
                if ref not in seen:
                    seen.add(ref)
                    pool.append(objective)
    return pool


def _present(body: dict) -> tuple[set, set]:
    ids, refs = set(), set()
    for stage in body.get("stages", []):
        for objective in stage.get("objectives", []):
            ids.add(objective.get("id"))
            try:
                refs.add(plan_validator.reference(objective))
            except TypeError:
                pass
    return ids, refs


def candidates(base: Quest, seed: str, catalog_version: str) -> list[Candidate]:
    """Up to `MAX_CANDIDATES` valid candidates for `base`, in the seed's order."""
    body = authoring.current_body(base)
    bands = body.get("ageBands") or []
    ids, refs = _present(body)
    pool = optional_pool()
    pairs = [
        (index, objective)
        for index in range(len(body.get("stages", [])))
        for objective in pool
        if objective.get("id") not in ids and plan_validator.reference(objective) not in refs
    ]
    random.Random(int(seed, 16)).shuffle(pairs)  # noqa: S311 - a reproducible order, not a secret
    found: list[Candidate] = []
    for index, objective in pairs:
        variant = copy.deepcopy(body)
        stage = variant["stages"][index]
        if len(stage.get("objectives", [])) >= plan_validator.MAX_OBJECTIVES:
            continue
        stage["objectives"].append(copy.deepcopy(objective))
        plan = plan_of(variant, seed=seed, catalog_version=catalog_version)
        if not bands or any(validate_band_plan(plan, band, catalog_version) for band in bands):
            continue
        found.append(
            Candidate(f"c{len(found) + 1}", stage["id"], copy.deepcopy(objective), variant, plan)
        )
        if len(found) == MAX_CANDIDATES:
            break
    return found


# --- the one model choice ------------------------------------------------------------------------


#: The wrapped block when no staff text is sent: Bedrock's Guardrail assesses only wrapped
#: blocks when any exist, so the instructions are never assessed (and prompt-attack blocked) as
#: client text. As Question Studio's `build_content` and the pipeline's `_content` do.
NO_STAFF_INPUT = "No staff notes were supplied."
#: Upper bound on the tokens the request framing adds around the text (roles, schema wrapper).
FRAMING_TOKENS = 256


def prompt_content(base: Quest, found: list[Candidate]) -> tuple[ContentPart, ...]:
    """Catalog ids and authored copy only: no child, account or session data. Instructions stay
    in the trusted block; the wrapped block is the guarded marker."""
    text = (
        "The quest and its candidate variants, authored by the game's designers (JSON):\n"
        + candidates_json(base, found)
        + '\n\nReply with exactly one JSON object and nothing else: {"candidateId": "<id>"}.'
    )
    return (ContentPart(text), ContentPart(NO_STAFF_INPUT, guarded=True))


def send_bound(request: ModelRequest) -> tuple[int, int]:
    """(input, output) tokens one send of `request` can bill, never below real use: a token
    covers at least one UTF-8 byte, so input is at most the bytes sent (system prompt, every
    block and the output schema) plus the framing allowance; output is at most the ceiling."""
    sent = [request.system_prompt, *(part.text for part in request.content)]
    sent.append(json.dumps(request.output_schema, sort_keys=True))
    return sum(len(t.encode("utf-8")) for t in sent) + FRAMING_TOKENS, request.max_output_tokens


def _attempts(provider_client) -> int:
    """The most sends one target makes for one invoke (botocore retries included)."""
    own = getattr(provider_client, "max_attempts", 0)
    return max(int(own or 0), int(settings.LAI_AI_MAX_ATTEMPTS), 1)


def send_counts(client) -> tuple[int, int]:
    """(sends that may precede the one that answered, sends one invoke can make at most).

    A routed client tries its targets in order, each up to its attempts; one that answered may
    have been preceded by every attempt of the targets before it and by its own retries."""
    targets = list(getattr(client, "targets", None) or ())
    if not targets:
        attempts = _attempts(client)
        return attempts - 1, attempts
    per_target = [_attempts(target.client) for target in targets]
    served = getattr(client, "served_by", None)
    index = next((i for i, t in enumerate(targets) if t is served), 0)
    return sum(per_target[:index]) + per_target[index] - 1, sum(per_target)


def charged_tokens(request: ModelRequest, response=None, client=None) -> tuple[int, int]:
    """(input, output) tokens to charge for one invoke, never below real use (manager ruling;
    LAI-09 on #458: one invoke can be several billed sends).

    * The provider reported both counts: those, plus a `send_bound` for every send that may
      have come before the one that answered (its retries, and a first target fallen back from).
    * Otherwise (a failure): a `send_bound` for every send the invoke could have made."""
    bound_in, bound_out = send_bound(request)
    before, most = send_counts(client)
    reported = (getattr(response, "input_tokens", None), getattr(response, "output_tokens", None))
    if None not in reported:
        return int(reported[0]) + before * bound_in, int(reported[1]) + before * bound_out
    return most * bound_in, most * bound_out


def candidates_json(base: Quest, found: list[Candidate]) -> str:
    body = found[0].body if found else {}
    return json.dumps(
        {
            "quest": {"id": base.slug, "title": body.get("title"), "summary": body.get("summary")},
            "candidates": [
                {
                    "candidateId": c.id,
                    "stageId": c.stage_id,
                    "objectiveKind": c.objective.get("kind"),
                    "objectiveLabel": c.objective.get("label"),
                }
                for c in found
            ],
        },
        sort_keys=True,
    )


def output_schema(found: list[Candidate]) -> dict:
    return {
        "type": "object",
        "properties": {"candidateId": {"type": "string", "enum": [c.id for c in found]}},
        "required": ["candidateId"],
        "additionalProperties": False,
    }


def _staff_gate() -> str:
    """Why the model may not be asked now, or "" (Studio's switch and daily token cap)."""
    from apps.question_studio.generation import tokens_today
    from apps.question_studio.models import StudioLimits

    limits = StudioLimits.current()
    if not limits.generation_enabled:
        return "STUDIO_DISABLED"
    if tokens_today() >= limits.max_tokens_per_day:
        return "TOKEN_CAP"
    return ""


def _charge(user, base: Quest, seed: str, model_id: str, input_tokens, output_tokens) -> None:
    """Charge one call to the daily staff cap Studio uses (`StaffModelSpend`; manager ruling,
    2026-12-13). Called for every call that was made, whatever its outcome."""
    from apps.question_studio.models import StaffModelSpend

    StaffModelSpend.objects.create(
        purpose=StaffModelSpend.Purpose.QUEST_ASSEMBLY,
        requested_by=user,
        record_key=f"{seed}:{base.slug}"[:100],
        model_id=(model_id or "")[:200],
        input_tokens=max(int(input_tokens or 0), 0),
        output_tokens=max(int(output_tokens or 0), 0),
    )


def choose(base: Quest, found: list[Candidate], user=None, seed: str = "") -> Choice:
    """One candidate: the model's pick through the staff path, or the first valid one. A call
    that reached the provider is charged to the staff cap (`_charge`), whatever its outcome:
    the reported tokens, or the upper bound `charged_tokens` when the provider gave none."""
    choice = _choose(base, found)
    if choice.called:
        _charge(user, base, seed, choice.model_id, choice.input_tokens, choice.output_tokens)
    return choice


def _choose(base: Quest, found: list[Candidate]) -> Choice:
    first = found[0]

    def fallback(reason: str, called: bool = False, **extra) -> Choice:
        return Choice(first, "FALLBACK", reason, called, **extra)

    if len(found) == 1:
        return fallback("SINGLE_CANDIDATE")
    if not model_calls_enabled():
        return fallback("KILL_SWITCH")
    if gate := _staff_gate():
        return fallback(gate)
    try:
        client = get_routed_client(ROUTE)
    except ProviderConfigurationError:
        return fallback("CONFIGURATION")
    if client is None:
        return fallback("AI_OFF")
    if isinstance(client, RoutedModelClient):
        client.breaker = circuit  # the router asks and tells each target's breaker
    if breaker_open(client):
        return fallback("CIRCUIT_OPEN")

    request = ModelRequest(
        route=ROUTE,
        system_prompt=SYSTEM_PROMPT,
        content=prompt_content(base, found),
        output_schema=output_schema(found),
        schema_name="quest_assembly_choice",
        max_output_tokens=settings.LAI_AI_MAX_OUTPUT_TOKENS,
        temperature=settings.LAI_AI_TEMPERATURE,
        fake_hints={"candidateIds": [c.id for c in found]},
    )
    bound_in, bound_out = charged_tokens(request, client=client)
    failed = {"model_id": "", "input_tokens": bound_in, "output_tokens": bound_out}
    try:
        response = client.invoke(request)
    except (ProviderConfigurationError, CircuitOpen, TurnBudgetExceeded, PrivacyReviewError):
        # Refused before anything reached a provider (as `run_turn`): no charge, breaker untold.
        return fallback("NOT_SENT", model_id=_model_id(client))
    except InvalidModelResponse:
        record_breaker(client, None)  # the provider answered
        failed["model_id"] = _model_id(client)
        return fallback("INVALID_CHOICE", called=True, **failed)
    except Exception as error:  # noqa: BLE001 - any failure gives the authored first candidate
        record_breaker(client, getattr(error, "category", "UNKNOWN"))
        failed["model_id"] = _model_id(client)
        return fallback("PROVIDER_ERROR", called=True, **failed)
    record_breaker(client, None)
    input_tokens, output_tokens = charged_tokens(request, response, client)
    usage = {
        "model_id": response.model_id or _model_id(client),
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
    }
    if response.guardrail_intervened:
        return fallback("GUARDRAIL", called=True, **usage)
    output = response.output
    picked = output.get("candidateId") if isinstance(output, dict) else None
    if not isinstance(output, dict) or set(output) != {"candidateId"}:
        picked = None
    chosen = next((c for c in found if isinstance(picked, str) and c.id == picked), None)
    if chosen is None:
        return fallback("INVALID_CHOICE", called=True, **usage)
    return Choice(chosen, "AI", "", True, **usage)


def _model_id(client) -> str:
    served_by = getattr(client, "served_by", None)
    return getattr(served_by, "model_id", "") or getattr(client, "model_id", "") or ""


# --- the draft -----------------------------------------------------------------------------------


def note_for(base: Quest, seed: str, catalog_version: str, choice: Choice) -> str:
    c = choice.candidate
    return (
        f"AI-07 assembly: base {base.slug}; seed {seed}; catalog {catalog_version}; "
        f"validator v{VALIDATOR_VERSION}; plan v{VERSION}; prompt v{ASSEMBLY_PROMPT_VERSION}; "
        f"choice {choice.source} {c.id}; adds {c.objective.get('id')} to {c.stage_id}."
    )[:300]


def assemble(base: Quest, *, user, seed: str | None = None) -> ContentRevision:
    """A draft revision of `base` from one valid candidate. Never publishes.

    Raises `authoring.NotPermitted` without EDIT permission (before anything else, so no model
    call is made), and `AssemblyRefused` when no draft can be made."""
    if not may_assemble(user):
        raise authoring.NotPermitted("Assembling a quest needs the edit_content_draft permission.")
    seed = seed or secrets.token_hex(8)
    if not isinstance(seed, str) or SEED.fullmatch(seed) is None:
        raise AssemblyRefused("SEED")
    catalog_version = current_catalog_version()
    if not catalog_version:
        raise AssemblyRefused("NO_CATALOG")
    found = candidates(base, seed, catalog_version)
    if not found:
        _log(base, seed, catalog_version, outcome="NO_CANDIDATE")
        raise AssemblyRefused("NO_CANDIDATE")
    choice = choose(base, found, user, seed)
    draft = authoring.create_draft(
        base,
        choice.candidate.body,
        user=user,
        note=note_for(base, seed, catalog_version, choice),
    )
    _log(
        base,
        seed,
        catalog_version,
        outcome=f"DRAFT_{choice.source}",
        reason=choice.reason,
        candidates=len(found),
        called=choice.called,
        model_id=choice.model_id,
        input_tokens=choice.input_tokens,
        output_tokens=choice.output_tokens,
        revision=str(draft.pk),
    )
    return draft


def _log(base: Quest, seed: str, catalog_version: str, **fields) -> None:
    """Ids, versions, the outcome and token counts only."""
    logger.info(
        "ai.assembly",
        extra={
            "assembly": {
                "baseQuestId": base.slug,
                "seed": seed,
                "catalogVersion": catalog_version,
                "validatorVersion": VALIDATOR_VERSION,
                "planVersion": VERSION,
                "promptVersion": ASSEMBLY_PROMPT_VERSION,
                **fields,
            }
        },
    )
