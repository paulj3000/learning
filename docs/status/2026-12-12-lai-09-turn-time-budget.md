# LAI-09: total time budget per AI turn (audit item 5.1, timeouts)

**Status:** Development Complete (draft PR). Not merged, not deployed, no owner acceptance.

- **Gap closed:** before this change a turn had no overall time limit. The Bedrock read timeout
  (10 s) and SDK attempts (2) bounded one call, but a routed fallback target could double the
  wait, and a first-call timeout of up to 60 s was outside any limit.
- **Change:** one wall-clock budget per turn, `LAI_AI_TURN_BUDGET_SECONDS` (default 40 s, range
  5 to 120 s), counted from the start of `run_turn` and carried on `ModelRequest.deadline`
  (`lai/apps/ai/providers/deadline.py`).
  - Bedrock lowers its SDK attempts until the worst case fits in what is left: connect plus read
    timeout per attempt, plus botocore's largest standard-mode back-off. When not even one attempt
    fits, it makes no call and raises `TurnBudgetExceeded`. A first call whose longer timeout does
    not fit is made as a normal call instead.
  - The router skips the fallback target when that target's shortest call no longer fits, and the
    first target's error stands. If the deadline passes between the check and the fallback call,
    the first target's real failure is reported, not the budget refusal.
  - The pipeline audits a turn that ran out of time as TIMEOUT with authored fallback content. No
    call is made, nothing is charged and the circuit breaker is not told. An out-of-range budget
    fails closed as CONFIGURATION, also with no call.
- **Contracts:** no response shape, schema version, endpoint, model field or migration changes.
  `ModelRequest` gains an optional `deadline` field (default None). Callers without a deadline,
  such as Question Studio, the live check and older tests, behave exactly as before. The deadline
  is never sent to a model and never part of a cache key.
- **Settings:** the budget is read with a safe default in `deadline.py`, not declared in
  `config/settings/base.py`, so this branch does not conflict with LAI-AI-20 (#304). Wiring the
  environment variable is integration work.
- **Tests:** `apps/ai/tests/test_turn_time_budget.py` (32 passed) covers the setting, the attempt
  plan, the no-call refusal, the cold path, the per-attempt SDK clients, the router's fallback
  skip and the pipeline's audit, charge and breaker behaviour. The regression run across
  `apps/ai`, `question_studio`, `npcs`, `game_sessions` and `education` gave 2,202 passed and
  2 skipped, run with `POSTGRES_DB=lai_lai09` and `-n 4`.
- **Lambda worker:** `lambda/build.py` vendors `base.py`, `bedrock.py` and `structured.py` into
  the Studio jobs worker, which has no Django. The first commit's `bedrock.py` imported
  `deadline.py`, which imports Django, and broke that package (`tests/lambda` failed on import).
  Fixed: `TurnBudgetExceeded` and `remaining()` now live in `base.py`. A test now refuses any
  relative import outside the vendored set, and `tests/lambda` passes (216).
- **Deferred to merge readiness:** full suite, full lint, build, and live Bedrock latency evidence
  for choosing the budget (owner gate; no live calls were made).
