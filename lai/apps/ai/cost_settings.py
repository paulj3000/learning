"""Cost-control settings for AI turns (LAI-AI-17; docs/AI_COST_CONTROLS.md).

`config/settings/base.py` declares each of these from the environment with the same defaults and
bounds (LAI-AI-20; a test keeps the two in step). They are still read through `get()`, which
re-checks the bounds on every turn and falls back to `DEFAULTS` when a setting is absent (a
settings module that does not import `base.py`, or a test that removes it).

* Token budgets are on by default and generous: they only stop a runaway session or child.
* The response cache is **off** by default: turning it on is an owner decision, because it makes a
  reused reply deterministic for identical requests.
* The circuit breaker is on by default: it only engages after repeated provider failures, and it
  only ever replaces a model call with the authored fallback.
"""

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

DEFAULTS: dict[str, int | bool] = {
    # Model tokens (input plus output) per day. A turn is about 1.5k to 2.3k tokens, so these
    # allow about 50 turns per session and about 175 per child before authored content takes over.
    "LAI_AI_SESSION_TOKENS_PER_DAY": 120_000,
    "LAI_AI_CHILD_TOKENS_PER_DAY": 400_000,
    # In-process response cache for routes whose request holds no child data.
    "LAI_AI_RESPONSE_CACHE_ENABLED": False,
    "LAI_AI_RESPONSE_CACHE_TTL_SECONDS": 3600,
    "LAI_AI_RESPONSE_CACHE_MAX_ENTRIES": 2000,
    # Circuit breaker: this many provider failures (timeout, throttle, unavailable) within the
    # window open it for `OPEN_SECONDS`. 0 failures turns the breaker off.
    "LAI_AI_BREAKER_FAILURES": 5,
    "LAI_AI_BREAKER_WINDOW_SECONDS": 30,
    "LAI_AI_BREAKER_OPEN_SECONDS": 30,
}

BOUNDS: dict[str, tuple[int, int]] = {
    "LAI_AI_SESSION_TOKENS_PER_DAY": (1_000, 5_000_000),
    "LAI_AI_CHILD_TOKENS_PER_DAY": (1_000, 20_000_000),
    "LAI_AI_RESPONSE_CACHE_TTL_SECONDS": (1, 86_400),
    "LAI_AI_RESPONSE_CACHE_MAX_ENTRIES": (1, 100_000),
    "LAI_AI_BREAKER_FAILURES": (0, 1_000),
    "LAI_AI_BREAKER_WINDOW_SECONDS": (1, 3_600),
    "LAI_AI_BREAKER_OPEN_SECONDS": (1, 3_600),
}


def get(name: str):
    """The configured value, or the default. An out-of-range value fails closed."""
    value = getattr(settings, name, DEFAULTS[name])
    if name in BOUNDS:
        low, high = BOUNDS[name]
        if isinstance(value, bool) or not isinstance(value, int) or not low <= value <= high:
            raise ImproperlyConfigured(f"{name} must be an integer between {low} and {high}.")
    elif not isinstance(value, bool):
        raise ImproperlyConfigured(f"{name} must be True or False.")
    return value


def check_all() -> None:
    """Raises ImproperlyConfigured when any cost setting is out of range (the pipeline then
    fails closed for that turn, with no model call)."""
    for name in DEFAULTS:
        get(name)
