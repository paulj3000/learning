"""The AI Adventure Engine's decision service (LAI-AI-02; docs/ai/AI_ADVENTURE_ENGINE.md).

One validated `lai.adventure-signal` in, one `lai.adventure-decision` out. The steps, in order:

1. Feature flags (`adventure.flags`): engine off or realm not allowlisted gives
   `source: "DISABLED"` and no component. No model call, no audit row.
2. Eligibility (`adventure.components`): the server alone computes which authored components may
   answer this signal for this child's age band, and the deterministic default among them.
   Nothing eligible gives `source: "FALLBACK"` and no component.
3. Model choice, only when `LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE` is on and there is more than
   one candidate: a `TurnSpec` for the one shared pipeline (`run_turn`), so the parent switch,
   provider switch, kill switch, usage limits, Guardrail, output policy, audit and metrics all
   apply unchanged. The model sees only candidate ids, kinds and mood tags (never the words,
   never child data) and answers with one id; `validate_choice` requires it to be eligible.
   Every failure path in the pipeline returns the deterministic default.
4. The decision carries the chosen component's authored lines for the child's band, and is
   checked against the v1 contract before it leaves.

This module writes nothing but what `run_turn` writes (one audit row, a safety event when one
applies, and usage counters). It never writes progress, scores, rewards, unlocks, mastery, quest
state or physics, and a decision has no field that could carry any of them.
"""

from __future__ import annotations

import logging
from functools import partial

from ..adventure import components, contracts, flags
from ..models import ContextSource, RouteName
from ..prompts import ADVENTURE_DIRECTOR_PERSONA
from .pipeline import TurnSpec, run_turn

logger = logging.getLogger("lai.ai")

REPLY_FIELDS = (
    "componentId (string, copied exactly from candidates), "
    "safetyDisposition (ALLOW, REDIRECT or STOP)."
)

#: The closed audit `input_category` for this route.
INPUT_CATEGORY = "ADVENTURE_DIRECTOR"

#: At most this many candidates (the best by the default order) go to the model, bounding tokens.
MAX_CANDIDATES = 8


def turn_for(component: dict, band: str) -> dict:
    """The pipeline turn for one component. `spokenText` is the authored lines joined, so the
    pipeline's output-policy check also guards authored-copy regressions."""
    return {
        "componentId": component["id"],
        "spokenText": " ".join(component["lines"][band]),
        "safetyDisposition": "ALLOW",
    }


def build_spec(child, signal: dict, candidates: list[dict], default: dict) -> TurnSpec:
    band = child.age_band
    turns = {c["id"]: turn_for(c, band) for c in candidates}
    default_turn = turn_for(default, band)
    return TurnSpec(
        route="adventure",
        route_name=RouteName.ADVENTURE_DIRECTOR,
        persona=ADVENTURE_DIRECTOR_PERSONA,
        output_schema=contracts.CHOICE_OUTPUT_SCHEMA,
        schema_name="adventure_director",
        output_schema_version=contracts.CHOICE_OUTPUT_SCHEMA_VERSION,
        input_category=INPUT_CATEGORY,
        disposition_category="adventure-director",
        context_source=ContextSource.DJANGO_CATALOG,
        # Every value here is server-authored or from a closed set: the realm id matched an
        # authored component, and the signal type is a contract enum. No client id, no text.
        trusted_context={
            "ageBand": band,
            "realmId": default["realmId"],
            "signal": signal["type"],
            "candidates": [{"id": c["id"], "kind": c["kind"], "tag": c["tag"]} for c in candidates],
        },
        untrusted_context={},
        reply_fields=REPLY_FIELDS,
        validate=partial(contracts.validate_choice, eligible=turns, default_turn=default_turn),
        fallback=lambda _reuse: dict(default_turn),
        redirect=lambda disposition: {**default_turn, "safetyDisposition": disposition},
        fake_hints={"candidateIds": [c["id"] for c in candidates]},
        # The session UUID bounds turns per session (`usage.admit`) and correlates the audit row.
        session_id=signal["sessionRef"] or "",
        step_id=f"{default['realmId']}:{signal['type']}"[:100],
        # LAI-AI-17: age band, realm, signal type and catalog candidates only (the session id is
        # never in the prompt), so a reply is reusable across children.
        cacheable=True,
    )


def _checked(decision: dict, default_component: dict) -> dict:
    """Defence in depth: a decision that fails the v1 contract is never sent. The default comes
    next, and no component at all last (the host keeps its own authored line)."""
    signal_id = decision["signalId"]
    for candidate in (
        decision,
        contracts.decision(signal_id, "FALLBACK", default_component),
        contracts.decision(signal_id, "FALLBACK", None),
    ):
        if not contracts.validate_decision(candidate):
            return candidate
        # The component id only: never the copy.
        logger.error(
            "ai.adventure decision failed its contract",
            extra={"component_id": (candidate["component"] or {}).get("componentId", "")},
        )
    raise AssertionError("unreachable: an empty FALLBACK decision is always valid")


def decide(child, signal: dict) -> dict:
    """The decision for one signal that already passed `contracts.validate_signal`."""
    return decide_with_call(child, signal)[0]


def decide_with_call(child, signal: dict) -> tuple[dict, bool]:
    """`decide`, and whether it asked the shared pipeline for a model choice (`run_turn` ran,
    whatever its outcome). A composer passes the second value to the pacing choice
    (`director_pacing.choose(model_call_spent=...)`), so a signal costs at most one model call
    (manager ruling for AI-08, 2026-12-13)."""
    signal_id = signal["signalId"]
    if not flags.engine_enabled_for(signal["realmId"]):
        return contracts.decision(signal_id, "DISABLED", None), False

    band = child.age_band
    candidates = components.eligible(components.catalog(), signal, band)[:MAX_CANDIDATES]
    default = components.default_component(candidates)
    if default is None:
        return contracts.decision(signal_id, "FALLBACK", None), False

    source, chosen, called = "FALLBACK", default, False
    if len(candidates) > 1 and flags.model_choice_enabled():
        called = True
        result = run_turn(child, build_spec(child, signal, candidates, default))
        by_id = {c["id"]: c for c in candidates}
        source = result.source
        chosen = by_id.get(result.turn.get("componentId"), default)
    decision = contracts.decision(signal_id, source, components.public_component(chosen, band))
    return _checked(decision, components.public_component(default, band)), called
