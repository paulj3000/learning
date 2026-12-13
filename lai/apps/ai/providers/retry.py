"""The retry policy for AI model calls, in one place (LAI-09 audit item: retry policy).

There are exactly two policies, because there are two kinds of caller.

**Live turns** (companion, tutor, NPC and every other `run_turn` route), where a child is waiting:

1. The application never sends the same request to the same target twice
   (`app_attempts_per_target` is 1).
2. The provider SDK may retry inside one call: Bedrock uses botocore `standard` mode with
   `LAI_AI_MAX_ATTEMPTS` attempts (1 to 3). Attempts are lowered so the call fits in the turn's
   time budget (`deadline.py`).
3. At most one other target, the route's fallback (`max_targets` is 2), is tried. That happens
   only after a failure in `retry_on` (THROTTLED, UNAVAILABLE, TIMEOUT), and only when the
   fallback's shortest call still fits in the time budget.
4. A target whose circuit breaker is open is not called (`services/circuit.py`). The router
   records every target it called with that target's breaker, so a failing primary trips its
   breaker even while the fallback answers, and later turns go straight to the fallback. When
   every target's breaker is open, the turn is CIRCUIT_OPEN with no call.
5. Never retried, and never sent to the fallback: a Guardrail intervention (a blocked turn is not
   shopped to another model), an invalid or truncated reply, a privacy refusal, a configuration
   or access error, a rejected request, and a turn whose time budget is spent.

**Question Studio chunks** (staff authoring; no child waiting; ADR-044):
`apps/jobs/core/tasks.py:call_chunk` makes up to `LAI_STUDIO_MAX_ATTEMPTS` (1 to 5) attempts per
chunk on top of the SDK's attempts, for `STUDIO_RETRYABLE`. That set is `retry_on` plus
INVALID_RESPONSE and TRUNCATED, because a fresh generation can succeed where one reply did not.
It lives in `jobs/core` because the Lambda worker cannot import Django. A test keeps it a superset
of `retry_on`. In the Lambda worker an attempt after a THROTTLED, UNAVAILABLE or TIMEOUT failure
first waits (`backoff_seconds`: 1, 2, 4, then 8 s at most, half of it jitter), and only while the
wait and a whole attempt fit in the function's remaining time; Django's in-process runners do not
wait. The worker's Bedrock client runs the same outbound privacy review as Django's. A staff
retry of a batch (`retry_batch`) is a separate, permissioned action.
"""

from dataclasses import dataclass

from .base import RETRYABLE_CATEGORIES


@dataclass(frozen=True, slots=True)
class RetryPolicy:
    name: str
    app_attempts_per_target: int
    max_targets: int
    retry_on: frozenset[str]

    def moves_on(self, category: str) -> bool:
        """Whether a failure with this category may be followed by the next target."""
        return category in self.retry_on


LIVE_TURN = RetryPolicy(
    name="live-turn",
    app_attempts_per_target=1,
    max_targets=2,
    retry_on=RETRYABLE_CATEGORIES,
)
