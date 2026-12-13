"""A per-process circuit breaker around the model provider (LAI-AI-17).

The provider's own timeouts bound one call (`LAI_AI_TIMEOUT_SECONDS` times `LAI_AI_MAX_ATTEMPTS`),
but during an outage every turn would still wait that long, and still pay for retries, before
falling back. The breaker bounds the whole outage instead: after `LAI_AI_BREAKER_FAILURES`
transient failures (timeout, throttle, unavailable) within `LAI_AI_BREAKER_WINDOW_SECONDS`, it
opens for `LAI_AI_BREAKER_OPEN_SECONDS`, and turns get the authored fallback immediately
(`ERROR` / `CIRCUIT_OPEN`, no model call, no usage counted). When the pause ends, the next call
is a probe: a success closes the breaker, a failure reopens it at once.

State is per model client, so per process and per provider configuration (the provider factory
keeps one Bedrock client per configuration; a new configuration starts closed). A routed turn
asks and tells each target's breaker through the router (`providers/retry.py`), so a failing
primary is skipped while its fallback still serves. It is not shared
across instances on purpose: each instance learns about an outage from its own calls within a
few turns, and a stale shared flag could not then stop every instance at once. Configuration and
request errors (access denied, rejected requests) do not trip it: they are not transient.
"""

import threading
import time
import weakref
from collections import deque
from dataclasses import dataclass, field

from .. import cost_settings
from ..providers.base import RETRYABLE_CATEGORIES

#: Failures that trip the breaker: the provider's own transient categories.
TRANSIENT = RETRYABLE_CATEGORIES


@dataclass
class _State:
    failures: deque = field(default_factory=deque)
    open_until: float = 0.0
    probing: bool = False
    # While a probe is in flight, other turns do not probe too (`acquire`). A lease, not a
    # flag, so a probe whose outcome is never recorded cannot hold the breaker shut for good.
    probe_until: float = 0.0


_states: "weakref.WeakKeyDictionary[object, _State]" = weakref.WeakKeyDictionary()
_lock = threading.Lock()


def _state(client) -> _State | None:
    try:
        return _states.setdefault(client, _State())
    except TypeError:  # a client that cannot be weakly referenced: no breaker
        return None


def is_open(client, now: float | None = None) -> bool:
    if cost_settings.get("LAI_AI_BREAKER_FAILURES") == 0:
        return False
    now = time.monotonic() if now is None else now
    with _lock:
        state = _state(client)
        return state is not None and now < state.open_until


def acquire(client, now: float | None = None) -> bool:
    """Whether this turn may call `client` now. Like `not is_open`, except that after a pause
    only one turn at a time gets to probe the recovering provider: the others are refused until
    its outcome is recorded or `LAI_AI_BREAKER_OPEN_SECONDS` pass. The router calls this once,
    right before the call; checks that only look (the pipeline's) use `is_open`."""
    if cost_settings.get("LAI_AI_BREAKER_FAILURES") == 0:
        return True
    now = time.monotonic() if now is None else now
    with _lock:
        state = _state(client)
        if state is None:
            return True
        if now < state.open_until:
            return False
        if state.probing:
            if now < state.probe_until:
                return False
            state.probe_until = now + cost_settings.get("LAI_AI_BREAKER_OPEN_SECONDS")
        return True


def release(client) -> None:
    """Give back a probe taken by `acquire` when no call was made (a privacy refusal, or the
    turn budget ran out first), so the next turn may probe at once instead of after the lease."""
    with _lock:
        state = _state(client)
        if state is not None:
            state.probe_until = 0.0


def record(client, failure_category: str | None, now: float | None = None) -> None:
    """Records one call's outcome: None for an answer (any answer), else its failure category."""
    threshold = cost_settings.get("LAI_AI_BREAKER_FAILURES")
    if threshold == 0:
        return
    now = time.monotonic() if now is None else now
    window = cost_settings.get("LAI_AI_BREAKER_WINDOW_SECONDS")
    pause = cost_settings.get("LAI_AI_BREAKER_OPEN_SECONDS")
    with _lock:
        state = _state(client)
        if state is None:
            return
        state.probe_until = 0.0  # any recorded outcome ends a probe
        if failure_category not in TRANSIENT:
            if failure_category is None:
                state.failures.clear()
                state.probing = False
            return
        state.failures.append(now)
        while state.failures and state.failures[0] <= now - window:
            state.failures.popleft()
        if state.probing or len(state.failures) >= threshold:
            state.open_until = now + pause
            state.probing = True
            state.failures.clear()


def reset() -> None:
    """Forget every breaker (tests, and an operator shell after an incident)."""
    with _lock:
        _states.clear()
