# MLI-06 slices 1 to 3: My Island manifest, registration and homepage entry (LAI-11)

Status: DEVELOPMENT in progress. Slices 1 to 3 of MLI-06 (below). Not Development Complete, not Integration Complete, no Owner QA claimed. Flag OFF.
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
- Finding: `features/island/IslandExplorer.tsx` has no live caller (only its own tests and the portal CSS list); the live child home is `routes/WelcomeHarbor.tsx`, whose "Realm Explorer" card is the existing way out to realms. The My Island entry is therefore a small `MyIslandEntry` section placed directly after that card, drawn only when `VITE_LAI_MY_ISLAND_ENABLED` is exactly `true` (read at render like the CAE flag). `IslandExplorer` is untouched. **Owner-confirmed 2026-12-31 (relayed by the manager): D7 surface = `routes/WelcomeHarbor.tsx`, not IslandExplorer.** The section stays flag-gated and easy to move.
- The link is the generic route `/island/:childId/explore/my-island`; the exit, return and standard exits are the existing ones. `portal.css` lists the new file in its `@source` paths (a test requires it); that adds classes to the built CSS even with the flag off and changes no behaviour.
- Tests (by path, react/): `routes/WelcomeHarbor.test.tsx` 18 passed (4 new: flag off draws nothing and keeps every link; flag true shows one link to the island route; TRUE, 1, yes and " true" stay off; flag on adds exactly one link and removes none). `portalCss.test.ts`, `my-island` pass.
- Flag-off regression run, by path: `features/portal`, `routes`, `app`, `features/island`, `features/realms`, `features/discovery`, `features/island-map/three/runtime`, `features/my-island`: 358 files, 4080 tests; the one failure (`portalCss.test.ts`, the new file missing from the CSS list) is fixed and its file now passes. These include the world graph validation, standard exit, portal gate and parity tests, all unchanged and passing with the flag off.
- Mutants, all failing the tests: entry always drawn (6 failed), wrong region in the link (2 failed), flag read loosely as any non-empty string (4 failed in WelcomeHarbor, 1 in my-island).
- Contract: merged #678 e7ec931b (docs only); no code impact. LAI-10 confirmed `exit-home` is the standard "Back to Welcome Harbor".
- Still not done: snapshot-driven slot rendering with fixtures, reduced-motion and low-performance paths, disposal test, touch/desktop verification, anything in a browser.

## Collision check for the WelcomeHarbor edit
Open PRs touching `routes/WelcomeHarbor.tsx`: only #526 (a "DO NOT MERGE" combined QA-STAB-01 release candidate, base main), which changes a different hunk (around line 194). `git merge-tree` of #680 with #526 is clean. No open Welcome Harbor P0 PR other than that touches the file, UNVERIFIED for PRs not yet opened.

## Slice 3: snapshot-driven landmark sites, from fixtures
- `islandSlotView.ts` (pure): `undeveloped` leaves the manifest's flat plate alone; `ready` is a brighter plate with no animation or timer; `built` with a published asset shows the model on a settled plate (LOW render tier fetches no model and keeps the plate); `built` with the pending D5 reference, a built slot with no choice, or a missing slot stays the calm site, never a stand-in model.
- `islandSnapshotSource.ts`: a tiny store the scene reads; MLI-03 will write it. `null` draws the plain template.
- `islandSlotsScene.ts`: the `my-island-slots` extension. No frame callback is registered, so nothing moves and there is nothing for reduced motion to slow. Disposal removes the scene objects, frees the plate geometry and materials, stops listening and drops a model that loads late. A loaded model's own geometry and textures belong to the shared cache and are not disposed here. It is added to `SOURCE_WORLD_EXTENSIONS` only when the flag is exactly `true`; the manifest binds it by id (`islandSlotsExtensionId.ts`, kept free of `three`).
- `islandSnapshot.fixtures.ts`: typed fixtures (all undeveloped; lighthouse ready; lighthouse built with the pending reference; library built with a fixture asset id that names no real model).
- Tests (by path, react/): `features/my-island` 34 passed. Wide flag-off run: `features/portal`, `routes`, `app`, `features/island`, `features/realms`, `features/discovery`, `features/island-map`, `features/my-island`: 360 files, 4097 tests passed. tsc and Prettier clean.
- Mutants, all failing the tests: LOW tier still loads the model (2), pending draws a plate (2), no unsubscribe on dispose (1), late model added after dispose (1), plate geometry not disposed (1), a frame callback registered (2), ready identical to undeveloped (3), extension registered with the flag off (1).
- Merged `origin/integration/my-living-island` (25cbf69a, MLI-01 audit) into the branch, no force push.

