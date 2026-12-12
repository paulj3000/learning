"""The total time budget for one AI turn (LAI-09 audit item: timeouts).

A child is waiting for every turn, so the whole turn has one wall-clock budget,
`LAI_AI_TURN_BUDGET_SECONDS` (default 40, from 5 to 120). The pipeline starts the clock when the
turn starts and puts the deadline on the `ModelRequest`. Each layer that could wait spends only
what is left:

* the router (`routing.py`) tries the fallback target only if that target's shortest possible
  call still fits in what is left;
* the Bedrock client (`bedrock.py`) lowers its SDK attempts so that the worst case of every
  attempt, connect and read timeouts and the SDK's retry back-off included, fits in what is left,
  and makes no call at all when not even one attempt fits (`TurnBudgetExceeded`).

So the model part of a turn never waits longer than the budget, whatever the per-call timeout,
attempt count, first-call timeout or fallback route is set to. The default keeps today's default
call (10 s read timeout, 2 attempts: 36 s in the worst case) whole, and stops a second target from
doubling it.

The budget is read here, not in `config/settings/base.py`, so it has a safe default before the
environment variable is wired (integration work, like the cost settings were at first). A request
without a deadline (Question Studio, the live check, tests) is not limited by this module.
"""

import time

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

from .base import ProviderTimeout

SETTING = "LAI_AI_TURN_BUDGET_SECONDS"
DEFAULT_SECONDS = 40
BOUNDS = (5, 120)


class TurnBudgetExceeded(ProviderTimeout):
    """The turn's time budget is spent, so no call was made: nothing reached the provider,
    nothing is charged and the provider's circuit breaker is not told (the provider did not
    fail). The audit row says TIMEOUT."""


def budget_seconds() -> float:
    """The configured budget. An out-of-range value fails closed (ImproperlyConfigured)."""
    value = getattr(settings, SETTING, DEFAULT_SECONDS)
    low, high = BOUNDS
    if isinstance(value, bool) or not isinstance(value, int | float) or not low <= value <= high:
        raise ImproperlyConfigured(f"{SETTING} must be a number of seconds from {low} to {high}.")
    return float(value)


def deadline_from(started: float) -> float:
    """The monotonic time by which the turn's model work must be done."""
    return started + budget_seconds()


def remaining(deadline: float | None, now: float | None = None) -> float | None:
    """Seconds left before `deadline` (never negative), or None when there is no deadline."""
    if deadline is None:
        return None
    return max(0.0, deadline - (time.monotonic() if now is None else now))
