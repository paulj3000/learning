# MLI-06 slice 1: My Island manifest and flag-conditional registration (LAI-11)

Status: DEVELOPMENT in progress. Slice 1 of MLI-06 only. Not Development Complete, not Integration Complete, no Owner QA claimed. Flag OFF.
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
