## TR2 ER-09 water entry feedback and nearest recovery point (2026-11-29, `feature/TR2-ER09-nearest-recovery`, base `0f54ae49`)

Status: Development Complete, merged to `main` in #153 (`dec34963`, 2026-11-29), NOT owner accepted.

- Adds two opt-in parts to `gameplay.hazards` (`game/src/components/hazards.ts`): a hazard
  `surface: 'WATER'` flag that emits `PlayerEnteredWater { hazardId, position }` once per entry
  (declared in `GameplayPresentationEventMap`, `common.ts`; no React or bridge change), and
  `recovery: 'NEAREST_POINT'` with authored `recoveryPoints` (up to 32), chosen by horizontal
  distance from the last grounded position among the latest checkpoint and the points anchored
  after it (GE-L13 holds: reaching a later checkpoint retires earlier points; no skipping
  ahead). A point on a moving platform is never chosen: layout validation sweeps the whole path
  (`pointOnUnstablePlatform` in `registerGameplayComponents.ts`) and the runtime skips any
  candidate that `PlatformsApi.isSafeGround` rejects. `HazardRecoveryRequested` gains an optional
  `recoveryPointId`; `PlayerRecovered` is unchanged. Defaults are identical when not opted in
  (test compares payloads). Docs: `docs/engineering/game-engine/water-recovery.md`.
- Files: `game/src/components/hazards.ts`, `common.ts`, `registerGameplayComponents.ts`,
  `game/src/components/waterRecovery.test.ts` (17 tests),
  `game/src/engine/waterRecovery.engine.test.ts` (2 tests, real controller), the doc above and its
  row in `docs/engineering/game-engine/README.md`.
- Tests and checks: `npx vitest run --root game`: 65 files, 841 tests passed (19 new).
  `npm run typecheck` clean (one existing `environment.test.ts` literal gained the two new
  `HazardsConfig` fields). React `engineEventParity` is unaffected (no engine-level event added);
  12 React files, 146 tests (game-engine, platforms and bridge-fall engine tests, Crocodile Creek
  region) passed. `prettier --check` and `oxlint` on the changed files clean; `make docs-check`
  passed. Deferred to merge readiness: full suites, lint and format gates, builds, browser checks.
