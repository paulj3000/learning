## LAI-15 3D Welcome Harbor paths to the Sanctuary and the camp stay in 3D (2026-12-12, `fix/LAI-15-harbor-3d-paths`, stacked on #313 `86fefabb`); Development Complete, NOT merged, NOT owner accepted

P0 for LAI-15 (Navigation Engine integration and migration, master card ENG-V1-00): the approved
rule "no 2D hop between 3D destinations".

- **Defect:** in the 3D Welcome Harbor, the "hidden path up the mountain" and the "trail marked
  with fresh footprints" opened the 2D Place pages `locations/dragons-sanctuary` and
  `locations/fossil-ridge-camp`, though both Places have 3D scenes. `WorldActionPanel.navigateHref`
  resolved them through the destination registry without the child's world changes, so the
  destinations' world-change prerequisites failed closed, and the path fell through to GE-077's
  `locations/<slug>` link.
- **Fix:** the panel passes the interaction's own `WORLD_CHANGE_PRESENT` keys to
  `resolveDestination`. The engine offers an interaction only once its requirements are met
  (`manifestBindings.ts`), so those keys are known to be present. A key the interaction did not
  require stays unknown and still fails closed. Neither the interaction tables in `worldObjects.ts`
  nor the Phaser worlds change.
- **Correction to the LAI-15 audit:** the bay, forest and castle paths were already 3D on main
  (LAI-NAV-04). A Sprout starts the bay or castle adventure directly (D-NAV-01-A), never the Place
  page.
- **Not changed:** Bolt's Workshop (`locations/bolts-workshop`) has no registered destination
  here. Its 3D scene and Django gate are #318 and #327, and #327 keeps a server Area out of
  redirects (owner decision D1 option B). It needs a follow-up once that stack lands.
- **Tests (targeted, Vitest):** new `harborPaths3d.test.tsx` (10). Without the fix, 4 of them
  fail with the 2D hop; with it, all pass. Together with `WorldActionPanel`, `navigationTarget`,
  `standardExitsInScenes` and `features/portal/destinations`: 8 files, 141 passed. Typecheck:
  `tsc -b` and the scripts project exit 0. The server project was not checked, because its
  dependencies are not installed in this worktree. Prettier check is clean on the changed files.
- **Deferred to merge readiness:** full lint and format, the full suites, build, browser checks.
