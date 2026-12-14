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
- **Staff token cap (manager ruling, 2026-12-13):** every assembly call is charged to Studio's
  daily staff cap. Migration `question_studio` `0003` adds one table, `StaffModelSpend`, with
  ids and token counts only; it is additive, and Django reverses it by dropping the table.
  `tokens_today` sums it with Studio's batches, so the cap limits both. `GenerationBatch` was not
  reused: its question fields are required, and each row counts toward the per-user batch quota.
- **Tests:**
  - `apps/ai/tests/test_quest_assembly.py`: 53 tests, 7 of them for the cap (charged; a failed
    or refused call still charged; no call, no charge; spend exhausts the cap, then fallback
    with no call; the spend counts for Studio too).
  - With `apps/question_studio`: **298 passed**. `makemigrations --check` reports no changes.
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
  - The draft's provenance is in its note, which an editor can later change. The log line is
    the durable record.
  - Candidates only add an optional objective. No mechanics are assembled yet.
  - `light-the-harbor` has no candidate, because its SOLVE adventure does not serve SPROUT.
    `tell-a-story-together`'s authored journal note trips the personal-information rule.
    *Correction (2026-12-14, OD-37 PR):* that note is reworded under OD-37, but the quest also
    has a second, unreported finding. Its SOLVE adventure `the-storykeepers-tale` serves
    PATHFINDER only, while the quest is offered to EXPLORER too, so assembly still has no
    candidate for it.
- **Deferred to merge readiness:** CI, the full lint and build gates, browser and live AWS. No
  AWS call was made.
