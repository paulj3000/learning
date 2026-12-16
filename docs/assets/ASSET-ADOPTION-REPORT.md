# Asset adoption and missing-asset report (LAI-16)

Status: report only. No code, asset, seed or deployed resource is changed by this document.
Agent: LAI-16 (Asset Engine Integration and Optimization). Master card ENG-V1-00.
Baseline: `main` `8c888709`, branch `feature/lai-16-performance`. Date: 2026-12-12.

Scope: Treasure Rush (Treasure Cove, Pirate's Leap), Storykeeper Castle, Firepeak (Firepeak and
Heart of Firepeak), North Pole, Crocodile Creek and Welcome Harbor. Paths are relative to the
repository root; `three/` means `react/src/features/island-map/three/`.

## 0. Summary

1. **No file paths bypass the registry in the React code.** `three/assets/noHardCodedAssetUrls.test.ts`
   already blocks `/models/`, `/textures/` and `/audio/` literals and storage hosts outside
   `three/assets/manifest.ts`, and every literal asset id in `react/src` and `game/src` (74 ids)
   is a manifest id. The remaining hard-coded paths are on the Django side (section 1).
2. **Two parallel registries.** The bundled catalogue (`three/assets/manifest.ts`, 114 ids) and
   Django `ContentAsset` rows. Django rows are declared in five separate places: `model_packs.py`
   and four per-realm tables (section 3). Every id that a served realm places is declared in
   Django (checked by script, section 2.1), so there are no unknown ids.
3. **Most served-realm models do not exist yet.** Heart of Firepeak 29 of 29 ids, Firepeak 11 of 11,
   North Pole 25 of 25 placed ids (48 declared) and Crocodile Creek 4 of 10 have no binary in any
   pack or in the repository. They draw stand-ins (section 2.2).
4. **Audio:** all 101 cue ids in the code are declared in a Django cue module. Only 33 cues have a
   sourced file, and those are in local development only. Treasure Rush needs 16 cues: 13 have
   local files and the 3 music cues have none. Castle, Firepeak and North Pole have no files at all
   (section 2.3).
5. **Oversized:** one asset breaks the budget. `content/models/npc-pip-pirate.glb` is 3.3 MB with
   73,642 triangles, against a budget of 2 MB and 15,000 triangles per character, and its licence
   is unknown (owner decision D12). Every bundled model is within budget, but 116 of 121 embed
   base64 buffers (section 4).
6. **Animation:** the bundled clip lists match the files. Gaps: Professor Orion stands in on
   `npc-professor-ticktock`, which has no Talk; Pip's pirate variant has no Talk; Chatty at Welcome
   Harbor is placed as a prop, so its Idle never plays; and North Pole characters declare no clips,
   so nothing checks their maps. A missing clip never warns (section 5).
7. **Collision:** 83 non-character bundled ids have no built-in footprint and no profile, so they
   do not block movement unless the region adds its own colliders. No served-realm stand-in has a
   collision profile (section 6).
8. **Disposal:** the engine frees what it builds and kills the GL context on unmount. Nothing
   frees parsed glTF data: the bundled loader cache is global and never released, the per-visit
   Django loader has no `dispose`, and the 32 MB audio buffer cache lives for the page. There is
   also one real leak: an instanced mesh that resolves after dispose (section 7). LAI-13's planned
   `acquireInstancedMesh` fixes it; realms then opt in one PR at a time (section 7.1).

## 1. Hard-coded asset paths that bypass the registry

