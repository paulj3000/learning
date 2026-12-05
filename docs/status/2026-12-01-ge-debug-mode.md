## LAI-04 GE: one `?debug` switch for the live 3D engine (2026-12-01, `feature/GE-debug-flag`, from `main` `d17b530f`)

Status: Development Complete (owner request). Not merged, not owner-accepted.

- **What:** `?debug` on a play URL (or `localStorage` `lai.debug` = `1`), in a development build
  only, turns on the collision view with the child's coordinates, facing, velocity and grounded
  state, the trigger zones (drawn, and named when the child stands in one), a console log of every
  gameplay event (`[lai-debug]`) and the SC-R11 diagnostics. A production build never turns it on.
  Doc: [debug-mode.md](../engineering/game-engine/debug-mode.md).
- **Code:** `collisionDebug.ts` (`debugModeEnabled`, `formatDebugPosition`, zones and the
  multi-line panel), `createLocationEngine.ts` (the `debug` option), `worldEngineEvents.ts`
  (`WorldEngineEventBus.tap`, an observer cleared with the listeners).
- **Tests:** `collisionDebug.test.ts` (flag parsing, coordinates, zones, the live engine with and
  without `debug`), `worldEngineEvents.test.ts` (the tap). `src/features/island-map/three`,
  `src/features/game-engine` and `src/features/region-play`: 3104 passed (256 files); typecheck
  passed.
- **Not run:** a browser check (merge readiness).
