## LAI-06 AP-07 rewards and achievement collection: the child's treasures on the Treasures page (Trello #76; 2026-12-04, `feature/AP-07-rewards-collection`, `main` `ef353c78`)

Status: Development Complete on its branch; NOT merged, not owner-accepted, no owner QA.

- **What:** the child's "Treasures" navigation already opened the adventure log. That page now leads
  with a read-only "Your treasures" section:
  - keepsakes (the achievements a child earns by finishing things);
  - collectible sets, read as "3 of 5 found", with the authored completion line and a trophy mark
    once a set is complete;
  - loose treasures and cosmetics;
  - quest items.
- **Source:** the server's record of the child's items (`GET children/<id>/inventory/`, existing,
  parent-bearer, child-scoped). Set membership comes from the authored sets (`ALL_COLLECTIBLE_SETS`,
  as `sets.ts` already uses). No new model, endpoint, migration or shared mechanic, and no client
  grant.
- **Calm-engagement rules kept:**
  - counts cover only the items a child can know to look for, and a hidden find is a "surprise",
    never a slot to fill;
  - no "missing" counts, rarity ranking, timers, streaks or comparison;
  - a capped list says "You have even more!" rather than implying it is everything.
- **Owner decision (2026-12-04, LAI 06 session):** no XP, coins or levels. ADR-011 part A forbids
  them, and the economy ADR draft (`docs/scoring/ADR_DRAFT_SCORING_ECONOMY.md`) is not approved.
- **Files:**
  - `react/src/features/rewards/collection.ts` (pure builder) and its test;
  - `getOwnedItems` in `react/src/features/rewards/api.ts`, with tests;
  - `react/src/features/rewards/TreasureCollection.tsx` and `.module.css`;
  - `react/src/routes/AdventureLog.tsx`, and a new `AdventureLog.test.tsx`.
- **Tests (by path):** Vitest `src/features/rewards`, `src/routes/AdventureLog.test.tsx` and
  `src/features/portal/shell`: 9 files, 120 passed. `npm run typecheck` passed. Prettier and oxlint
  are clean on the changed files.
- **Deferred to merge readiness:** full lint and build, Playwright, browser QA and owner QA.
- **Known gaps (no server source today; follow-ups, not built here):**
  - the island-wide doubloon count (it is per Area, region bootstrap only);
  - server-side set definitions for sets authored only in Django;
  - item art (`assetId` is always empty);
  - a read reachable from the child runtime session (ADR-075 / PR #119 not merged).
