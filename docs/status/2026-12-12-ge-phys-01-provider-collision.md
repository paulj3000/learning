# GE-PHYS-01: one collider truth for the location runtime

- **Ticket:** GE-PHYS-01 (https://trello.com/c/9Yk90Iol), parent ENG-V1-00. LAI-11, P0.
- **Branch / worktree:** `feature/GE-PHYS-01-provider-collision`, `lai-11-ge-phys-01`.
- **Baseline:** main `7da07f8f`.
- **Status:** Development Complete (draft PR). Owner QA and Complete belong to the owner.

## What changed

1. **Engine, additive** (`game/src/physics/aabbProvider.ts`): `AabbPhysicsProvider.adoptBox(spec,
   box)` registers a box the caller owns by reference. In-place moves are live for the controller
   and for `raycast`, `overlaps`, `getCollider` and `colliders()`. Empty adopted boxes are inert.
   The `PhysicsProvider` interface is unchanged.
2. **Location runtime** (`createLocationEngine.ts`): one provider holds every collider. The
   controller's `colliders`/`jumpableColliders` are the provider's live `boxes`/`jumpableBoxes`, in
   the same order as before, so collision is unchanged. Removal, extension adds and the
   collision-profile re-derive go through the provider. Boxes without a unique id get `<id>~<n>`.
   Boundaries carry `cameraIgnores`. An extension adding the same box twice shares one entry.
   `addMissingModel` (#355) is not touched.
3. **Platforms** (`platformSystem.ts`): optional `register`/`unregister` hooks. The runtime adopts
   each platform box as `platform:<id>`. Without the hooks, unchanged.
4. **Extension context** (`extensionRegistry.ts`): optional, frozen, read-only `physics` view
   (`hasCollider`, `getCollider`, `colliders`, `raycast`, `overlaps`).
5. **Engine bridge** (`bridgeHost.ts`, `engineBridge.ts`): with a host `physics` view, the bridge
   provider's queries also answer for the host's colliders. The host's copies of engine colliders
   (`engine:<id>`) are left out, so nothing is reported twice. Without the view, unchanged.

Not in this PR: the location camera on `physicsObstruction` (card step 5).

## Tests (by path)

- `game`: full engine suite, 80 files, 1010 passed (8 new in `physics/aabbProviderAdopt.test.ts`).
- `react`: `src/features` and `src/test`, 590 files, 6446 passed, 1 expected fail. New:
  `runtime/hostPhysics.engine.test.ts` (7), `bridge/engineBridgeHostPhysics.test.ts` (4),
  `platforms/platformSystem.test.ts` register hooks (1).
- `npm run typecheck` clean (real `npm ci` in the worktree). Prettier and oxlint clean on changed
  files.

## Deferred to merge readiness

Browser/WebGL check of a location with moving platforms and of a bridged Area, Playwright, build.

## Risks

Touches the live runtime of every location. Collider order and controller inputs are unchanged,
and the runtime, platform and bridge suites pass. `createLocationEngine.ts` is also edited by
#355; whichever lands second rebases.
