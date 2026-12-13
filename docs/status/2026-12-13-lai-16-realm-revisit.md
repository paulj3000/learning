## LAI 16: every realm entered, left and revisited through one real loader (2026-12-13, `feature/LAI-16-realm-revisit`)

**Status: Development Complete. Not owner acceptance.**

- Baseline `main` `66d91987`. Engine Completion Directive (2026-12-13), item 3: verify cleanup when
  a child leaves and revisits a scene, with tests per realm. The existing tests covered this only
  on one or two scenes (`locationScenePreload.engine.test.ts`: Welcome Harbor; the loader tests:
  synthetic ids).
- Tests only, no production change.
- **New `realmLeaveRevisit.engine.test.ts`:** for each of the 8 source-controlled realms in
  `SOURCE_LOCATION_MANIFESTS`, a real `createAssetLoader` sits behind both the scene-entry preload
  (`preloadScene` with the committed scene asset index) and `acquireInstancedMesh`.
  - **Enter:** the preload loads exactly the realm's indexed assets (3 to 57), with none missing,
    and holds each one.
  - **Leave:** every handle is released, nothing is in flight, and nothing is evicted under
    `'never'`.
  - **Revisit under `'never'`** (the shipped default): the same assets load with no new fetch,
    and leaving again releases everything.
  - **Under `'whenUnreferenced'`:** leaving evicts everything the realm held and frees GPU
    objects, and a revisit fetches it all again and releases it again.
- **Test defect found and fixed:** `expect(stats).toMatchObject({ refs: {} })` accepts any `refs`
  object, because an empty object matches every object. The new test checks `refs` with
  `toEqual({})`. `instancedAssetRelease.engine.test.ts` (#385, LAI-16's own test) had the same
  pattern in three places, now fixed. The same pattern in LAI-13's files is reported to LAI-13,
  not edited here: `scenePreload.test.ts:108` and `locationScenePreload.engine.test.ts:113`
  (under `'never'`, where nothing else proves the release), and `scenePreload.test.ts:100`,
  `assetLoaderRelease.test.ts` (86, 143, 207, 236) and `missingAsset.test.ts:87` (where
  `cached: 0` mostly covers it).
- **Vacuity:** with `assetScope.dispose()` removed from `createLocationEngine`, all 27 tests in
  the two files fail. Before the fix, the 16 `'never'` cases passed anyway.
- Checks run:
  - Vitest `realmLeaveRevisit.engine.test.ts` and `instancedAssetRelease.engine.test.ts`: 27
    passed.
  - `tsc -b`: clean. Prettier check on both files: clean.
- Deferred to merge readiness: full lint and format, the full suites, build, browser and WebGL
  checks.