## Slice 4: D5 placeholder lighthouse, arrival and exit (owner D5 approved, relayed by the manager)
- An ORIGINAL placeholder lighthouse, generated in code from the project's own primitives (`islandLighthousePlaceholder()` in `scripts/generate-world-assets.ts`), file `react/public/models/island-lighthouse-placeholder.gltf`: 376 triangles, no textures, no external source, licence `original`, magenta base ring marks it as a placeholder. Provenance: `docs/assets/ISLAND-LIGHTHOUSE-PLACEHOLDER-PROVENANCE.md` (for LAI-14 record review and LAI-13 licensing and safety review; neither has reviewed it).
- The pending D5 reference resolves to it only for the lighthouse slot, only for reason `D5_LIGHTHOUSE_ASSET`, only in a non-production build (`import.meta.env.PROD` is not true), and still only with the flag on. A production build keeps the calm site. LOW tier keeps the plate and fetches nothing.
- Re-running `npm run assets:generate` rewrote 125 existing model files (committed files differ from fresh output). I reverted those and committed only the new file. UNVERIFIED why they differ: not investigated.
- `my-island/config.ts` now treats a missing `import.meta.env` as flag off, because the generator (a plain Node script) imports the checkpoint list.
- `islandArrivalAndExit.test.ts`: the island is reached through the generic location route; the harbor exit is the 3D harbor and the in-scene exit zone leads to the same href; the scene adds no duplicate exit; every age band lands on open ground at the dock and can walk to the exit zone.
- Touch and desktop controls: the island reuses the shared host's pointer and keyboard controls unchanged (no island-specific input). Verified only that every site, the door, the plaza and the exit are reachable by walking for all three bands (the walk the guided-pointer controls use). UNVERIFIED: any real touch or keyboard input, since no browser was run.
- Tests: `features/my-island` 50 passed; `features/island-map/three/assets` included in a 274-test run; wide flag-off run (portal, routes, app, island, realms, discovery, island-map, my-island, test): 379 files, 4391 tests passed. tsc and Prettier clean.
- Mutants, all failing the tests: resolve ignores the placeholder gate (4), any pending reason (1), any slot (1), manifest licence third-party (1), production gate inverted (1), altNav changed to a custom exit (1), exit zone goes elsewhere (2), spawn moved into the cottage (4).

## LAI-14 review of 45edc6ce (acceptable, conditional on 3 green CI)
Verified by LAI-14: one data URI buffer, no images, 376 triangles, regenerating is byte-identical, and the 125-file generator drift is pre-existing, formatting only. Points carried: (1) the placeholder ships in production builds, unrendered: owner-accepted 2026-12-31 (relayed by the manager), removal condition kept (delete the file, generator function, manifest entry and provenance record when the production model arrives); (2) arrival, exit, touch, keyboard and WebGL are UNVERIFIED beyond unit level (no browser was run); (3) LAI-13's licensing and safety read of the provenance record is still owed.

## Still not done
Anything in a browser or WebGL (including how the placeholder looks, and real touch and keyboard input), the server snapshot fetch (MLI-03), the Django asset record for the placeholder, and the production lighthouse model (D5, later). The cue colours are placeholders for an owner look.

## LAI-13 and the content-export question
LAI-13 read the placeholder: acceptable as a development placeholder. Wording fixes W1 to W3 are in the provenance record. Import path, read from `lai/apps/catalog/importer.py`: `load_content` makes a catalog `ContentAsset` row per exported manifest entry and never an `AssetVersion` or a publish. The manifest entry no longer declares `licence: 'original'`, so it exports like the other generated originals. A test shows no scene lists or preloads it. UNVERIFIED by running: I did not run `load_content` or any Python test for this; it is read from the code.

## Bundled import refuses the placeholder (LAI-13 finding)
`import_bundled` now has an explicit denylist, `DEVELOPMENT_PLACEHOLDERS`, and reports the placeholder as unresolved (`development_placeholder`) so `import_assets --from-bundled` cannot create a library version for it. New `apps/assets/tests/test_development_placeholder.py` (5 tests): denylist names it; after the content import it has no versions and no default version; the dry-run and the real bundled import create no version, also by id; the resolver returns `unavailable` with no URL. `test_real_bundled_models.py` now allows only that one refusal. Run with my own DB (`lai_lai11_cae`): `apps/assets` and `apps/catalog`, 2133 passed. Mutant (denylist disabled) fails 2 tests.

## Why CI's admin preview check failed on 7c662d1e
The asset manifest (`ASSET_MANIFEST`) feeds the admin preview bundle (`lai/apps/assets/static/assets/admin/asset-preview.js`), so any new manifest entry changes the bundle and needs `npm run build:admin-preview -w react` and a commit of the result (done in 6dc0529b; `npm run admin-preview:check` reports fresh). The generator writes minified JSON, so the placeholder gltf is JSON-identical to fresh output and byte-identical only after Prettier (ba106812).
