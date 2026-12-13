# ASSET-TEST-01: release assertions that can fail

- **Status:** Development Complete (agent). Integration, Owner QA and Complete are the owner's.
- **Branch / worktree:** `fix/ASSET-TEST-01-strict-refs-assertions`, `../lai-13-strict-refs`
- **Baseline:** `main` `66d91987`
- **Found by:** LAI-16's review, 2026-12-13.

`expect(loader.stats()).toMatchObject({ refs: {} })` passes whatever `refs` holds, because an empty
object matches any object (checked with a probe). Six assertions relied on it. Two of them are
under eviction `'never'`, where nothing else proves that the handles were released:
- `scenePreload.test.ts`, 2;
- `locationScenePreload.engine.test.ts`, 1;
- `assetLoaderRelease.test.ts`, 2;
- `missingAsset.test.ts`, 1.

Each now also asserts `expect(loader.stats().refs).toEqual({})`. The two `toEqual` assertions in
`assetLoaderRelease.test.ts` were already strict. LAI-16 fixed its own
`instancedAssetRelease.engine.test.ts` in #436.

**Tests:** the four files, 49 passed. Prettier clean. No production code changed.
