## ASSET-CACHE-01 asset loader release and GPU disposal (2026-12-12, `feature/ASSET-CACHE-01-loader-release` from `main` `8c888709`, master card ENG-V1-00), NOT merged

Status: Development Complete is pending integration (LAI 13, Asset Engine Core Lead). Not
owner-accepted, and no owner QA has been performed. This closes item 9 of the LAI 13 asset engine
audit (caching, disposal and GPU release: missing). The agent manager approved the API on
2026-12-12, with four conditions:

- the default stays `evictUnused: 'never'`;
- the legacy methods pin permanently;
- no caller changes;
- `game/src` changes only through the type import.

- **What** (`react/src/features/island-map/three/assets/assetLoader.ts`):
  - `acquireAsset(id, scope)` and `acquireInstancedMesh(id, placements, scope)`: handles held by
    the engine's `ResourceScope` (`@lai/game-engine/core`), each counting one reference to the
    asset.
  - `createAssetLoader(..., { evictUnused })`:
    - `never` (default) keeps everything cached;
    - `whenUnreferenced` evicts an unpinned asset when its last handle goes, and disposes its
      geometries, materials and textures exactly once.
  - The legacy `loadAsset`, `instantiateAsset`, `createInstancedMeshFromAsset` and
    `instantiateWithLod` pin, so their assets are never evicted.
  - `stats()` and `disposeAll()`.
  - The bundled loader also exports `acquireAsset`, `acquireInstancedMesh` and
    `assetLoaderStats`. Its policy stays `never`.
  - No caller changed, and `game/src` is unchanged.
- **Docs:** `docs/ASSET_LIBRARY.md` section 30.
- **Shared component:** asset resolution and loading is a coordination hotspot. The change is
  additive and backward compatible. LAI 16 adopts it per realm and LAI 11 owns `game/src`, both
  through the manager.
- **Checks run (by path, 2026-12-12):**
  - `vitest --maxWorkers=2 src/features/island-map/three/assets src/features/region-play/regionAssets`:
    19 files, 207 passed. This includes the new `assetLoaderRelease.test.ts` (14 tests), with the
    required test that a realm unmount under `never` leaves the cache intact.
  - `npm run typecheck`: passed.
  - `make docs-check`: passed.
- **Deferred to merge readiness:** the full suites, lint and format gates, and browser and WebGL
  checks. GPU memory release is shown through spied `dispose` calls, not measured on a device
  (that is LAI 16's leak measurement).
- **Open:** a realm opting in to `whenUnreferenced` is a separate, reviewed change.
