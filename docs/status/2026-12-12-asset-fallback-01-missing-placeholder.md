## ASSET-FALLBACK-01 missing-asset placeholder in the asset loader (2026-12-12, `feature/ASSET-FALLBACK-01-missing-placeholder`, stacked on ASSET-CACHE-01 #351, master card ENG-V1-00), NOT merged

Status: Development Complete is pending integration (LAI 13, Asset Engine Core Lead). Not
owner-accepted, and no owner QA has been performed. This closes item 7 of the LAI 13 asset engine
audit (missing-asset fallback: partial). The agent manager approved the API on 2026-12-12,
including the one refactor of `createLocationEngine.ts`.

- **What:**
  - `assets/missingAsset.ts` (new) is the single TR-7a stand-in: its builder, its constants and
    its marker.
  - `acquireAsset` gains `onMissing: 'placeholder'`. The scope owns the stand-in, no reference
    is held, and the error event is flagged.
  - `stats().placeholders` counts the live stand-ins.
- **Shared component change:** `runtime/createLocationEngine.ts`.
  - `addMissingModel` uses the shared builder, through a new `adoptMesh` helper behind `ownMesh`.
  - The constants are re-exported under the same names.
  - Output is unchanged except for the added `userData.missingAsset` marker.
  - LAI 14 may later migrate code in that file and should rebase onto this change.
- **Docs:** `docs/ASSET_LIBRARY.md` section 31.
- **Checks run (by path, 2026-12-12):**
  - `vitest --maxWorkers=2 src/features/island-map/three/assets` plus the engine tests: 20
    files, 240 passed. This includes the new `missingAsset.test.ts` and the item 9 tests.
  - `missingModelPlaceholders.engine.test.ts`: 6 passed.
  - `vitest src/features/island-map/three/runtime`: 1243 passed and 7 failed, all in
    `ThreeLocationWorldView.test.tsx` ("Cannot read properties of undefined (reading 'clear')").
    These fail identically on unmodified `main` `8c888709`, so they predate this change; they are
    reported to the manager.
  - `npm run typecheck`: passed.
  - `make docs-check`: passed.
- **Deferred to merge readiness:** the full suites, lint and format gates, and browser and WebGL
  checks.
