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

The bound is computed from the SDK's timeouts (connect plus read timeout, times attempts, plus
retry back-off) and enforced by choosing how many attempts to make. It is not a hard wall-clock
cancel: nothing interrupts a call already in flight. Within those timeouts, the model part of a
turn does not wait longer than the budget, whatever the per-call timeout, attempt count,
first-call timeout or fallback route is set to. The default keeps today's default call (10 s
read timeout, 2 attempts: 36 s in the worst case) whole, and stops a second target from doubling
it.

`config/settings/base.py` declares the budget from the environment with the same default and
bounds (LAI-AI-20; a test keeps the two in step). It is still read through `budget_seconds()`,
which re-checks the bounds on every turn and falls back to the default when the setting is absent.
A request without a deadline (Question Studio, the live check, tests) is not limited by this
module.
"""

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

# Defined in `base.py` (pure Python, vendored into the Lambda worker); re-exported here.
from .base import TurnBudgetExceeded, remaining

__all__ = ["TurnBudgetExceeded", "budget_seconds", "deadline_from", "remaining"]

SETTING = "LAI_AI_TURN_BUDGET_SECONDS"
DEFAULT_SECONDS = 40
BOUNDS = (5, 120)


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
