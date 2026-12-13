# NAV-ENGINE-04a: typed portals, exit anchors and spawn bindings (LAI 12)

- **Card:** NAV-ENGINE-04 ([j1KPzXEV](https://trello.com/c/j1KPzXEV)), P0. Started under owner
  decision OD-2 (dependency waiver, 2026-12-12). NAV-ENGINE-01, NAV-ENGINE-02 and ASSET-NAV-01
  are not marked Complete; they stay open for Owner QA.
- **Branch:** `feature/NAV-ENGINE-04-typed-portals`, from `main` `59c022bd`. Draft PR #405.
- **State:** Development Complete for slice 04a. Not merged, not owner-accepted.

## What

- `game/src/navigation/portals.ts`: `PortalTarget`, `PortalId`, `PortalDefinition`,
  `ExitAnchor`, `SpawnBinding`, `portalIdFor`, `definePortal`, `isSafePortalRoute`,
  `validatePortalTable`, `validateExitAnchors`, `validateSpawnBindings`.
- `game/src/sdk/location.ts`: optional `exits` and `entrySpawn` on `LocationDefinition`,
  validated.
- `react/src/features/island-map/three/runtime/portals.ts`: the runtime portal table
  (`navigateTarget`, `altNavTarget`, `manifestExitAnchors`, `portalTable`, `portalHref`), an
  engine file that takes the destination registry injected (`PortalRegistry`), bound in
  `react/src/features/portal/destinations/portalRegistry.ts`.
- `WorldActionPanel.tsx` and `ThreeLocationWorldView.tsx` (`sceneExit`) build hrefs through
  portals. No href changes (held by the gate's parity test).
- `portalGate.test.ts`: the gate. `docs/engineering/navigation/portals.md`: the contract.

## Found

The same `locations/<slug>` string meant two things: the band's entry (NAVIGATE) and the plain
Place page (`copy.altNav`, R6). The table now keys an altNav string as `altNav:<to>`, so the two
are distinct portals (`destination:<id>` and `place-page:<slug>`).

## Tests (local, by path)

- game Vitest `src/navigation/portals.test.ts`, `src/sdk/location.test.ts` and `src/navigation`:
  5 files, 58 passed.
- react Vitest `portalGate.test.ts`, `WorldActionPanel.test.tsx`,
  `navigationGraphValidation.test.ts`, `navigationTarget.test.ts`,
  `ThreeLocationWorldView.test.tsx` and `src/features/portal`: 21 files, 319 passed and 1
  expected fail (the `it.fails` on `main` that #313 flips).
- react Vitest `crocodileCreekRegion.test.ts`, `lai03StandardExits.test.tsx`,
  `standardExitsInScenes.test.ts`, `welcomeHarborDiscoveries.test.tsx`,
  `treasureRushExits.test.ts` and `portalGate.test.ts`: 6 files, 73 passed.
- Mutation: the harbor portal built with the page target instead of the scene target fails 2 of
  the 9 gate tests.
- `tsc --noEmit` clean in `game` and `react`; Prettier clean; oxlint shows only warnings that
  are on `main`.
- CI on `ff74490e` failed `src/test/engineBoundary.test.ts`: the engine file `portals.ts`
  imported the destination registry, which reaches `api/play/types`. Fixed by injecting the
  registry. Re-run by path: `engineBoundary.test.ts`, the gate, WorldActionPanel,
  ThreeLocationWorldView, navigationGraphValidation, standardExitsInScenes,
  welcomeHarborDiscoveries, crocodileCreekRegion, lai03StandardExits and `src/features/portal`:
  25 files, 410 passed and 1 expected fail; game `src/boundary.test.ts`, `src/navigation` and
  `src/sdk` pass; `tsc` clean.
- Deferred to merge readiness: full lint, full suites, build, the LAI-NAV-05 browser matrix.

## Next

04b (`returnToCheckpoint` across scenes, resume after refresh mid-transition), then 04c (DOOR
anchors from ASSET-NAV-01). Rewriting the shared `to` strings as stored portal ids needs an owner
decision (Phaser tables, content export, Django content); see `portals.md`.
