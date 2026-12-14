## LAI-AI-06 slice D4: route variants in director contract v3 (2026-12-13)

**Status:** Development Complete, awaiting LAI-09's review. LAI-10, branch
`feature/LAI-10-ai-06-d4-route-variants`, from `main` `1c7ea2c0`. Owner decisions OD-30 (contract
v3 behind a default-off flag) and OD-32 (AI-06 may start). Not owner accepted.

- **Contract v3:** v2 plus `routeVariant: {questId, objectiveId} | null`.
  - `game/src/contracts/adventureDirectorV3.ts` is the source of truth, mirrored by
    `lai/apps/ai/adventure/contracts_v3.py`. Both test against
    `tests/contracts/adventure-director-v3.json`: 5 valid and 18 invalid vectors.
  - v1 and v2 are unchanged and refuse every v3 decision.
  - A route variant never moves the child, and carries no words, destination, reward, unlock or
    progress.
- **Rule:** `lai/apps/game_sessions/route_variants.py`. An eligible variant is an optional objective
  of the child's current stage in an active quest, with these conditions:
  - not yet complete, and of a kind the server can prove;
  - every Place it names is open by `destination_access`, and a hidden Place is never revealed;
  - any adventure it names is active and for the child's band.

  The choice is deterministic: the first eligible variant at `STEADY`, none at a gentler pace. No
  model choice in this slice. Objectives on `main` reference no assets, so there is no asset check
  yet.
- **Flag:** `LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED` is declared in `base.py`, default False. Off,
  nothing is read. Nothing serves v3 yet, and there is no API change. AI-08 is the first consumer.
- **Tests:**
  - `apps/game_sessions/tests/test_director_route_variants.py` (T6-6), 26 tests.
  - `apps/ai/tests/test_adventure_contracts_v3.py`, plus vitest
    `game/src/contracts/adventureDirectorV3.test.ts` (29).
  - Results: `apps/ai`, `apps/quests`, destination access, the director API and the settings tests
    gave 1577 passed. The vitest contracts suite gave 170 passed, and `tsc` is clean.
  - Golden check: up to date.
  - Vacuity: removing the access rule fails 6 tests, and removing the provable-kind rule fails 5.
- **Deferred to merge readiness:** CI, the full lint and build gates, browser and live AWS.
