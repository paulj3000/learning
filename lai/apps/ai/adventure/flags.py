"""Feature flags for the AI Adventure Engine (LAI-AI-02).

The engine's own flags sit *inside* the global AI controls, never beside them. In order:

1. `LAI_AI_ADVENTURE_ENGINE_ENABLED` (default False): the engine answers at all. Off means every
   signal gets `source: "DISABLED"` and no component; the host keeps its own authored default.
2. `LAI_AI_ADVENTURE_ENGINE_REALMS` (default empty): the realm allowlist. A realm not listed is
   DISABLED even when the engine is on, so each realm is turned on deliberately (AI-01 gap G6).
3. `LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE` (default False): whether a model may choose among
   eligible components. Off, the engine is fully deterministic (the default component, no model
   call, no audit row, no cost), which is how a realm is tried before any model spend.
4. `LAI_AI_ADVENTURE_PACING_ENABLED` (default False): whether the deterministic v2 pacing rule
   (`pacing.py`, LAI-AI-27) runs at all. Owner decision OD-11 (2026-12-12): pacing ships behind
   this flag, off until it is validated and separately approved. Off, `pacing_fields` returns
   None and reads nothing, exactly as when the engine is off.
5. `LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED` (default False): whether the director may name an
   optional objective of the child's current quest stage as a v3 `routeVariant`
   (`game_sessions/route_variants.py`, LAI-AI-06 slice D4). Owner decision OD-30 (2026-12-13):
   added now, behind this flag, off by default. Off, `route_variant` returns None and reads
   nothing.

Then the shared pipeline applies the global controls to any model call: the parent's
`ChildProfile.ai_enabled`, `LAI_AI_PROVIDER=disabled`, the `AIServiceControl` kill switch and the
shared usage limits. Every one of those yields the deterministic default, never an error.

A child whose parent turned AI off still gets the deterministic default (authored words, no
model call, no audit row), exactly as the Castle Director does: the authored experience is the
same for every child, and only the model's choice is withheld.

`config/settings/base.py` declares all five from the environment with these same defaults
(LAI-AI-20, LAI-AI-27 for pacing and LAI-AI-06 for route variants;
`LAI_AI_ADVENTURE_ENGINE_REALMS` is comma-separated there). They are still read with defaults
here, so an absent setting keeps the engine off. Nothing in code turns them on.
"""

from __future__ import annotations

from django.conf import settings


def engine_enabled() -> bool:
    return bool(getattr(settings, "LAI_AI_ADVENTURE_ENGINE_ENABLED", False))


def enabled_realms() -> frozenset[str]:
    realms = getattr(settings, "LAI_AI_ADVENTURE_ENGINE_REALMS", ())
    if isinstance(realms, str):  # tolerate a comma-separated environment value
        realms = realms.split(",")
    return frozenset(r.strip() for r in realms if isinstance(r, str) and r.strip())


def model_choice_enabled() -> bool:
    return bool(getattr(settings, "LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE", False))


def engine_enabled_for(realm_id: str) -> bool:
    """Whether the engine answers in this realm at all."""
    return engine_enabled() and realm_id in enabled_realms()


def pacing_enabled() -> bool:
    """Whether v2 pacing may run (OD-11: default off; turning it on is an owner decision)."""
    return bool(getattr(settings, "LAI_AI_ADVENTURE_PACING_ENABLED", False))


def route_variants_enabled() -> bool:
    """Whether a v3 route variant may be named (OD-30: default off)."""
    return bool(getattr(settings, "LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED", False))
