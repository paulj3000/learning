## LAI-AI-06 hardening: `model_call_spent` is required (2026-12-13)

**Status:** Development Complete, awaiting LAI-09's review. LAI-10, branch
`feature/LAI-10-ai-06-model-call-spent-required`, from `main` `e2511adf`. Not owner accepted.

This is the manager's ruling on LAI-09's note on #456, recorded as an AI-08 gate item. It is
AI-06 hardening, not AI-08 pilot work, which stays gated by OD-5.

- **Change:** `director_pacing.choose`'s `model_call_spent` is a required keyword-only argument
  with no default. A composer that forgets it raises `TypeError` instead of silently making a
  second model call. There is no production caller yet; the tests pass it explicitly.
- **Tests:**
  - `TestModelCallSpentIsRequired`, 2 tests: omitting the argument raises `TypeError`, and the
    argument has no default.
  - `TestAtMostOneRunTurnPerSignal`, 32 tests. They count `run_turn` in both modules over every
    combination of: model choice on or off; pacing on or off; one or four component candidates;
    two pacing options or one; the first call answering or failing. A turn runs at most once,
    and `called` is true exactly when the component choice ran.
  - Results: `test_director_model_choice.py` gave 103 passed. `apps/ai` with the director API,
    outage and route-variant tests gave **1609 passed**.
  - Vacuity: removing the guard fails 2 matrix cases (both choices on, with two options and
    four candidates). Restoring the default fails both "required" tests.
  - `ruff` clean.
- **Docs:** the evidence record's AI-08 gate items and `AI_COST_CONTROLS.md`.
- **Deferred to merge readiness:** CI and the full gates. No AWS call was made.
