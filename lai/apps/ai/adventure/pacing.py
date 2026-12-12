"""Deterministic director pacing for the v2 decision (LAI-AI-26 contract; LAI-AI-27, slice D2).

This module turns what the server already knows about a child's practice of one skill into the
two bounded v2 fields (`contracts_v2`):

* `pacing`: `STEADY`, `GENTLER` or `SUPPORT_IN_PLACE`. There is no faster value; a confident
  learner simply stays `STEADY`. `SUPPORT_IN_PLACE` means slow the activity down and offer calm
  support where the child already is. It never ends, pauses, time-limits or suggests leaving
  play, and a host must never turn it into a "take a break" prompt (ADR-053; `contracts_v2`).
* `hintOffer`: `{componentId}` of an authored `HINT_OFFER` component the server already found
  eligible, or None.

Inputs are server records only: recent `SkillEvidence` rows (written from server-graded attempts:
result and support level, so attempts and hints used) and the skill's `SkillProgress` status and
error pattern after review decay (`learner.snapshots`). Nothing a client posts, and nothing a
model says, reaches the rule. `decide_pacing` and `choose_hint_offer` are pure, so the same inputs
always give the same output.

Parent switches and flags win:

* pacing off (`flags.pacing_enabled`, `LAI_AI_ADVENTURE_PACING_ENABLED`, default False; owner
  decision OD-11): `pacing_fields` returns None and reads nothing, so the off state changes
  nothing anywhere;
* engine off, or the realm not allowlisted (`flags.engine_enabled_for`): `pacing_fields` returns
  None, which a v2 decision carries as `source: "DISABLED"` with both fields null;
* `adaptive_enabled` off: the band default (`STEADY`, no hint offer), and no evidence is read;
* any read failure: the band default (exception type logged only, ADR-025).

There is no model call here (that is D3, behind `LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE`), no write
of any kind, and nothing consumes this yet.
"""

from __future__ import annotations

import logging
from collections.abc import Sequence
from dataclasses import dataclass

from django.db import DatabaseError

from apps.education import learning_profile
from apps.education.models import SkillEvidence

from . import contracts_v2, flags

logger = logging.getLogger("lai.ai")

STEADY, GENTLER, SUPPORT_IN_PLACE = contracts_v2.PACING

#: Newest rows of evidence the rule looks at, for one skill.
RECENT_EVIDENCE = 5
#: Unsuccessful attempts in a row (newest first) that make the pace gentler, or call for support
#: in place.
GENTLER_MISSES_IN_ROW = 2
SUPPORT_MISSES_IN_ROW = 3
#: Recent successes that needed a hint (support level above 0) that make the pace gentler.
GENTLER_SUPPORTED = 3
#: Server error patterns (`education.mastery.compute_error_pattern`) that ask for a gentler pace.
GENTLER_PATTERNS = frozenset({"STALLED", "NEEDS_SUPPORT"})
#: Skill statuses that count as new to the child: one miss is enough for a gentler pace.
NEW_STATUSES = frozenset({None, "LOCKED", "INTRODUCED"})

_MISS = frozenset({"INCORRECT", "PARTIAL"})
_COUNTED = _MISS | {"CORRECT"}


@dataclass(frozen=True)
class Attempt:
    """One server-graded attempt: `SkillEvidence.result` and `support_level`."""

    result: str
    support_level: int


@dataclass(frozen=True)
class PacingInputs:
    adaptive: bool
    status: str | None = None
    error_pattern: str | None = None
    recent: tuple[Attempt, ...] = ()  # newest first


def band_default() -> dict:
    """What every child gets without evidence: the authored pace, no hint offer."""
    return {"pacing": STEADY, "hintOffer": None}


def _counted(recent: tuple[Attempt, ...]) -> list[Attempt]:
    return [a for a in recent[:RECENT_EVIDENCE] if a.result in _COUNTED]


def misses_in_row(recent: tuple[Attempt, ...]) -> int:
    count = 0
    for attempt in _counted(recent):
        if attempt.result not in _MISS:
            break
        count += 1
    return count


def decide_pacing(inputs: PacingInputs) -> str:
    """The pace for these inputs. Pure, total and never faster than `STEADY`."""
    if not inputs.adaptive:
        return STEADY
    misses = misses_in_row(inputs.recent)
    stalled = inputs.error_pattern == "STALLED"
    if misses >= SUPPORT_MISSES_IN_ROW or (stalled and misses >= GENTLER_MISSES_IN_ROW):
        return SUPPORT_IN_PLACE
    supported = sum(
        1 for a in _counted(inputs.recent) if a.result == "CORRECT" and a.support_level > 0
    )
    if (
        misses >= GENTLER_MISSES_IN_ROW
        or inputs.error_pattern in GENTLER_PATTERNS
        or supported >= GENTLER_SUPPORTED
        or (inputs.status in NEW_STATUSES and misses >= 1)
    ):
        return GENTLER
    return STEADY


def choose_hint_offer(pacing: str, eligible_components: Sequence[dict]) -> dict | None:
    """`{componentId}` of the first eligible `HINT_OFFER`, only when the pace is not `STEADY`.

    `eligible_components` is `components.eligible(...)` for the current signal, already in the
    server's default order; anything that is not a `HINT_OFFER` is ignored, so the rule can never
    offer a component the server did not find eligible.
    """
    if pacing == STEADY:
        return None
    for component in eligible_components:
        if component.get("kind") == "HINT_OFFER":
            return {"componentId": component["id"]}
    return None


def _inputs(child, skill_id: str, *, now: str | None) -> PacingInputs:
    from apps.ai.services import learner  # the shared, decayed snapshot read

    snap = learner.snapshots(child, now=now).get(skill_id)
    rows = (
        SkillEvidence.objects.for_child(child)
        .filter(learning_objective_code=skill_id)
        .order_by("-observed_at", "-pk")
        .values_list("result", "support_level")[:RECENT_EVIDENCE]
    )
    return PacingInputs(
        adaptive=True,
        status=snap.status if snap else None,
        error_pattern=snap.error_pattern if snap else None,
        recent=tuple(Attempt(result, support) for result, support in rows),
    )


def pacing_fields(
    child,
    *,
    realm_id: str,
    skill_id: str,
    eligible_components: Sequence[dict] = (),
    now: str | None = None,
) -> dict | None:
    """The v2 `{pacing, hintOffer}` for this child and skill, or None when pacing or the engine is
    off here.

    Never raises for a read failure and never writes. The caller owns the rest of the decision.
    """
    if not flags.pacing_enabled() or not flags.engine_enabled_for(realm_id):
        return None
    if not learning_profile.adaptive_enabled(child):  # fails closed to False
        return band_default()
    try:
        inputs = _inputs(child, skill_id, now=now)
    except DatabaseError:
        logger.warning("ai.adventure pacing unavailable")
        return band_default()
    pacing = decide_pacing(inputs)
    return {"pacing": pacing, "hintOffer": choose_hint_offer(pacing, eligible_components)}
