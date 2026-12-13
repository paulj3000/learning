# Asset engine completion evidence (LAI-13, 2026-12-12)

Status: Evidence record for owner review. Nothing here is owner acceptance: Owner QA and Complete belong to the owner.

This document lists, capability by capability, what the asset engine work has delivered and the evidence for it. It also lists what is still missing and what the owner needs to check.

**The rules this record follows:**
- A merged PR is cited with its final head and its merge commit.
- An open PR is cited with its current head, and is **not** treated as delivered.
- Test counts come from two sources only:
  - runs recorded in the PR or its status file at the time;
  - the targeted re-run on `main` `7da07f8f` that LAI-13 made on 2026-12-12 for this record (the "main re-run" column).
- No count is estimated. Browser, WebGL, end-to-end, full-suite and build gates have not run for any of this work. They are deferred to merge or release readiness under [TESTING_STRATEGY](../TESTING_STRATEGY.md).

**How the main re-run was done.** It ran in a fresh worktree of `main` `7da07f8f` after `npm ci`:
- vitest by path with `--maxWorkers=2`;
- pytest by path on PostgreSQL with `POSTGRES_DB=lai_lai13`.

All of it passed, with 0 failures.

## 1. PR index

| PR | Ticket | State | Head | Merge commit |
|---|---|---|---|---|
| #268 | LAI-ENV-02a legacy image licence audit (partial, read-only) | Merged | `750eca55` | `eb72127e` |
| #277 | LAI-ENV-02b licence back-fill runbook | Merged | `df70f213` | `f756d97e` |
| #307 | ASSET-LIC-01 quarantine `npc-pip-pirate`; feather replacement plan | Merged | `8c3132b4` | `f9dd26c8` |
| #351 | ASSET-CACHE-01 scope-held handles, opt-in eviction, GPU disposal | Merged | `1a1c3006` | `677ac59b` |
| #355 | ASSET-FALLBACK-01 shared missing-asset placeholder | Merged | `c3b23a48` | `6110eee8` |
| #361 | ASSET-PARITY-01 TS manifest, export and `ContentAsset` parity | Merged | `a4f9c1c7` | `36d071ab` |
| #364 | ASSET-VALID-01 report-only scale, orientation and pivot warnings | Merged | `ec696487` | `068ca0d3` |
| #366 | ASSET-PRELOAD-01 scene preload and unload held by a `ResourceScope` | Merged | `1a9265ef` | `52408236` |
| #300 | ASSET-NAV-01 navigation metadata contract and read-only validator | Merged | `2974ba1f` | `daa40cd3` |
| #350 | ASSET-LIC-02 report-only licence gate for models and audio | Merged | `aeacc689` | `48495717` |
| #372 | ASSET-SOT-01 provenance on `ASSET_MANIFEST`, export schema 5 | Merged | `5627996f` | `6588e06d` |
| #381 | ASSET-BUDGET-01 model budgets in validation | **Open** (draft) | `473e9e40` | none |
| #390 | ASSET-ADOPT-01 location scene entry preloads its assets | Merged | `ab45cda7` | `59c022bd` |
| #395 | DEPLOY-CHECKLIST-ASSETS asset data steps in the deploy runbook (docs only) | **Open** (draft) | `11245846` | none |
| #401 | ASSET-COLLISION-01 shared `ensure_default_collision` helper | **Open** (draft) | `8a70163a` | none |
| #403 | ASSET-EVICT-01 eviction policy measurement (default unchanged) | **Open** (draft) | `d3532e98` | none |
| #407 | OD-9, OD-7 read-only licence audit (docs only) | **Open** (draft) | `1c6d8e2c` | none |
| #411 | OD-8 (D21) humanoid skeleton and animation standard (docs, tests) | **Open** (draft) | `25c18be1` | none |
| #412 | ASSET-LIC-03 quarantine the CC-BY `feather` | Merged | `7a0a13a9` | `5bd5fe65` |
| #413 | ASSET-LIC-04 generated stand-ins for the Quaternius NPCs | Merged | `9eedddd0` | `0fc9950b` |
| #414 | ASSET-LIC-05 OD-7 release evidence fields, `--release-evidence --as-of` | **Open** (draft) | `903ff945` | none |
| #416 | ASSET-LIC-06 OFL-1.1 fonts, licence evidence archive | Merged | `a5b054ef` | `d90c886c` |
| #417 | ASSET-LIC-07 generated vegetation replaces the Quaternius nature pack | **Open** (draft) | `2c1bcfed` | none |
| #419 | ASSET-LIC-09 remove the Quaternius characters; original rig fixture | **Open** (draft) | `cdb6009e` | none |
| #420 | ASSET-LIC-10 Kenney and KayKit packs re-verified, licences archived | Merged | `fb639b4c` | `ff3f0173` |
| #421 | ASSET-LIC-11 poly.pizza and Freesound pages captured, re-verified | Merged | `4bb679d9` | `8e8ac5cb` |
| #422 | OD-26 Finn technical specification (docs only) | **Open** (draft) | `5f317a31` | none |
| #439 | ASSET-QUAR-01 quarantined assets never published, delivered or shipped | **Open** (draft) | `f8cf9966` | none |
| #443 | ASSET-TEST-01 release (refs) assertions that can fail (tests only) | **Open** (draft) | `50e83de0` | none |
| #444 | ASSET-LIC-12 true acquisition dates and archives (stacked on #414) | **Open** (draft) | `be9aa1c5` | none |

