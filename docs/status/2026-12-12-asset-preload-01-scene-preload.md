## ASSET-PRELOAD-01: scene asset preload and unload on realm transitions (2026-12-12)

- **Branch:** `feature/ASSET-PRELOAD-01-scene-preload`, stacked on #355 (and through it on #351).
- **Baseline:** `main` `8c888709`.
- **Master card:** ENG-V1-00.
- **Not merged.**

Status: Development Complete, pending integration (LAI 13, Asset Engine Core Lead). It is not
owner-accepted, and no owner QA has been done. The manager approved the API on 2026-12-12: scene
ids are the slugs the scene asset index uses, and `'placeholder'` is the preload default.

### What changed
- **`assetLoader.ts`.** The loader gains `preloadAssets(ids, scope, { onMissing, concurrency })`.
  - It takes scope-held handles with no clone, deduped and run with a concurrency cap.
  - It returns `{ loaded, missing, cancelled }`.
  - It is exported on the bundled loader as `preloadAssets`.
- **`assets/scenePreload.ts`** (new) provides:
  - `sceneAssetIds(sceneId)`, built from the source location manifests (`getLocationAssets`);
  - `sourceSceneAssets`;
  - `preloadScene(sceneId, scope, options)`, which uses the bundled loader by default and can be
    given another loader and resolver.

  It is a separate module, not a loader method, so the loader does not import the runtime
  manifests and their extensions. That avoids an import cycle and keeps the loader small. The
  behaviour is the one approved.
- **Missing assets.** A missing asset never rejects by default. It is listed in `missing` and
  retried at `acquireAsset(..., { onMissing: 'placeholder' })`, which shows the stand-in from #355.
  `acquireAsset`'s own default stays `'reject'`; `docs/ASSET_LIBRARY.md` section 32 documents the
  difference.

### Checks run
All checks ran by path on 2026-12-12.
- vitest on `island-map/three/assets` and `runtime/locationAssetUsage.test.ts`: 227 passed in 21
  files, including `scenePreload.test.ts` (14).
- `npm run typecheck`: exit 0.
- `oxlint` on the changed files: clean.
- `prettier` on the changed files: clean.

Deferred to merge readiness: the full suites, the build and the browser checks.

### Not done
- It is not wired into any realm or portal yet. That is LAI 12's NAV-ENGINE-04, through the
  manager.
- Realm hubs that have no 3D location manifest resolve as unknown scenes, giving an empty set and
  one warning. They get a set as soon as they gain a manifest.
