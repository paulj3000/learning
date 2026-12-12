## LAI-14: island-map platform motion onto the engine `pathMotion` (2026-12-12, `refactor/LAI-14-platform-motion-engine`, from `main` `7da07f8f`)

Status: Development Complete (draft PR). Not merged, not owner-accepted.

- **What (task 3, first migration, lowest risk):** the island map's `platforms/platformMotion.ts`
  was a duplicate of the engine's `components/pathMotion.ts` (the engine copy is a declared
  faithful port). `platformSystem.ts` and `platformPresentation.ts` now import the motion maths
  from `@lai/game-engine/components`, and the island-map copy and its test are deleted. No
  behaviour change: North Pole, the Heart's live platforms and the castle rooms keep running on
  `platformSystem`, which is unchanged apart from its import.
- **Parity:** `platforms/platformEngineMotion.test.ts`:
  - the six behaviour tests of the deleted module, now run against the engine;
  - a replay of golden trajectories (`src/test/crossRealm/fixtures/platformMotion.golden.json`)
    recorded with the deleted module before it was removed: every authored moving platform in the
    server-built realms (the Heart's forge lift and summit shuttle; North Pole's sleigh, conveyor
    and floe ride in each band) and eight synthetic specs (LOOP, ONCE, multi-waypoint, default
    ping-pong, zero-length leg, no path, negative pause). Each runs at full and reduced-motion
    speed over uneven frames with a long hitch, a return-to-start phase and state restores (as
    `platformSystem` does when a platform is blocked), and every sampled offset and state field
    must match exactly;
  - a coverage check: the golden has exactly the platforms the realms author now, so a new
    moving platform or a stale entry fails the test.
- **Files:** deleted `platforms/platformMotion.ts` and `platformMotion.test.ts`; changed imports in
  `platformSystem.ts` and `platformPresentation.ts`; added `platformEngineMotion.test.ts`,
  `src/test/crossRealm/platformMotionTrajectory.ts` and the golden; `.prettierignore` lists the
  frozen golden (like `tests/golden/*.json`). Comment-only edits in the engine's `pathMotion.ts`
  and `platforms.ts` (they pointed at the deleted file). Docs that named the deleted file now
  name the engine module: the legacy retirement plan (row marked retired), PLATFORMING,
  jumping-standard, Firepeak engine requirements, the platforming owner walkthrough, the
  Treasure Rush handoff and the jumping prep.
- **Not touched:** `createLocationEngine.ts` (`addMissingModel`), the bridge, any realm layout.
- **Tests (by path):** `src/features/island-map/three` and `src/features/game-engine/bridge`:
  242 files, 2832 passed. `src/test/crossRealm`: 27 passed; `platformEngineMotion.test.ts`: 8 passed. Import boundary tests (react 13,
  game 2) passed; `game/src/components` 179 passed. `tsc -b` (react) and `tsc --noEmit` (game)
  clean; oxlint and Prettier clean on the changed files.
- **Environment note:** this worktree links the shared `node_modules` of another LAI-14
  worktree, so engine-mounting tests ran with an untracked local Vitest config that adds that
  folder to `server.fs.allow`; the unchanged worktree fails the same way without it, and the real
  install passes (`platforms.engine.test.ts`, 4 passed). Not committed.
- **Not run:** full suites, lint/format gates, browser checks (merge readiness).