Heads of open PRs as of 2026-12-13, after `main` `0c1bc0f6` was merged into each. #389 itself is not listed: its head is the PR's.

**The LAI-16 PRs that adopt or guard the engine** (all merged):
- #347: the adoption report, docs only;
- #356: asset validation tests, head `474ae7a0`, merge commit `9a4f6e2a`;
- #374: Crocodile Creek rows from the model-pack registry, merge commit `4630a27e`;
- #385: instanced-mesh disposal through the location engine's asset scope, merge commit `c21b82ce`. #390 builds on its scope.

**CI.** Main was merged into #300, #350, #372 and #381 on 2026-12-12.
- #300 `2974ba1f`, #350 `aeacc689` and #372 `5627996f` then passed CI on every job. #350's TypeScript job passed on a re-run, after a `crossRealmNavigation.test.ts` hook timeout that also hit #300 (LAI-14's fix is #391). The owner then authorised their merges.
- #381 failed at `7073b3f6`: #307's pirate quarantine guard refused the budget allowlist's mention of `npc-pip-pirate`. The fix is `5acc0302`, which adds `budgets.py` to the guard's allowed files. CI on `5acc0302` then passed on every job.
- #390 `faa543e2` passed CI on every job. After #385 merged, main was merged into #390 (`6c72e4ec`), so it was no longer stacked. At `ab45cda7` LAI-13 re-ran `tsc -b` (0 errors) and the preload, #385 and loader tests (**79 passed**). All 3 CI jobs passed, and the owner authorised the merge: `59c022bd`.

The capability re-runs in section 2 were made on `main` `7da07f8f`, before #300, #350 and #372 merged. Counts for those three come from their own heads.

## 2. Capability matrix

### 2.1 Registry