| Where | Evidence | Assessment |
|---|---|---|
| React and engine code | `three/assets/noHardCodedAssetUrls.test.ts:27-53` guards `react/src`; a scan of the 74 literal asset ids in `react/src` and `game/src` (`assetId:`, `loadAsset(`, `withLod(`, ...) finds every one in `manifest.ts`, apart from fixture ids in `react/src/test/firepeakFixtures.ts` | Clean. The guard does not scan `game/src`: add it in queue item 2 |
| Pip's pirate variant | `lai/apps/npcs/pip_content.py:53-55` (`PIRATE_MODEL_FILE = "content/models/npc-pip-pirate.glb"`), used by `lai/apps/npcs/management/commands/add_pip_pirate_variant.py:7-9` | A repository file path used as an upload source. Bound to D12 (licence unknown) |
| Bundled files that no manifest entry points to | `react/public/models/` `ceiling-tile.gltf`, `foliage-tree.gltf`, `foliage-tree-lod1.gltf`, `forest-bush.gltf` and `forest-tree.gltf` (removed 2026-12-14 by ASSET-LIC-13), `ground-tile-stone.gltf`, `rock.gltf` | Shipped but unreachable. `manifest.ts:33-41` and `:189-196` say `rock`, `ground-tile-stone` and `ceiling-tile` are kept on purpose so a swap can be reverted. The other four have no stated reason |

## 2. Broken or missing assets

### 2.1 Ids that resolve nowhere

None. A script read every `asset_id`/`assetId` in `lai/apps/regions/*.json` and in
`firepeak_seed._scene()`, and checked it against `manifest.ts` and the Django declarations:

| Scene | Ids placed | In bundled manifest | In Django only |
|---|---|---|---|
| `treasure_cove_layout.json` | 36 | 17 | 19 (Quaternius and Kenney packs) |
| `pirates_leap_bridge.json` | 1 | 1 | 0 |
| `crocodile_creek_scene.json` | 11 | 1 | 10 |
| `firepeak_heart_scene.json` | 30 | 1 | 29 |
| `firepeak_seed._scene()` | 1 | 0 | 1 |
| `north_pole_scene.json` | 25 | 0 | 25 |

`treasure_cove_stages.json` has empty `asset_id` values (for example lines 4 and 16, the torn map
pieces). These are intended: each one carries `placeholder_width/height/depth` and is drawn as a
box.

Missing-id behaviour: `getAssetManifestEntry` throws on an unknown id
(`three/assets/assetResolver.ts:74-76`, `BUNDLED_ASSET_RESOLVER`). Only the region-play path turns
that into a placeholder (`react/src/features/region-play/regionAssets.ts:19-29`, TR-7a). Bundled
regions have no fallback, so validation tests (queue item 2) must fail on any unknown id.

### 2.2 Ids with no binary (stand-ins)

An id here is declared in Django, but no model pack and no repository file supplies a model.
The seeds say so: "Not delivered yet; the game draws a stand-in."

| Realm | Missing | Declared in |
|---|---|---|
| Heart of Firepeak | All 29: `firepeak-arch`, `-campfire`, `-cave-crystal`, `-cinder`, `-circuit-lamp`, `-count-card`, `-crystal-pedestal`, `-ember-crystal`, `-ember-shard`, `-flint`, `-forge-switch`, `-gear`, `-heart-crystal`, `-ignis`, `-kindle`, `-lava-stone`, `-log`, `-map-sign`, `-path-marker`, `-professor-basalt`, `-return-portal`, `-rock`, `-rock-sample`, `-shape-stone`, `-sign`, `-story-stone`, `-stream`, `-tree`, `-volcano-main` | `lai/apps/regions/firepeak_heart_layout.py:835`, seeded at `firepeak_heart_seed.py:147` |
| Firepeak | All 11 in `FIREPEAK_ASSETS` | `lai/apps/regions/firepeak_seed.py:63-80`, `:416` |
| North Pole | All 25 placed ids (48 declared, including Santa, Mrs. Claus, 7 elves and 2 reindeer) | `lai/apps/regions/north_pole_assets.py:145-487` (`PLACEHOLDER_STATUS`, line 34) |
| Crocodile Creek | `tr2-snappy`, `tr2-gate-curtain`, `tr2-number-post`, `tr2-stone-mark` | `lai/apps/regions/crocodile_creek_layout.py:850`, `crocodile_creek_seed.py:146-160` |
| Treasure Cove | None. The 19 Django-only ids come from packs in `lai/apps/assets/model_packs.py` | |

