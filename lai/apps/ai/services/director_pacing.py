"""The director's optional model choice of pace (LAI-AI-06, slice D3).

Plan: docs/engineering/ai-06-07-design-test-plan.md section 2.2. D2 (`adventure/pacing.py`)
decides the pace from server records alone. D3 may let a model pick among the values D2 marks
eligible (`pacing.eligible_pacing`: D2's own value and, when the evidence shows some difficulty,
the one step gentler; never faster). The steps:

1. Flags: the engine, the realm allowlist and `LAI_AI_ADVENTURE_PACING_ENABLED` (OD-11) must all
   be on, or this returns None and reads nothing.
2. D2's inputs (adaptive play off, or a read failure, give the band default `STEADY`).
3. Only when `LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE` is on and there is more than one option: a
   `TurnSpec` for the one shared pipeline (`run_turn`), so the parent switch, provider switch,
   kill switch, usage limits and budgets, breaker, Guardrail, audit and metrics all apply
   unchanged. The model sees closed values only: the age band, realm, signal type, the options
   and a summary of the recent evidence as small counts and server enums. Never a name, id,
   session or free text. `validate_pacing_choice` requires an eligible value; every failure path
   in the pipeline gives D2's value.
4. The hint offer follows the chosen pace by D2's own rule (`choose_hint_offer`): only an
   eligible authored `HINT_OFFER`, and none at `STEADY`.

Writes nothing but what `run_turn` writes (one audit row, a safety event when one applies, and
usage counters). Nothing serves a v2 decision yet: the first consumer is AI-08 (Treasure Rush).
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from functools import partial

from ..adventure import contracts_v2, flags, pacing
from ..models import ContextSource, RouteName
from ..prompts import ADVENTURE_PACING_PERSONA
from .pipeline import TurnSpec, run_turn

REPLY_FIELDS = (
    "pacing (string, copied exactly from options), safetyDisposition (ALLOW, REDIRECT or STOP)."
)

#: The closed audit `input_category` for this choice (the route name is the director's).
INPUT_CATEGORY = "ADVENTURE_DIRECTOR_PACING"


@dataclass(frozen=True)
class PacingChoice:
    source: str  # "AI" or "FALLBACK"
    pacing: str
    hint_offer: dict | None

    def fields(self) -> dict:
        """The two v2 fields."""
        return {"pacing": self.pacing, "hintOffer": self.hint_offer}


def evidence_summary(inputs: pacing.PacingInputs) -> dict:
    """What the model may know about the child's recent tries: two small counts and two server
    enums. No row, date, id or text."""
    return {
        "missesInRow": pacing.misses_in_row(inputs.recent),
        "hintedSuccesses": pacing.hinted_successes(inputs.recent),
        "skillStatus": inputs.status,
        "errorPattern": inputs.error_pattern,
    }


def build_spec(
    child, signal: dict, inputs: pacing.PacingInputs, options: tuple[str, ...]
) -> TurnSpec:
    default = options[0]
    default_turn = contracts_v2.pacing_turn(default)
    return TurnSpec(
        route="adventure",
        route_name=RouteName.ADVENTURE_DIRECTOR,
        persona=ADVENTURE_PACING_PERSONA,
        output_schema=contracts_v2.PACING_CHOICE_OUTPUT_SCHEMA,
        schema_name="adventure_director_pacing",
        output_schema_version=contracts_v2.PACING_CHOICE_OUTPUT_SCHEMA_VERSION,
        input_category=INPUT_CATEGORY,
        disposition_category="adventure-director-pacing",
        context_source=ContextSource.DJANGO_CATALOG,
        # Every value is server-computed or from a closed set: the realm id passed the allowlist,
        # the signal type is a contract enum, the options are pacing values, and the evidence is
        # two counts of at most five and two server enums. No client id, no text.
        trusted_context={
            "ageBand": child.age_band,
            "realmId": signal["realmId"],
            "signal": signal["type"],
            "options": list(options),
            "evidence": evidence_summary(inputs),
        },
        untrusted_context={},
        reply_fields=REPLY_FIELDS,
        validate=partial(contracts_v2.validate_pacing_choice, eligible=options, default=default),
        fallback=lambda _reuse: dict(default_turn),
        redirect=lambda disposition: contracts_v2.pacing_turn(default, disposition),
        fake_hints={"pacingOptions": list(options)},
        # The session UUID bounds turns per session (`usage.admit`) and correlates the audit row.
        session_id=signal["sessionRef"] or "",
        step_id=f"{signal['realmId']}:{signal['type']}:pacing"[:100],
        # Closed values only (the session id is never in the prompt), so a reply is reusable
        # across children with the same summary.
        cacheable=True,
    )


def choose(
    child,
    signal: dict,
    *,
    skill_id: str,
    eligible_components: Sequence[dict] = (),
    now: str | None = None,
    model_call_spent: bool,
) -> PacingChoice | None:
    """The pace and hint offer for one signal that already passed `contracts.validate_signal`,
    or None when pacing or the engine is off here.

    `model_call_spent`: the signal already had its one model call (the component choice,
    `adventure_director.decide_with_call`). Then D2's value is used and no call is made, so a
    signal costs at most one model call (manager ruling for AI-08, 2026-12-13). Required, with
    no default, so a composer that forgets to pass it fails loudly instead of making two calls
    (LAI-09 on #456)."""
    inputs = pacing.pacing_inputs(child, realm_id=signal["realmId"], skill_id=skill_id, now=now)
    if inputs is None:
        return None
    options = pacing.eligible_pacing(inputs)
    source, chosen = "FALLBACK", options[0]
    if len(options) > 1 and flags.model_choice_enabled() and not model_call_spent:
        result = run_turn(child, build_spec(child, signal, inputs, options))
        picked = result.turn.get("pacing")
        if result.source == "AI" and picked in options:
            source, chosen = "AI", picked
    return PacingChoice(source, chosen, pacing.choose_hint_offer(chosen, eligible_components))
