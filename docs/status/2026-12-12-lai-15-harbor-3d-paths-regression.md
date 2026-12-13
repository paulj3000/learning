# LAI-15: harbor 3D paths regression test

- Agent: LAI-15. Branch `test/LAI-15-harbor-3d-paths-main`, worktree `learning-worktrees/lai15-harbor-main`.
- Baseline: `main` `48495717` (includes #359 NAV-ENGINE-02, merge `13c7e7f5`).
- Replaces draft PR #370, closed because #359 merged first and its 02c slice already removes the
  3D harbor to 2D Place-page hop (client prerequisite check retired; access is server-side).
- State: Development Complete (tests only). Not merged, no owner acceptance.

## Change

`react/src/features/island-map/three/runtime/harborPaths3d.test.tsx` (new, tests only):

- Every harbor path whose Place has a 3D scene (bay, forest, castle, Dragon's Sanctuary, Fossil
  Ridge Camp) opens `explore/<region>` for Pathfinders and Explorers, with `returnTo` set to the
  harbor scene; Sprouts keep their own entries; no band lands on a bare 2D Place page.
- A NAVIGATE to an unknown Place never gets an invented explore link.
- The two client-side "unproven prerequisite fails closed" cases from #370 are dropped: 02c retired
  that client check by design, and lock enforcement is covered by the world graph tests and #376.
- Bolt's Workshop path excluded (waits on #318 and #327, owner D1 option B).

## Evidence

- On `main` `48495717` with #370's original file: 8 passed, 2 failed (exactly the two retired
  client-lock cases). Without any fix the hop is gone.
- Final file: Vitest 9 passed. `tsc -b` exit 0. Prettier clean.

## Deferred

Full lint, full suites, build and browser checks at merge readiness.