### 2.3 Audio

All 101 cue ids in `react/src` are declared in a Django cue module (evaluated from
`lai/apps/audio/{treasure_rush,castle,firepeak,north_pole}_cues.py`, 107 cues). A file exists in a
sound pack (`lai/apps/assets/sound_packs.py`) for 33 cues, published in local development only.
No cue is in a shared sound release yet (owner decision D10).

| Realm | Cues in code | With a sourced file | Missing | Code |
|---|---|---|---|---|
| Treasure Rush (16 required, card `dXwiNvVq`) | 16 required + 13 optional | 13 required: 4 ambience beds and 9 effects | `music.treasure_rush.explore`, `.puzzle`, `.victory` (D1). Optional and silent: `sfx.player.footstep`, `sfx.platform.activate/move/stop/plate/goal` (D2) | `react/src/features/region-play/audio/treasureRushSounds.ts:9-40` |
| Crocodile Creek | Reuses Treasure Rush plus `ambient.treasure_rush.creek` and `.waterfall` | Creek beds and Snappy, bell, doubloon and hazard effects | Music, shared with D1 | `react/src/features/region-play/audio/regionAudio.ts:304-305` |
| Storykeeper Castle | 18 | 0 | All (D3, D4) | `three/extensions/castleTale/castleSounds.ts:17-34` |
| Firepeak | 18 | 0 | All (D22) | `react/src/features/region-play/audio/regionAudio.ts:69-86` |
| North Pole | 24 | 0 | All (D23) | `react/src/features/region-play/audio/regionAudio.ts:142-165` |
| Welcome Harbor | none of its own | | | |

Card `dXwiNvVq` is out of date where it says that no audio file exists. LAI 07's 2026-12-05
comment says the same: 13 of 16 are sourced locally. In any shared or deployed environment, all
16 are still missing until D10.

Missing audio is silent-safe: `react/src/features/region-play/audio/treasureRushAudio.test.tsx`.

## 3. Duplicates

| Duplicate | Evidence | Risk |
|---|---|---|
| Five declaration sites for Django assets | `lai/apps/assets/model_packs.py`; `firepeak_seed.py:63` (`FIREPEAK_ASSETS`); `firepeak_heart_layout.py:835` (`ASSET_DEFS`); `crocodile_creek_layout.py:850` (`ASSET_DEFS`); `north_pole_assets.py:487` (`ASSETS_BY_ID`) | Each realm restates kind, category and name in its own shape. `north_pole_assets.py` also restates collision, clips, materials and budgets that belong to the registry (`:74-117`), as LAI-13 noted |
| The same id in two realm tables | `firepeak-volcano-main` and `firepeak-crystal-pedestal`: `firepeak_seed.py:64,79` and `firepeak_heart_layout.py:836-837` | `get_or_create`: whichever seed runs first sets the row |
| Creek ids in a pack and in a stand-in table | `tr2-doubloon`, `tr2-bouncing-coconut`, `tr2-coconut-bell`, `tr2-nest-gem`, `tr2-pattern-pad`, `tr2-ravine-rock` are in `model_packs.py` (for example `:719`) **and** `crocodile_creek_layout.py:856` and following, whose seed writes "Not delivered yet; the game draws a stand-in" (`crocodile_creek_seed.py:156`) | A false description depending on seed order; it misleads staff in Django Admin |
| State list restated | `north_pole_assets.py:117` lowercase `("idle", "walk", "talk", ...)` are NPC runtime states, a copy of `apps.npcs.vocabulary.ANIMATION_STATES` (docstring `:14-17`) | A copy that can drift; import the vocabulary instead |
| Collision footprints restated | `three/runtime/derivedColliders.ts:61` (`ASSET_FOOTPRINTS`, 20 ids) beside Django `CollisionProfile` | Intended (built-in default under a staff profile). Recorded so adoption does not add a third copy |
| Identical files | `window-view-cave.gltf`, `window-view-island.gltf` and `window-view-mountain.gltf` are byte-identical (same MD5) under three ids (`manifest.ts:244-259`) | Negligible bytes. Probably a deliberate empty frame; check with the owner of the castle kit |

