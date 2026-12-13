## LAI-AI-07: quest assembly to draft Quest revisions (2026-12-13)

**Status:** Development Complete, awaiting LAI-09's review. LAI-10, branch
`feature/LAI-10-ai-07-quest-assembly`, from `main` `32d5b29d` with `90df9134` merged in. Plan
tests T7-3 to T7-7. Not owner accepted.

- **What it does:** `lai/apps/quests/assembly.py`.
  - It makes candidates from authored parts only: the base quest plus one authored optional
    objective, in seed order.
  - It keeps the candidates Validator Q1 accepts in the band-start context for every band.
  - The model picks one id through the Question Studio staff path. Any failure gives the first
    valid candidate.
  - The result is a draft revision (`authoring.create_draft`). Nothing is published.
- **Where:** a Quest admin action, at most five quests per action. EDIT permission is required,
  deny by default. There is no child path and no API.
- **Validator:** `validate_band_plan` and `ChildAccess.band_start` (no world changes).
- **Rulings followed** (manager, 2026-12-13, recorded in the plan's section 3.2):
  - OD-29 as administrator-side drafts.
  - The staff path in place of `run_turn`, because `run_turn` is child-scoped (Studio precedent
    #434).
  - No new setting, cap or budget.
- **Tests:**
  - `apps/ai/tests/test_quest_assembly.py`: 46 tests.
  - `test_quest_plan_validator.py::TestBandStart`: 9 tests.
  - Regression (`apps/ai`, `apps/quests`, `apps/catalog`, `apps/question_studio`, destination
    access, route variants): **2220 passed** before main was merged in.
  - Vacuity: with each guard removed, the tests fail as below.

    | Guard removed | Failing tests |
    |---|---|
    | Band validation | 1 |
    | Permission | 5 |
    | Kill switch | 1 |
    | Studio switch or cap | 2 |
    | Breaker | 1 |
    | Closed-id check | 1 |
    | Band-start keys | 2 |

  - After merging `90df9134`: the targeted suites (assembly, `apps/quests`, director model
    choice, destination access, route variants, publication safety) gave **373 passed**.
  - `ruff` clean.
- **Known limits, for review:**
  - The staff token cap is checked but not charged. Assembly tokens go to the log, not
    Studio's sum.
  - The draft's provenance is in its note, which an editor can later change. The log line is
    the durable record.
  - Candidates only add an optional objective. No mechanics are assembled yet.
  - `light-the-harbor` has no candidate, because its SOLVE adventure does not serve SPROUT.
    `tell-a-story-together`'s authored journal note trips the personal-information rule.
- **Deferred to merge readiness:** CI, the full lint and build gates, browser and live AWS. No
  AWS call was made.
