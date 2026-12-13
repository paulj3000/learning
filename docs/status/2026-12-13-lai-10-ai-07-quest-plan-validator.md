## LAI-AI-07: validator Q1 for assembled quest plans (2026-12-13)

**Status:** Development Complete for the validator, awaiting LAI-09's review. LAI-10, branch
`feature/LAI-10-ai-07-quest-plan-validator`, from `main` `8be59b9a`. Started under owner decisions
OD-29, OD-31 and OD-32. Not owner accepted. Assembly (T7-3 to T7-7) is not started.

- **What it is:** `lai/apps/quests/plan_validator.py`.
  - `validate_quest_plan(plan, child, catalog_version)` returns closed-code `PlanIssue`s and never
    raises.
  - The plan (`lai.quest-plan` v1) is the content quest record of the authored quest it revises,
    plus its seed, catalog version, base quest and mechanics.
  - OD-29: a plan that passes becomes a draft `Quest` revision an administrator publishes. No
    child sees a plan, and nothing here writes.
- **What it refuses:**
  - Shape: anything outside the plan's shape.
  - Provenance: a stale catalog; a quest id, prerequisites or bands other than the base quest's.
  - Provability: objective kinds and branch conditions the server cannot prove.
  - Invention: any objective reference not already authored in an active quest.
  - Access:
    - Places, and adventures' Places, that are not open for the child; locked, hidden and unknown
      give the same code.
    - Adventures that are unavailable for the child's band.
  - Mechanics: anything that is not a published puzzle of that kind in an open 3D Area, with a
    server-graded descriptor for the band and no secret fields, completed by a BUILD objective of
    the plan. This uses #342's descriptor (ADR-082).
  - Consequences: world changes, NPC memory flags and rewards.
  - Reachability: unreachable or duplicate stages, no reachable end, a stage with no required
    objective.
  - Copy: anything that fails the model-output rule.
- **Never raises (LAI-09 review):** each value is type-checked before it is compared or hashed.
  - Reference fields have one type each: `itemIds` is a list of strings, `requiredCount` is an
    integer that is not a boolean, and every other field is a string.
  - A TypeError or ValueError backstop reports `SHAPE` at the root.
  - One test puts an odd value at every position of a valid plan and proves the backstop is never
    needed.
- **Authored set:** references count as authored only when they come from active quests for the
  child's band.
- **Tests:** `lai/apps/quests/tests/test_quest_plan_validator.py`, 79 tests (T7-1 and T7-2), run on
  the real content export with Firepeak's puzzles published.
  - Results: `apps/quests`, the descriptor tests, destination access and the safety policy tests
    gave 240 passed.
  - Vacuity: removing the authored-reference rule fails 3 tests, the place rule 2, and the
    consequence rule 8.
  - `ruff check` and `ruff format`: clean.
- **For LAI-09 (AI-18):** the copy rule is where T7-6's unsafe-quest cases plug in.
- **Deferred to merge readiness:** CI, the full lint and build gates, browser and live AWS.