## 4. Oversized models and textures

Budget: `docs/ASSET_INTAKE_CHECKLIST.md:34` and `:369` (under 2 MB; 10,000 triangles per prop,
15,000 per character).

| Asset | Bytes | Triangles | Textures | Verdict |
|---|---|---|---|---|
| `content/models/npc-pip-pirate.glb` | 3,307,456 | 73,642 | 1 JPEG, 230,737 B | **Over**: 1.6 times the bytes and 4.9 times the triangles. Licence unknown (D12) |
| `react/public/models/npc-professor-ticktock.gltf` | 1,190,838 | 7,674 | none | Within. Base64 adds about a third over GLB |
| `react/public/models/npc-harbor-master.gltf` | 872,935 | 5,240 | none | Within (Welcome Harbor) |
| The other 118 bundled files | 35.6 kB or less each | 400 or fewer | at most 1 | Within |

The whole of `react/public/models` is 2.87 MB in 121 files. 116 of them are `.gltf` files with
base64-embedded buffers, which the intake rules allow (`ASSET_INTAKE_CHECKLIST.md:34`); GLB would
save about 25 %. Compression tools wait on D17.

Not measured: pack models (Quaternius, Kenney, TR2) are fetched from their source URL at import
(`model_packs.py`, `source_url` and `known_source_sha256`) and are not in the repository. Their sizes
need a local `import_model_pack` run, which LAI-13 can record. The pack pipeline already rejects
sources over 64 MiB (`model_packs.py:51`).

## 5. Animation-map gaps (NPC and player models)

How it works: NPC states map to clips through the Django variant's `animationMap`, then the
fallback chain, then idle (`react/src/features/npc-manager/contracts/vocabulary.ts:26-69`,
`react/src/features/npc-manager/animation/npcAnimator.ts:121-129`). Player states, with their
default clips: `three/playerAvatarCatalog.ts:11-33`, `:161-177`; the state machine is
`three/playerAnimation.ts:52-78`. In the location engine, bundled NPCs play only `idleClip`
(`three/runtime/createLocationEngine.ts:1084-1127`).

Clips in the files: the glTF JSON of `npc-pip`, `companion-chatty`, `npc-quill`,
`npc-professor-ticktock`, `npc-harbor-master`, `npc-buzz` and `npc-pip-pirate` was read. Each
file's `animations[].name` matches its `manifest.ts` `clips` (or `PIRATE_CLIPS`). But
`three/assets/manifest.test.ts:27-33` checks names only against the vocabulary, not against the
file. The Django upload check does compare them (`lai/apps/assets/validation.py:941-951`).

