# NAV-ENGINE-N1: every in-world move made in code goes through the unsaved-work warning

**Status:** Development Complete (LAI 12). Item N1 from the manager's review list. Branch
`fix/NAV-ENGINE-N1-guarded-in-world-navigate`, baseline `main` `fae774bd`. Not merged, not
owner-accepted.

- **Problem:** the world action panel already used `useGuardedNavigate` (LAI-NAV-16g, #313), but
  ten other in-world callers used react-router's `useNavigate` directly, so their moves skipped
  the warning:
  - the 3D Region Play launch (`RegionPlayCompanion.tsx`) and the adaptive adventure entrance
    (`AdaptiveAdventureEntranceOverlay.tsx`);
  - the adventure start in the eight Phaser world views (a bug fix only, ADR-020).
- **Fix:** each now calls `useGuardedNavigate`. It shows the warning only when an activity has
  registered unsaved work, and it is plain `navigate` outside an island, so nothing else changes.
- **Gate:** `react/src/test/guardedNavigate.test.ts` fails if any non-test source under
  `features/island-map` or `features/region-play` uses `useNavigate` directly. The guarded
  behaviour is already tested in `features/portal/exit/unsavedWork.test.tsx`.
- **Tests:** `npx vitest run src/test/guardedNavigate.test.ts src/features/island-map
  src/features/portal/exit src/features/region-play src/test/phaserParity.test.ts`: 332 files,
  3797 passed. `tsc -p tsconfig.app.json --noEmit` clean.
