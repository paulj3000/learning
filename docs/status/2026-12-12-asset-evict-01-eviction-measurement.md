## ASSET-EVICT-01: eviction policy measurement (2026-12-12, `feature/ASSET-EVICT-01-eviction-measurement`)

**Status: Development Complete (a measurement and proposal). Not owner acceptance. The default is
not changed.**

- Baseline: `main` `48495717`. Requested by the manager as the last asset-core item.
- **Measurement.** `react/src/features/island-map/three/runtime/assetEviction.measure.engine.test.ts`
  runs the real location engine and asset loader over Harbor, Pirate Builder Bay, Storykeeper
  Castle and Harbor again.
  - It compares `evictUnused` `'never'` and `'whenUnreferenced'`, each with the shipped (pinning)
    engine loads and with a hypothetical scoped wiring.
  - It records `stats()` (cached, refs, evicted, disposedGpuObjects) and the fetches made at each
    step.
- `runtime/testing/engineHarness.ts` (test only) gets a `withLod` override.
- **Results and recommendation** are in `docs/ASSET_LIBRARY.md` §33.
  - Keep `never` as the default.
  - In the shipped wiring, `whenUnreferenced` frees only assets that were preloaded but never
    used: 28 evictions, 1 re-fetch, the same peak of 79.
  - In the scoped wiring, the peak falls to 57, but a full route makes 94 fetches instead of 79,
    and every return to Harbor re-fetches 14 of 15 assets.
  - A future proposal would scope the engine's own loads and keep hub assets resident.
- **Tests:** `npx vitest run` on the new file gave 5 passed. Typecheck results are in the PR.
- Deferred to merge readiness: full lint, the full suites, build, and a re-run with real assets
  and WebGL memory readings.
- **Update after `main` `59c022bd`** (#385 and #390 merged), merged in with a normal merge to bring in #391's flake fix.
  - The conflicts were in `engineHarness.ts` (main's scope-held `instanced` default is kept, plus this branch's `withLod` override) and in `ASSET_LIBRARY.md` (main's section 32 addition is kept and §33 follows it).
  - The measurement now uses main's real wiring: the engine preloads its own scene and holds instanced meshes on its scope, and the previous engine is disposed before the next one mounts. A `handover` wiring was added.
  - New results: under `whenUnreferenced`, shipped evicts 46 assets, the peak falls from 79 to 68, and fetches rise from 79 to 88, including re-fetches between consecutive scenes. With the hand-over it is 94 fetches and a peak of 57.
  - The recommendation still keeps `never`. The proposal is now a hand-over first, then resident hub assets, then eviction.