- **Delivered.** The bundled catalogue predates LAI-13: `react/src/features/island-map/three/assets/manifest.ts` (`ASSET_MANIFEST`, `getAssetManifestEntry`), exported to `content/exported/assets.json`.
- **Evidence.**
  - Main re-run, vitest on `manifest.test.ts`, `assetResolver.test.ts` and `noHardCodedAssetUrls.test.ts`: **15 passed** (3 files).
  - Main re-run, `game/src/assetUrls.test.ts` (#356): **5 passed**.
  - Main re-run, pytest on `catalog/tests/test_bundled_asset_parity.py` and `regions/tests/test_scene_asset_registry.py` (#356): **29 passed**.
- **Missing.**
  - Asset ids are still declared in five places. LAI-16 is consolidating them, and LAI-13 does not touch them.
  - The per-realm stand-in tables for Firepeak and the North Pole remain. Only the creek's was cleaned (#374).
- **Owner checks.** Whether the five-site consolidation is in scope before release.

### 2.2 GLB loading

- **Delivered.** `assetLoader.ts` (`createAssetLoader`), the glTF decoders (Meshopt, KTX2) and cloning all predate LAI-13. LAI-13 added `acquireAsset` and the scope-held handles (#351; see 2.7).
- **Evidence.** Main re-run, vitest on `assetLoader.test.ts`, `gltfDecoders.test.ts`, `ktx2Support.test.ts` and `cloneAsset.test.ts`: **47 passed** (4 files). These are Node tests with mocked or fixture bytes.
- **Missing.** There is no browser or WebGL load test, and none is allowed during development.
- **Owner checks.** A real-device load of each realm, as part of Owner QA.

### 2.3 Animation maps

- **Delivered.**
  - The NPC `animationMap`s are seeded by `apps/npcs/*_content.py`.
  - #356 guards them: every state is a runtime state, and every clip is declared by the model and present in the file.
  - `manifestClipFiles.test.ts` (#356) checks that each bundled clip exists in its file.
- **Evidence.**
  - Main re-run, pytest `npcs/tests/test_animation_maps_name_clips.py`: **39 passed**.
  - Main re-run, vitest `manifestClipFiles.test.ts`: **3 passed**.
- **Missing.**
  - **The clip-to-role map has not been built.** It waits on owner decision **D21** (retarget NPC animations) in [ASSET_OWNER_DECISIONS](../ASSET_OWNER_DECISIONS.md). D21 itself depends on D20, the Quaternius licence evidence.
  - Orion and the Pip pirate variant have no Talk clip.
  - The Firepeak and North Pole NPC models have not been delivered, so their maps are checked against declared clip lists only.
- **Owner checks.** Decide D20 and D21.

### 2.4 Validation

- **Delivered.**
  - Django `apps/assets/validation.py` (`validate_model`) predates LAI-13.
  - #364 added four report-only warnings: `scale_suspect`, `origin_not_at_base`, `origin_off_centre` and `orientation_suspect`. They are documented in [GLB_VALIDATION](../processing/GLB_VALIDATION.md).
- **Evidence.**
  - Main re-run, pytest on `test_validation.py`, `test_model_validation_canonical.py`, `test_model_validation_results.py`, `test_model_validation_retry.py`, `test_glb_processing_parity.py` and `test_admin_validation.py`: **293 passed**.
  - Main re-run, `test_geometry_conventions.py` (#364): **16 passed**.
  - At #364's head, the PR recorded **3407 passed** across `apps/assets`, `npcs`, `avatars`, `regions`, `catalog` and `audio`.
- **Missing.** The convention checks only warn. Whether any of them should become an error is not decided.
- **Owner checks.** Look at the warnings on a few real uploads in Django Admin, and decide whether any should refuse an upload.

### 2.5 Licensing

- **Delivered.**
  - #268: a read-only audit of legacy image licences. It is **partial**, and the PR recorded "not run locally; CI is the first execution".
  - #277: the back-fill runbook. The runbook has **not been executed**, because doing so needs owner-authorised data and S3 work.
  - #307: `npc-pip-pirate` is quarantined, with a feather replacement plan.
- **Evidence.**
  - Main re-run, pytest on `test_image_licence_audit.py`, `npcs/tests/test_pip_pirate_quarantine.py` and `test_pip_pirate_variant.py`: **36 passed**.
  - At #307's head, the PR recorded `apps/npcs` plus `apps/assets`: **1791 passed**.
- **Delivered later: #350 (merge commit `48495717`).** It adds the report-only licence gate for models and audio.
  - At `d199abf5` it recorded **59 passed** on the gate and audit files and **1831 passed** on `npcs`, `avatars`, `regions` and `catalog`.
  - At its merged head `aeacc689`, LAI-13 re-ran the gate file (**37 passed**) and `test_preview`, `test_lifecycle` and `test_geometry_conventions` (**76 passed**).
- **Also delivered later:** #372, the provenance fields (merge commit `6588e06d`; see 2.10).
- **Missing.**
  - The gate is report-only.
  - The legacy image back-fill has not been run.
  - The pirate model's replacement has not been delivered.
- **Re-audit, 2026-12-13:** [LICENCE-AUDIT-2026-12-13](../assets/LICENCE-AUDIT-2026-12-13.md). On `main` `66d91987`, only the quarantined assets and the two Quaternius NPCs (removed by #419) fail OD-7. The other 59 third-party assets miss only a recorded date obtained.
- **Owner checks.**
  - Authorise or decline running the #277 runbook.
  - Decide whether the #350 gate should ever block.
  - D20: #372 records Quaternius models (`npc-harbor-master`, `npc-professor-ticktock`) as `CC0-1.0`. That depends on the D20 evidence. Both are to be removed by #419 (open, OD-22).

### 2.6 Fallback

- **Delivered.** #355 added the shared missing-asset placeholder (`missingAssetIdOf`) and `acquireAsset(..., { onMissing: 'placeholder' })`. The default stays `'reject'`. The behaviour is documented in [ASSET_LIBRARY](../ASSET_LIBRARY.md).
- **Evidence.**
  - Main re-run, vitest on `missingAsset.test.ts` and `runtime/missingModelPlaceholders.engine.test.ts`: **18 passed** (2 files).
  - At #355's head, the PR recorded **240 passed** in 20 files. Its `runtime` folder run had **7 failures**, all in `ThreeLocationWorldView.test.tsx`. They were shown to fail identically on unmodified `main` `8c888709`, and they belong to LAI-14. **Update, 2026-12-13:** on `main` `66d91987`, `ThreeLocationWorldView.test.tsx` passes by path (**34 passed**), reported by LAI-14 and re-run by LAI-13 with the same result.
- **Missing.** No realm code calls `acquireAsset` with `onMissing: 'placeholder'` yet. On `main` its only callers are `assetLoader.ts` and `scenePreload.ts`. Realm adoption belongs to LAI-16.
- **Owner checks.** Once a realm adopts it, look at the placeholder in Owner QA.

### 2.7 Cache and dispose

- **Delivered.** #351 added scope-held handles (`acquire` and `release` through `ResourceScope`) and opt-in eviction with `evictUnused: 'never' | 'whenUnreferenced'`, where the default is `'never'`. It also added GPU disposal on eviction.
- **Evidence.**
  - Main re-run, vitest on `assetLoaderCache.test.ts` and `assetLoaderRelease.test.ts`: **32 passed** (2 files).
  - At #351's head, the PR recorded **207 passed** in 19 files. One of them is the required test showing that a realm unmount under `'never'` leaves the cache intact.
- **Missing.**
  - No realm opts into `'whenUnreferenced'` yet.
  - The instanced-mesh disposal opt-in (LAI-16, stacked on #351) has no PR yet.
  - There has been no memory profiling in a browser.
- **Owner checks.** Approve a realm opting in, and run a memory check on a device at release readiness.

### 2.8 Preload

- **Delivered.**
  - #366 added `preloadAssets(ids, scope, options)`. Its default is `onMissing: 'placeholder'`, and its concurrency defaults to 4.
  - It also added `preloadScene(sceneId, scope)` in `scenePreload.ts`. The scene id is the slug that `getLocationAssets` keys by, treated as opaque. An unknown scene gives no ids and warns once.
- **Evidence.**
  - Main re-run, vitest `scenePreload.test.ts`: **14 passed**.
  - At #366's head, the PR recorded **227 passed** in 21 files.
  - Main re-run of the whole assets folder: **224 passed** in 21 files.
- **Adopted.** #390 (`59c022bd`) has location scene entry call `preloadScene`, with placeholders on, on the engine's asset scope. Leaving the scene disposes that scope, which cancels a preload still in progress.
- **Missing.** Region scenes from Django are not covered, because the resolver reads only the bundled location assets.
- **Owner checks.** Approve realm adoption, which belongs to LAI-16.

### 2.9 Budgets

- **Delivered:** nothing on `main`.
- **Open, not delivered: #381 at `5acc0302`.** It sets these limits:
  - at most 2 MiB per file;
  - at most 10,000 triangles per prop and 15,000 per character;
  - one allowlist entry, `npc-pip-pirate` (tracked on Trello `ASSET-BUDGET-EX-01`).

  At `131c9266` it recorded `test_model_budgets.py` **19 passed**, and **3410 passed** across six apps. After main was merged in (`7073b3f6`), LAI-13 re-ran the budget, convention, validation, preview and lifecycle files: **160 passed**. At `5acc0302` (the quarantine guard fix), LAI-13 re-ran:
  - the quarantine and budget files: **25 passed**;
  - `apps/assets` and `apps/npcs`: **1889 passed**.
- **Missing.** The owner has not made a decision. [asset-standard](../adventures/asset-standard.md) section 15 says no project-wide numeric performance budget is approved, so #381 conflicts with the standards as written.
- **Owner checks.** Either approve the numbers and update section 15, or ship #381 as report-only.

### 2.10 TS and Django parity

- **Delivered.** #361 added parity tests between the TypeScript manifest, the export and Django's `ContentAsset`: the id sets, URLs, file existence and importer facts.
- **Evidence.**
  - At #361's head, the PR recorded **26 passed** on the parity and importer files.
  - The main re-run is included in the registry row (2.1).
- **Delivered later: #372 (head `5627996f`, merge commit `6588e06d`).** It adds optional `licence`, `attribution` and `version` fields, carried through export schema 5 to `ContentAsset` with catalog migration `0011`.
  - At `b4b6419d` it recorded **341 passed** in vitest and **3421 passed** in pytest.
  - After main was merged in (`5627996f`), with the export, goldens and admin bundle regenerated, LAI-13 recorded pytest `apps/catalog` **287 passed** and vitest on the manifest files **9 passed**. `content:check` and `admin-preview:check` both pass.
- **Missing.** Provenance is optional. Only 7 entries declare it.
- **Owner checks.**
  - The credits on those 7 entries.
  - Whether provenance should be required for new entries.

### 2.11 Navigation metadata (outside the matrix)

**#300 is delivered (head `2974ba1f`, merge commit `daa40cd3`).** It adds a navigation metadata contract and a read-only validator.
- At `e54d3062` it recorded `apps/assets/tests` **1371 passed**.
- After main was merged in, LAI-13 re-ran `test_navigation_metadata.py`: **57 passed**.

### 2.12 Verification on `main` `66d91987` (2026-12-13)

The Engine Completion Directive (Wave 1, item 6) asked for each engine guarantee to be re-verified on current `main`, with the tests that prove it named. This ran in a clean detached worktree of `main` `66d91987`:
- vitest by path (`--maxWorkers=2`);
- pytest by path with `POSTGRES_DB=lai_lai13v`.

There were **0 failures**. The counts are this run's, not earlier ones.

| Guarantee | Test files (the tests that carry it) | Result |
|---|---|---|
| **Loading and fallback** | `react/src/features/island-map/three/assets/`: `assetLoader.test.ts`, `gltfDecoders.test.ts`, `ktx2Support.test.ts`, `cloneAsset.test.ts`, `missingAsset.test.ts`; `runtime/missingModelPlaceholders.engine.test.ts` | vitest **65 passed** (6 files) |
| Server-side resolution and delivery | `lai/apps/assets/tests/`: `test_resolver_api.py`, `test_delivery_identity.py`, `test_lifecycle.py` | pytest **68 passed** |
| **Preload and unload** | `assets/scenePreload.test.ts`; `runtime/locationScenePreload.engine.test.ts` (scene entry preloads, and leaving disposes the scope, cancelling a preload in progress) | vitest **23 passed** (2 files) |
| **Resource scopes** | `game/src/core/resources.test.ts`: "disposes children first, then own resources in reverse order, exactly once", "disposes a resource tracked after disposal instead of leaking it", "keeps disposing after one disposer throws", "releases ownership without disposing"; `game/src/core/runtime.test.ts` | vitest **4 + 9 passed** |
| **Cache reference counts** | `assets/assetLoaderRelease.test.ts`: "keeps the asset while any scope holds it, then disposes…", "acquires made during a load join it and each hold a reference", "only evicts the asset whose last handle went", "a scope disposed during the load releases the handle as soon as the load lands", "a realm unmount (scope dispose) under 'never' leaves the cache intact"; `assets/assetLoaderCache.test.ts` | vitest **32 passed** (2 files) |
| **GPU disposal** | `assets/assetLoaderRelease.test.ts`: "…then disposes every GPU object exactly once", "disposes its own geometry clone and mesh, never the shared material", "disposes a skinned clone's own skeleton and never the cached one", "disposes every cached asset, pinned or held" | in the 32 above |
| **Manifest and Django parity** | `assets/manifest.test.ts`, `assetResolver.test.ts`, `noHardCodedAssetUrls.test.ts`, `react/src/features/content-export/contentExport.test.ts`; `game/src/assetUrls.test.ts`; `lai/apps/catalog/tests/test_bundled_asset_parity.py`, `lai/apps/regions/tests/test_scene_asset_registry.py` | vitest **73 + 5 passed**; pytest **33 passed** |
| **Collision metadata** | `runtime/collisionProfiles.engine.test.ts`, `runtime/collisionDebug.test.ts`; `lai/apps/assets/tests/test_collision_profiles.py`, `lai/apps/regions/tests/test_lod_twins.py` | vitest **11 passed**; pytest **58 passed** |
| **Animation compatibility** | `assets/manifestClipFiles.test.ts`, `assets/characterImports.test.ts`, `react/src/features/npc-manager/animation/npcAnimator.test.ts`; `game/src/animation/animation.test.ts`; `lai/apps/npcs/tests/`: `test_animation_maps_name_clips.py`, `test_animation_inspection.py`, `test_assets_validation.py` | vitest **38 + 27 passed**; pytest **60 passed** |
| Licence and quarantine | `lai/apps/assets/tests/`: `test_feather_quarantine.py`, `test_asset_licence_gate.py`, `test_pack_licence_evidence.py`, `test_source_page_captures.py`, `test_font_licences.py`; `lai/apps/npcs/tests/test_pip_pirate_quarantine.py` | pytest **61 passed** |

**Open PRs that add to these guarantees** (not on `main`, so not counted above):
- **#419**: D21 animation compatibility. It adds a 17-joint test rig and `react/src/test/riggedTestCharacter.test.ts`: joint count, each semantic joint once, the pose, and clips that touch only mapped joints.
- **ASSET-QUAR-01**: quarantine covers delivery as well as publishing. On `main`, a version published before its asset was quarantined still resolves; see [the re-audit](../assets/LICENCE-AUDIT-2026-12-13.md), section 5.
- **#414**: the deterministic OD-7 release-evidence check (`--as-of`).

**What this does not show.** These are Node and PostgreSQL tests with fixture bytes and mocked loaders. No browser, WebGL or device memory test ran. Those are deferred to release readiness, as before.

## 3. What this record does not claim

- That anything has reached Owner Accepted or Complete.
- That browser, WebGL, Playwright, the full suites or the builds have run.
- That any realm has adopted acquire, eviction or the placeholder beyond what is listed here. On `main`, location scene entry preloads (#390) and instanced meshes are scope-held (#385). The engine's other model loads still pin, so `whenUnreferenced` stays off; #403 measures why.

## 4. Realm compatibility (LAI-16, 2026-12-13)

> Contributed by LAI-16 (posted on #389, comment 7670753363, 2026-12-13) and added here verbatim apart from this note and the update below. The counts are LAI-16's own runs; LAI-13 did not re-run them.
> **Update:** the `toMatchObject({ refs: {} })` finding in 4.2 is fixed in LAI-13's tests by #443 (ASSET-TEST-01). The two `toEqual` assertions at `assetLoaderRelease.test.ts` lines 86 and 143 were already strict.

These are the results of the Engine Completion Directive's item 3, run as targeted tests per realm. Every row says which tests ran, at which SHA, and how many passed. Nothing was run in a browser, with WebGL, or against a live database.

- **Baselines:** `main` `66d91987`; LAI-16 PRs #383 `dac1eb0d`, #396 `b22bd156`, #404 `80003c9e`, #415 `5fe81ffa`, #436 `df5e65f2`; LAI-13 PRs #417 `f934eddb`, #419 `730c7148`.
- **Database:** pytest always ran with `POSTGRES_DB=lai_lai16`, a local test database.

### 4.1 Realm asset loading and preload

| Scope | Tests (SHA) | Result |
|---|---|---|
| Loader, cache, scene preload, scene index | `assetLoader`, `assetLoaderCache`, `scenePreload`, `locationScenePreload.engine`, `sceneAssetIndex`, `manifestClipFiles` (main) | 15, 18, 14, 9, 2 and 3 passed |
| Region play asset ports | `regionAssets.test.ts` (main) | 12 passed |
| **Per realm** (8 source realms: Welcome Harbor, Pirate Builder Bay, Wonderwild Forest, Clockwork Harbor, Dragon's Sanctuary, Storykeeper Castle, Castle Writing Room, Fossil Ridge Camp) | `realmLeaveRevisit.engine.test.ts` (#436): the preload loads exactly the realm's indexed assets (3 to 57), with none missing, and holds each one | 8 of 8 realms |
| Region realms (Treasure Cove, Crocodile Creek, Firepeak, Heart of Firepeak, North Pole, Pirate's Leap) | Manifest validation against the bundled and server registries, and the engine bridge mounting with nothing refused: `treasureCoveStages`, `treasureCoveAdventure`, `treasureCoveLayout.engine`, `crocodileCreekRegion`, `firepeakRegion`, `firepeakHeartRegion`, `heartEngineBridge`, `northPoleRegion`, `northPoleEngineBridge`, `piratesLeap.engine`, `areaStandIns`, `instancedModels`, `test/crossRealm` (main) | all passed (counts in 4.8) |

### 4.2 Cleanup when leaving and revisiting a scene

| Scope | Tests (SHA) | Result |
|---|---|---|
| Engine teardown | `createLocationEngine.test.ts` cleanup (W7), including repeated mounts leaving nothing behind (main) | 33 passed |
| Loader release | `assetLoaderRelease.test.ts` (main) | 14 passed |
| Instanced meshes | `instancedAssetRelease.engine.test.ts` (#385 on main; checks tightened in #436) | 3 passed |
| **Per realm, enter, leave, revisit** | `realmLeaveRevisit.engine.test.ts` (#436), for each of the 8 source realms: leaving releases every handle. A revisit under `'never'` fetches nothing new and releases again. Under `'whenUnreferenced'`, leaving evicts and frees GPU objects, and a revisit refetches | **24 passed**; with `assetScope.dispose()` removed, all 24 fail |

**Finding:** `expect(stats).toMatchObject({ refs: {} })` passes for **any** `refs` value. #436 fixes it in LAI-16's tests. In LAI-13's tests it remains in:
- `scenePreload.test.ts:108` and `locationScenePreload.engine.test.ts:113`. Both run under `'never'`, where no other assertion proves the release.
- `scenePreload.test.ts:100`, `assetLoaderRelease.test.ts` (lines 86, 143, 207 and 236) and `missingAsset.test.ts:87`. Here a `cached: 0` check mostly covers it.

**Gap:** the region realms are not tested per realm on leave and revisit. They tear down through the same `createLocationEngine` path, but no test mounts their server-built manifests twice.

### 4.3 NPC model and animation compatibility, and missing-clip fallbacks

| Scope | Tests (SHA) | Result |
|---|---|---|
| Client fallback (map, then fallbacks, then idle; dispose releases clip actions) | `npcAnimator.test.ts` (main) | 26 passed |
| Castle NPCs and Orion on a licensed stand-in model | `castleSupportingNpcs.test.ts`, `licenceFallbackNpcs.test.ts`, `castleEngineImports.test.ts` (main) | 17, 3 and 2 passed |
| Server maps name only the model's clips; seeds for Firepeak, North Pole, castle (Orion, Quill, Ember), Pip and the quarantined Pip pirate; scene asset registry; creek assets | `test_animation_maps_name_clips`, `test_animation_inspection`, the 8 seed test files, `test_scene_asset_registry`, `test_crocodile_creek_assets` (main) | **176 passed** |
| **Defect (P0), Firepeak:** `seed_npc_firepeak` copied its whole map, so a model without `Talk` blocked every NPC release | #415: the map is limited to the model's clips. A talkless model seeds and publishes, every NPC stays placed and talkable, and the seed stays create-only | 13 seed tests and 65 targeted tests passed; with the fix reverted the talkless test fails. **#411's defect test must expect a publish once #415 merges** |

### 4.4 Classification never changes gameplay semantics

| Scope | Tests (SHA) | Result |
|---|---|---|
| Placement kind versus asset kind (`validate_asset_ref`) | `test_world_models.py`, `test_assets_validation.py`, `test_crocodile_creek_layout.py` (main) | 53 passed |
| Bouncing Coconut, OD-13 | #404: served as `collectible` instead of `prop`, the engine bridge config and the drawn coconut are identical | passed (part of 22) |
| Firepeak definitions declared once | #383: the shared rows keep Firepeak's kind and tags, and the Heart snapshot is unchanged (29 ids) | 166 passed |
| North Pole collision | #396: 30 default profiles that send nothing until a model with bounds exists, so play doesn't change | 128 passed |

### 4.5 The coconut still grants its ability (OD-13, #404 `80003c9e`)

The seeded creek scene runs through the real manifest builder and engine bridge, and the tests check that:
- walking onto the coconut picks it up once and hides it;
- `AbilityGained { bouncing-coconut }` and a 2.2 m jump apply in the canopy;
- leaving gives `AbilityEnded { LEFT_ZONES }`, and the normal jump is back after the fixed 0.5 s fade;
- the stand-in shows now, and the pack model at the same size once published;
- the coconut is never a progress step.

**Result:** 22 Vitest passed, plus 42 creek pytest. A grant from another pickup, or the coconut placed as a server pickup, makes the tests fail.

### 4.6 Original replacement models render

**Limit:** these checks cover the loader round trip, the scene graph, footprints and clips. The visual look on a tablet stays with the owner.

| Scope | Tests (SHA) | Result |
|---|---|---|
| Original rigged fixture in place of the Quaternius characters (OD-22) | #419: `cloneAsset`, `characterImports`, `createLocationEngine`, `licenceFallbackNpcs`, `validatePlayer`, `thirdPerson.engine`, `riggedTestCharacter`, `contentExport`, `npc-manager` | 34 files, **513 passed** |
| Generated vegetation in place of the Quaternius nature pack (OD-18) | #417: `coveVegetation` (heights, footprints within the Python radii, generator stamp, no textures, sort order) | passed (part of 102) |

### 4.7 Treasure Cove vegetation refresh (#417 `f934eddb`)

- **Same draw:** the footprint radii are unchanged, and the ids sort in the same order in each category, so each spot gets the same plant. Vegetation stays walk-through, with no colliders.
- **Upgrade:** layout v10 → v11. A child's progress is kept row for row, both mid-session and on return, and the adventure still finishes.
- **Tests:**
  - Vitest: `coveVegetation`, `treasureCoveLayout.engine`, `contentExport` and `crossRealmNavigation`, **102 passed**.
  - pytest: `test_treasure_cove_layout`, `test_treasure_cove_layout_upgrade`, `test_environment_catalog` and `test_asset_licence_gate`, **94 passed**.

### 4.8 Orion procedure (#395 A9), local seeded database only

A temporary pytest (deleted afterwards) ran on the local test database. It seeded Orion, set the pre-#413 model, published release 1, and then ran each A9 query exactly as written, through `manage.py shell -c`. It ran at `main` `66d91987` and at #419 `730c7148`; at #419, `npc-professor-ticktock` survives only as a leftover row, as in a deployed database.

| Step | Output |
|---|---|
| A9.1.2 | `[(1, 'stand-in', 'npc-professor-ticktock', None, {'idle': 'Idle', 'wave': 'Wave'}, True)]` |
| A9.1.3 | `[('npc-pip', 'character', '/models/npc-pip.gltf', ['Idle', 'Talk', 'Wave'], 'ACTIVE')]` |
| A9.1.4 | `(1, 'ACTIVE', '0fe808ff73f5')` |
| A9.1.5 | no problems, and unchanged |
| A9.2 | after the model change, Validate shows no problems and one change; the publish gives release 2 |
| A9.3.1 | `[(1, 'stand-in', 'npc-pip', None, {'idle': 'Idle', 'wave': 'Wave'}, True)]` |
| A9.3.2 | `2 {'problems': [], 'assetUses': 1} [{'assetId': 'npc-pip', 'version': None}]`; the animation map is untouched |
| A9.4 | rollback makes release 1 active again; the restored variant reads `npc-professor-ticktock`, and Validate is unchanged |

**Result:** passed at both SHAs, and every output matches what the procedure says to expect. Not run: the browser smoke test (A9.3.3), and anything on a deployed database.

**Client realm test counts at `main` `66d91987`:** 32 files, **417 passed**, 0 failed:
- crossRealm `serverCompletion` 7, `checkpointRespawn` 12, `crossRealmNavigation` 16;
- `crocodileCreekRegion` 16, `firepeakHeartRegion` 10, `firepeakRegion` 19, `heartEngineBridge` 10;
- `northPoleRegion` 17, `northPoleEngineBridge` 5;
- `treasureCoveAdventure` 8, `treasureCoveStages` 7, `treasureCoveLayout.engine` 23;
- `clockworkHarborRegion` 28, `castleSupportingNpcs` 17;
- `areaStandIns` 31, `instancedModels` 10, `piratesLeap.engine` 12;
- `playerAnimation` 9, plus the loader, preload and NPC rows above.
