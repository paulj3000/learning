## TR2 ER-02 breakable objects, `gameplay.breakables` (2026-11-28, GitHub #134, Trello #287, `feature/TR2-ER02-breakables`, base `622e8ada`)

Development Complete; merged to `main` in #140 (`10f7fc72`, 2026-11-29). Adds the opt-in engine component
`gameplay.breakables` (`game/src/components/breakables.ts`): a JUMPABLE box that breaks once by
a landing from above (STOMP; a step-up, side contact, head bump or standing still never breaks
it) or by the host's action (`BreakablesService.requestBreak`, the chest and door service route).
On a break it removes its collider and any named `removesColliders` (never a `gate` collider),
reveals named collectibles (new opt-in `CollectiblesApi.setHidden` and `isHidden`; collectibles
without a reveal are unchanged), and emits `BreakableBroken { breakableId, by }`. A host restores
state with the `alreadyBroken` config. `validateGameplayLayout` refuses removing a door or
required platform and revealing a missing collectible. Docs:
`docs/engineering/game-engine/breakables.md`.

Tests: `game/src/components/breakables.test.ts` (18 tests, including two with the real
controller); `npx vitest run src/components src/movement src/physics src/boundary.test.ts` from
`game/`: 18 files, 260 tests passed. `npm run typecheck`, `prettier --check` and `oxlint` on the
changed files clean. Deferred to merge readiness: full suites, lint and format gates, builds,
browser checks. Not owner accepted.