| Realm, character | Model | Declared clips | Asked for | Gap |
|---|---|---|---|---|
| Storykeeper Castle, Professor Orion | `npc-professor-ticktock` (`manifest.ts:122-127`) | Idle, Walk, Wave | `talk` in 3 dialogue lines (`lai/apps/npcs/orion_content.py:141,202,224`); map is idle and wave only (`:50-51`) | **No Talk**: falls back to Idle. Tied to D5 and D21 |
| Treasure Rush, Pip pirate variant | `npc-pip-pirate` (Django only) | Idle, Walk, Wave, Point (`lai/apps/npcs/pip_content.py:56-58`) | `talk` 5 times | **No Talk**: falls back to Idle. Tied to D12 |
| Treasure Rush, Pip classic | `npc-pip` (`manifest.ts:82-86`) | Idle, Talk, Wave | Adds think, point and celebrate (`pip_content.py:76-84`) | Falls back: think to Idle, point and celebrate to Wave |
| Castle, Ember (NPC Manager) | `npc-pip` stand-in (`lai/apps/npcs/ember_content.py:39`) | Idle, Talk, Wave | talk, wave, celebrate | celebrate falls back to Wave (D6) |
| Castle, Quill | `npc-quill` (`manifest.ts:301-306`) | 6 clips | The same 6 (`lai/apps/npcs/quill_content.py:56-63`) | None |
| Welcome Harbor, Pip | `npc-pip` | Idle, Talk, Wave | Idle only (`three/runtime/manifests/welcomeHarbor.ts:278`) | None (Talk and Wave are unused) |
| Welcome Harbor, Chatty | `companion-chatty` (`manifest.ts:87-92`) | Idle | Placed as a **prop** (`welcomeHarbor.ts:285-290`); props bind only `interactClip` (`createLocationEngine.ts:1186`) | **Idle never plays**: Chatty stands frozen |
| Firepeak, Flint, Kindle, Basalt, Cinder and Ignis | `firepeak-*` (no file) | The 8 seeded clips (`lai/apps/npcs/firepeak_content.py:32`) | The map covers all 8 | Cannot be checked until the models exist; variants stay DRAFT |
| North Pole, Santa, Mrs. Claus, 7 elves, Snowball | `north-pole-*` (no file) | **None**: the seed deliberately sets no `clips` (`lai/apps/regions/north_pole_assets.py:14-17`) | The full map, kept unfiltered when clips are empty (`lai/apps/npcs/management/commands/seed_npc_north_pole.py:57-62`) | Nothing checks the map; the scene NPCs also carry no asset id (`north_pole_scene.json:58-61`) |
| Crocodile Creek | none | | `cc-snappy` is scenery (`crocodile_creek_scene.json:843-847`) | No NPCs; `tr2-snappy` is a `prop` (`crocodile_creek_layout.py:854`) |
| Player avatars | Published from Django; none bundled | | Defaults from `playerAvatarCatalog.ts` | Nothing in the repository to check |

When a clip is missing, nothing warns. The NPC animator walks the fallback chain, and if nothing
resolves it bobs the model procedurally (`npcAnimator.ts:253-256`, `:297-309`). The location
engine has no mixer action, so the model stays frozen (`createLocationEngine.ts:1084-1088`).
Gestures are silent no-ops (`createLocationEngine.ts:1130-1133`,
`three/extensions/castleTale/castleTaleScene.ts:298-302`), and region play hops the NPC instead
(`three/extensions/regionPlay/regionPlayScene.ts:764-773`). The player keeps the ground clip for
jump, fall and land (`playerAnimation.ts:59-76`).

## 6. Collision-metadata gaps

How it works: a staff `CollisionProfile` (Django, `lai/apps/assets/collision.py`) replaces the
built-in footprint. Without one, the client uses `ASSET_FOOTPRINTS`
(`three/runtime/derivedColliders.ts:61`), `CHARACTER_FOOTPRINT` for characters (`:132`, `:148-153`),
or nothing: an unlisted prop does not block movement unless the region declares colliders.

