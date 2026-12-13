## LAI-AI-06 follow-up: at most one model call per signal, and review notes (2026-12-13)

**Status:** Development Complete, awaiting LAI-09's review. LAI-10, branch
`feature/LAI-10-ai-06-one-call-per-signal`, from `main` `aef3ea34`. Not owner accepted.

- **One model call per signal** (the manager's ruling for AI-08):
  - `adventure_director.decide_with_call` returns the decision and whether `run_turn` ran.
    `decide` is unchanged.
  - `director_pacing.choose(model_call_spent=True)` uses D2's value with no call. A failed
    component call still counts as spent.
  - Cost per signal stays at the v1 level, so caps and budgets need no change.
  - Recorded in `docs/AI_COST_CONTROLS.md` section 3, and as AI-08 gate items in the evidence
    record.
- **Route variants (LAI-09's note on #454):** an objective whose adventure has no Place is
  skipped (fail closed), as the AI-07 validator already refuses it.
- **Docs:**
  - The plan's section 2.1 table now records D1 to D4 as merged (#354, #365, #453, #454) and the
    validator as merged (#455).
  - The evidence record's milestone 2 table shows OD-32 (Owner Accepted for AI-04 and AI-05) and
    the answers OD-29 to OD-31.
- **Tests:**
  - `TestOneModelCallPerSignal` (7 tests) and `TestAnAdventureWithNoPlace` (2 tests). One
    existing route-variant test now gives the adventure an open Place.
  - Results: `apps/ai`, route variants, the director API and outage tests gave 1506 passed.
  - Vacuity: removing the guard fails 4 tests, and allowing a Place-less adventure fails 1.
  - `ruff` and `make docs-check`: clean.
- **Flags:** all five stay off by default. No API change.
