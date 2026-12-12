# LAI-09: explicit retry policy for AI model calls (audit item 5.2)

**Status:** Development Complete (draft PR, stacked on the turn time budget PR #375). Not merged,
not deployed, no owner acceptance.

- **Gap closed:** retries were botocore-only, with no stated policy. Two documented limits of the
  routed breaker are also fixed:
  - a primary failure followed by a successful fallback was recorded only as the success, so a
    throttled primary was tried first on every turn;
  - an open primary breaker refused the turn without trying a healthy fallback.
- **Policy, in one place:** `lai/apps/ai/providers/retry.py`.
  - For live turns: no application-level re-send to the same target; the SDK's attempts are
    bounded by the turn budget; at most one fallback, only after THROTTLED, UNAVAILABLE or
    TIMEOUT and only within the budget. Nothing else is ever retried or shopped to another
    model: Guardrail blocks, invalid or truncated replies, privacy refusals, configuration and
    access errors, rejected requests, or a spent budget.
  - For Question Studio, the policy describes `jobs/core` `call_chunk`. That code is unchanged
    because the Lambda worker cannot import Django; a test keeps its retry set a superset of the
    live set.
- **Router:** the pipeline hands it `services.circuit`. It skips an open target and records every
  target it calls with that target's own breaker. A turn is CIRCUIT_OPEN, with no call and
  nothing charged, only when every target's breaker is open.
- **Contracts:** no response shape, schema version, endpoint, model field or migration changes.
  `RoutedModelClient` takes an optional `breaker`; without one it behaves as before.
- **Tests:** `apps/ai/tests/test_retry_policy.py` (20 passed). The regression run across
  `apps/ai`, `question_studio`, `npcs`, `game_sessions`, `education` and `jobs` gave 2,368 passed
  and 2 skipped, run with `POSTGRES_DB=lai_lai09` and `-n 4`.
- **Follow-up, not done:** Studio chunk attempts have no back-off between them. Changing that
  means changing the Lambda worker in `jobs/core`, which needs a coordinated release.
- **Deferred to merge readiness:** full suite, full lint and build.