| Realm or set | Gap | Evidence |
|---|---|---|
| Bundled catalogue (castle, Welcome Harbor, Treasure Cove fallbacks) | 83 of the 114 non-character ids have no footprint and are not in `DEFAULT_WALKABLE_ASSETS` (`:309`). Most are wall decor or pickups, which is correct. Free-standing pieces to review: `bookshelf`, `bookshelf-ajar`, `lectern`, `binding-lectern`, `binding-table`, `reading-table`, `writing-desk`, `costume-rack`, `rod-rack`, `easel`, `hearth`, `hearth-lit`, `shipwreck`, `rope-coil`, `cave-mouth`, `cave-mouth-lit` | Script over `manifest.ts` and `derivedColliders.ts`. The castle adds its own colliders in places (`three/castleLayout.ts`); each piece needs checking before a footprint is added |
| Treasure Cove packs | The Quaternius palm, barrel, log, bush, flower and grass packs set no `collision` (`model_packs.py:201-540`). Campfire (`:575`), feather (`:648`) and the TR2 packs (`_DRAWN_ONLY`, `:664`) do | Barrels and logs fall back to `ASSET_FOOTPRINTS` (`barrel`, `derivedColliders.ts:62`). Palms keep only what the client derives |
| North Pole | 48 collision specs written down, but never created as profiles ("once a model exists", `north_pole_assets.py:12-13`, `:74`) | Expected while the assets are stand-ins |
| Firepeak, Heart of Firepeak, Crocodile Creek | Seeds author no collision (`firepeak_seed.py:406-420`, `firepeak_heart_seed.py:140-150`, `crocodile_creek_seed.py:146-160`); the scenes carry explicit `colliders` instead (for example `firepeak_heart_scene.json:5648`) | Acceptable for stand-ins; real models need profiles |

## 7. Disposal on realm transition

Teardown when a realm view unmounts: `three/ThreeGameContainer.tsx:59-60` calls `engine.dispose()`
(`three/runtime/createLocationEngine.ts:2317-2373`). It disposes controls, the avatar, extensions,
mixers (`uncacheRoot`), platforms, owned geometries and materials, the material library, env
sprites, sky and library, particles, then calls `scene.clear()`, detaches KTX2, and calls
`renderer.dispose()` and `forceContextLoss()`.

| Resource | State | Evidence |
|---|---|---|
| Parsed glTF, bundled loader | **Retained for the page.** A module singleton; failed loads are the only thing evicted | `three/assets/assetLoader.ts:331-354`, `:205`, `:225` |
| Parsed glTF, Django per-visit loader | Released to the garbage collector only. `AssetLoader` has no `dispose` or `clear` (`assetLoader.ts:171-185`); geometries are not disposed and `ImageBitmap`s are not closed | `region-play/regionAssets.ts:30-34`, `:54-62`; `routes/LocationWorldPage.tsx:58-61` |
| Clones | Share geometry, materials and textures with the cache; never disposed, by design | `three/assets/cloneAsset.ts:23-28`, test `cloneAsset.test.ts:107` |
| Instanced meshes | **Fixed (LAI-16, `feature/LAI-16-instanced-dispose`):** held by the engine's asset scope through `acquireInstancedMesh`, so a load that resolves after dispose is freed too. Before, `addWhenLive` returned before the geometry was registered, so it leaked | `createLocationEngine.ts` `placeInstanced` |
| Skeletons of skinned clones | `Skeleton.dispose` never called; relies on `renderer.dispose()` | `cloneAsset.ts:26-28` |
| KTX2 | Reference counted, workers freed at zero | `three/assets/ktx2Support.ts:43-82` |
| Env materials and textures | Disposed (one library per scene, `ownsMedia`) | `createLocationEngine.ts:249-262`, `:2353` |
| NPC models | App-wide LRU with capacity 12; disposed only on eviction | `react/src/features/npc-manager/engine/npcModelCache.ts:74-77`, `:157` |
| Audio buffers | **Retained for the page**: 32 MB LRU in the shared engine; `engine.dispose()` is never called from React | `react/src/audio/AudioEngine.ts:91`, `:241-246`; `react/src/audio/sharedSoundManager.ts:4-15` |
| Audio instances and listeners | Stopped and unsubscribed on unmount | `react/src/audio/react/hooks.ts:82-91`; `region-play/audio/useTreasureRushAudio.ts:157-163` |
| `AssetManagerPort` (`game/src/services/assetManager.ts`) | No real host implementation; only `createFakeAssetManager`. The location engine does not use it | `game/src/services/index.ts:94` |

