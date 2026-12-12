## LAI 16: instanced meshes freed on location dispose (2026-12-12, `feature/LAI-16-instanced-dispose`)

**Status: Development Complete. Not owner acceptance.**

- Baseline `main` `7da07f8f`. Queue item 3: disposal on realm transition, opting in to LAI-13's
  loader release API (ASSET-CACHE-01, #351, merged). No parallel mechanism.
- Leak fixed: `createLocationEngine`'s `placeInstanced` registered an instanced mesh's geometry
  clone in `ownedGeometries` only after `addWhenLive`. A load that resolved after `dispose`
  returned first, so its clone leaked (adoption report, section 7).
- Change:
  - The `LocationEngineAssets.instanced` port now takes a `ResourceScope` and holds the mesh
    in it.
  - The engine owns one asset scope (`location-assets`) and disposes it in `dispose()`. Disposer
    errors are logged, never thrown.
  - A load that settles after dispose is freed by the scope and rejects; `placeInstanced`
    ignores that rejection.
  - Both production adapters now call `acquireInstancedMesh`: the bundled default in
    `DEFAULT_LOCATION_ENGINE_DEPS` and region play's `engineAssetsFrom`. The engine harness's
    default fake frees through the scope in the same way.
  - The diagnostics counts (`geometriesCreated`, `geometriesDisposed`) are kept.
  - The loader's eviction policy is unchanged (`never` by default): a realm opts in to
    `whenUnreferenced` in its own PR.
  - `addMissingModel` is untouched (#355).
- Measured in the loader's `stats()` shape (`instancedAssetRelease.engine.test.ts`, a real loader
  behind the engine harness):
  - **Load settles after dispose:** every geometry clone is disposed once, with
    `inflight: 0, refs: {}`.
  - **Placed before dispose:** the clones are held (`refs` non-empty). On dispose each is disposed
    once and the cached source is kept, giving `refs: {}, evicted: 0, disposedGpuObjects: 0`.
  - **With `evictUnused: 'whenUnreferenced'`:** dispose gives `cached: 0, refs: {}`, `evicted`
    equal to the cached count before, and `disposedGpuObjects > 0`.
  - With `assetScope.dispose()` removed, all three tests fail.
- `docs/assets/ASSET-ADOPTION-REPORT.md` section 7 records the fix.
- Checks run:
  - Vitest by path: the new test, `createLocationEngine.test.ts` (its call assertion now expects
    the scope), `diagnostics.test.ts`, `missingModelPlaceholders.engine.test.ts`,
    `regionAssets.test.ts`, `treasureCoveLayout.engine.test.ts`, `instancedModels.test.ts`,
    `assetLoaderRelease.test.ts` and `noHardCodedAssetUrls.test.ts`.
  - `npm run typecheck`, `prettier --check` on the changed files, and `make docs-check`.
- Deferred to merge readiness: full lint and format, the full suites, build, browser and WebGL
  checks (real GPU memory over realm hops).
