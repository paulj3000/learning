## LAI 16: every server-built realm entered, left and revisited (2026-12-13, `feature/LAI-16-server-realm-revisit`)

**Status: Development Complete. Not owner acceptance.**

- Baseline `main` `90df9134`. Follows #436 (Engine Completion Directive, item 3: cleanup when a
  child leaves and revisits a scene, with tests per realm). #436 covered the 8 source-controlled
  realms. The server-built realms had no such test.
- Tests only, no production change.
- **Why the server-built realms need their own test.** They load differently from the
  source-controlled realms. `LocationWorldPage` calls `regionAssetsFor` once per visit, so each
  visit gets a fresh resolver and loader (a newly published default shows on re-entry), through
  `engineAssetsFrom`. There is no scene-entry preload, because a server-built realm has no entry
  in the scene asset index.
- **New `react/src/test/crossRealm/serverRealmLeaveRevisit.test.ts`:** covers every realm in
  `SERVER_REALMS`, the LAI-14 fixtures built from each realm's own seed data. That is 8 builds of 6
  realms: Treasure Cove, Pirate's Leap, Firepeak Volcano, Heart of Firepeak, North Pole Village in
  each of its 3 age bands, and Crocodile Creek. Each build is mounted with the region-play scene
  extension and a real `createAssetLoader` per visit, wired the way production wires it.
  - **Enter:** the realm's models load, and the engine holds its instanced pieces. Measured, with
    no counts asserted: from 1 model held (Firepeak, Heart, Creek) to 15 (Cove).
  - **Leave:** every handle is released (`refs` checked with `toEqual({})`, as in #436), nothing
    is in flight, and the scene is empty.
  - **Revisit:** the new visit's loader fetches the same models again, the previous visit's loader
    gets no new fetch, and leaving again releases everything.
  - **Leave mid-load:** every fetch is held, the child leaves, and then the models arrive. Nothing
    is held, and the scene stays empty.
- **Vacuity (mutation checks, reverted):**
  - With `assetScope.dispose()` removed from `createLocationEngine`, all 24 tests fail.
  - With `acquire` keeping a model that settles after its scope was disposed, exactly the 8
    mid-load tests fail.
- **Not covered here:** the test builds its loader per visit itself. That `regionAssetsFor` makes
  a new loader on every call is already covered by `regionAssets.test.ts`.
- **Observation, no change:** nothing calls `disposeAll()` on a visit's loader when the child
  leaves. The geometries and textures it cached are freed with the WebGL context: the engine calls
  `renderer.forceContextLoss()` on dispose. The JavaScript objects are freed once nothing holds the
  loader. So this is not a GPU leak. If one renderer is ever kept across realms, the per-visit
  loader will need `disposeAll()` on leave.
- Checks run:
  - Vitest `serverRealmLeaveRevisit.test.ts`: 24 passed. Together with
    `realmLeaveRevisit.engine.test.ts`: 51 passed.
  - `tsc -b`: clean. Prettier on the new file: clean.
- Deferred to merge readiness: full lint and format, the full suites, build, browser and WebGL
  checks.
