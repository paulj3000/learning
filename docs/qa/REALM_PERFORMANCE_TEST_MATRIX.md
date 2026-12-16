# Realm performance test matrix (tablet and mobile)

Status: **Draft for owner review.** Nothing on a physical device has been measured. Every device
column below reads "not measured", and no number in this document is a device result.

- **AM-16 is not complete.** AM-16 (end-to-end publish and delivery on the deployed dev
  environment) is "Not started, pending" in `docs/ASSET_LIBRARY.md` and
  `docs/IMPLEMENTATION_STATUS.md`. The Django Areas load their models and audio from the Asset
  Library, so their device download, load time and memory cannot be measured against real
  published assets until AM-16 is done. This document does not change that status.
- **Physical-device acceptance is owner QA.** The device runs are performed or accepted by the
  owner. An agent may prepare builds, scripts and this matrix; an agent never fills a device
  column and never marks a row accepted.
- **Budgets are advisory (OD-1, 2026-12-12).** `lai/apps/assets/budgets.py` warns and never
  refuses; enforceable budgets wait for real tablet and mobile testing (`ENFORCEMENT_FOLLOW_UP`,
  https://trello.com/c/UDgyarPv). Every threshold in section 7 is **PROPOSED, owner to approve**.

Baseline: `main` at `5d1653fa`.

## 1. Where this document lives

`docs/performance/` does not exist on `main`. The proposed home is
**`docs/qa/REALM_PERFORMANCE_TEST_MATRIX.md`**: `docs/qa/` already holds the owner QA matrices
(`CROSS_REALM_VALIDATION.md`, `MVP_PLAYABILITY_OWNER_QA.md`, `FOUR_ENGINE_RC_OWNER_QA.md`) in
`UPPER_SNAKE_CASE`, and `docs/engineering/documentation-policy.md` says new documents follow the
convention of their directory. If the owner prefers a new `docs/performance/` directory, the
file moves unchanged.

The static measurement script is `scripts/assets/realm_static_budget.py`, with its test in
`tests/repo/test_realm_static_budget.py` (synthetic models built in the test, no database).

## 2. Realms covered (verified on `main`)

Every realm a child can enter in 3D plays at `/island/:childId/explore/:regionId`
(`LOCATION_WORLD_ROUTE`, `react/src/features/island-map/three/runtime/locationWorldPath.ts`).
Source-controlled realms come from `SOURCE_LOCATION_MANIFESTS`
(`runtime/manifests/index.ts`); Django Areas are the region seeds in `lai/apps/regions/` with the
region ids in `react/src/features/region-play/audio/regionAudio.ts`.

| Realm | Region id | Served by | Entry | Stress spot for frame-rate runs |
|---|---|---|---|---|
| Welcome Harbor (3D hub) | `welcome-harbor` | Source manifest | 3D hub; the home page links to the Phaser walk first | The canal and bridge area, standing so the most scenery is in view (the tester records the spot) |
| Pirate Builder Bay (scene) | `pirate-builder-bay` | Source manifest | Explore route for Pathfinders and Explorers; Sprouts start the panel adventure directly | The shipwreck and dock with Pip in view |
| Wonderwild Forest | `wonderwild-forest` | Source manifest | Explore route; Sprouts get the Phaser forest | The pond and flower patches with the most foliage in view |
| Storykeeper Castle | `storykeeper-castle` | Source manifest | Explore route | The Great Library (densest room, `docs/PILOT_READINESS.md` SC-R11 runbook); walk hub to library |
| The Writing Room | `castle-writing-room` | Source manifest | 3D preview, plus Phaser and a React write page | Centre of the room facing the desk |
| Clockwork Harbor | `clockwork-harbor` | Source manifest | Direct URL only, no in-app link (Q2) | The lighthouse machine with the harbor in view |
| Dragon's Sanctuary | `dragons-sanctuary` | Source manifest | Locked until `DRAGON_OF_EMBER_MOUNTAIN_COMPLETE` | The hearth and gates |
| Fossil Ridge Camp | `fossil-ridge-camp` | Source manifest | Locked until `DINOSAUR_EXPEDITION_COMPLETE`; not for Sprouts | The skeleton dig site |
| Bolt's Workshop | `bolts-workshop` | Bundled layout, Django-gated entry (`serverArea`) | Entry decided by Django | Centre of the workshop |
| Treasure Cove (Treasure Rush: Pip's Treasure, Pirate's Leap) | `treasure-rush-cove` | Django Area (Asset Library) | Treasure Cove; Pip's Treasure and Pirate's Leap play here | The vegetation belt with the most palms in view; then the Pirate's Leap course |
| Crocodile Creek (Treasure Rush 2) | `crocodile-creek` | Django Area (Asset Library) | Treasure Rush 2 slice | The ravine crossing with the gate posts in view |
| Heart of Firepeak | `firepeak-heart` | Django Area (Asset Library) | Heart of Firepeak | The forge with lights and effects active |
| Firepeak Volcano | `firepeak-volcano` | Django Area (Asset Library) | Firepeak Volcano | Facing the volcano backdrop |
| North Pole village (The Missing Christmas Star) | `north-pole-village` | Django Area (Asset Library) | The Missing Christmas Star | The village square with the workshop and tree in view |

Not covered, with the reason:
- **Pip's Treasure, Pirate's Leap**: adventures inside `treasure-rush-cove`, measured there
  (Pirate's Leap course as its own walk route).
- **Wonderwild Hive** (`wonderwild-hive`): it has region code (`wonderwildHiveRegion.ts`) and checkpoints, but no entry in `content/derived/scene-asset-index.json`, so the script cannot measure it statically. Its device rows follow the Wonderwild Forest procedure if the owner adds it.
- **Creature Care Cove, `cove-care-beach`, `lantern-tide-pools`**: locations in
  `content/exported/locations.json` with no 3D manifest and no region seed.
- **Phaser twins** of the source realms: being retired (ADR-020); no new performance work.
- **`three-sandbox`**: a development route.

## 3. Existing performance tooling (what this matrix reuses)

| Tool | Where | What it gives | Limits |
|---|---|---|---|
| SC-R11 engine diagnostics | `react/src/features/island-map/three/runtime/diagnostics/`; wired in `createLocationEngine.ts` (the shared engine for both realm kinds) | With `?lai-diag=1` (works in a release build) or in `vite dev`: frame time mean, p95, worst over the last 120 frames and the count of frames over 33 ms; `renderer.info` calls, triangles, geometries, textures; load marks `mount`, `assetsSettled`, `firstWalkableFrame` and per-asset load ms; mixers and geometry/material created and released (`balanced`); active mixers. Read with `window.__laiDiag.report()`; a console table prints when the realm is left | In-memory only, nothing sent (by design). No JS heap, no GPU memory |
| Render quality tiers | `runtime/visual/renderQuality.ts` | LOW / MEDIUM / HIGH presets (texture size 64/128/256, lights 8/14/20, pixel ratio cap 1/1.5/2, motes, decor density). `chooseRenderQuality`: LOW when `navigator.hardwareConcurrency` is 4 or fewer or `navigator.deviceMemory` is 4 GB or less, otherwise MEDIUM; HIGH never automatic | Every number is provisional until a tablet is measured (file header) |
| Advisory model budgets (OD-1) | `lai/apps/assets/budgets.py` | 2 MiB per model file; 10,000 triangles per prop, 15,000 per character; warnings only | Per model, not per realm |
| Castle static estimator | `runtime/manifests/storykeeperCastleBudgets.test.ts` | Estimated draw calls (about 241 of a 300 budget, not measured) | Castle only; an estimate |
| Castle art-direction budgets | `docs/regions/storykeeper_castle_art_direction.md` section 7 | Provisional: 30 fps sustained in the Great Library at MEDIUM, under 8 s cold to first walkable frame | Provisional, castle only |
| NPC Manager targets | `docs/NPC_MANAGER_PERFORMANCE.md` | 20 animated NPCs per scene on a tablet; engine update under 1 ms per frame | Device part is owner profiling |
| Browser acceptance suite | `react/playwright.acceptance.config.ts` | Chromium with SwiftShader (software WebGL), desktop and an iPad-sized `@tablet` viewport, local stack seeding Treasure Cove and Crocodile Creek | SwiftShader frame times are CPU-rendered and say nothing about a device GPU. No performance spec exists. Merge-readiness only (`docs/TESTING_STRATEGY.md`) |
| Static per-realm budget script (new) | `scripts/assets/realm_static_budget.py` | Per realm: models, file sizes, triangles, embedded textures and estimated GPU texture memory, audio in repo, bundled download size | Static: no placements multiplied, no Asset Library bytes, no procedural textures |

## 4. Devices (PROPOSAL, owner to choose)

| Slot | Proposed device class | Example models (any one) | Browser | Expected quality tier | Remote tools |
|---|---|---|---|---|---|
| D1 Low-end Android tablet | 4 GB RAM or less, mid/low SoC | Samsung Galaxy Tab A9 or A9+ (4 GB), Lenovo Tab M10/M11 | Chrome stable | LOW (4 GB or 4 cores) | Chrome remote debugging over USB (`chrome://inspect#devices`) |
| D2 iPad | Current entry iPad | iPad 9th or 10th generation | Safari, current iPadOS | Record it (Safari reports no `deviceMemory`) | Safari Web Inspector from a Mac (Develop menu) |
| D3 Mid-range phone | 6 to 8 GB Android phone | Pixel 6a/7a, Samsung Galaxy A35/A55 | Chrome stable | Usually MEDIUM | Chrome remote debugging over USB |

Record per run: device model, OS version, browser version, battery level (above 50 percent),
charging or not, room temperature, `navigator.hardwareConcurrency`, `navigator.deviceMemory`
(Chrome only), and the tier those give under the `chooseRenderQuality` rule above.

## 5. Common procedure

### 5.1 Setup (every device run)

1. Use a **release build** (`vite build` output served as in production), never the dev server.
   Local stack or a deployed dev environment as the owner authorises; for Django Areas, record
   whether the Asset Library served published assets or the bundled fallback (until AM-16 it is
   the local stack).
2. A synthetic test child profile only. No child names, no real child data, no notes about a
   child (CLAUDE.md section 13).
3. Battery saver off, screen brightness fixed, all other apps closed, device rested for 5
   minutes between realms (thermal).
4. Append `?lai-diag=1` to the realm URL. Connect the remote inspector (Chrome
   `chrome://inspect#devices` for Android; Safari Develop menu for iPad).
5. **Cold cache**: in the remote inspector Network panel tick "Disable cache" (Chrome) or use
   Develop > Empty Caches (Safari), then reload. **Warm cache**: reload once more with the cache
   enabled.

### 5.2 Measurement methods

| Id | Metric | How | Tool | Runs | Reported value |
|---|---|---|---|---|---|
| M1 | Initial load time | Open `/island/:childId/explore/<regionId>?lai-diag=1`; when the child can walk, run `window.__laiDiag.report().load` in the console | `timeToFirstWalkableFrameMs` and `assetsMs` from SC-R11 diagnostics; cross-check with the Chrome Performance panel or Safari Timelines recording | 3 cold + 3 warm per realm per device | Median and worst of each set |
| M2 | Frame rate | (a) Stand still at the stress spot (section 2) for 60 s, then read `report().frames`. (b) Walk the realm's main route for 60 s (castle: hub to Great Library; Treasure Cove: landing to the Pirate's Leap course), then read `report().frames` again | SC-R11 `frames.mean`, `p95`, `worst`, `over33msCount`; Chrome Performance panel (FPS track) or Safari Timelines (Rendering Frames) for one confirming recording | 3 of each per realm per device | Median of means; worst p95; total frames over 33 ms |
| M3 | Memory (JS heap) | After M1 warm and 60 s of play, read the heap; then leave and re-enter the realm 5 times from Welcome Harbor and read it again after a forced garbage collection | Chrome: `performance.memory.usedJSHeapSize` (Chromium only, approximate) and Memory panel heap snapshot. Safari: Timelines > Memory (no `performance.memory`) | 3 per realm per device | Heap after first entry; growth after 5 round trips |
| M4 | Texture memory | (a) Static estimate from the script (embedded textures only). (b) On device: `report().renderer.textures` (the `renderer.info.memory.textures` count) at the stress spot. Browsers expose no GPU memory API, so the device records the count, not bytes | Script; `renderer.info.memory.textures` | 1 static; 3 device | Estimate (MiB), texture count |
| M5 | Model and triangle counts | (a) Static: unique bundled models and their triangles (script). (b) On device: `report().renderer` `calls` and `triangles` at the stress spot, the drawn numbers after instancing, culling and tier | Script; `renderer.info.render` | 1 static; 3 device | Static counts; drawn calls and triangles (max of 3) |
| M6 | Download size | (a) Static: bundled model bytes the realm names (script). (b) Full: cold-cache entry with the Network panel open; record total transferred and resource bytes, split into JS bundle, models (`/models/` and Asset Library delivery URLs), images and audio | Script; Chrome Network panel or Safari Network tab | 1 static; 1 full per realm (bytes are device-independent; repeat on D2 only if Safari differs) | KiB per category |
| M7 | Animation performance | At a spot with every NPC of the realm in view and animating, read `report().activeMixers` and `report().frames` after 30 s; record one Performance panel trace and note the scripting time per frame | SC-R11 `activeMixers`, `frames`; Chrome Performance panel (Main thread: Animation frame fired) | 3 per realm per device | Active mixers; mean and p95 frame ms; scripting ms per frame |
| M8 | Scene transitions | From Welcome Harbor walk or tap into the realm, then exit back; time from the tap to `firstWalkableFrame` of the destination (diagnostics restart per engine: read `report().load` in the new realm), and read the console table printed on leaving for `lifecycle.balanced` | SC-R11 diagnostics; Performance panel recording across the transition (Chrome) | 3 round trips per realm per device | Transition ms (median, worst); balanced true or false; heap growth from M3 |

### 5.3 What can run without a device

| Check | Kind | Status on `main` |
|---|---|---|
| Model files, sizes, triangles, embedded textures, texture memory estimate, bundled download size, audio files in repo, OD-1 warnings | Static script (section 8 results) | New in this draft; not in CI |
| Asset ids per realm (source manifests) | `content/derived/scene-asset-index.json`, written by `runtime/sceneAssetIndex.test.ts` | Exists |
| Castle draw-call estimate | `storykeeperCastleBudgets.test.ts` (Vitest) | Exists |
| Leak check on leave (`lifecycle.balanced`), `renderer.info` calls and triangles, load-mark presence | Could run headless in the browser acceptance suite (Chromium, SwiftShader) by reading `window.__laiDiag.report()` | **Candidate only**: no spec does it today. Counts (calls, triangles, textures, balanced) are meaningful headless; **frame times and load times under SwiftShader are not** and must never be compared with a threshold |
| Network bytes per realm entry | Could be counted headless with Playwright request events | Candidate only; not built |
| Frame rate, load time, heap, thermal behaviour | Device only | Owner QA (this matrix) |

## 6. How to fill a result cell

Write the value with its unit, the tier, and the run count, for example `412 ms (MEDIUM, median of 3)`.
A cell is either a measured value, "not measured", or "not applicable" with a reason. Never an
estimate. Attach the `window.__laiDiag.report()` JSON for each run to the QA evidence folder
(`docs/qa/<run-folder>/evidence/`), after checking it holds no child data (it should not: it
carries manifest and asset ids only).

## 7. Proposed thresholds (PROPOSED, owner to approve)

None of these is approved. OD-1 keeps all budgets advisory until device testing; these are the
proposal for that testing to confirm or replace. Where a number already exists in the repository
it is cited; the rest are new proposals.

| Metric | PROPOSED threshold, tablets (D1 at its tier, D2) | PROPOSED threshold, phone (D3) | Source |
|---|---|---|---|
| M1 Time to first walkable frame, cold | 8 s or less | 10 s or less | 8 s: castle provisional target (art direction section 7); phone value new |
| M1 Time to first walkable frame, warm | 4 s or less | 5 s or less | New |
| M2 Frame time, stand-still mean | 33.3 ms or less (30 fps) | 33.3 ms or less | 30 fps: castle provisional target |
| M2 Frame time, walk p95 | 50 ms or less; frames over 33 ms under 10 percent of frames | Same | New |
| M3 JS heap after first entry | 250 MB or less (Chrome reading) | 200 MB or less | New |
| M3 Heap growth after 5 round trips | 10 percent or less after GC | Same | New |
| M4 Texture memory estimate per realm (static) | 64 MiB or less; any single environment texture 1024 x 1024 or less at MEDIUM, 512 x 512 at LOW | Same | Texture sizes: art direction section 7; 64 MiB new |
| M5 Drawn calls at the stress spot | 300 or less | 300 or less | 300: castle draw-call budget |
| M5 Drawn triangles at the stress spot | 300,000 or less at MEDIUM; 150,000 at LOW | Same per tier | New |
| M5 Per model (static) | 2 MiB file; 10,000 triangles per prop; 15,000 per character | Same | OD-1 advisory budgets (`budgets.py`) |
| M6 Realm download, cold, excluding the shared JS bundle | 5 MiB or less | 5 MiB or less | New |
| M7 Animation | 20 animated NPCs within the M2 frame threshold; engine update under 1 ms per frame | Same | `docs/NPC_MANAGER_PERFORMANCE.md` targets |
| M8 Transition | 3 s or less from tap to walkable (warm); `lifecycle.balanced` true on every exit | Same | New; balanced is the SC-R11 leak signal |

## 8. Static results (script run, no device)

Run on 2026-12-15 against `main` `5d1653fa`, read-only, with
`.venv/bin/python scripts/assets/realm_static_budget.py --json <out>.json --md <out>.md`.
These are file measurements, not device results.

Reading the table:
- **Django Areas are partial.** Their "library-only" ids are served by the Django Asset Library and
  their bytes are not in the repository, so their model, triangle, texture and download numbers
  cover only the bundled files the resolver falls back to. North Pole and Heart of Firepeak are
  almost entirely library-only (25 of 26 and 29 of 30 ids): the static numbers there say nearly
  nothing about the device cost. Their device rows are the real measurement, and they depend on
  AM-16 for published assets.
- Triangles count each unique model once, with instanced nodes inside a file counted per instance.
  A scene that places a model many times draws more; M5 on the device is the authority.
- Texture memory is an ESTIMATE (width x height x 4 bytes x 1.33 for mipmaps) of embedded
  textures only. Runtime procedural textures (64, 128 or 256 square per surface by tier) are not
  in any file and are not counted.
- No audio file is committed. Realm audio resolves through the Asset Library at run time, so audio
  is "not measurable statically" for every realm.


| Realm (region id) | Served by | Asset ids | Bundled model files | Library-only ids (not in repo) | Download, bundled models (KiB) | Triangles, unique models | Largest model (triangles) | Embedded textures | Largest texture | Texture GPU memory ESTIMATE (MiB) | Animated / skinned models | Audio in repo | OD-1 advisory warnings |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Welcome Harbor (3D hub) (`welcome-harbor`) | source manifest | 15 | 15 | 0 | 128.5 | 797 | 229 | 3 | 512x512 | 4.00 | 3 / 0 | none | 0 |
| Pirate Builder Bay (scene) (`pirate-builder-bay`) | source manifest | 14 | 14 | 0 | 106.8 | 915 | 256 | 2 | 512x512 | 2.67 | 2 / 0 | none | 0 |
| Wonderwild Forest (`wonderwild-forest`) | source manifest | 26 | 26 | 0 | 178.1 | 1,379 | 229 | 1 | 512x512 | 1.33 | 1 / 0 | none | 0 |
| Storykeeper Castle (`storykeeper-castle`) | source manifest | 57 | 57 | 0 | 398.8 | 2,272 | 272 | 2 | 1024x1024 | 10.67 | 3 / 0 | none | 0 |
| The Writing Room (`castle-writing-room`) | source manifest | 6 | 6 | 0 | 50.1 | 568 | 400 | 0 | none | 0.00 | 2 / 0 | none | 0 |
| Clockwork Harbor (`clockwork-harbor`) | source manifest | 7 | 7 | 0 | 56.1 | 266 | 128 | 1 | 512x512 | 1.33 | 2 / 0 | none | 0 |
| Dragon's Sanctuary (`dragons-sanctuary`) | source manifest | 5 | 5 | 0 | 38.3 | 184 | 128 | 1 | 512x512 | 1.33 | 1 / 0 | none | 0 |
| Fossil Ridge Camp (`fossil-ridge-camp`) | source manifest | 3 | 3 | 0 | 30.8 | 184 | 128 | 1 | 512x512 | 1.33 | 0 / 0 | none | 0 |
| Bolt's Workshop (`bolts-workshop`) | source manifest | 3 | 3 | 0 | 9.8 | 68 | 44 | 0 | none | 0.00 | 0 / 0 | none | 0 |
| Treasure Cove (Treasure Rush: Pip's Treasure, Pirate's Leap) (`treasure-rush-cove`) | Django Area | 39 | 30 | 9 | 209.6 | 1,813 | 256 | 3 | 1024x1024 | 8.00 | 1 / 0 | none | 0 |
| Crocodile Creek (Treasure Rush 2) (`crocodile-creek`) | Django Area | 15 | 5 | 10 | 37.8 | 289 | 229 | 1 | 512x512 | 1.33 | 0 / 0 | none | 0 |
| Heart of Firepeak (`firepeak-heart`) | Django Area | 30 | 1 | 29 | 27.4 | 188 | 188 | 1 | 1024x1024 | 5.33 | 0 / 0 | none | 0 |
| Firepeak Volcano (`firepeak-volcano`) | Django Area | 2 | 1 | 1 | 27.4 | 188 | 188 | 1 | 1024x1024 | 5.33 | 0 / 0 | none | 0 |
| North Pole village (The Missing Christmas Star) (`north-pole-village`) | Django Area | 26 | 1 | 25 | 1.6 | 2 | 2 | 0 | none | 0.00 | 0 / 0 | none | 0 |

Method: triangles: apps.assets.budgets.triangle_count: default scene, each mesh node counted per instance within the file; unique models per realm, not multiplied by scene placements; texture_gpu_bytes_estimate: width*height*4 (RGBA8)*1.33 (mip chain); ESTIMATE; KTX2 compressed textures use less; runtime procedural textures not counted; download_bytes: unique bundled model files plus .gltf sidecars; library-only ids and audio are served by Django at run time and not in the repo; budget_warnings: apps.assets.budgets.budget_findings, advisory only (OD-1).

Audio files found in the repository: 0 (0 bytes). Realm audio resolves through the Django Asset Library at run time and is not measurable statically.

Bundled models not found in this script's data sources (`react/public/models` files that `content/derived/scene-asset-index.json` and the Django scene data do not name). NOT evidence of disuse: region code can place models directly (for example `wonderwildHiveRegion.ts`, `storykeeperCastleRegion.ts`), so the realms that do so may be under-counted: `/models/ceiling-tile.gltf`, `/models/comb-cell-capped.gltf`, `/models/comb-cell.gltf`, `/models/costume-rack.gltf`, `/models/foliage-tree-lod1.gltf`, `/models/foliage-tree.gltf`, `/models/glowworm-ceiling.gltf`, `/models/ground-tile-comb.gltf`, `/models/ground-tile-stone.gltf`, `/models/hive-mouth.gltf`, `/models/npc-buzz.gltf`, `/models/rock.gltf`, `/models/wall-sconce-lit.gltf`, `/models/wall-sconce.gltf`.

#### Library-only asset ids per Django Area (bytes not in the repository)

- `treasure-rush-cove` (9): `campfire`, `nature-palm-tree-curved`, `nature-palm-tree-small`, `nature-palm-tree-standard`, `nature-palm-tree-tall`, `nature-wood-log`, `nature-wood-log-moss`, `prop-wood-pile`, `prop-wooden-barrel`
- `crocodile-creek` (10): `tr2-bouncing-coconut`, `tr2-coconut-bell`, `tr2-doubloon`, `tr2-gate-curtain`, `tr2-nest-gem`, `tr2-number-post`, `tr2-pattern-pad`, `tr2-ravine-rock`, `tr2-snappy`, `tr2-stone-mark`
- `firepeak-heart` (29): `firepeak-arch`, `firepeak-campfire`, `firepeak-cave-crystal`, `firepeak-cinder`, `firepeak-circuit-lamp`, `firepeak-count-card`, `firepeak-crystal-pedestal`, `firepeak-ember-crystal`, `firepeak-ember-shard`, `firepeak-flint`, `firepeak-forge-switch`, `firepeak-gear`, `firepeak-heart-crystal`, `firepeak-ignis`, `firepeak-kindle`, `firepeak-lava-stone`, `firepeak-log`, `firepeak-map-sign`, `firepeak-path-marker`, `firepeak-professor-basalt`, `firepeak-return-portal`, `firepeak-rock`, `firepeak-rock-sample`, `firepeak-shape-stone`, `firepeak-sign`, `firepeak-story-stone`, `firepeak-stream`, `firepeak-tree`, `firepeak-volcano-main`
- `firepeak-volcano` (1): `firepeak-volcano-main`
- `north-pole-village` (25): `north-pole-bridge`, `north-pole-candy-cane`, `north-pole-candy-cane-tall`, `north-pole-christmas-star`, `north-pole-christmas-tree`, `north-pole-cookie-platform`, `north-pole-fragment-socket`, `north-pole-gingerbread-house`, `north-pole-golden-bell`, `north-pole-ice-platform`, `north-pole-lantern`, `north-pole-observatory`, `north-pole-ornament`, `north-pole-peppermint-platform`, `north-pole-present`, `north-pole-signpost`, `north-pole-sleigh`, `north-pole-sleigh-bell`, `north-pole-snowbank`, `north-pole-snowflake`, `north-pole-snowman`, `north-pole-snowy-pine`, `north-pole-stable`, `north-pole-star-fragment`, `north-pole-workshop`

#### Heaviest bundled models

| Model | Asset ids | Kind | Bytes | Triangles | Textures | Clips | OD-1 |
|---|---|---|---|---|---|---|---|
| `/models/round-window.gltf` | round-window | prop | 16,014 | 400 | none | 0 | none |
| `/models/kaykit-floor-wood-large-dark.glb` | ceiling-tile | kit-piece | 35,616 | 272 | 1024x1024 | 0 | none |
| `/models/rope-coil.gltf` | rope-coil | prop | 8,493 | 256 | none | 0 | none |
| `/models/kenney-tree-large.glb` | foliage-tree | kit-piece | 28,784 | 229 | 512x512 | 0 | none |
| `/models/wonder-stone-sun.gltf` | wonder-stone-sun | prop | 11,671 | 204 | none | 0 | none |
| `/models/kaykit-floor-tile-large.glb` | ground-tile-stone | kit-piece | 28,100 | 188 | 1024x1024 | 0 | none |
| `/models/foliage-bush-large.gltf` | foliage-bush-large | kit-piece | 10,913 | 174 | none | 0 | none |
| `/models/foliage-bush-medium.gltf` | foliage-bush-medium | kit-piece | 10,914 | 174 | none | 0 | none |
| `/models/kenney-tree-small.glb` | foliage-tree-lod1 | kit-piece | 23,352 | 164 | 512x512 | 0 | none |
| `/models/beehive.gltf` | beehive | prop | 14,755 | 148 | none | 0 | none |
| `/models/kenney-rock-small.glb` | rock | kit-piece | 23,796 | 128 | 512x512 | 0 | none |
| `/models/hearth-lit.gltf` | hearth-lit | prop | 20,893 | 120 | none | 0 | none |
| `/models/hearth.gltf` | hearth | prop | 18,618 | 108 | none | 0 | none |
| `/models/companion-chatty.gltf` | companion-chatty | character | 14,474 | 88 | none | 1 | none |
| `/models/frog.gltf` | frog | prop | 8,729 | 80 | none | 0 | none |


## 9. Per-realm matrix

Columns D1, D2 and D3 are the proposed devices in section 4. Every device cell is "not measured"
until the owner's QA run fills it. The static column is copied from section 8.

### Welcome Harbor (3D hub) (`welcome-harbor`)

Served by: Source manifest. Stress spot: The canal and bridge area, standing so the most scenery is in view (the tester records the spot).

| Metric | Automated or manual | Static value | Runs | D1 Android tablet | D2 iPad | D3 phone | Result (pass / fail vs PROPOSED) |
|---|---|---|---|---|---|---|---|
| M1 Initial load time (cold / warm) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M2 Frame rate (stand-still mean; walk p95) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M3 Memory (JS heap; growth after 5 round trips) | Manual on device | not measurable statically | 3 | not measured | not measured | not measured | not measured |
| M4 Texture memory | Static estimate (script) + device texture count | 3 embedded textures, largest 512x512, estimate 4.00 MiB | 1 + 3 | not measured | not measured | not measured | not measured |
| M5 Models and triangles | Static (script) + device `renderer.info` | 15 bundled models, 797 triangles (unique models), largest 229; OD-1 warnings: 0 | 1 + 3 | not measured | not measured | not measured | not measured |
| M6 Download size | Static (script) + manual Network panel | 128.5 KiB bundled models; audio not in repo | 1 + 1 | not measured | not measured | not measured | not measured |
| M7 Animation performance | Manual on device | 3 animated / 0 skinned bundled models | 3 | not measured | not measured | not measured | not measured |
| M8 Scene transitions | Manual on device (leak check is a headless candidate) | not measurable statically | 3 | not measured | not measured | not measured | not measured |

### Pirate Builder Bay (scene) (`pirate-builder-bay`)

Served by: Source manifest. Stress spot: The shipwreck and dock with Pip in view.

| Metric | Automated or manual | Static value | Runs | D1 Android tablet | D2 iPad | D3 phone | Result (pass / fail vs PROPOSED) |
|---|---|---|---|---|---|---|---|
| M1 Initial load time (cold / warm) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M2 Frame rate (stand-still mean; walk p95) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M3 Memory (JS heap; growth after 5 round trips) | Manual on device | not measurable statically | 3 | not measured | not measured | not measured | not measured |
| M4 Texture memory | Static estimate (script) + device texture count | 2 embedded textures, largest 512x512, estimate 2.67 MiB | 1 + 3 | not measured | not measured | not measured | not measured |
| M5 Models and triangles | Static (script) + device `renderer.info` | 14 bundled models, 915 triangles (unique models), largest 256; OD-1 warnings: 0 | 1 + 3 | not measured | not measured | not measured | not measured |
| M6 Download size | Static (script) + manual Network panel | 106.8 KiB bundled models; audio not in repo | 1 + 1 | not measured | not measured | not measured | not measured |
| M7 Animation performance | Manual on device | 2 animated / 0 skinned bundled models | 3 | not measured | not measured | not measured | not measured |
| M8 Scene transitions | Manual on device (leak check is a headless candidate) | not measurable statically | 3 | not measured | not measured | not measured | not measured |

### Wonderwild Forest (`wonderwild-forest`)

Served by: Source manifest. Stress spot: The pond and flower patches with the most foliage in view.

| Metric | Automated or manual | Static value | Runs | D1 Android tablet | D2 iPad | D3 phone | Result (pass / fail vs PROPOSED) |
|---|---|---|---|---|---|---|---|
| M1 Initial load time (cold / warm) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M2 Frame rate (stand-still mean; walk p95) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M3 Memory (JS heap; growth after 5 round trips) | Manual on device | not measurable statically | 3 | not measured | not measured | not measured | not measured |
| M4 Texture memory | Static estimate (script) + device texture count | 1 embedded textures, largest 512x512, estimate 1.33 MiB | 1 + 3 | not measured | not measured | not measured | not measured |
| M5 Models and triangles | Static (script) + device `renderer.info` | 26 bundled models, 1,379 triangles (unique models), largest 229; OD-1 warnings: 0 | 1 + 3 | not measured | not measured | not measured | not measured |
| M6 Download size | Static (script) + manual Network panel | 178.1 KiB bundled models; audio not in repo | 1 + 1 | not measured | not measured | not measured | not measured |
| M7 Animation performance | Manual on device | 1 animated / 0 skinned bundled models | 3 | not measured | not measured | not measured | not measured |
| M8 Scene transitions | Manual on device (leak check is a headless candidate) | not measurable statically | 3 | not measured | not measured | not measured | not measured |

### Storykeeper Castle (`storykeeper-castle`)

Served by: Source manifest. Stress spot: The Great Library (densest room, `docs/PILOT_READINESS.md` SC-R11 runbook); walk hub to library.

| Metric | Automated or manual | Static value | Runs | D1 Android tablet | D2 iPad | D3 phone | Result (pass / fail vs PROPOSED) |
|---|---|---|---|---|---|---|---|
| M1 Initial load time (cold / warm) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M2 Frame rate (stand-still mean; walk p95) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M3 Memory (JS heap; growth after 5 round trips) | Manual on device | not measurable statically | 3 | not measured | not measured | not measured | not measured |
| M4 Texture memory | Static estimate (script) + device texture count | 2 embedded textures, largest 1024x1024, estimate 10.67 MiB | 1 + 3 | not measured | not measured | not measured | not measured |
| M5 Models and triangles | Static (script) + device `renderer.info` | 57 bundled models, 2,272 triangles (unique models), largest 272; OD-1 warnings: 0 | 1 + 3 | not measured | not measured | not measured | not measured |
| M6 Download size | Static (script) + manual Network panel | 398.8 KiB bundled models; audio not in repo | 1 + 1 | not measured | not measured | not measured | not measured |
| M7 Animation performance | Manual on device | 3 animated / 0 skinned bundled models | 3 | not measured | not measured | not measured | not measured |
| M8 Scene transitions | Manual on device (leak check is a headless candidate) | not measurable statically | 3 | not measured | not measured | not measured | not measured |

### The Writing Room (`castle-writing-room`)

Served by: Source manifest. Stress spot: Centre of the room facing the desk.

| Metric | Automated or manual | Static value | Runs | D1 Android tablet | D2 iPad | D3 phone | Result (pass / fail vs PROPOSED) |
|---|---|---|---|---|---|---|---|
| M1 Initial load time (cold / warm) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M2 Frame rate (stand-still mean; walk p95) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M3 Memory (JS heap; growth after 5 round trips) | Manual on device | not measurable statically | 3 | not measured | not measured | not measured | not measured |
| M4 Texture memory | Static estimate (script) + device texture count | 0 embedded textures, largest none, estimate 0.00 MiB | 1 + 3 | not measured | not measured | not measured | not measured |
| M5 Models and triangles | Static (script) + device `renderer.info` | 6 bundled models, 568 triangles (unique models), largest 400; OD-1 warnings: 0 | 1 + 3 | not measured | not measured | not measured | not measured |
| M6 Download size | Static (script) + manual Network panel | 50.1 KiB bundled models; audio not in repo | 1 + 1 | not measured | not measured | not measured | not measured |
| M7 Animation performance | Manual on device | 2 animated / 0 skinned bundled models | 3 | not measured | not measured | not measured | not measured |
| M8 Scene transitions | Manual on device (leak check is a headless candidate) | not measurable statically | 3 | not measured | not measured | not measured | not measured |

### Clockwork Harbor (`clockwork-harbor`)

Served by: Source manifest. Stress spot: The lighthouse machine with the harbor in view.

| Metric | Automated or manual | Static value | Runs | D1 Android tablet | D2 iPad | D3 phone | Result (pass / fail vs PROPOSED) |
|---|---|---|---|---|---|---|---|
| M1 Initial load time (cold / warm) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M2 Frame rate (stand-still mean; walk p95) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M3 Memory (JS heap; growth after 5 round trips) | Manual on device | not measurable statically | 3 | not measured | not measured | not measured | not measured |
| M4 Texture memory | Static estimate (script) + device texture count | 1 embedded textures, largest 512x512, estimate 1.33 MiB | 1 + 3 | not measured | not measured | not measured | not measured |
| M5 Models and triangles | Static (script) + device `renderer.info` | 7 bundled models, 266 triangles (unique models), largest 128; OD-1 warnings: 0 | 1 + 3 | not measured | not measured | not measured | not measured |
| M6 Download size | Static (script) + manual Network panel | 56.1 KiB bundled models; audio not in repo | 1 + 1 | not measured | not measured | not measured | not measured |
| M7 Animation performance | Manual on device | 2 animated / 0 skinned bundled models | 3 | not measured | not measured | not measured | not measured |
| M8 Scene transitions | Manual on device (leak check is a headless candidate) | not measurable statically | 3 | not measured | not measured | not measured | not measured |

### Dragon's Sanctuary (`dragons-sanctuary`)

Served by: Source manifest. Stress spot: The hearth and gates.

| Metric | Automated or manual | Static value | Runs | D1 Android tablet | D2 iPad | D3 phone | Result (pass / fail vs PROPOSED) |
|---|---|---|---|---|---|---|---|
| M1 Initial load time (cold / warm) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M2 Frame rate (stand-still mean; walk p95) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M3 Memory (JS heap; growth after 5 round trips) | Manual on device | not measurable statically | 3 | not measured | not measured | not measured | not measured |
| M4 Texture memory | Static estimate (script) + device texture count | 1 embedded textures, largest 512x512, estimate 1.33 MiB | 1 + 3 | not measured | not measured | not measured | not measured |
| M5 Models and triangles | Static (script) + device `renderer.info` | 5 bundled models, 184 triangles (unique models), largest 128; OD-1 warnings: 0 | 1 + 3 | not measured | not measured | not measured | not measured |
| M6 Download size | Static (script) + manual Network panel | 38.3 KiB bundled models; audio not in repo | 1 + 1 | not measured | not measured | not measured | not measured |
| M7 Animation performance | Manual on device | 1 animated / 0 skinned bundled models | 3 | not measured | not measured | not measured | not measured |
| M8 Scene transitions | Manual on device (leak check is a headless candidate) | not measurable statically | 3 | not measured | not measured | not measured | not measured |

### Fossil Ridge Camp (`fossil-ridge-camp`)

Served by: Source manifest. Stress spot: The skeleton dig site.

| Metric | Automated or manual | Static value | Runs | D1 Android tablet | D2 iPad | D3 phone | Result (pass / fail vs PROPOSED) |
|---|---|---|---|---|---|---|---|
| M1 Initial load time (cold / warm) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M2 Frame rate (stand-still mean; walk p95) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M3 Memory (JS heap; growth after 5 round trips) | Manual on device | not measurable statically | 3 | not measured | not measured | not measured | not measured |
| M4 Texture memory | Static estimate (script) + device texture count | 1 embedded textures, largest 512x512, estimate 1.33 MiB | 1 + 3 | not measured | not measured | not measured | not measured |
| M5 Models and triangles | Static (script) + device `renderer.info` | 3 bundled models, 184 triangles (unique models), largest 128; OD-1 warnings: 0 | 1 + 3 | not measured | not measured | not measured | not measured |
| M6 Download size | Static (script) + manual Network panel | 30.8 KiB bundled models; audio not in repo | 1 + 1 | not measured | not measured | not measured | not measured |
| M7 Animation performance | Manual on device | 0 animated / 0 skinned bundled models | 3 | not measured | not measured | not measured | not measured |
| M8 Scene transitions | Manual on device (leak check is a headless candidate) | not measurable statically | 3 | not measured | not measured | not measured | not measured |

### Bolt's Workshop (`bolts-workshop`)

Served by: Bundled layout, Django-gated entry (`serverArea`). Stress spot: Centre of the workshop.

| Metric | Automated or manual | Static value | Runs | D1 Android tablet | D2 iPad | D3 phone | Result (pass / fail vs PROPOSED) |
|---|---|---|---|---|---|---|---|
| M1 Initial load time (cold / warm) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M2 Frame rate (stand-still mean; walk p95) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M3 Memory (JS heap; growth after 5 round trips) | Manual on device | not measurable statically | 3 | not measured | not measured | not measured | not measured |
| M4 Texture memory | Static estimate (script) + device texture count | 0 embedded textures, largest none, estimate 0.00 MiB | 1 + 3 | not measured | not measured | not measured | not measured |
| M5 Models and triangles | Static (script) + device `renderer.info` | 3 bundled models, 68 triangles (unique models), largest 44; OD-1 warnings: 0 | 1 + 3 | not measured | not measured | not measured | not measured |
| M6 Download size | Static (script) + manual Network panel | 9.8 KiB bundled models; audio not in repo | 1 + 1 | not measured | not measured | not measured | not measured |
| M7 Animation performance | Manual on device | 0 animated / 0 skinned bundled models | 3 | not measured | not measured | not measured | not measured |
| M8 Scene transitions | Manual on device (leak check is a headless candidate) | not measurable statically | 3 | not measured | not measured | not measured | not measured |

### Treasure Cove (Treasure Rush: Pip's Treasure, Pirate's Leap) (`treasure-rush-cove`)

Served by: Django Area (Asset Library). Stress spot: The vegetation belt with the most palms in view; then the Pirate's Leap course.

| Metric | Automated or manual | Static value | Runs | D1 Android tablet | D2 iPad | D3 phone | Result (pass / fail vs PROPOSED) |
|---|---|---|---|---|---|---|---|
| M1 Initial load time (cold / warm) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M2 Frame rate (stand-still mean; walk p95) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M3 Memory (JS heap; growth after 5 round trips) | Manual on device | not measurable statically | 3 | not measured | not measured | not measured | not measured |
| M4 Texture memory | Static estimate (script) + device texture count | 3 embedded textures, largest 1024x1024, estimate 8.00 MiB (9 library-only ids not in repo, not counted) | 1 + 3 | not measured | not measured | not measured | not measured |
| M5 Models and triangles | Static (script) + device `renderer.info` | 30 bundled models, 1,813 triangles (unique models), largest 256; OD-1 warnings: 0 (9 library-only ids not in repo, not counted) | 1 + 3 | not measured | not measured | not measured | not measured |
| M6 Download size | Static (script) + manual Network panel | 209.6 KiB bundled models (9 library-only ids not in repo, not counted); audio not in repo | 1 + 1 | not measured | not measured | not measured | not measured |
| M7 Animation performance | Manual on device | 1 animated / 0 skinned bundled models | 3 | not measured | not measured | not measured | not measured |
| M8 Scene transitions | Manual on device (leak check is a headless candidate) | not measurable statically | 3 | not measured | not measured | not measured | not measured |

### Crocodile Creek (Treasure Rush 2) (`crocodile-creek`)

Served by: Django Area (Asset Library). Stress spot: The ravine crossing with the gate posts in view.

| Metric | Automated or manual | Static value | Runs | D1 Android tablet | D2 iPad | D3 phone | Result (pass / fail vs PROPOSED) |
|---|---|---|---|---|---|---|---|
| M1 Initial load time (cold / warm) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M2 Frame rate (stand-still mean; walk p95) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M3 Memory (JS heap; growth after 5 round trips) | Manual on device | not measurable statically | 3 | not measured | not measured | not measured | not measured |
| M4 Texture memory | Static estimate (script) + device texture count | 1 embedded textures, largest 512x512, estimate 1.33 MiB (10 library-only ids not in repo, not counted) | 1 + 3 | not measured | not measured | not measured | not measured |
| M5 Models and triangles | Static (script) + device `renderer.info` | 5 bundled models, 289 triangles (unique models), largest 229; OD-1 warnings: 0 (10 library-only ids not in repo, not counted) | 1 + 3 | not measured | not measured | not measured | not measured |
| M6 Download size | Static (script) + manual Network panel | 37.8 KiB bundled models (10 library-only ids not in repo, not counted); audio not in repo | 1 + 1 | not measured | not measured | not measured | not measured |
| M7 Animation performance | Manual on device | 0 animated / 0 skinned bundled models | 3 | not measured | not measured | not measured | not measured |
| M8 Scene transitions | Manual on device (leak check is a headless candidate) | not measurable statically | 3 | not measured | not measured | not measured | not measured |

### Heart of Firepeak (`firepeak-heart`)

Served by: Django Area (Asset Library). Stress spot: The forge with lights and effects active.

| Metric | Automated or manual | Static value | Runs | D1 Android tablet | D2 iPad | D3 phone | Result (pass / fail vs PROPOSED) |
|---|---|---|---|---|---|---|---|
| M1 Initial load time (cold / warm) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M2 Frame rate (stand-still mean; walk p95) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M3 Memory (JS heap; growth after 5 round trips) | Manual on device | not measurable statically | 3 | not measured | not measured | not measured | not measured |
| M4 Texture memory | Static estimate (script) + device texture count | 1 embedded textures, largest 1024x1024, estimate 5.33 MiB (29 library-only ids not in repo, not counted) | 1 + 3 | not measured | not measured | not measured | not measured |
| M5 Models and triangles | Static (script) + device `renderer.info` | 1 bundled models, 188 triangles (unique models), largest 188; OD-1 warnings: 0 (29 library-only ids not in repo, not counted) | 1 + 3 | not measured | not measured | not measured | not measured |
| M6 Download size | Static (script) + manual Network panel | 27.4 KiB bundled models (29 library-only ids not in repo, not counted); audio not in repo | 1 + 1 | not measured | not measured | not measured | not measured |
| M7 Animation performance | Manual on device | 0 animated / 0 skinned bundled models | 3 | not measured | not measured | not measured | not measured |
| M8 Scene transitions | Manual on device (leak check is a headless candidate) | not measurable statically | 3 | not measured | not measured | not measured | not measured |

### Firepeak Volcano (`firepeak-volcano`)

Served by: Django Area (Asset Library). Stress spot: Facing the volcano backdrop.

| Metric | Automated or manual | Static value | Runs | D1 Android tablet | D2 iPad | D3 phone | Result (pass / fail vs PROPOSED) |
|---|---|---|---|---|---|---|---|
| M1 Initial load time (cold / warm) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M2 Frame rate (stand-still mean; walk p95) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M3 Memory (JS heap; growth after 5 round trips) | Manual on device | not measurable statically | 3 | not measured | not measured | not measured | not measured |
| M4 Texture memory | Static estimate (script) + device texture count | 1 embedded textures, largest 1024x1024, estimate 5.33 MiB (1 library-only ids not in repo, not counted) | 1 + 3 | not measured | not measured | not measured | not measured |
| M5 Models and triangles | Static (script) + device `renderer.info` | 1 bundled models, 188 triangles (unique models), largest 188; OD-1 warnings: 0 (1 library-only ids not in repo, not counted) | 1 + 3 | not measured | not measured | not measured | not measured |
| M6 Download size | Static (script) + manual Network panel | 27.4 KiB bundled models (1 library-only ids not in repo, not counted); audio not in repo | 1 + 1 | not measured | not measured | not measured | not measured |
| M7 Animation performance | Manual on device | 0 animated / 0 skinned bundled models | 3 | not measured | not measured | not measured | not measured |
| M8 Scene transitions | Manual on device (leak check is a headless candidate) | not measurable statically | 3 | not measured | not measured | not measured | not measured |

### North Pole village (The Missing Christmas Star) (`north-pole-village`)

Served by: Django Area (Asset Library). Stress spot: The village square with the workshop and tree in view.

| Metric | Automated or manual | Static value | Runs | D1 Android tablet | D2 iPad | D3 phone | Result (pass / fail vs PROPOSED) |
|---|---|---|---|---|---|---|---|
| M1 Initial load time (cold / warm) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M2 Frame rate (stand-still mean; walk p95) | Manual on device | not measurable statically | 3 + 3 | not measured | not measured | not measured | not measured |
| M3 Memory (JS heap; growth after 5 round trips) | Manual on device | not measurable statically | 3 | not measured | not measured | not measured | not measured |
| M4 Texture memory | Static estimate (script) + device texture count | 0 embedded textures, largest none, estimate 0.00 MiB (25 library-only ids not in repo, not counted) | 1 + 3 | not measured | not measured | not measured | not measured |
| M5 Models and triangles | Static (script) + device `renderer.info` | 1 bundled models, 2 triangles (unique models), largest 2; OD-1 warnings: 0 (25 library-only ids not in repo, not counted) | 1 + 3 | not measured | not measured | not measured | not measured |
| M6 Download size | Static (script) + manual Network panel | 1.6 KiB bundled models (25 library-only ids not in repo, not counted); audio not in repo | 1 + 1 | not measured | not measured | not measured | not measured |
| M7 Animation performance | Manual on device | 0 animated / 0 skinned bundled models | 3 | not measured | not measured | not measured | not measured |
| M8 Scene transitions | Manual on device (leak check is a headless candidate) | not measurable statically | 3 | not measured | not measured | not measured | not measured |

## 10. Open items for the owner

1. Approve or replace the device list (section 4) and who runs it.
2. Approve, change or reject each PROPOSED threshold (section 7). Until then OD-1 stands: every
   budget is advisory.
3. Decide whether to land the static script and its test (section 1) and whether CI runs it as a
   report (it never fails a build under OD-1).
4. Decide whether to add a headless count-only check (section 5.3): `lifecycle.balanced` and
   `renderer.info` calls and triangles per realm in the browser acceptance suite, never frame or
   load times.
5. Schedule the Django Area device runs after AM-16, so they measure published assets rather than
   the bundled fallback and stand-in boxes.
6. Note from the script: 14 files in `react/public/models` are not named by its data sources
   (section 8). That is not evidence of disuse. Some are placed by region code: `npc-buzz` and
   `hive-mouth` by `wonderwildHiveRegion.ts`, and `costume-rack` by the castle costume room.
   LAI-14's review identified five as unused revert paths: `rock`, `foliage-tree`,
   `foliage-tree-lod1`, `ground-tile-stone` and `ceiling-tile`. The Storykeeper Castle static
   figures may be under-counted by the models its region code places. A follow-up should read the
   region and entity mappings too. Device `renderer.info` readings are the authority.