Size of what is retained (upper bounds from files, not a runtime heap measurement): the bundled
cache can hold every bundled model, 2.87 MB on disk, about 2.1 MB once base64 is decoded. GPU copies
go away with the context. Audio holds up to 32 MB. A heap measurement over mount, unmount and
remount, using the counters in `three/runtime/diagnostics/lifecycleCounts.ts`, is part of queue
item 3.

Existing disposal tests: `three/runtime/createLocationEngine.test.ts:511,519,543,590`,
`three/runtime/ktx2Attach.engine.test.ts`, `three/assets/ktx2Support.test.ts`,
`react/src/audio/AudioEngine.test.ts:115,165,415`. Not covered: release of a loader cache, a
bounded bundled cache across realm hops, the late instanced-mesh geometry, and audio buffers on
leaving a region.

### 7.1 Planned loader API (LAI-13) and measurement shape

LAI-13 is adding an approved release API to `three/assets/assetLoader.ts` as its own draft PR,
built on `ResourceScope` from `@lai/game-engine/core` (as relayed by the manager on 2026-12-12;
not yet on `main`):

- `acquireAsset(id, scope)` returns a reference-counted clone, released when the scope is
  disposed;
- `acquireInstancedMesh(id, placements, scope)` fixes the late instanced-mesh geometry leak above;
- `createAssetLoader({ evictUnused })` takes `'never'` (the default) or `'whenUnreferenced'`. The
  second disposes geometry, materials and textures when the count reaches zero;
- `loadAsset` and `instantiate*` stay permanently pinned;
- `stats()` returns `{ cached, inflight, refs, evicted, disposedGpuObjects }`;
- `disposeAll()`.

LAI-16 records every realm-transition measurement in the `stats()` shape. The test is mount realm
A, unmount, mount realm B, unmount, and it passes when `refs` returns to 0 after each unmount.
With `whenUnreferenced`, `cached` must also fall back to its value before the visit, and
`disposedGpuObjects` must grow by what the visit loaded. Today the loader has no `stats()`, so
the figures above are upper bounds from file sizes. LAI-16 changes no caller until the API lands.
Then each realm opts in through its own PR, using `acquire*` with the engine's scope and
`whenUnreferenced` for per-visit loaders, in the same order as section 8 item 3.

Reuse, not a parallel API (LAI-13 owns the release and dispose API): `game/src/core/resources.ts:23-50`
(`createResourceScope`), `npcModelCache.ts:98-120` (`disposeObjectResources`, reference counting
with `ownsSources`), and the reference-count pattern in `ktx2Support.ts`.

## 8. Recommended next steps (LAI-16 queue)

1. **Validation tests (item 2):** every id in `lai/apps/regions/*.json`, the seed scenes and the
   TypeScript region manifests resolves to a `manifest.ts` entry, a Django declaration, or an
   explicit placeholder (an empty id with placeholder sizes). Every declared clip exists in its
   file, every bundled NPC's `idleClip` and every Django `animationMap` value names a declared clip. Extend the hard-coded URL guard to `game/src`. An unknown bundled id must fail a test,
   because `getAssetManifestEntry` throws.
2. **Disposal (item 3):** wait for LAI-13's loader API (section 7.1); its `acquireInstancedMesh`
   fixes the late geometry leak, so LAI-16 does not patch it separately. Then each realm opts in
   through its own PR, with mount, unmount and remount tests in the `stats()` shape.
3. **Registry adoption (item 4), lowest risk first:**
   1. Crocodile Creek: drop the six pack ids from the stand-in table.
   2. Firepeak: deduplicate the two shared ids.
   3. North Pole: move the specs to the registry.
   4. Heart of Firepeak.
4. **Owner decisions this report depends on:** D1, D10, D12 (oversized and unlicensed Pip
   pirate), D17, D21, D22, D23.
