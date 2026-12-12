## ASSET-ADOPT-01: location scene entry preloads its assets (2026-12-12, `feature/ASSET-ADOPT-01-location-preload`)

**Status: Development Complete. Not owner acceptance.**

- Baseline `main` `7da07f8f`. Closes the adoption gap named in the asset engine completion evidence (#389), section 2.8.
- `createLocationEngine` has one `ResourceScope` per scene: `location-assets`, from LAI-16's #385, which this branch merges in (#385 merges first; see below). On entry it calls the optional dependency `assets.preloadScene(sceneId, scope)`, with the scene id taken from `locationSlug`, or `regionId` when there is none. `dispose()` disposes the scope.
- `DEFAULT_LOCATION_ENGINE_DEPS` wires `preloadScene(..., { onMissing: 'placeholder' })`, which behaves as follows:
  - a missing asset never throws;
  - an unknown scene, such as a Django region, preloads nothing and warns once;
  - a rejection is only logged;
  - leaving mid-preload cancels it and releases late loads.
- Not changed:
  - the scene build's `loadAsset` and instanced-mesh paths, including `createLocationEngine.ts` `placeInstanced` (LAI-16 owns the instanced-mesh disposal opt-in);
  - `evictUnused`, which stays `'never'`;
  - `ThreeLocationWorldView.tsx`.
- Tests: `runtime/locationScenePreload.engine.test.ts`, 9 tests, covering:
  - the scene id;
  - the scope's lifetime;
  - the unknown scene;
  - a missing asset with its placeholder;
  - leaving mid-preload;
  - a rejected preload;
  - no dependency;
  - the default's `'placeholder'`.

  The test harness gained a `preloadScene` option.
- Checks run:
  - vitest `--maxWorkers=2` on `island-map/three/runtime`, `island-map/three/assets` and `region-play`: 175 files, 2007 passed, 0 failed;
  - `npm run typecheck`: passed;
  - `prettier --check` and `oxlint` on the changed files: clean;
  - `make docs-check`.
- Deferred to merge readiness: full lint and format, the full suites, build, and browser and WebGL checks.
- 2026-12-12: #385 (LAI-16, instanced-mesh disposal) also gave the engine an asset scope. A textual merge of the two PRs was clean, but it did not compile (`TS2300` and `TS2451`). On the manager's order (#385 first), this branch merges #385's head `b2c7a043`, and the preload now uses #385's `assetScope`: one scope per scene, with a single dispose. Once #385 is on `main`, main is merged here.
- 2026-12-12: #385 merged (`c21b82ce`). `main` was merged here as a normal merge (`6c72e4ec`), so the stacked #385 commits are gone and #391's flake fix is in. The diff from `main` is now this PR's own five files. `tsc -b`: 0 errors. vitest on `locationScenePreload.engine`, `createLocationEngine`, `instancedAssetRelease.engine`, `scenePreload`, `assetLoaderRelease` and `missingModelPlaceholders.engine`: 79 passed.
