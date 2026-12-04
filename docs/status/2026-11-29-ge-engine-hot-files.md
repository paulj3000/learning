## GE engine hot-file refactor (2026-11-29, `refactor/GE-engine-hot-files`, base `576f8628`)

Status: Development Complete, merged to `main` in #159 (`1686abf9`, 2026-11-29), NOT owner accepted.

- Removes the three spots where parallel engine PRs kept conflicting, with no behaviour change:
  `game/src/components/common.ts`, `registerGameplayComponents.ts` with `index.ts`, and the
  engine README. (1) `GameplayPresentationEventMap` is now an `interface`; the core events stay
  in `common.ts` and each component declares its own events by module augmentation
  (`BreakableBroken` in `breakables.ts`, `AbilityGained` and `AbilityEnded` in `abilities.ts`,
  `RollerTelegraphed`, `RollerStarted`, `RollerEnded` in `rollers.ts`, `PlayerEnteredWater` in
  `hazards.ts`), doc comments kept. (2) New `game/src/components/layout.ts` holds
  `GameplayLayout` and `GameplayCapabilityDefinition` (a capability with an optional
  `validateLayout(layout)` hook); `core/` knows neither. `validateGameplayLayout` keeps the core
  checks (hazard checkpoint, checkpoints on unstable platforms, force volumes) inline, then runs
  every registered hook. The abilities, breakables, rollers and hazards (recovery points,
  `pointOnUnstablePlatform` moved into `hazards.ts`) cross-checks now live in their component
  files; targets has none. (3) `GAMEPLAY_CAPABILITIES`, the `GameplayLayout` fields and the
  `export * from` lines are one entry per line, sorted. (4) The engine README feature documents
  are a separate table sorted by file name, plus a "How to add a component" section.
- Install order is unchanged: `resolveCapabilities` orders by the adventure's request list and
  `requires`, never by registry order, and nothing in production reads `registry.list()` or
  `GAMEPLAY_CAPABILITY_IDS` to build requests (only tests). Only `registry.list()` order and
  `GAMEPLAY_CAPABILITY_IDS` order change. `registration.test.ts` resolves the same request lists
  against a registry in the legacy order and one in the sorted order and asserts identical
  install order. Layout issue order: issues within one component are unchanged; across
  components the hooks run in sorted order (abilities, breakables, hazards recovery points,
  rollers) after the inline core checks, where they used to be rollers, recovery points, volumes,
  breakables, abilities. Only tests call `validateGameplayLayout`, and none asserts a
  cross-component order (each is single-source, sorted, or a length check).
- Files: `game/src/components/{common,layout,registerGameplayComponents,index,abilities,breakables,hazards,rollers}.ts`,
  `game/src/components/registration.test.ts` (new), `game/src/components/waterRecovery.test.ts`
  (import of `pointOnUnstablePlatform` from `./hazards`), `docs/engineering/game-engine/README.md`,
  `scripts/check_engineering_docs.py` and `tests/repo/test_check_engineering_docs.py` (feature
  table sort rule), this file.
- Tests and results: `npx vitest run --root game`: 72 files, 910 tests passed (6 new in
  `registration.test.ts`). `npm run typecheck` clean (game and react). React `engineEventParity`,
  `game-engine`, `island-map/three` and `region-play`: 254 files, 3081 tests passed.
  `make docs-check` passed; `tests/repo/test_check_engineering_docs.py`: 8 passed (1 new).
  `prettier --check`, `oxlint` and `ruff check` / `ruff format --check` on the changed files
  clean. Deferred to merge readiness: full suites, lint and format gates, builds, browser checks.
- Approval: "Owner approval, 2026-11-29 (relayed by the owner's PR review session): the hot-file
  proposal is approved."
