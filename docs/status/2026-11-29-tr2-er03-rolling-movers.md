## TR2 ER-03 rolling telegraphed movers, `gameplay.rollers` (2026-11-29, GitHub #134, Trello #287, `feature/TR2-ER03-rolling-movers`, base `0f54ae49`)

Status: Development Complete, merged to `main` in #156 (`3a617146`, 2026-11-29), NOT owner accepted.

- Adds the opt-in engine component `gameplay.rollers` (`game/src/components/rollers.ts`): scripted,
  deterministic, kinematic rolling logs and barrels, no physics library, no new dependency (owner
  decision O-6). Each roller follows an authored lane (shared `pathMotion` maths) through REST,
  TELEGRAPH (at least 1.5 s, enforced) and ROLLING; state (phase, position, heading, roll angle)
  is a pure function of time. Events `RollerTelegraphed`, `RollerStarted`, `RollerEnded` in
  `GameplayPresentationEventMap`; live state via `RollersService`. Contact while ROLLING emits the
  existing `HazardRecoveryRequested` (no push-back, no damage, no lives); a declared alcove is
  safe at runtime; `enabled: false` makes a roller inert. `validateGameplayLayout` takes `rollers`.
- ADR-078 written in `docs/DECISIONS.md` (Proposed; amends ADR-059's exclusion for kinematic,
  deterministic movers only; swings, vines and camera moves stay excluded); registry row moved
  from Reserved to Proposed; next free number is 079.
- Docs: `docs/engineering/game-engine/rolling-movers.md`, linked from the game-engine README.
- Files: `game/src/components/rollers.ts`, `rollers.test.ts`, `common.ts`, `index.ts`,
  `registerGameplayComponents.ts`, `game/src/engine/rollers.engine.test.ts`.
- Tests: `game/src/components/rollers.test.ts` (27 tests: determinism, phase cycle, bent lane,
  start delay, disabled inert, contact geometry, telegraph lead before every roll, steady warning,
  service state, hazard recovery request, cooldown, jump clears, alcove safe, validation limits,
  layout cross-checks) and `game/src/engine/rollers.engine.test.ts` (3 tests with the real
  controller: hit and recovered once to the alcove after the telegraph, disabled inert, two runs
  identical). `npx vitest run --root game`: 65 files, 852 tests passed. `npm run typecheck`,
  `npm run adr:check`, `make docs-check`, `prettier --check` and `oxlint` on the changed files
  clean. Deferred to merge readiness: full lint and format gates, builds, browser checks. Not
  owner accepted.
