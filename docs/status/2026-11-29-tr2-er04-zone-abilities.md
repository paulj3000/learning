## TR2 ER-04 zone-scoped abilities, `gameplay.abilities` (2026-11-29, `feature/TR2-ER04-zone-abilities`, base `0f54ae49`)

Status: Development Complete, merged to `main` in #152 (`3fc1cd97`, 2026-11-29), NOT owner accepted.

- Adds the opt-in engine component `gameplay.abilities` (`game/src/components/abilities.ts`): a
  collectible pickup grants an ability; while the child is inside any of its authored zones
  (axis-aligned boxes) a `jumpHeight` override (0.2 to 2.5 m) applies; leaving every zone emits
  `AbilityEnded { reason: 'LEFT_ZONES' }` and fades the override over a fixed 0.5 s. No timer, no
  remaining time anywhere. The ability stays owned for the session and reapplies on re-entry
  (`AbilityGained` only on first pickup). A recovery ends it at once (`reason: 'RECOVERED'`).
  Limits: at most 8 abilities, 8 zones each. `validateGameplayLayout` checks `grantedBy` exists.
- New narrow movement API `FirstPersonController.setJumpHeightOverride` and
  `effectiveJumpHeight` (limits enforced again); `standardEngine.ts` wires it only when the
  capability is present. Events are declared in `GameplayPresentationEventMap` (not forwarded by
  the bridge, like `BreakableBroken`).
- Files: `game/src/components/abilities.ts`, `abilities.test.ts`, `common.ts`, `index.ts`,
  `registerGameplayComponents.ts`; `game/src/engine/standardEngine.ts`,
  `abilities.engine.test.ts`; `game/src/movement/firstPersonController.ts`,
  `firstPersonController.jumpOverride.test.ts`; `docs/engineering/game-engine/abilities.md`,
  `README.md`.
- Tests: `npx vitest run --root game`: 66 files, 845 tests passed. Deferred to merge readiness:
  browser checks, builds, full lint gates. Not owner accepted.
