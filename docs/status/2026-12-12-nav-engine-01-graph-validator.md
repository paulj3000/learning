# NAV-ENGINE-01: navigation graph validator over every shipped 3D scene

**Status:** Development Complete (LAI 12). Draft PR #302, branch
`feature/NAV-ENGINE-01-graph-validator`. Not merged and not owner-accepted. Card:
https://trello.com/c/JphjTJM7.

- **Delivered (worker commit `eeee2ba5`, base `5c53ef9a`):** a pure, typed validator
  (`game/src/navigation/graphValidation.ts`, exported from `@lai/game-engine/navigation`). It
  checks orphaned NAVIGATE targets, spawns and checkpoints off walkable ground, required
  interactions unreachable from the spawn, and required steps with no non-jump route. It reuses
  the walk grid, reachability and `manifestWalkability` rules. A shipped-scene test runs it over
  all 8 manifests against a documented allowlist. Doc:
  `docs/engineering/navigation/graph-validation.md`.
- **2026-12-12 (LAI 12, `76d6cb27`):** merged main `8c888709` with no conflicts. Merging main
  surfaced one new real finding: the Writing Room door from #288 is unreachable on foot for
  Pathfinders and Explorers. It is allowlisted against its new fix card, LAI-NAV-02c
  (https://trello.com/c/9CByscz4). With #314 merged locally, the three castle entries from
  2026-12-07 no longer occur, and the door entry remains.
- **CI:** `npm run test` runs only the React workspace, so the shipped-scene test was already in
  CI but the engine's own tests were not. The "Typecheck, lint, unit test, build" job now has a
  step, `npm run test -w @lai/game-engine -- src/navigation`.
- **Tests (targeted, local):**
  - `npm run test -w @lai/game-engine -- src/navigation`: 2 files, 37 passed.
  - `cd react && npx vitest run src/features/island-map/three/runtime/navigationGraphValidation.test.ts`:
    7 passed.
  - `tsc -p react/tsconfig.app.json` clean. Prettier is clean on the changed files, and
    `scripts/check_engineering_docs.py` passed.
- **Not done here:** a full game-workspace suite in CI. That is a wider change for the Game
  Engine lead (LAI 11), since other `game/` tests have never run in CI.
- **Next:** owner merge authorization, then NAV-ENGINE-02 (world graph, resolvers and server
  destination authorization).
