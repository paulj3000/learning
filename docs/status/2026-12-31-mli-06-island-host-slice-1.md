# MLI-06 slices 1 and 2: My Island manifest, registration and homepage entry (LAI-11)

Status: DEVELOPMENT in progress. Slices 1 and 2 of MLI-06 only (slice 2 is below). Not Development Complete, not Integration Complete, no Owner QA claimed. Flag OFF.
Branch `feature/MLI-06-island-host`, stacked on LAI-10's contract PR #678 (head e048c8f9). Draft PR into `integration/my-living-island`. Until #678 merges, this PR's diff also shows #678's commit; rebase if the contract changes.

## Built in this slice
- `react/src/features/my-island/islandLayout.ts`: pure geometry, one template for every child (plaza, cottage, garden, dock, five fixed landmark sites, paths, spawn `spawn-dock`, exit zone `exit-home`).
- `islandManifest.ts`: the `my-island` manifest through the existing `ThreeLocationManifest` path. One solid collider (the cottage). Sites are flat plates with no collider and no model. Fixed daytime lighting (D11). No extension, no NPC, no prop, no Living World. The lighthouse has no model (D5 open).
- `islandCheckpoints.ts`: the spawn checkpoint `my-island:spawn-dock`.
- Flag-conditional registration: `buildSourceLocationManifests(enabled)` in `manifests/index.ts` and `buildSourceCheckpoints(enabled)` in `discovery/checkpoints.ts`. Both are the shipped lists exactly when the flag is not the string `true`.
- Exit: one ENTER zone at the seaward end of the dock, NAVIGATE `world`, which is the existing "Back to Welcome Harbor" through the shared portal resolver (D-NAV-16b). The contract text says "standard exit to the child home"; I used the D-NAV-16 standard exit and ask LAI-10 to confirm or correct.

## Tests run (by path, from react/)
- `src/features/my-island` (2 files): 15 passed at the last run.
- Neighbouring: `src/features/my-island`, `src/features/discovery`, `src/features/island-map/three/runtime`: 138 files, 1591 tests passed.
- `tsc -p tsconfig.app.json --noEmit` clean; Prettier check clean on the touched files.
- Not run: Playwright, browser, WebGL, full suite, CI, Python.

## Mutants (all fail the tests; each restored)
| Mutant | Result |
|---|---|
| Museum moved onto the library site | 1 failed |
| Flag off still registers the island (manifests) | 3 failed |
| Flag on does not register it | 1 failed |
| Solid wall across the dock | 1 failed (reachability) |
| Exit gets a requirement | 1 failed |
| Checkpoint list leaks the island with the flag off | 2 failed |
| A site made a MODEL | 1 failed |

## Not done yet (MLI-06 remainder)
- IslandExplorer flag-gated entry (D7) and its flag-off regression test.
- Slot rendering from the snapshot: the `ready` plate cue, `built` look from the asset reference, the pending lighthouse marker; typed fixtures; reduced-motion and low-performance paths; disposal on exit test.
- Touch and desktop controls verification, safe-arrival through the real route, and the generic route loading this manifest end to end. UNVERIFIED: nothing was run in a browser.
- World graph, standard-exit and parity tests with the flag off are covered here only by the existing 138-file runtime run, not by a dedicated MLI assertion yet.
- Geometry has not been looked at by a person; it is plain placeholder boxes and plates.

## Local environment note
The worktree's `node_modules` are hard-linked copies of a sibling worktree's (no install, no new dependency). They are untracked and ignored.

## Slice 2: flag-gated entry (D7)
- Finding: `features/island/IslandExplorer.tsx` has no live caller (only its own tests and the portal CSS list); the live child home is `routes/WelcomeHarbor.tsx`, whose "Realm Explorer" card is the existing way out to realms. The My Island entry is therefore a small `MyIslandEntry` section placed directly after that card, drawn only when `VITE_LAI_MY_ISLAND_ENABLED` is exactly `true` (read at render like the CAE flag). `IslandExplorer` is untouched. If the owner meant a different surface for D7, say so.
- The link is the generic route `/island/:childId/explore/my-island`; the exit, return and standard exits are the existing ones. `portal.css` lists the new file in its `@source` paths (a test requires it); that adds classes to the built CSS even with the flag off and changes no behaviour.
- Tests (by path, react/): `routes/WelcomeHarbor.test.tsx` 18 passed (4 new: flag off draws nothing and keeps every link; flag true shows one link to the island route; TRUE, 1, yes and " true" stay off; flag on adds exactly one link and removes none). `portalCss.test.ts`, `my-island` pass.
- Flag-off regression run, by path: `features/portal`, `routes`, `app`, `features/island`, `features/realms`, `features/discovery`, `features/island-map/three/runtime`, `features/my-island`: 358 files, 4080 tests; the one failure (`portalCss.test.ts`, the new file missing from the CSS list) is fixed and its file now passes. These include the world graph validation, standard exit, portal gate and parity tests, all unchanged and passing with the flag off.
- Mutants, all failing the tests: entry always drawn (6 failed), wrong region in the link (2 failed), flag read loosely as any non-empty string (4 failed in WelcomeHarbor, 1 in my-island).
- Contract: merged #678 e7ec931b (docs only); no code impact. LAI-10 confirmed `exit-home` is the standard "Back to Welcome Harbor".
- Still not done: snapshot-driven slot rendering with fixtures, reduced-motion and low-performance paths, disposal test, touch/desktop verification, anything in a browser.
