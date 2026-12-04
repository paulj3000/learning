# Realm asset inventory (LAI 07, 2026-12-04)

Every implemented and planned realm, read from `main` `85eb24d8`. Nothing was sourced, bought,
uploaded or published to compile it. It points to the detailed documents rather than copying
them:

- Crocodile Creek (Treasure Rush 2.0):
  [TREASURE_RUSH_2_CREEK_ASSET_READINESS](TREASURE_RUSH_2_CREEK_ASSET_READINESS.md)
- Storykeeper Castle 2.0, North Pole 2.0, Firepeak 2.0 and the Pirate Builder Bay redesign:
  `REALM_REDESIGN_ASSET_INVENTORY.md` (PR #209)
- Sourcing lists: [ASSET_INTAKE_CHECKLIST](ASSET_INTAKE_CHECKLIST.md),
  [ASSET_SOURCING](ASSET_SOURCING.md)
- Licences: [ASSET_LICENCES](ASSET_LICENCES.md)
- Budgets used for the "recommended" columns:
  [ASSET_PERFORMANCE_BUDGETS](ASSET_PERFORMANCE_BUDGETS.md) section 1 (proposed)

A placeholder is never counted as a production asset. "Library pack" means declared in
`model_packs.py` or `sound_packs.py` and published in **local development only**: no realm asset
is in shared storage yet.

## 1. Realms at a glance

| Realm | State | Where its models come from | Audio | Priority | Detail |
|---|---|---|---|---|---|
| Treasure Rush 2.0: Crocodile Creek | Merged 2026-12-04 (#223) | 10 CC0 library models (local only) + stand-ins; Snappy missing | 33 CC0 sounds (local only), not listened to; music missing | **P0** | Creek readiness doc |
| Treasure Rush: Treasure Cove (and Pirate's Leap) | Implemented, Django-served | CC0 library packs (palms, vegetation, props), bundled CC0 imports, generated stand-ins | 13 of 16 required cues sourced (local only); 3 music tracks missing | **P0** (TR 2.0-facing), P1 | Appendix A.1, B.8 |
| Storykeeper Castle | Implemented (merged, not accepted) | About 70 generated, untextured kit models (owner decision 2026-08-28) | All 18 cues missing | P1 | A.2 |
| Heart of Firepeak / Firepeak Volcano | Implemented | 38 library ids with **no file**; all stand-ins | 17 required cues missing | P2 | A.3 |
| North Pole | Implemented | 46 library ids with **no file**; all stand-ins | 19 required cues missing | P2 | A.4 |
| Welcome Harbor | Implemented (3D hub) | Bundled manifest; 2 Quaternius NPCs, Kenney rock and trees; rest generated | None | P2 | B.1 |
| Pirate Builder Bay (current) | Implemented (3D + Phaser for Sprouts) | Bundled, generated; board and deck drawn in code | None | P2 | B.2 |
| Wonderwild Forest | Implemented; hive interior a stub | Bundled, generated | None | P3 | B.3 |
| Dragon's Sanctuary | Implemented (3D only) | Bundled, generated; Ember drawn with the Pip stand-in | None | P3 | B.4 |
| Fossil Ridge Camp | 3D preview beside Phaser | Bundled, generated; skeleton is 9 boxes | None | P3 | B.5 |
| Clockwork Harbor | Implemented, early | Bundled; 2 Quaternius NPCs; machinery drawn in code | None | P3 | B.7 |
| Bolt's Workshop | Phaser only (ADR-020: no new assets) | Vector shapes | None | none | B.6 |
| Creature Care Cove | Card adventures only | n/a | n/a | P3 | B.9 |
| Storykeeper Castle 2.0, North Pole 2.0, Firepeak 2.0, Pirate Builder Bay redesign | Design (PRs #177, #170, #182, #207) | Inventories in PR #209 | Inventories in PR #209 | per design | #209 |
| Future locations and example adventures | Vision only | n/a | n/a | none | B.10 |

**Player avatars (every realm):** the six production avatars are missing; every realm shows the
procedural placeholder ([PLAYER_AVATAR_ASSETS](PLAYER_AVATAR_ASSETS.md)).

## 2. Prioritized missing assets (all realms)

**P0: Treasure Rush 2.0**
1. Shared publication of the 10 creek models and 33 sounds. They are only in local development,
   and publishing needs owner authorization step by step (creek readiness, section 9).
2. Snappy the crocodile: no CC0 crocodile exists (every candidate was CC-BY). Commission.
3. Music: three cove tracks (`music-treasure-rush-explore`, `-puzzle`, `-victory`) and course
   music. Commission or a CC0 search, by owner decision.
4. A human listening pass on all sourced cues.
5. Cove stage objects still drawn as stand-ins: finale torches, map pieces, creek stones (reuse
   `tr2-stepping-stone`), cave carvings (reuse the castle carvings), `treasure-key`.

**P1: original Treasure Rush and Storykeeper Castle**
1. `npc-pip` lacks `Cheer` and `Point`. The rigged `npc-pip-pirate` can't ship (licence unknown,
   section 4).
2. Cove ruins set, camp landmarks (tent, torches, flags, rowboat, lookout), chest variants, sand
   and shallow-water surfaces, gull. Kenney Pirate Kit and Fantasy Props MegaKit (section 3)
   cover most of these.
3. Castle: all 18 cues (`ambient-castle-hall` first, because every room falls back to it;
   card SC-R06). Ember is drawn with the Pip model, which is the wrong character, and Orion shares
   Clockwork Harbor's body (card SC-R05-F, with Ember's 13-clip commission). The portraits and
   window views fall under roadmap A.10. The shipped castle keeps its generated kit. The Kenney kit
   import for Castle 2.0's new wings (#177 CD-16) reverses the owner's 2026-08-28 decision for those
   wings only, and needs the owner's approval.

**P2: Heart of Firepeak, North Pole, Welcome Harbor, Pirate Builder Bay**
1. Firepeak: 6 characters, 5 landmarks, 27 props; 17 cues. Quick wins: re-tint the licensed
   `campfire`, `nature-wood-log` and `rock`.
2. North Pole: 11 characters (the 7 elves from one rig), 6 buildings, 16 props; 19 cues. No
   trademarked carols or likenesses and no religious symbols.
3. Welcome Harbor and Pirate Builder Bay: dock, bridge, signs, boats and props from the Kenney
   Pirate Kit; ambience from the library's ocean and wind loops (reusable today).

**P3: the other realms**
- Wonderwild, Sanctuary, Fossil Ridge, Clockwork: Kenney Nature Kit or Quaternius Ultimate
  Nature, and the Fantasy Props MegaKit.
- Commission: Ember the dragon (13 clips, over the NPC budget), Bolt, Professor Ticktock and
  the clockwork creatures, the sauropod skeleton, the lighthouse and clock tower.
- Realm card pictures for every realm (commission or curated CC0 illustration).

## 3. Recommended sources and reusable packs

Free, commercially usable sources only, in this order: CC0 packs already on disk, then CC0
packs not yet downloaded, then single CC0 models, then a commission. No paid model under $5 was
identified as needed in this pass. Nothing has been or will be bought without the owner's
authorization.

The full pack table, with the realm gaps each pack covers and its import state, is in Appendix
B.11. The highest-value imports:

| Pack | State | Covers |
|---|---|---|
| Kenney Pirate Kit (CC0) | On disk, not imported | Treasure Cove props, Pirate Builder Bay, Welcome Harbor, Clockwork docks, the PBB redesign |
| Quaternius Fantasy Props MegaKit (CC0, 211 models) | On disk, not imported | Chests, tools, barrels, lanterns, runestones across six realms |
| Kenney audio packs (Jingles, UI, RPG, Impact, Interface; CC0) | On disk, not imported | Missing SFX and stingers in every realm |
| Quaternius Ultimate Stylized Nature (CC0) | Subset already in the library | Palms, bushes, grass, flowers anywhere; bundled realms only need to reference the library ids |
| Kenney Nature Kit / Quaternius Ultimate Nature (CC0) | Not downloaded | Wonderwild, Sanctuary, Fossil Ridge rocks, cliffs and plants |
| Poly Haven and ambientCG (CC0) | Nothing imported; the LAI-ENV image and material pipeline is ready (PR #211 for intake) | Skies, water normals, ground surfaces in every realm |

**Avoid duplicates:** the library already holds reusable CC0 items. These include the creek
`tr2-*` models, palms, logs, vegetation, barrel and campfire, plus the Treasure Rush cues
(`sfx-world-bridge-open`, `sfx-chest-open`, `sfx-water-splash`, `sfx-learning-*`,
`ambient-treasure-rush-ocean`, `-wind`, `-cave`). Reuse these by id before sourcing anything
similar. #209 section 1 lists the cross-realm "model once" items for the 2.0 redesigns.

## 4. Licence and provenance blockers

| Asset | Problem | Action |
|---|---|---|
| `npc-pip-pirate` (`content/models/npc-pip-pirate.glb`, 3.3 MB) | Character source and Mixamo animation terms not recorded | Do not ship. The owner confirms the source and terms, or it is replaced by a commission |
| `feather` (Pirate's Leap) | CC-BY-4.0 | Not a blocker if the credit is shown; it must not be reused as the TR 2.0 Windwing Feather (O-10) |

Every other referenced file is CC0 with a ledger row, or generated by the project. Firepeak and
North Pole ids have no files yet; each needs a ledger row before upload.

## 5. Systems that bypass the central library

No realm has its own asset management system. Every non-Treasure-Rush realm still draws bundled
files from `ASSET_MANIFEST` through `BUNDLED_ASSET_RESOLVER`; only Django-served regions
(Treasure Cove, Firepeak, North Pole, Pirate's Leap) resolve library versions. Moving a realm to
library resolution is the way to give it production assets without a second registry
([ASSET_ENGINE_AUDIT](ASSET_ENGINE_AUDIT.md), section 5).

---

# Appendix A: Treasure Rush, Storykeeper Castle, Firepeak, North Pole

Compiled 2026-12-04 by LAI 07 from `origin/main` `85eb24d8` (worktree
`wt-docs-LAI-07-asset-engine-audit`), read-only. Nothing sourced, uploaded or published.

Conventions used in every table:
- **Budget** column = `docs/ASSET_PERFORMANCE_BUDGETS.md` section 1 tier: Repeated prop <=1k tris /
  <=512 px / <=150 KB; Single prop <=5k / <=1024 px / <=500 KB; Collectible <=500 / <=256 px /
  <=60 KB; NPC <=10k / 1024 px atlas / <=1.5 MB; SFX <=3 s / <=100 KB; ambience <=60 s / <=1 MB;
  music <=3 MB. "Est. size" is that budget ceiling unless a measured value is cited.
- **Bundled generated** = `react/public/models/*.gltf` produced by `scripts/generate-world-assets.ts`
  (in-house, project-authored primitive art; provenance known, no ledger row needed but these are
  stand-in quality). **Bundled import** = CC0 file with a row in `docs/ASSET_LICENCES.md`
  "Models - shipped to users". **Library pack** = Django asset library, declared in
  `lai/apps/assets/model_packs.py` / `sound_packs.py`, published in local dev only.
- **Collision** is never in the model (`docs/THREE_WORLD_ASSET_CONVENTIONS.md`); it is a layout
  rectangle or none.
- Shared audio `sfx.*` cues (chest, learning, quest, platform) are counted once, under Treasure
  Rush, and referenced from the other realms.
- Player avatar (all realms): six production avatars (Fox, Owl, Otter, Dragon, Robot, Mermaid) are
  **missing**; every realm shows the procedural placeholder. See `docs/PLAYER_AVATAR_ASSETS.md`
  "Required production files". Not repeated per realm.

---

## A.1 Treasure Rush: Treasure Cove (priority P0 for TR 2.0 items, P1 original TR)

Sources: `lai/apps/regions/treasure_cove_layout.py` (+ `treasure_cove_vegetation.py`,
`treasure_rush_seed.py`), `react/src/features/region-play/treasureCoveAdventure.json`,
`extensions/regionPlay/proceduralScenery.ts`, `lai/apps/audio/treasure_rush_cues.py`,
`lai/apps/npcs/pip_content.py`. Detailed sizes/counts already in
`docs/TREASURE_RUSH_ASSET_REQUIREMENTS.md` sections 2 to 5 and `docs/TREASURE_RUSH_GAME_DESIGN.md`
"Content and asset requirements"; audio in `docs/audio/TREASURE_RUSH_AUDIO_INVENTORY.md` and
`docs/ASSET_INTAKE_CHECKLIST.md` 3.1. Measured cove total (everything published):
18 unique models, 218 instances, ~77k tris, 2.1 MB (`ASSET_PERFORMANCE_BUDGETS.md` section 4).

**Crocodile Creek (Treasure Rush 2.0)** is out of this table: see
`docs/TREASURE_RUSH_2_CREEK_ASSET_READINESS.md` and `ASSET_INTAKE_CHECKLIST.md` 3.5, 3.6, 4.3.

### A.1a Models and NPCs

| id | location/area | cat. | purpose | current impl. | prod/placeholder | anims | collision | textures | licence/provenance | rec. tris / tex | est. size | reuse | prio | rec. source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `nature-palm-tree-small/-standard/-tall/-curved` (4 variants, ~43 placed) | landing, beach, grove, ruins, Lookout | model | palms | library pack `quaternius-palm-trees` (fallback: `PALM` primitive) | production | optional `Sway` (engine sways today) | trunk rect in layout | 512 px | Ledger "Models - served from the asset library" (Quaternius CC0, owner-confirmed 2026-11-14) | repeated <=1k / 512 | <=150 KB each | TR2 Creek, Pirates Leap | P1 | done |
| `prop-wooden-barrel` (~22) | all zones | model | cargo dressing | library pack `quaternius-barrel` (fallback bundled `barrel`) | production | none | layout rect | 512 | ledger, Quaternius CC0 | repeated <=1k | <=150 KB | other realms | P1 | done |
| `nature-wood-log`, `nature-wood-log-moss`, `prop-wood-pile` (~18) | campfire, grove, beach, ruins | model | logs, seats | library pack `quaternius-wood` (fallback `log-fallen`) | production | none | layout rect | 512 | ledger, Quaternius CC0 | repeated <=1k | <=150 KB | Firepeak/Creek | P1 | done |
| `nature-bush-*` (3), `nature-flower-tropical-*` (4), `nature-grass-*` (3) | grove, hiding place, scatter | model | vegetation (~30k tris measured) | library packs `nature-kit-*` via `treasure_cove_vegetation.py` | production | none | none | 256 | ledger, Quaternius Ultimate Stylized Nature CC0 | repeated <=1k / 256 | <=150 KB | any outdoor realm | P1 | done |
| `campfire` (`kenney-survival-campfire`) | landing camp | model | camp centrepiece | library pack `KENNEY_CAMPFIRE` (fallback `CAMPFIRE` primitive) | production | `Flicker` optional (engine flicker + point light) | layout rect | embedded atlas | ledger "Gameplay models" Kenney Survival Kit CC0 | single <=5k | <=500 KB | Firepeak base camp, North Pole | P1 | done |
| `ground-tile`, `ground-tile-stone`, `path`, `path-forest` | whole cove, ruins floor, paths | model/texture | ground | bundled generated (`ground-tile-stone` url is KayKit import) | placeholder (flat) except KayKit slab | none | none | flat colour / KayKit atlas | generated = in-house; KayKit = ledger "Models - shipped" CC0 | tiling texture 1024 WebP | <=300 KB/map | all realms | P1 | ambientCG / Poly Haven CC0 sand, grass, stone PBR sets |
| `bridge-plank`, `mooring-post`, `crate`, `rope-coil`, `signpost` (~40 placed) | dock, beach, waymarkers, dock crates `cove-dock-crate-a..c` | model | dock/props; signs and crates are stage objects | bundled generated | placeholder quality (accepted as deliverable by 2026-11-26 check) | none | layout rect | flat colour | in-house generator | repeated <=1k | <=150 KB | PBB, Creek | P1 | Kenney Pirate Kit / Survival Kit (CC0) |
| `shipwreck` | Shipwreck Beach | model | centrepiece | bundled generated, scaled 1.5x | placeholder | none | layout rect | flat | in-house | single <=5k / 1024 | <=500 KB | PBB | P1 | Kenney Pirate Kit ship parts (CC0); Quaternius Pirate pack (CC0) |
| `rock` (17), `foliage-tree`, `foliage-bush`, `fern`, `flower-cluster`, `butterfly` | grove, shore, ruins | model | dressing; butterflies ambient movers | `rock`/`foliage-tree` = Kenney bundled imports; bush/fern/flower/butterfly bundled generated | mixed: Kenney prod; others placeholder | butterfly engine-moved | rocks layout rect | Kenney atlas / flat | Kenney = ledger CC0; others in-house | repeated <=1k | <=150 KB | Wonderwild | P1 | Quaternius Stylized Nature (already licensed) for fern; Quaternius animals for butterfly |
| `archway` | ruins entrance | model | gateway | bundled generated (castle kit) | placeholder | none | layout rect | flat | in-house | single <=5k | <=500 KB | Castle | P1 | Kenney Castle Kit (CC0) |
| `treasure-chest` (4: landing, grove hidden, beach locked, golden finale) | landing, grove, beach, ruins | model | chests | bundled generated, clip `Open` | placeholder; variants `-hidden/-locked/-golden` missing | `Open` | layout rect | flat | in-house | single <=5k / 512 | <=300 KB | all realms | P1 | Kenney Pirate Kit chest (CC0); variants by recolour |
| `npc-pip` | Pirate Landing | NPC | quest giver | bundled generated (`Idle`,`Talk`,`Wave`) | placeholder | needs `Cheer`, `Point` added | interaction radius 2.5 | flat | in-house | NPC <=10k / 1024 | <=1.5 MB | PBB, TR2, other realms | P1 | commission (named character); Quaternius Ultimate Animated Character CC0 base as interim |
| `npc-pip-pirate` | Pirate Landing (variant) | NPC | rigged pirate Pip | library asset via `add_pip_pirate_variant` (`content/models/npc-pip-pirate.glb`, 3.3 MB) | **do not ship** | Idle, Walk, Wave, Point (no Talk) | n/a | atlas | **unknown** - ledger row "Not recorded" (Mixamo terms + character source) = blocker | NPC <=10k | 3.3 MB measured (over 1.5 MB budget) | PBB | P1 | owner confirms source or replace by commission |
| `TENT` -> `pirate-tent` | landing camp | model | camp tent | procedural primitive | placeholder; id missing | none | layout 3.2x3.2 | none | in-house primitive | single <=5k | <=500 KB | PBB, Firepeak base camp | P1 | Kenney Survival Kit tent (CC0) |
| `TORCH` -> `torch-post` (10) + `cove-finale-torch-1..4` | landing exits, archway, final chest | model | lights; finale stage objects | procedural primitive / LANTERN stand-in | placeholder; id missing | `Flicker` loop | none | none | in-house | repeated <=500 | <=100 KB | Castle sconces, Firepeak | P0 (finale stage) | Kenney Survival / Castle Kit torch (CC0) |
| `FLAG` -> `pirate-flag`, `pirate-flag-gold` | landing, Lookout | model | landmark flags | procedural primitive | placeholder; id missing | `Wave` loop | none | none | in-house | single <=2k | <=200 KB | TR2 checkpoint flag | P1 | Kenney Pirate Kit flag (CC0) |
| `ROWBOAT` -> `rowboat` | dock end | model | arrival boat | procedural | placeholder; missing | `Bob` optional | none | none | in-house | single <=3k | <=300 KB | PBB | P1 | Kenney Pirate Kit boat (CC0) |
| `PILLAR` -> `ruin-pillar`, `ruin-pillar-broken` (8) | ruins ring | model | ruins dressing | procedural | placeholder; missing | none | 0.9x0.9 each | none | in-house | repeated <=1k | <=150 KB | Castle, Heart of Firepeak | P1 | Kenney Castle Kit / Quaternius Modular Ruins (CC0) |
| `PEDESTAL` -> `treasure-pedestal` | ruins centre | model | rune puzzle focus, gem node | procedural (pulsing gem) | placeholder; missing | `Glow` loop, gem separate node | layout | none | in-house | single <=5k | <=500 KB | Firepeak crystal pedestal | P1 | commission or Kenney Castle Kit + gem kit (CC0) |
| `GATE` -> `ruins-gate` | ruins south wall | model | gate opened by TR-17 | procedural; game lifts bars | placeholder; missing | `Open` once | layout | none | in-house | single <=5k | <=500 KB | Castle | P1 | Kenney Castle Kit gate (CC0) |
| `BOX` scenery -> `ruin-wall` straight/broken/corner (15) | ruins walls | model | walls | solid boxes | placeholder; missing | none | layout rect | none | in-house | repeated <=1k / 512 | <=150 KB | Castle, Heart | P1 | Kenney Castle Kit / KayKit Dungeon (CC0) |
| `BRIDGE` -> `lookout-bridge` | channel | model | walkable bridge, exactly 3.2 m wide | procedural | placeholder; missing | none | channel colliders | none | in-house | single <=5k | <=500 KB | PBB | P1 | Kenney Pirate/Survival planks (CC0) |
| `BROKEN_PLANKS` | channel | model | sinking planks | procedural | acceptable procedural | none | none | none | in-house | n/a | n/a | - | - | keep procedural |
| `LANTERNS` -> `lookout-lantern` (2), `SPYGLASS` -> `spyglass` | Lookout Point | model | entrance lamps; replay activity | procedural | placeholder; missing | `Glow` optional | none | none | in-house | repeated <=500 / single <=3k | <=150 KB | North Pole lanterns | P1 | Kenney Survival Kit lantern; spyglass: Poly Pizza CC0 or commission |
| `treasure-key` (`cove-brass-key`, `beach-key`) | X in the sand, beach | model (collectible) | key pickup | procedural torus key | placeholder; missing | `Idle` spin optional (engine) | pickup radius | none | in-house | collectible <=500 | <=60 KB | Castle, Creek | P0 (stage object) | Kenney Pirate Kit / Poly Pizza CC0 key |
| `rune-stone` (3) | round the pedestal | model | puzzle answers (number drawn by game) | procedural grey slab | placeholder; missing | `Glow` optional | layout | none | in-house | single <=2k | <=200 KB | Firepeak runes | P1 | Kenney Castle Kit / commission |
| `cove-map-piece-1..3` | stages | model (collectible) | torn map fragments | MARKER stand-in (`scene.effects.standIns`) | placeholder; missing | none | none | 256 | in-house | collectible <=500 / 256 | <=60 KB | TR2 | P0 | Poly Pizza CC0 parchment, or 2D decal from Kenney UI |
| `cove-creek-stone-a..e` | creek | model | stepping stones | STONE stand-in | placeholder; missing | none | standable later (LAI 04) | 512 | in-house | repeated <=1k | <=150 KB | TR2 `tr2-stepping-stone` (pack exists: reuse) | P0 | reuse TR2 `tr2-stepping-stone` (ledger TR2 batch) |
| `cove-creek-crocodile` (Snappy) | creek | NPC/scenery | friendly crocodile | ANIMAL stand-in | placeholder; missing | idle/yawn loop | none | 1024 | in-house | NPC <=10k | <=1.5 MB | TR2 Snappy | P0 | commission: ledger TR2 third batch (`ASSET_LICENCES.md` ~line 215) found only CC-BY 3.0 crocodiles; coordinate with TR2 Snappy |
| `cove-cave-carving-1..3` / `cave-glyph-1..3` | ruins cave | model | star, moon, triangle tablets | MARKER stand-in | placeholder; missing | none | none | 512 | in-house | repeated <=1k | <=150 KB | Castle `star-carving`/`moon-carving` (bundled, reusable) | P0 | reuse castle carvings; Kenney Castle Kit (CC0) |
| Ground planes (`FLAT_PLANE`: sea, shallows, sand, yard, dais) | cove | texture | water and sand | flat colour planes | placeholder | water shader optional | none | none | in-house | 1024 WebP tiles | <=300 KB/map | Creek, all coasts | P1 | ambientCG / Poly Haven CC0 sand + water normal |
| Gull movers (2), focus marker cone, chest beacon octahedron | dock, wreck, over focus | VFX/model | ambient gulls; focus and beacon markers | white cones / gold primitives | placeholder | gull `Fly` | none | none | in-house | gull <=500 | <=60 KB | all realms (markers shared) | P1 | Quaternius Animals (CC0) gull; Kenney Particle Pack (CC0) sparkle |
| Fireflies (68 points), campfire/pedestal lights | grove, ruins, Lookout | VFX | ambience | engine `Points` + point lights | acceptable | engine | none | particle <=256 | in-house | n/a | n/a | Wonderwild | - | keep; Kenney Particle Pack optional |

### A.1b Audio (cue ids from `treasure_rush_cues.py`; shared `sfx.*` also used by Castle, Firepeak, North Pole)

| id (asset) | cue | cat. | purpose | current impl. | prod/placeholder | licence | rec. | prio | rec. source |
|---|---|---|---|---|---|---|---|---|---|
| `ambient-treasure-rush-ocean/-jungle/-cave/-wind` (4) | `ambient.treasure_rush.*` | sound (ambience) | zone beds | library sound packs (TR2-07), local dev only | production candidate, not listened to | ledger "Audio - served from the asset library" (CC0) | <=60 s loop, <=1 MB | P0 | done (freesound CC0 per ledger) |
| `music-treasure-rush-explore/-puzzle/-victory` (3) | `music.treasure_rush.*` | music | explore, puzzle, finale | **missing** | missing | n/a | <=3 MB stream | P0 | owner decision: commission or CC0 (OpenGameArt CC0, freesound CC0 loops); paid <$5 only if flagged |
| `sfx-chest-open`, `-treasure-reveal`, `-key-discover`, `-reward-collect`, `-world-bridge-open`, `-learning-correct/-retry/-complete`, `-quest-complete` (9) | `sfx.*` | sound | required feedback | library sound packs, local dev only | production candidate, not listened to | ledger audio rows CC0 | <=3 s, <=100 KB | P0 | done |
| `sfx-player-jump/-land/-recover`, `sfx-platform-bounce/-checkpoint` | `sfx.player.*`, `sfx.platform.*` | sound | movement (optional) | library packs (TR2) | production candidate | ledger CC0 | <=1 s | P1 | done |
| `sfx-player-footstep`, `sfx-platform-activate/-move/-stop/-plate/-goal`, `sfx-coin/-gem-collect`, `sfx-item-pickup` (9) | `sfx.*` | sound | optional cues | **missing** | missing | n/a | <=1 s | P1 (coin/gem/item P2: nothing raises them) | Kenney Impact/Interface Sounds (CC0), freesound CC0 |
| `sfx-bell-ring-1/-3` | `sfx.bell.ring_*` | sound | coconut bell (TR2) | library pack | production candidate | ledger CC0 | <=1 s | P0 (TR2) | done |
| Pip voice | n/a | voice | dialogue | Polly via Django (off locally) | n/a, not an asset | n/a | n/a | - | - |


---

## A.2 Storykeeper Castle (priority P1)

Sources: `react/src/features/island-map/three/assets/manifest.ts` (castle kit, ~70 ids), the
castle location manifests (`storykeeperCastle.ts`, `castleWritingRoom.ts`, `storyHall.ts`),
`extensions/castleTale/castleTaleScene.ts`, `lai/apps/npcs/{quill,orion,ember}_content.py`,
`lai/apps/audio/castle_cues.py`. Existing inventories to cite rather than copy:
`docs/STORYKEEPER_CASTLE_3D_ROADMAP.md` Appendix A (A.1 to A.10, incl. A.9 "Which assets block
which phase") and "Third-party asset kits - not yet" (2026-08-28 decision: texture-free,
generator-only kit); `docs/STORYKEEPER_CASTLE_3D_STORYBOARD.md` section 6; audio in
`docs/audio/STORYKEEPER_CASTLE_AUDIO.md` section 4 and `ASSET_INTAKE_CHECKLIST.md` 3.2.

Key fact: the whole castle is **bundled generated flat-colour geometry** (no UVs, no textures, by
design), except the KayKit floor/ceiling slabs and Orion's Quaternius body. It renders, collides
and animates; it is stand-in quality. Replacing it with textured kits reverses a recorded decision
and needs an owner call plus a test strategy for textured glTF in jsdom (roadmap, same section).

### A.2a Models and NPCs

| id | location/area | cat. | purpose | current impl. | prod/placeholder | anims | collision | textures | licence/provenance | rec. tris / tex | est. size | reuse | prio | rec. source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `ground-tile-stone`, `ceiling-tile` | all rooms | model (slab) | floor, ceiling | bundled import KayKit Dungeon Remastered | production | none | floor plane | KayKit atlas | ledger "Models - shipped" CC0 | repeated <=1k | <=150 KB | TR ruins, Firepeak ground | P1 | done |
| `wall-stone`, `archway`, `window-frame`, `round-window`, `carpet` (+segments) | Story Hall, gallery, rooms | model (kit) | room shell | bundled generated | placeholder (single-plane wall) | none | derived colliders (`derivedColliders.ts`) | none | in-house generator | repeated <=1k / 512 | <=150 KB | TR ruins walls, Clockwork, Dragon's Sanctuary | P1 | Kenney Castle Kit / KayKit Dungeon Remastered (CC0) once textured-asset policy agreed |
| `bookshelf`, `bookshelf-ajar`, `shelf-slot-empty`, `story-book-shelved`, `reading-table`, `writing-desk`, `lectern`, `cushion`, `tapestry`, `costume-rack`, `wall-sconce`, `wall-sconce-lit` (12) | library, hall, costume room, writing room | model (prop) | furnishing; ajar/shelved/lit are state variants | bundled generated | placeholder | state swap (no clips) | layout/derived | none | in-house | repeated <=1k | <=150 KB | Firepeak storybook, North Pole workshop | P1 | KayKit Dungeon Remastered / Kenney Furniture Kit (CC0) |
| `portrait-frame`, `portrait-puppy/-dragon/-fox` (+`-lit`, 6) | gallery (SC-4) | model | hero choice portraits | bundled generated silhouettes | placeholder (roadmap A.10 risk 1: silhouettes may not read) | lit swap | none | none (by design) | in-house | single <=2k | <=200 KB | Hall of Heroes | P1 | commission 2D portrait images as SPRITE/decal (needs textured path) |
| `window-view-island/-mountain/-cave` (+`-lit`, 6) | tower (SC-4) | model | setting choice | bundled generated | placeholder | lit swap | none | none | in-house | single <=2k | <=200 KB | - | P1 | commission backdrop images, or Poly Haven CC0 HDRI crops |
| `hearth`, `hearth-lit`, `easel`, `canvas-hero-*` (3), `canvas-setting-*` (3), `story-plate-problem/-choice/-ending`, `binding-lectern`, `binding-table` | Story Hall, studio, binding room | model | story-building beats (SC-5/6) | bundled generated | placeholder | lit swap; hearth flame engine-driven | layout | none | in-house | single <=5k | <=300 KB | Firepeak Storykeeper integration | P1 | Kenney Survival (hearth/fire), commission canvases |
| `star-carving`, `moon-carving`, `carving-worn`, `carving-worn-revealed`, `secret-door`, `secret-door-ajar`, `clue-diary/-map/-note`, `rod-rack`, `rod-silver/-iron/-brass` | observatory, secret room, library clues | model | puzzles (counting stars, rod lengths, clues) | bundled generated | placeholder; gameplay-critical geometry (rod lengths, 9 countable stars) | door open swap | layout | none | in-house | single <=2k | <=200 KB | TR cave carvings | P1 | keep generated until a playtest says otherwise (geometry is the answer) |
| Trophy / artifact pedestal (`castleTrophies.ts`, `artifactPedestal.ts`) | trophy room | model | trophies | procedural primitives | placeholder | engine spin | none | none | in-house | collectible <=500 | <=60 KB | all realms | P1 | Kenney Platformer/Pirate kit trophies (CC0) |
| `npc-quill` | castle rooms, writing room | NPC | guide (quill pen character) | bundled generated | placeholder | per manifest clips (Idle/Talk/Wave set) | interaction radius | none | in-house | NPC <=10k / 1024 | <=1.5 MB | Firepeak storybook | P1 | commission (named character) |
| `npc-professor-ticktock` as **Orion** | observatory | NPC | supporting NPC | bundled import (Quaternius Ultimate Modular Men "Suit", combat clips stripped) | production body, generic human | Idle, Walk, Wave | radius | none (flat colours) | ledger "Models - shipped" CC0 | NPC <=10k | 824 KB measured | Clockwork Harbor (same model = same face twice) | P1 | own model desirable: Quaternius Ultimate Animated Character (CC0) variant |
| `npc-pip` as **Ember** (dragon, castle visit) | Story Hall hearth | NPC | Ember visits after Ember Mountain story | bundled generated **Pip pirate** model | placeholder, wrong species | Idle, Talk, Wave | radius | none | in-house | NPC <=10k | <=1.5 MB | Dragon's Sanctuary, Firepeak? | P1 | Quaternius Animated Dragon / Monsters (CC0) or commission |
| `companion-chatty` | companion (all realms) | NPC | Chatty the Parrot | bundled generated | placeholder | per manifest | n/a | none | in-house | NPC <=10k | <=1.5 MB | every realm | P1 | commission (mascot); Quaternius animals CC0 parrot as interim |

### A.2b Audio (18 cues in `castle_cues.py`, all raised today, all missing)

| id (asset) | cue | cat. | purpose | current impl. | prod/placeholder | licence | rec. | prio | rec. source |
|---|---|---|---|---|---|---|---|---|---|
| `ambient-castle-hall` (fallback bed for every room) | ambient | sound | hall bed | **missing** | missing | n/a | <=60 s loop, <=1 MB | P1 (first) | freesound CC0 room tone + fire crackle |
| `ambient-castle-gallery/-costume/-tower/-studio/-library/-trophy/-secret` (7) | ambient | sound | room beds | **missing** (fall back to hall) | missing | n/a | <=60 s loop | P1 | freesound CC0 |
| `music-castle-explore`, `music-castle-story` | music | music | castle and Storybook themes | **missing** | missing | n/a | 90 s loop, <=3 MB | P1 | owner decision: commission or CC0 (OpenGameArt CC0) |
| `sfx-castle-book-open/-book-close/-page-restore/-quest-start/-npc-greet/-hint-chime/-artifact-found`, `ui-castle-door` (8) | sfx/ui | sound | story feedback | **missing** | missing | n/a | <=3 s, <=100 KB | P1 | Kenney Interface / RPG Audio (CC0), freesound CC0 page/book |
| Shared `sfx-learning-*`, `sfx-quest-complete`, `sfx-treasure-reveal`, `sfx-reward-collect` | shared | sound | answers, page/artifact fallback | library packs from TR (local dev) | production candidate | ledger CC0 | - | P1 | reuse |
| Word/page narration | n/a | voice | Polly lines | Polly via Django | not an asset | n/a | - | - | - |


---

## A.3 Firepeak Volcano (FP-3 "The Volcano Awakens") and Heart of Firepeak (priority P2)

Sources: `lai/apps/regions/firepeak_seed.py` `FIREPEAK_ASSETS` (11 ids, volcano),
`lai/apps/regions/firepeak_heart_layout.py` `ASSET_DEFS` (Heart), `lai/apps/npcs/firepeak_content.py`
(five Heart NPCs), `lai/apps/audio/firepeak_cues.py`, `extensions/regionPlay/areaStandIns.ts`
and `areaEffectsScene.ts` (stand-ins, lava, steam). Existing inventories:
`docs/firepeak/FIREPEAK_ASSET_INVENTORY.md` ("Common requirements", "Placed models",
"Requested categories that are procedural"), `docs/ASSET_INTAKE_CHECKLIST.md` 4.1 (38 ids with
sizes, collision and clips) and 3.3 (19 cues), `docs/firepeak/FIREPEAK_AUDIO_INVENTORY.md` (note:
its "never called" remark on `puzzleComplete`/`restoration` is stale per checklist 3.3).

Key fact: **every Firepeak model id is a Django `ContentAsset` definition with no version**; the
client draws a region-play stand-in shape (FIGURE, CRYSTAL, PEDESTAL, MARKER, TENT, BOX, ...)
for each. No Firepeak row exists in `docs/ASSET_LICENCES.md`, so nothing is licensed yet (not a
blocker: nothing is shipped). Realm budget (FPV-16): <=2 MB and <=10k tris per prop, <=15k per
character, <=20k backdrop. Ground uses `ground-tile-stone` (KayKit, CC0, ledger).

### A.3a Models and NPCs

| id | location/area | cat. | purpose | current impl. | prod/placeholder | anims | collision | textures | licence | rec. tris / tex | est. size | reuse | prio | rec. source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `firepeak-volcano-main` | both: backdrop | model (kit) | volcano mountain | procedural cone + crater | placeholder | none | none | 1024, emissive crater | none yet | <=20k / 1024 | <=2 MB | Island map realm card | P2 | commission, or Poly Pizza CC0 volcano + recolour |
| `firepeak-base-camp`, `firepeak-telescope` | Volcano: base camp | model (prop) | research tent, observation telescope | TENT / MARKER stand-ins | placeholder | none | layout | 512-1024 | none | single <=5k | <=500 KB | TR `pirate-tent`, TR `spyglass` | P2 | Kenney Survival Kit tent (CC0); telescope Poly Pizza CC0 |
| `firepeak-professor-ember` | Volcano | NPC | Professor Ember (quest giver) | FIGURE stand-in | placeholder | Idle, Talk, Wave, Celebrate | none | 1024 atlas | none | <=15k / 1024 | <=1.5 MB | Castle Ember visit (today `npc-pip`) | P2 | commission (named character); Quaternius Ultimate Animated Character (CC0) base |
| `firepeak-lava-crossing` (optional, not placed), `firepeak-stone-platform` (3 sizes), `firepeak-steam-valve` (3 colours, wheel node `valve-wheel`), `firepeak-steam-pipe` | Volcano: lava crossing, steam passage | model | crossing puzzle, valves | stand-ins; lava is a shader | placeholder | valve `Activate` | platforms/colliders in scene | 512 | none | single <=5k | <=500 KB | Heart forge | P2 | Kenney Platformer / Survival (CC0); commission valve |
| `firepeak-crystal-cavern`, `firepeak-crystal-pedestal`, `firepeak-heart-crystal-fragment` | Volcano: crystal chamber; Heart (pedestal reused) | model / collectible | cavern formations, pedestal, fragment | CRYSTAL / PEDESTAL stand-ins | placeholder | none (spin is code) | pedestal BOX | emissive | none | <=5k; fragment <=500 | <=500 KB / 60 KB | TR `treasure-pedestal` | P2 | Quaternius Ultimate Stylized Nature / Poly Pizza CC0 crystals |
| `firepeak-flint`, `firepeak-kindle`, `firepeak-professor-basalt`, `firepeak-cinder`, `firepeak-ignis` (5) | Heart: landing to chamber | NPC | guides and guardian | FIGURE stand-ins | placeholder | Flint 6 clips; Kindle Idle/Talk/Celebrate/ReactHappy; Basalt, Cinder, Ignis 4 each | none (NPC) | 1024 atlas | none | <=15k / 1024 | <=1.5 MB each | Kindle/Ignis could reuse a Quaternius monster base | P2 | commission the set for consistency; interim Quaternius Ultimate Animated Character + Monsters (CC0) |
| `firepeak-ember-shard`, `firepeak-heart-crystal`, `firepeak-ember-crystal`, `firepeak-cave-crystal` | Heart: collectibles, chamber, caverns | collectible / prop | shards, Heart, crystals | CRYSTAL stand-ins | placeholder | Heart optional `Activate` (glow by code) | cave crystal BOX | emissive | none | shard <=500; others <=5k | <=60 KB / <=500 KB | North Pole crystals | P2 | Poly Pizza CC0 crystals; Kenney Platformer gems (CC0) |
| `firepeak-map-sign`, `firepeak-sign`, `firepeak-path-marker`, `firepeak-story-stone`, `firepeak-count-card`, `firepeak-shape-stone`, `firepeak-rock-sample` (7) | Heart: landing, forest, puzzles | model (prop) | signs, learning props | MARKER stand-ins | placeholder | none | signs BOX | 512 | none | repeated <=1k | <=150 KB | TR `signpost`, castle story plates | P2 | Kenney Survival / Fantasy Town signs (CC0); count cards as decals |
| `firepeak-campfire`, `firepeak-tree`, `firepeak-log`, `firepeak-rock`, `firepeak-stream` | Heart: Explorer's Landing, Emberwood Forest | model | scenery; log is Jumpable, stream Walkable | BOX / stand-ins | placeholder | campfire flicker optional | CYLINDER/BOX profiles | 512 | none | repeated <=1k | <=150 KB | **reuse licensed** `campfire` (Kenney), `nature-wood-log` (Quaternius), Kenney `rock` | P2 | reuse existing CC0 library ids (re-tint) before sourcing new |
| `firepeak-lava-stone`, `firepeak-forge-switch`, `firepeak-gear`, `firepeak-circuit-lamp` | Heart: Lava Crossing, Ancient Forge | model | platforms, forge puzzle | stand-ins | placeholder | switch `Activate`; lamp optional | BOX (platforms collide) | emissive | none | <=5k | <=500 KB | - | P2 | Kenney Platformer Kit / Space Kit (CC0) gears and switches |
| `firepeak-arch`, `firepeak-return-portal` | Heart: cave/forge entrances, exit | model | gateway, exit portal | stand-ins; gate colliders in scene (GE-L17) | placeholder | portal optional idle | none (scene owns it) | 1024 | none | <=5k | <=500 KB | Castle `archway` | P2 | Kenney Castle Kit (CC0) arch |
| Optional, no definition yet: `firepeak-steam-vent`, `-bridge-wood`, `-bridge-stone`, `-platform-basalt`, `-cave-wall`, `-ancient-pillar`, `-ruin`, `-forge-machine`, `-checkpoint-marker` (9) | Heart | model | polish | procedural (platform boxes, particles) | acceptable procedural | none | scene | 512 | n/a | <=5k | - | TR ruin pieces | P2 (lowest) | seed change first; then Kenney Castle/Platformer (CC0) |
| Lava surface/river, steam plumes (<=48 particles), checkpoint markers | Volcano + Heart | VFX/texture | hazards, ambience | shader plane, particles; frozen under reduced motion | acceptable | engine | n/a | particle <=256 | in-house | n/a | n/a | North Pole snow | - | optional lava texture: ambientCG CC0 |

### A.3b Audio (19 cues in `firepeak_cues.py`, 17 required, all missing)

| id (asset) | cat. | purpose | current impl. | licence | rec. | prio | rec. source |
|---|---|---|---|---|---|---|---|
| `music-firepeak-realm`, `music-firepeak-finale` | music | realm theme; Heart restored | **missing** | n/a | 90-180 s loop; 10-25 s once; <=3 MB | P2 | owner decision: commission or CC0 (OpenGameArt CC0) |
| `ambient-firepeak-landing/-forest/-lava/-cave/-forge/-summit-wind/-heart` (7) | sound | zone beds | **missing** | n/a | <=60 s loop, <=1 MB | P2 | freesound CC0; reuse `ambient-treasure-rush-cave`/`-wind` (licensed) as interim |
| `sfx-firepeak-crystal-collect/-switch/-puzzle-complete/-checkpoint/-lava-respawn/-rock-rumble/-restore/-complete` (8) | sound | feedback | **missing** | n/a | <=3 s, <=100 KB | P2 | Kenney Impact/Interface/Sci-fi Sounds (CC0); reuse TR `sfx-platform-checkpoint`, `sfx-player-recover` (licensed) |
| `sfx-firepeak-machinery`, `voice-firepeak-npc-greet` | sound | optional, no call point | **missing** | n/a | 1-3 s | P2 (optional) | freesound CC0 |
| Jump/land/footsteps | shared `sfx-player-*` | movement | TR library packs (footstep missing) | ledger CC0 | - | P2 | reuse |


---

## A.4 North Pole (priority P2)

Sources: `lai/apps/regions/north_pole_assets.py` `ASSETS` (46 definitions with stand-in shapes),
`north_pole_layout.py`, `north_pole_seed.py`, `lai/apps/npcs/north_pole_content.py`
(`NPC_MODEL_ASSETS`), `lai/apps/audio/north_pole_cues.py`. Existing inventories (authoritative
detail, not copied): `docs/north-pole/NORTH_POLE_ASSET_MANIFEST.md` ("Elves: one base rig",
"Assets: use, dimensions and stand-in", "Collision, animation, materials and triangle budgets",
"Licence requirements", "Owner sourcing checklist"), `ASSET_INTAKE_CHECKLIST.md` 4.2 and 3.4
(incl. the two `wired=False` discrepancies), `docs/north-pole/NORTH_POLE_AUDIO_INVENTORY.md`.

Key fact: **all 46 definitions have no version**; the client draws North Pole stand-in shapes.
No North Pole row exists in `docs/ASSET_LICENCES.md`. Extra licence rule L4: no trademarked or
film likeness (no red/glowing-nosed reindeer, no film snowman, no branded Santa), no religious
symbols (ADR-080 NP-D7). Tri budgets below are the manifest's per-id values.

### A.4a Models and NPCs

| id | location/area | cat. | purpose | current impl. | prod/placeholder | anims | collision | textures | licence | rec. tris / tex | est. size | reuse | prio | rec. source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `north-pole-santa`, `north-pole-mrs-claus` | Santa's Landing, village, workshop | NPC | quest givers | stand-in figures | placeholder | idle, walk, talk, wave, point, celebrate | CAPSULE Solid r 0.3 | 1024 atlas | none (L4 applies) | 10k / 1024 | <=1.5 MB | - | P2 | commission (original, non-branded design); no CC0 kit fits L4 safely |
| `north-pole-elf-jingle/-tinker/-peppermint/-frosty/-noel/-ginger/-polaris` (7, one base rig) | village, workshop, forest, lake, observatory | NPC | elf helpers | stand-in figures | placeholder | same 6 clips | CAPSULE Solid r 0.25 | shared 512 atlas | none | 8k each / 512 | <=1 MB each (one rig) | one base rig, recolours | P2 | commission one base rig + 7 recolours; interim Quaternius Ultimate Animated Character (CC0) with hats |
| `north-pole-reindeer`, `north-pole-reindeer-calf` (Snowball) | Reindeer Stables | NPC | reindeer; calf is an NPC | stand-in | placeholder | idle, walk, react | CAPSULE | 1024 | none (no glowing nose) | 8k / 6k | <=1.5 MB | - | P2 | Quaternius Animated Animals (CC0) deer, re-proportioned; else commission |
| `north-pole-workshop`, `-observatory`, `-cottage`, `-stable`, `-gingerbread-house`, `-christmas-tree` (6) | village, workshop, observatory, stables, gingerbread village | model (building) | landmarks | stand-ins | placeholder | none | Compound Solid, one box per wall, doorway open (tree Cylinder r 1) | <=2048 for workshop/observatory, else 1024 | none | 12k / 12k / 6k / 8k / 6k / 4k | <=2 MB large, <=500 KB others | - | P2 | Kenney Holiday Kit (CC0) for tree/house/props; commission workshop/observatory |
| `north-pole-snowman`, `-snowy-pine`, `-candy-cane-tall`, `-workshop-machine`, `-toy-train`, `-toy-blocks`, `-present`, `-sleigh`, `-lantern`, `-telescope`, `-christmas-star`, `-signpost`, `-snowbank`, `-ice-formation`, `-christmas-lights`, `-bridge` (16) | all zones | model (prop) | scenery, puzzle props, finale star and sleigh | stand-ins | placeholder | sleigh/star/train optional loops | per manifest (Box/Cylinder/none) | 512-1024 | none | 300 to 6k (manifest) | <=150-500 KB | TR `signpost`, TR `spyglass`, Firepeak telescope | P2 | Kenney Holiday Kit + Train Kit (CC0); Quaternius Stylized Nature pines (CC0, already licensed family) |
| `north-pole-ice-platform`, `-snow-platform`, `-cookie-platform`, `-peppermint-platform` (4) | Frozen Lake, Snowflake Mountain, Gingerbread Village | model (platform) | jump route (non-jump route exists) | layout boxes | placeholder | none | Box Jumpable (matches layout) | 256-512 | none | 300-400 | <=60 KB | TR2 `tr2-stepping-stone` | P2 | Kenney Platformer Kit (CC0) recoloured |
| `north-pole-candy-cane`, `-ornament`, `-star-fragment`, `-snowflake`, `-golden-bell`, `-gingerbread-cookie`, `-snowball-collar` (7) | all zones | collectible | pickups | stand-ins | placeholder | none (spin is code) | none, Decorative | <=256 | none | 400-600 | <=60 KB | Firepeak shards | P2 | Kenney Holiday Kit / Food Kit (CC0) |
| `ground-tile-snow` | whole realm | model (kit-piece) | snow ground, 4x4 m seamless | stand-in plane | placeholder | none | none | 1024 | none | 200 | <=150 KB | Firepeak summit | P2 | build from ambientCG / Poly Haven CC0 snow texture |
| `north-pole-snow-texture` (optional image) | none yet (no runtime consumer) | texture | snow surface | missing | missing | n/a | n/a | 1024 seamless sRGB WebP | none | n/a | <=300 KB | ground tile | P2 (lowest) | ambientCG / Poly Haven CC0 |
| Snowfall, star glow, checkpoint markers | all | VFX | ambience | engine particles/lights | acceptable | engine | n/a | particle <=256 | in-house | n/a | n/a | Firepeak | - | Kenney Particle Pack (CC0) optional |

### A.4b Audio (25 cues in `north_pole_cues.py`, 19 required, including `fragment` and `star_restored`, which the client plays (`wired=True` after #228); all missing)

| id (asset) | cat. | purpose | current impl. | licence | rec. | prio | rec. source |
|---|---|---|---|---|---|---|---|
| `music-north-pole-village`, `music-north-pole-celebration` (R), `music-north-pole-forest` (O) | music | theme, finale, forest | **missing** | n/a (L4) | <=3 MB | P2 | owner decision: commission or CC0; no copyrighted carols or jingles |
| `ambient-north-pole-landing/-workshop/-forest/-lake/-stables/-gingerbread/-mountain-wind/-observatory/-wind` (9) | sound | zone beds | **missing** | n/a | <=60 s loop | P2 | freesound CC0 wind/snow; reuse `ambient-treasure-rush-wind` (licensed) as interim |
| `sfx-north-pole-collect/-fragment/-answer-right/-answer-retry/-quest-complete/-checkpoint/-respawn/-star-restored` (8) | sound | feedback | **missing** | n/a | <=3 s | P2 | Kenney Interface/Impact (CC0); or reuse shared TR `sfx-learning-*`, `sfx-quest-complete`, `sfx-platform-checkpoint`, `sfx-player-recover` (licensed) |
| `sfx-north-pole-snow-step/-ice-step/-reindeer/-sleigh-bells`, `voice-north-pole-npc-greet` (5, no call point) | sound | optional | **missing** | n/a | <=3 s | P2 (optional) | freesound CC0 |


**Source-pack caveat.** Named CC0 packs (Kenney Pirate, Holiday, Train, Platformer, Survival,
Castle kits; Quaternius Animated Animals, Ultimate Animated Character; ambientCG; Poly Haven;
freesound CC0) are candidates by pack family. Contents were not checked online in this session:
verify the specific model and its licence page at intake and add the `ASSET_LICENCES.md` row
first (`ASSET_INTAKE_CHECKLIST.md` 1.2). No paid asset is recommended anywhere in this file.

---

---

# Appendix B: Welcome Harbor, Pirate Builder Bay, Wonderwild, Sanctuary, Fossil Ridge, Bolt's Workshop, Clockwork, Pirate's Leap, Creature Care Cove, planned realms

## B.0a Conventions

- **Implementation** values: `bundled` = file in `react/public/models/`, resolved by id through `ASSET_MANIFEST` (`react/src/features/island-map/three/assets/manifest.ts`) and `BUNDLED_ASSET_RESOLVER`; `library` = Django asset library (S3), resolved by `djangoAssetResolver`; `primitive` = an engine primitive in the location manifest (`BOX`, `FLAT_PLANE`, `CONE` etc. with a hex colour); `Phaser shape` = drawn by `scenes/LocationScene.ts` from a `*Decor.ts` `shape` value (no image files: every Phaser scene has 0 `load.image/audio/spritesheet` calls); `missing` = named in design or code with no asset.
- **Generated** = one of the 108 `.gltf` files written by `scripts/generate-world-assets.ts`. These are project-authored (the licence ledger's intro: "Assets not listed here are original to this project"), untextured, flat-coloured, low-poly stand-ins: they are **placeholder** quality, licence-clean.
- **Licence** column: `project (generated)` for generated files; the `docs/ASSET_LICENCES.md` row (section "Models - shipped to users") for imports; `unknown` = no ledger row = shipping blocker.
- **Collision** comes from the location manifest (`colliders`, `derivedColliders.ts`, `docs/ASSET_COLLISION_PROFILES.md`), not from the model.
- **Audio:** none of the realms below references a single sound or music id. Every location manifest's `ambient` block is a visual `SPLINE_LOOP` creature (a coloured `CONE` primitive), not audio. So every realm's sound and music rows are `missing`.
- **Priority:** P2 for Welcome Harbor and Pirate Builder Bay; P3 for the others unless a design doc says otherwise.
- **Recommended source:** CC0 first (Kenney, Quaternius, Poly Pizza CC0 only, ambientCG, Poly Haven, Freesound CC0). Paid under $5 is flagged `$`. Nothing was purchased.

---

## B.0 Every realm, region and location found

| Slug / region id | Name | World | Status | Engine | Evidence |
|---|---|---|---|---|---|
| `welcome-harbor` | Welcome Harbor | home island | **Implemented** (3D hub, Pathfinders and Explorers; Sprouts Phaser first) | Three.js manifest + Phaser scene | `runtime/manifests/welcomeHarbor.ts` (374 lines), `scenes/WelcomeHarborScene.ts`, route `/explore/welcome-harbor` |
| `pirate-builder-bay` | Pirate Builder Bay (current) | home island | **Implemented** (3D first for Pathfinders and Explorers; Phaser first for Sprouts until LAI-2202 / LAI-2303) | Three.js + Phaser | `runtime/manifests/pirateBuilderBay.ts`, `IslandLocationPage.tsx` |
| `pirate-builder-bay` (redesign) | Pirate Builder Bay: gameplay-first shipyard | home island | **Design only** (LAI-2202, PBB-1 to PBB-5 open) | Three.js (planned) | `docs/PIRATE_BUILDER_BAY_REDESIGN.md`; inventory in `REALM_REDESIGN_ASSET_INVENTORY.md` section 5 |
| `wonderwild-forest` | Wonderwild Forest | home island | **Implemented** (3D is the door for Pathfinders and Explorers; Sprouts Phaser) | Three.js + Phaser | `runtime/manifests/wonderwildForest.ts`, `docs/WONDERWILD_FOREST_3D_ROADMAP.md` |
| (hive interior) | Wonderwild Hive (inside the beehive) | home island | **Stub / design only**: `three/wonderwildHiveRegion.ts` (220 lines) is imported by nothing but itself; no manifest, no route | Three.js (planned) | `grep wonderwildHiveRegion` |
| `dragons-sanctuary` | The Dragon's Sanctuary | home island | **Implemented** (3D only: the old `/world/dragons-sanctuary` route now redirects to the 3D region; Phaser scene files remain) | Three.js (+ dead Phaser) | `runtime/manifests/dragonsSanctuary.ts`, `AppRoutes.tsx` `LegacyLocationWorldRedirect`, `docs/regions/dragons-sanctuary-roadmap.md` |
| `fossil-ridge-camp` | Fossil Ridge Camp | home island | **Implemented, 3D preview** beside the Phaser camp (LAI-2206); Sprouts Phaser only | Three.js preview + Phaser | `runtime/manifests/fossilRidgeCamp.ts` |
| `bolts-workshop` | Bolt's Workshop | home island | **Phaser-only legacy** (secret spot, unlocked by `ROBOT_RESCUE_COMPLETE`); no Three.js manifest | Phaser | `BoltsWorkshopWorldView.tsx` imports Phaser; `boltsWorkshopDecor.ts` |
| `clockwork-harbor` | Clockwork Harbor | home island | **Implemented, early** (3D MVP environment: ground, stone walls, rock, two Quaternius NPCs, `clockworkMachinery` extension); most chapters design only | Three.js | `runtime/manifests/clockworkHarbor.ts`, `docs/regions/clockwork.md` |
| (Pirate's Leap) | Pirate's Leap | inside Treasure Cove (`treasure-rush-cove`) | **Implemented** as a Django-seeded platforming course inside the cove | Three.js (play API) | `lai/apps/regions/pirates_leap_seed.py`, `pirates_leap_course.json`, `docs/PIRATES_LEAP.md` |
| `cove-care-beach`, `lantern-tide-pools` | Creature Care Cove (second world) | `creature-care-cove` | **Card adventures only** (no explorable scene, Phaser or Three.js) | React | `worlds/packs/creatureCareCove.ts`, `adventures/content/creatureCareCoveAdventures.ts` |
| `three-sandbox`, test Explorer Cove | Dev sandbox / test fixture | n/a | Developer only, not a realm | Three.js | `ThreeSandboxWorldView.tsx`, `runtime/testing/testExplorerCove.ts` (not inventoried) |
| Robot Repair Reef, Mystery Marsh, Invention Volcano, Make-Believe Market, Music and Motion Lagoon | Future locations | home island | **Planned, vision only** (no doc beyond two lines each) | n/a | `docs/PRODUCT_VISION.md` "Future locations" |
| Ember Mountain, Lost Unicorn Kingdom, Dinosaur Expedition | Example adventures | home island | **Planned, design only** (Ember Mountain's story already gates the Sanctuary) | n/a | `LEARNING_ADVENTURE_ISLAND_EXPLORABLE_WORLD_ROADMAP.md` sections 12 to 14 |

Budget classes used for "recommended tris / texture" (from `docs/ASSET_PERFORMANCE_BUDGETS.md`): **RP** repeated prop ≤ 1,000 tris, ≤ 512² or palette, ≤ 150 KB; **SP** single prop/landmark ≤ 5,000 tris, ≤ 1024², ≤ 500 KB; **CO** collectible ≤ 500 tris, none or ≤ 256², ≤ 60 KB; **NPC** ≤ 10,000 tris, one ≤ 1024² atlas, ≤ 1.5 MB, ≤ 64 joints, idle/talk/react required; **TEX** tiling surface 1024² WebP (512² LOW), ≤ 300 KB/map; **SFX** ≤ 3 s, ≤ 100 KB; **AMB** ambience ≤ 60 s, ≤ 1 MB streamed; **MUS** ≤ 3 MB streamed.

Shared across every realm below and listed once here (not repeated per table):
- **Realm/Place card picture** (2D image, `features/realms/RealmPicture.tsx`): **missing** for every realm in this file; `RealmIllustration.tsx` draws an SVG fallback per theme (`realmThemes.ts`). Source: commission or a curated CC0 illustration; ≤ 1024 wide WebP; P3.
- **Player avatar**: out of scope here (`docs/PLAYER_AVATAR_ASSETS.md`).
- **Phaser views** (Welcome Harbor, PBB, Wonderwild, Fossil Ridge, Bolt's Workshop, legacy Dragon's Sanctuary): **no files at all**; every object is a `LocationScene.ts` vector shape from a `*Decor.ts` `shape` value. ADR-020: bug fixes only, so no Phaser asset should be sourced.

---

## B.1 Welcome Harbor (`welcome-harbor`) — IMPLEMENTED (Three.js, bundled manifest)

Layout: `three/runtime/manifests/welcomeHarbor.ts`, `three/welcomeHarborRegion.ts` (two enterable buildings: lookout tower, dockside shed), canal with a broken/mended bridge to Pirate Builder Bay, dock, sea, paths to Wonderwild and the Castle, a hidden tide pool. Every model is bundled; **nothing comes from the Django library**; no textures except the three Kenney imports; no audio.

| id | location / area | category | purpose | current implementation | prod / placeholder | animations | collision | textures | licence | recommended tris / tex | est. size (today → target) | reuse | priority | recommended source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `ground-tile` (`harbor-ground`, TILED_GROUND) | whole harbor | texture / kit-piece | grass ground | bundled generated, 2 tris flat colour | placeholder | none | walkable | none | project (generated) | TEX 1024² grass + 512² LOW | 1 KB → ≤ 300 KB | every outdoor realm | P2 | ambientCG / Poly Haven CC0 grass via the LAI-ENV material pipeline (`docs/ENVIRONMENT_ASSETS.md`) |
| `harbor-east-bank`, `harbor-water`, `harbor-canal`, `harbor-dock`, 2-4 `pathStrip` BOXes | bank, sea, canal, dock, paths | texture / primitive | sand, water, dock deck, path | primitive FLAT_PLANE / BOX, hex colour | placeholder | none (static water) | canal and sea are hand-authored wall colliders; dock walkable | none | n/a (code) | TEX sand, water (normal map), planks, dirt path 1024² | 0 → ≤ 300 KB each | PBB, Clockwork, Care Beach, Tide Pools | P2 | ambientCG / Poly Haven CC0 (sand, planks, gravel); water shader is engine work, not an asset |
| `wall`, `roof`, `door` (via `buildings[].wallAssetId/roofAssetId/doorAssetId`) | lookout tower, dockside shed | model (kit-piece) | enterable buildings | bundled generated (wall 2 tris, roof 8, door 2) | placeholder | none | walls from building `wallSides`; interior zones | none | project (generated) | RP ≤ 1,000; palette | 1-2 KB → ≤ 150 KB | Clockwork, Fossil Ridge | P2 | Kenney Fantasy Town Kit 2.0 (archive on disk, 1 file imported) or Kenney Pirate Kit (on disk, not imported) |
| `harbor-door` (prop, `door`) | keeper's door | model | interaction "the harbor keeper's door" | bundled generated `door` | placeholder | none (no Open clip) | none (prop) | none | project (generated) | SP ≤ 5,000 | 1 KB → ≤ 150 KB | all buildings | P2 | Kenney Fantasy Town Kit door |
| `bridge-plank`, `bridge-plank-repaired` (×2 clusters + fallen plank) | canal bridge | model | broken vs mended bridge world change | bundled generated, 12 tris each | placeholder | none (swap on world change) | walkable; gap is a requirement-gated collider | none | project (generated) | RP ≤ 1,000 | 2 KB → ≤ 60 KB | PBB (same ids), Pirate's Leap | P2 | Kenney Pirate Kit planks / Kenney Fantasy Town bridge pieces |
| `rock` (`harbor-rocks` cluster) | shore | model | scenery | bundled **Kenney Fantasy Town Kit `rock-small.glb`**, 128 tris, 1 texture | production (CC0) | none | footprint 0.15×0.2×0.31 (jumpable) | colormap (Kenney) | ASSET_LICENCES "Models - shipped to users" row `kenney-rock-small.glb` (CC0) | RP | 23 KB | all realms | done | — |
| `foliage-tree` / `foliage-tree-lod1` (`harbor-trees` LOD_PLACEMENTS, `palm-tree` prop) | harbor, palm prop | model | trees; the "palm tree" prop uses the same non-palm castle tree | bundled **Kenney Castle Kit `tree-large/small.glb`** 229/164 tris | production (CC0) but **wrong species for "A palm tree"** | none | footprint 0.22×0.22×2.6 | Kenney colormap | rows `kenney-tree-large/small.glb` (CC0) | RP | 28 + 22 KB | everywhere | P2 (palm) | Library already holds **`nature-palm-tree-*`** (Quaternius, CC0, owner-confirmed): use for the palm prop |
| `foliage-bush` (`harbor-bushes`) | harbor | model | scenery | bundled generated, 36 tris | placeholder | none | footprint (jumpable) | none | project (generated) | RP | 6 KB | Wonderwild, Fossil Ridge | P2 | Library `nature-bush-small/-medium/-large` (Quaternius Ultimate Stylized Nature, CC0, already imported) |
| `fence` (`harbor-fence` RUN) | harbor edge | model | boundary fence | bundled generated, 2 tris | placeholder | none | footprint 0.6×0.08×0.9 | none | project (generated) | RP | 1 KB → ≤ 60 KB | Fossil Ridge, Clockwork | P2 | Kenney Fantasy Town Kit fence / Kenney Pirate Kit |
| `signpost` (`dock-sign`) | dock | model | wooden sign | bundled generated, 44 tris | placeholder | none | footprint 0.08×0.08×1.2 | none | project (generated) | RP | 5 KB | every realm (7 uses) | P2 | Kenney Fantasy Town / Survival Kit sign |
| `npc-pip` (Pip) | dock | NPC | greeter, `TALK_TO` | bundled generated, 44 tris, Idle/Talk/Wave; the NPC Manager may resolve a published Django release instead (`npc-pip-pirate`) | placeholder (generated) / **blocked** (`npc-pip-pirate`) | Idle, Talk, Wave (no react clip) | derived NPC box | none | generated: project. `npc-pip-pirate.glb`: **unknown (ledger: "Not recorded")** = blocker | NPC ≤ 10,000, 1024² atlas, + react clip | 9 KB / unknown | PBB, Dragon's Sanctuary, Treasure Cove | P2 | Owner provenance for `npc-pip-pirate` (LAI-ENV-02a); else Quaternius Ultimate Modular Men / animated pirate (CC0) restyled |
| `companion-chatty` (`chatty`) | dock | NPC (companion) | Chatty the Parrot | bundled generated, 88 tris, Idle only | placeholder | Idle | none recorded (`companion-chatty` has no footprint) | none | project (generated) | NPC (perched, Idle + Talk) | 14 KB | Wonderwild (perched) | P2 | Commission (MODELS_NEEDED section 7: no CC0 rigged on-style parrot; Poly Pizza parrots are CC-BY 3.0 static) |
| `collectible-gem` (`harbor-collectible-gem`) | harbor | model (collectible) | shiny gem pickup | bundled generated, 24 tris, Idle | placeholder | Idle (baked; budget wants engine spin) | trigger | none | project (generated) | CO ≤ 500 | 5 KB | all realms | P2 | Library `tr2-nest-gem` (Quaternius Crystal, CC0, already imported) |
| `harbor-gull` (ambient SPLINE_LOOP) | sky | VFX / ambient creature | flying gull | primitive `CONE` (0xf4f1e8) | placeholder | spline path only | none | none | n/a | RP ≤ 500, one flap loop | 0 → ≤ 60 KB | PBB, Clockwork, Care Beach | P2 | Quaternius animal packs (CC0) / Poly Pizza CC0 seagull (verify licence per model) |
| tide pool (`harbor-tide-pool`, hidden interaction) | shore | model / VFX | secret discovery | **missing** (interaction zone only, no model in manifest) | missing | — | trigger | — | — | SP ≤ 2,000 | ≤ 150 KB | Lantern Tide Pools | P2 | Kenney Pirate Kit rocks + water decal; Quaternius Cute Fish (CC0, on disk, FBX conversion) |
| sky | whole harbor | texture | sky | `environment.backgroundColor` 0x8fc7e6 | placeholder | — | — | — | — | SKY 2048×1024 WebP | ≤ 600 KB | all outdoor realms | P2 | Poly Haven CC0 HDRI → toon-graded, via LAI-ENV SKY profile |
| ambience: harbor waves, gulls | harbor | sound | ambience | **missing** | missing | — | — | — | — | AMB | ≤ 1 MB | PBB, Clockwork, Care Beach | P2 | Library `ambient-treasure-rush-ocean` (CC0, already imported) reusable as is |
| SFX: bridge mended, door, gem pickup, Pip greeting | harbor | sound | feedback | **missing** | missing | — | — | — | — | SFX | ≤ 100 KB each | all | P2 | Library `sfx-world-bridge-open`, `sfx-reward-collect`, `sfx-collect-doubloon` (CC0, imported); door: Kenney RPG Audio (on disk, not imported) |
| music: harbor theme | harbor | music | hub theme | **missing** | missing | — | — | — | — | MUS | ≤ 3 MB | — | P2 | Kenney Music Jingles (on disk) for stingers; a hub loop has no CC0 pick recorded: commission or OpenGameArt CC0 |

Totals today: 13 distinct model ids, about 700 triangles of generated geometry plus 521 Kenney triangles; under 150 KB of models. Every non-Kenney item is a placeholder.

---

## B.2 Pirate Builder Bay, current version (`pirate-builder-bay`) — IMPLEMENTED (Three.js bundled manifest + Phaser for Sprouts)

Layout: `three/runtime/manifests/pirateBuilderBay.ts` (405 lines), `three/pirateBuilderBayRegion.ts`; extension `tideTrial` ("Beat the Tide": tide board, raisable deck, rising water and a bridge collider, all inline `BoxGeometry`/`PlaneGeometry` meshes in `extensions/tideTrial/tideTrialScene.ts`). No Django seed for the bay's layout (only `Location` lookup in `treasure_rush_seed.py`). No library assets, no textures except Kenney, no audio.

**Redesign (LAI-2202):** design only; its asset list is `REALM_REDESIGN_ASSET_INVENTORY.md` section 5 (bay kit reused; new `pbb-cargo-hold`, `pbb-gangplank`, `pbb-crane`, `pbb-map-table` from Kenney Pirate Kit or shared pieces; `tr2-doubloon`, `tr2-checkpoint-flag`, `tr2-pattern-pad` reused; 3 new SFX; `npc-pip-pirate` licence blocker). Not repeated here. Everything below is the bay **as shipped**, and most of it carries into the redesign.

| id | location / area | category | purpose | current implementation | prod / placeholder | animations | collision | textures | licence | recommended tris / tex | est. size (today → target) | reuse | priority | recommended source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `bay-dock-ground`, `bay-cove-ground`, `bay-sea`, `bay-channel`, quay walls, path strips | dock, cove, channel, sea | texture / primitive | sand, water, quay | primitive FLAT_PLANE / BOX, hex colour | placeholder | none | channel and quay hand-authored; water and bridge gap are solid walls (redesign doc section 1) | none | n/a (code) | TEX sand, planks, stone quay, water 1024² | 0 → ≤ 300 KB/map | Welcome Harbor, Clockwork, Care Beach | P2 | ambientCG / Poly Haven CC0 |
| `path` (`bay-paths`) | dock to cove | texture / kit-piece | path tiles | bundled generated, 2 tris | placeholder | none | walkable | none | project (generated) | TEX dirt/gravel | 1 KB | all realms | P2 | ambientCG CC0 gravel/dirt |
| `bridge-plank` / `bridge-plank-repaired` (deck, stubs, fallen plank, `bay-jetty`) | channel bridge, jetty | model | broken/mended bridge (world change), jetty | bundled generated, 12 tris | placeholder | none | walkable (no footprint); jetty planks | none | project (generated) | RP ≤ 1,000 | 2 KB → ≤ 60 KB | Welcome Harbor, Pirate's Leap | P2 | **Kenney Pirate Kit** (zip on disk, not imported) planks / dock pieces |
| `mooring-post` (`bay-mooring-posts`) | jetty | model | dock posts | bundled generated, 32 tris | placeholder | none | footprint 0.2×0.2×1.6 (solid) | none | project (generated) | RP | 3 KB | Clockwork, Welcome Harbor | P2 | Kenney Pirate Kit |
| `crate` (`bay-crates`, `dock-crates-low` 0.8 m jumpable) | dock | model | cargo; the bay's one jumpable collider | bundled generated, 12 tris | placeholder | none | footprint 0.4×0.4×0.8 | none | project (generated) | RP | 2 KB → ≤ 60 KB | Fossil Ridge, Clockwork, Bolt's | P2 | Kenney Pirate Kit crate; or library `prop-wood-pile` family |
| `barrel` (`bay-barrels`) | dock | model | cargo | bundled generated, 40 tris | placeholder | none | footprint 0.32×0.34×0.9 | none | project (generated) | RP | 3 KB | everywhere | P2 | Library **`prop-wooden-barrel`** (Quaternius, CC0, already imported) |
| `shipwreck` (`bay-shipwreck`) | cove | model | landmark | bundled generated, 68 tris | placeholder | none | no footprint; hand-authored | none | project (generated) | SP ≤ 5,000, ≤ 1024² | 9 KB → ≤ 500 KB | Treasure Cove, Care Beach | P2 | Kenney Pirate Kit ship hull (wreck variant) / Kenney Watercraft Pack (on disk) |
| `signpost` (`bay-signpost`) | dock | model | sign | bundled generated, 44 tris | placeholder | none | footprint | none | project (generated) | RP | 5 KB | all | P2 | Kenney Pirate Kit / Fantasy Town sign |
| `rock` (`bay-rocks`, `bay-shore-boulders`) | shore | model | rocks, boulders | bundled Kenney Fantasy Town `rock-small.glb` | production (CC0) | none | footprint | Kenney colormap | `kenney-rock-small.glb` row (CC0) | RP | 23 KB | all | done | — |
| `foliage-tree` (`bay-trees`) | cove | model | trees (a bay wants palms) | bundled Kenney Castle Kit tree | production (CC0), wrong species | none | footprint | Kenney colormap | `kenney-tree-large.glb` row | RP | 28 KB | — | P2 | Library `nature-palm-tree-*` (CC0, imported) |
| `npc-pip` ("Pirate Pip") | dock | NPC | quest giver | bundled generated 44 tris, Idle/Talk/Wave; NPC Manager may serve `npc-pip-pirate` | placeholder / **blocked** | Idle, Talk, Wave | derived NPC box | none | generated: project; `npc-pip-pirate`: **unknown** (ledger "Not recorded") | NPC ≤ 10,000 | 9 KB | Welcome Harbor, Sanctuary, Cove | P2 | Owner provenance for `npc-pip-pirate`; else Quaternius CC0 character restyle |
| `rope-coil` (`bay-rope-coil`) | dock | model | interaction "A coil of rope" | bundled generated, 256 tris | placeholder | none | none (walkable by design) | none | project (generated) | RP | 8 KB | Clockwork | P2 | Kenney Pirate Kit / Survival Kit rope |
| `toolbox` (`bay-toolbox`) | dock | model | interaction "Pirate Pip's toolbox" | bundled generated, 12 tris | placeholder | none | footprint 0.25×0.15×0.3 | none | project (generated) | RP | 2 KB | Fossil Ridge, Bolt's | P2 | Kenney Survival Kit / Quaternius Fantasy Props MegaKit (on disk) |
| `treasure-chest` (hidden chest) | cove | model | hidden treasure | bundled generated, 24 tris, `Open` clip | placeholder | Open | footprint 0.3×0.2×0.42 | none | project (generated) | SP ≤ 2,000, Open clip | 4 KB → ≤ 150 KB | Treasure Cove, Fossil Ridge | P2 | Kenney Pirate Kit chest (animate lid in engine) / Quaternius Fantasy Props MegaKit chest |
| tide board, raisable deck, rising water, bridge collider (`tide-trial` extension) | channel | model / VFX | "Beat the Tide" | inline `BoxGeometry` ×2 + `PlaneGeometry`, `MeshStandardMaterial` | placeholder | engine-driven (deck height, water level) | extension-owned | none | n/a (code) | SP ≤ 2,000; water TEX | 0 → ≤ 300 KB | redesign `pbb-*` jobs | P2 | Kenney Pirate Kit dock + a tide-marker post; water normal map from Poly Haven / ambientCG |
| ambient creature | bay | VFX | (ambient block present, no creature) | none | missing | — | — | — | — | — | — | Welcome Harbor gull | P2 | as Welcome Harbor gull |
| sky | bay | texture | sky | backgroundColor 0x9fd4ec | placeholder | — | — | — | — | SKY | ≤ 600 KB | all | P2 | Poly Haven CC0 HDRI |
| ambience: sea, gulls, creaking dock | bay | sound | ambience | **missing** | missing | — | — | — | — | AMB | ≤ 1 MB | Welcome Harbor | P2 | Library `ambient-treasure-rush-ocean` (CC0, imported) |
| SFX: plank place, bridge mended, chest open, splash, tide rising | bay | sound | feedback | **missing** | missing | — | — | — | — | SFX | ≤ 100 KB | all | P2 | Library `sfx-world-bridge-open`, `sfx-chest-open`, `sfx-water-splash`, `sfx-learning-correct/-retry` (CC0, imported); redesign adds `sfx.crate.pickup/drop`, `sfx.hold.correct` (Freesound CC0) |
| music | bay | music | sea-shanty loop | **missing** | missing | — | — | — | — | MUS | ≤ 3 MB | Treasure Cove | P2 | Kenney Music Jingles (on disk) for stingers; loop: commission or CC0 (OpenGameArt) |

Totals today: 14 distinct model ids (12 generated, 2 Kenney), under 120 KB of models. The redesign reuses every one of them (redesign inventory section 5, first row).

---

## B.3 Wonderwild Forest (`wonderwild-forest`) — IMPLEMENTED (Three.js bundled manifest; Sprouts Phaser). Hive interior: STUB

Layout: `three/runtime/manifests/wonderwildForest.ts` (475 lines), `three/wonderwildForestRegion.ts` (Wonder Wall clearing, hive clearing, pond, fern bank, night clearing, cave). All models were authored for this forest in WF-1 (`docs/WONDERWILD_FOREST_3D_ROADMAP.md`, Appendix A: 3 recolours, 9 kit pieces, 10 props, 3 state pairs, 1 character), all **generated**, untextured. No library assets, no audio.

Design constraint (roadmap "Third-party asset kits"): `comb-cell`, the four wonder stones, `npc-buzz` and the state-variant pairs **stay generated** (the carvings are the answer; a state pair needs identical vertices). Scenery (trees, ferns, mushrooms, logs, reeds, lily pads) is the island's strongest case for CC0 import, revisit "after WF-6".

| id | location / area | category | purpose | current implementation | prod / placeholder | animations | collision | textures | licence | recommended tris / tex | est. size (today → target) | reuse | priority | recommended source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `ground-tile-moss` (`forest-floor`) | whole forest | texture / kit-piece | moss floor | bundled generated, 2 tris | placeholder | none | walkable | none | project (generated) | TEX 1024² forest floor | 1 KB → ≤ 300 KB | Fossil Ridge, Sanctuary | P3 | ambientCG / Poly Haven CC0 forest-floor / moss |
| `path-forest` (TILED_GROUND per path rect) | paths | texture | dirt paths | bundled generated, 2 tris | placeholder | none | walkable | none | project (generated) | TEX | 1 KB | all | P3 | ambientCG CC0 |
| `pond-surface` | pond | texture / primitive | water | primitive FLAT_PLANE | placeholder | none | hand-authored | none | n/a | TEX water | 0 | Tide Pools | P3 | Poly Haven CC0 water normal |
| `foliage-tree` (`tree-line` SCATTER, `hive-trunk`) | edges, hive | model | trees | bundled Kenney Castle Kit tree (229/164 tris) | production (CC0) | none | footprint | Kenney colormap | `kenney-tree-large/small.glb` rows | RP | 28 + 22 KB | all | done (variety: P3) | Quaternius Ultimate Stylized Nature (library already holds the bush/flower/grass subset) for 3-4 species |
| `foliage-bush` (`undergrowth-bushes`) | undergrowth | model | bushes | bundled generated, 36 tris | placeholder | none | footprint | none | project (generated) | RP | 6 KB | Harbor, Fossil | P3 | Library `nature-bush-*` (CC0, imported) |
| `fern` (`undergrowth-ferns`, `fern-bank-ferns`) | undergrowth, fern bank | model | ferns | bundled generated, 10 tris | placeholder | none | walkable | none | project (generated) | RP | 2 KB | Sanctuary, Fossil | P3 | Quaternius fern (Poly Pizza CC0, `jqcanvH7D6`, evaluated and not imported, ASSET_LICENCES line 217) |
| `reed` (`pond-reeds`) | pond | model | reeds | bundled generated, 20 tris | placeholder | none | walkable | none | project (generated) | RP | 2 KB | Tide Pools, Creek | P3 | Library `nature-grass-tall` (CC0) or Quaternius Ultimate Nature |
| `lily-pad` (`pond-lily-pads`) | pond | model | lily pads | bundled generated, 36 tris | placeholder | none | none | none | project (generated) | RP | 3 KB | — | P3 | Library `tr2-spring-lily` (Quaternius, CC0, imported) |
| `mushroom-cluster` (`mushrooms`) | forest floor | model | mushrooms | bundled generated, 32 tris | placeholder | none | none | none | project (generated) | RP | 3 KB | Sanctuary | P3 | Quaternius Ultimate Nature / Stylized Nature MegaKit (CC0) |
| `log-fallen` (`fallen-logs`) | forest floor | model | logs (jumpable) | bundled generated, 28 tris | placeholder | none | footprint 0.23×1.1×0.45, cut along length | none | project (generated) | RP | 3 KB | Pirate's Leap | P3 | Library `nature-wood-log`, `nature-wood-log-moss` (Quaternius, CC0, imported) |
| `standing-stone` (`night-stone-ring`, `chatty-perch-stone`, night-clearing prop) | night clearing | model | stone ring, Chatty's perch | bundled generated, 12 tris | placeholder | none | footprint 0.25×0.2×1.4 (solid) | none | project (generated) | RP | 2 KB | Sanctuary (rune stones) | P3 | Kenney Nature Kit / Quaternius rocks (CC0) |
| `wonder-stone-bee/-bee-lit/-chrysalis/-seed/-sun` | Wonder Wall | model (gameplay) | the choice stones; bee has a lit state | bundled generated, 42-204 tris | placeholder **by design kept generated** (carving is the answer) | lit swap (state pair) | footprint 0.45×~0.2×1.5 | none | project (generated) | SP ≤ 2,000; optional 512² stone texture with carving | 6-11 KB each | — | P3 | Keep generated; add a stone material (ambientCG CC0 rock) via LAI-ENV material, not a new mesh |
| `flower-patch-bare` / `flower-patch-bloomed` | hive clearing | model (state pair) | the forest's world change (bloom) | bundled generated, 2 / 74 tris | placeholder, kept generated (state pair) | swap | walkable | none | project (generated) | RP | 1 / 14 KB | — | P3 | Keep generated; library `nature-flower-tropical-*` could dress the bloomed state |
| `cave-mouth` / `cave-mouth-lit` | cave | model (state pair) | glowworm cave entrance | bundled generated, 14 tris | placeholder | swap | walkable (no footprint) | none | project (generated) | SP ≤ 2,000 | 3 KB | Sanctuary (cave entrance) | P3 | Keep pair generated or Quaternius rock arch (CC0) with emissive variant |
| `beehive` (`wonderwild-beehive-peek`) | hive clearing | model | the hive (peek interaction) | bundled generated, 148 tris | placeholder | none | footprint 0.52×0.56×0.94, raised | none | project (generated) | SP ≤ 2,000 | 14 KB | — | P3 | Keep generated or Quaternius Fantasy Props MegaKit (on disk) |
| `leaf-pile` | forest floor | model | interaction "A pile of leaves" | bundled generated, 42 tris | placeholder | none | none | none | project (generated) | RP | 7 KB | Fossil Ridge | P3 | Quaternius Ultimate Nature (CC0) |
| `glow-moss` | under ferns | model / VFX | interaction "A green light under the ferns" | bundled generated, 16 tris | placeholder | none (no glow anim) | none | none | project (generated) | RP + emissive | 2 KB | Sanctuary crystals | P3 | Keep generated; emissive material; optional particle sprite ≤ 256² |
| `frog` (`wonderwild-pond-frog`) | pond | model (creature) | "A quiet pond" | bundled generated, 80 tris, no clips | placeholder | **none** (a hop clip would help) | none | none | project (generated) | NPC-lite ≤ 2,000, Idle + Hop | 8 KB → ≤ 300 KB | Care Beach creatures | P3 | Quaternius animated animal packs (CC0, glTF) / Poly Pizza CC0 frog |
| `butterfly` (`wonderwild-butterfly`) | clearing | model (creature) | "A visiting butterfly" | bundled generated, 24 tris, no clips | placeholder | none (engine bob only) | none | none | project (generated) | CO ≤ 500, flap loop | 5 KB | Sanctuary, Care Beach | P3 | Quaternius (CC0) / keep generated with engine wing-flap |
| `companion-chatty` (`chatty-perched`) | perch stone | NPC (companion) | Chatty perched | bundled generated, 88 tris, Idle | placeholder | Idle | none | none | project (generated) | NPC | 14 KB | Harbor | P2 (shared with Harbor) | Commission (MODELS_NEEDED section 6/7 recommends possibly not doing a generic macaw) |
| `signpost` (`harbor-signpost`) | exit to harbor | model | sign | bundled generated | placeholder | none | footprint | none | project (generated) | RP | 5 KB | all | P3 | as Harbor |
| sky / fog | forest | texture | sky, canopy light | backgroundColor only | placeholder | — | — | — | — | SKY | ≤ 600 KB | Sanctuary, Fossil | P3 | Poly Haven CC0 HDRI |
| ambience: birds, leaves, pond, night insects | forest | sound | ambience | **missing** | missing | — | — | — | — | AMB | ≤ 1 MB | Sanctuary, Fossil Ridge | P3 | Library `ambient-treasure-rush-jungle` (CC0, imported) is close; Freesound CC0 temperate forest |
| SFX: stone light-up, bloom, frog croak, leaves rustle, bees buzz | forest | sound | feedback | **missing** | missing | — | — | — | — | SFX | ≤ 100 KB | — | P3 | Library `sfx-learning-correct`, `sfx-treasure-reveal` (CC0); Freesound CC0 for creature sounds; Kenney RPG Audio (on disk) |
| music | forest | music | calm forest loop | **missing** | missing | — | — | — | — | MUS | ≤ 3 MB | — | P3 | commission / CC0 |

### B.3a Wonderwild Hive interior — STUB (designed, generated kit ready, not wired)

`three/wonderwildHiveRegion.ts` exists but nothing imports it; WF-4 (the shrink) is not shipped. The WF-1 kit pieces are **already generated and in `ASSET_MANIFEST` but unused**: `ground-tile-comb` (2 tris), `comb-cell` (48), `comb-cell-capped` (24), `glowworm-ceiling` (74), `hive-mouth` (50, referenced by the stub), `npc-buzz` (130 tris, Idle/Talk/Celebrate; the three sister bees are clones), plus `forest-tree`, `forest-bush`, `flower-cluster` (generated, unreferenced). All project (generated), placeholder, kept generated by design. Missing: hive ambience (buzz drone) and waggle-dance SFX (Freesound CC0), P3. `npc-buzz` needs a react clip to meet the NPC standard (idle, talk, react).

---

## B.4 The Dragon's Sanctuary (`dragons-sanctuary`) — IMPLEMENTED (Three.js bundled manifest; Phaser route redirects to 3D)

Layout: `three/runtime/manifests/dragonsSanctuary.ts` (469 lines), `three/dragonsSanctuaryRegion.ts` (zones: gate, valley, roost, Keeper Lodge, forge, crystal cavern, hatchery, sky-cliff view). Unlock: the Ember Mountain story. The bespoke art is the **`sanctuary-art` extension** (`extensions/sanctuaryArt/sanctuaryArtScene.ts`), which its own header calls "placeholder art ... all of it `three` primitives" (5 Box, 2 Cone, 1 Cylinder, 1 Icosahedron, 2 Sphere, 2 Torus geometries) because the roadmap's "Initial Asset List" (`docs/regions/dragons-sanctuary-roadmap.md` line 927) does not exist. Only 4 manifest asset ids are used: `ground-tile`, `wall-stone`, `roof`, `rock`, plus **`npc-pip` standing in for Ember**. Design priority: P3 (no design doc raises it). `docs/MODELS_NEEDED.md` section 5 estimates ~13 models + a rigged dragon.

| id | location / area | category | purpose | current implementation | prod / placeholder | animations | collision | textures | licence | recommended tris / tex | est. size (today → target) | reuse | priority | recommended source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `ground-tile` (`valley-floor`) | valley | texture | ground | bundled generated, 2 tris | placeholder | none | walkable | none | project (generated) | TEX 1024² rocky grass / ash | 1 KB → ≤ 300 KB | Firepeak | P3 | ambientCG / Poly Haven CC0 |
| cliff wall faces (`${wall.id}:face` BOX, 0x4a4048) | boundary | model / texture | cliffs | primitive BOX | placeholder | none | boundary walls | none | n/a | SP ≤ 5,000 modular cliff, 1024² | 0 → ≤ 500 KB | Firepeak, Fossil Ridge | P3 | Quaternius Ultimate Nature / Stylized Nature MegaKit cliffs (CC0); library `tr2-ravine-rock` (Quaternius Wall Modular, CC0, imported) |
| `rock` (`sanctuary-rocks`), boulders (`boulder-*` colliders) | valley | model | rocks, boulders | bundled Kenney rock + hand colliders | production (CC0) | none | footprint + authored boxes | Kenney colormap | `kenney-rock-small.glb` row | RP | 23 KB | all | done | — |
| `wall-stone`, `roof` (Keeper Lodge, forge buildings) | lodge, forge | model | buildings | bundled generated, 2 / 8 tris | placeholder | none | building walls | none | project (generated) | RP | 1-2 KB → ≤ 150 KB | Clockwork | P3 | KayKit Dungeon Remastered (CC0, archive on disk; 2 floor tiles imported) / Kenney Castle Kit (zip on disk) |
| roost stones (`roost-stone-*` ×5) | roost | model | Ember's roost ring | collider only + sanctuary-art primitives | placeholder | none | authored 1.2 m boxes | none | n/a | RP | 0 → ≤ 150 KB | — | P3 | Quaternius rocks (CC0) or reuse `standing-stone` |
| sanctuary gate, crystal cavern gate, hatchery gate (×2 sealed with light seams) | gate, cavern, hatchery | model (gameplay) | sealed gates | sanctuary-art primitives | placeholder | engine open (requirements) | authored `collider:${gate.id}` | none | n/a | SP ≤ 5,000, 1024² | 0 → ≤ 500 KB | Firepeak | P3 | KayKit Dungeon (CC0) gate/doors; Kenney Castle Kit gate |
| forge hearth + fire bowl + firelight (`dragons-sanctuary:prop:forge-hearth`) | forge | model / VFX | lights when world state says so | sanctuary-art primitives + a point light | placeholder | lit state | prop | none | n/a | SP ≤ 3,000; fire particle ≤ 256² | 0 → ≤ 200 KB | Firepeak | P3 | Library `campfire` (Kenney Survival Kit, CC0, imported); flame particle: Kenney Particle Pack (CC0, not on disk) |
| fire runes ×3 (stone, ember, sky) + rune sockets ×3 | valley, forge | model (gameplay) | find and seat runes | sanctuary-art primitives | placeholder | glow on seat | prop | none | n/a | CO ≤ 500 + emissive | 0 → ≤ 60 KB | — | P3 | Keep generated (symbol is gameplay); or Quaternius Fantasy Props MegaKit runestone (on disk) |
| dragon scales ×3 (collectibles) | valley | model (collectible) | collect | sanctuary-art primitives | placeholder | engine bob | trigger | none | n/a | CO ≤ 500 | 0 → ≤ 60 KB | — | P3 | Generated (a scale is a simple shape) |
| `dragons-sanctuary-egg` | hatchery | model | the egg (interaction) | sanctuary-art primitive (Sphere) | placeholder | wobble/hatch clip wanted | prop | none | n/a | SP ≤ 2,000 | 0 → ≤ 150 KB | — | P3 | Generated or Quaternius (CC0) |
| crystals (crystal cavern) | cavern | model | crystals | primitive / **missing** | placeholder | none | — | none | n/a | RP ≤ 1,000 | ≤ 60 KB | Firepeak | P3 | Library `tr2-nest-gem` (Quaternius Crystal, CC0, imported) |
| cave entrance, temple ruins, bridges, vegetation (roadmap list) | various | model | dressing | **missing** | missing | — | — | — | — | SP / RP | ≤ 2 MB total | Wonderwild, Firepeak | P3 | KayKit Dungeon (`wall_broken`, `rubble_*`, `stairs_*`, CC0, on disk); Quaternius Ultimate Nature (CC0); library nature set |
| sky cliffs past the north wall | north | model | backdrop | sanctuary-art primitives | placeholder | none | none | none | n/a | backdrop ≤ 1024 wide | ≤ 150 KB | Firepeak | P3 | Sky/backdrop image via LAI-ENV (Poly Haven CC0 HDRI) |
| **Ember** (`npc-pip` asset under Ember's NPC spot) | roost | NPC (rigged dragon) | the sanctuary's main character | **bundled `npc-pip` (44-tri Pip) stands in**; sanctuary-art adds a primitive silhouette | placeholder / identity missing | design needs 13 clips (idle, breathing, look-at, walk, turn, sit, sleep, roar, happy, thinking, takeoff, landing, flight); has Idle/Talk/Wave of Pip | derived NPC box | none | stand-in: project; real Ember: — | NPC ≤ 10,000, ≤ 1024² atlas, ≤ 64 joints; **13 clips exceeds the 8-clip budget**: owner decision | 9 KB → ≤ 1.5 MB | future dragons (shared rig) | P3 (MODELS_NEEDED calls it "the single most expensive item") | **Commission** (no CC0 dragon in style); cheaper route: restyle Quaternius Ultimate Monsters (CC0; local zip is **truncated**, re-download) |
| `ambient-dragon` (SPLINE_LOOP) | sky | VFX / ambient creature | a distant dragon flying | primitive CONE (0x6d5f7a) | placeholder | spline only | none | none | n/a | RP ≤ 1,000 + flap | ≤ 100 KB | — | P3 | LOD of Ember once it exists |
| Keeper spirit / NPC (optional) | lodge | NPC | optional | **missing** | missing | — | — | — | — | NPC | ≤ 1.5 MB | — | P3 | Quaternius Ultimate Modular Men (CC0, 9 unimported characters) |
| ambience: wind, distant rumble, forge crackle | sanctuary | sound | ambience | **missing** | missing | — | — | — | — | AMB | ≤ 1 MB | Firepeak | P3 | Library `ambient-treasure-rush-wind`, `-cave` (CC0, imported); Freesound CC0 fire |
| SFX: rune seat, gate open, egg wobble, dragon calls | sanctuary | sound | feedback | **missing** | missing | — | — | — | — | SFX | ≤ 100 KB | — | P3 | Library `sfx-key-discover`, `sfx-world-bridge-open`, `sfx-treasure-reveal` (CC0); dragon voice: Freesound CC0, child-safe (no scary roar) |
| music | sanctuary | music | theme | **missing** | missing | — | — | — | — | MUS | ≤ 3 MB | — | P3 | commission / CC0 |

---

## B.5 Fossil Ridge Camp (`fossil-ridge-camp`) — IMPLEMENTED as a 3D PREVIEW (LAI-2206) beside the Phaser camp; Sprouts Phaser only

Layout: `three/runtime/manifests/fossilRidgeCamp.ts` (262 lines), `three/fossilRidgeCampRegion.ts` (camp floor, trail, tent, two dig pits, ridge faces N/E/S, 4 boulders, assembled skeleton, dig tools, exit to the harbor). No NPCs, no buildings, no extensions. Only 3 manifest asset ids: `rock`, `signpost` (also used as the skeleton display's interactable root), `toolbox`. The **dinosaur skeleton is 9 coloured boxes** (`skeleton:plinth/body/leg-*/neck/head/tail`). `docs/MODELS_NEEDED.md` section 6 lists: sauropod skeleton, dig pit, tents, tools, crates, bone fragments. Planned adventure: "Dinosaur Expedition" (`LEARNING_ADVENTURE_ISLAND_EXPLORABLE_WORLD_ROADMAP.md` section 14).

| id | location / area | category | purpose | current implementation | prod / placeholder | animations | collision | textures | licence | recommended tris / tex | est. size (today → target) | reuse | priority | recommended source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `camp-floor`, `camp-trail`, pit floors (`pit-west`, `pit-east` `:floor`) | camp | texture / primitive | sand, trail, dig-pit floor | primitive FLAT_PLANE (SAND, TRAIL, PIT_FLOOR colours) | placeholder | none | walkable; pits hand-authored | none | n/a | TEX 1024² sand, dirt, excavated soil | 0 → ≤ 300 KB/map | Care Beach, Sanctuary | P3 | ambientCG / Poly Haven CC0 |
| ridge faces (`ridge-north/east/south:face` BOX, ROCK colour) | boundary | model / texture | sandstone ridges | primitive BOX | placeholder | none | boundary walls | none | n/a | SP ≤ 5,000 modular cliff + 1024² sandstone | 0 → ≤ 500 KB | Sanctuary, Firepeak | P3 | Quaternius Stylized Nature MegaKit cliffs (CC0); library `tr2-ravine-rock` (CC0, imported) |
| `rock` (`ridge-boulders`) | ridge foot | model | boulders | bundled Kenney rock | production (CC0) | none | authored 0.9 m boxes + footprint | Kenney colormap | `kenney-rock-small.glb` row | RP | 23 KB | all | done | — |
| `camp-tent` | camp | model | expedition tent | primitive BOX | placeholder | none | authored | none | n/a | SP ≤ 3,000, 512² canvas | 0 → ≤ 200 KB | Care Beach, Clockwork market | P3 | Kenney Survival Kit tent (CC0, not on disk) / Quaternius Fantasy Props MegaKit (on disk) |
| skeleton (`skeleton:*`, 9 boxes) + `SKELETON_DISPLAY` interaction on a `signpost` root | camp centre | model (landmark) | "The assembled skeleton" | primitive BOX ×9 (BONE colour) + generated signpost | placeholder | none (a "bones click into place" sequence would want per-bone pieces) | authored plinth | none | n/a | SP ≤ 5,000, 1024² bone atlas | 0 → ≤ 500 KB | Dinosaur Expedition | P3 | **Commission** (MODELS_NEEDED: no CC0 sauropod skeleton; marketplaces CC-BY or paid). Check Poly Pizza CC0 per-model; `$` paid < $5 options must be flagged to the owner |
| bone fragments (dig finds) | pits | model (collectible) | dig finds | **missing** (only zones) | missing | engine bob | trigger | none | — | CO ≤ 500 | ≤ 60 KB | Dinosaur Expedition | P3 | Generated, or parts of the commissioned skeleton |
| `toolbox` (`DIG_TOOLS`, "A set of dig tools") | camp | model | dig tools interaction | bundled generated toolbox (12 tris) | placeholder, wrong object (a toolbox, not brushes/trowel/pick) | none | footprint | none | project (generated) | RP ≤ 1,000 | 2 KB → ≤ 100 KB | Bolt's Workshop | P3 | Kenney Survival Kit tools (CC0, not on disk) / Quaternius Fantasy Props MegaKit (on disk) |
| crates, sieve, wheelbarrow (design list) | camp | model | dressing | **missing** | missing | — | — | — | — | RP | ≤ 150 KB each | PBB `crate` | P3 | reuse `crate`; Kenney Survival Kit / Fantasy Props MegaKit |
| `signpost` (`harbor-signpost`) | trail end | model | way back to the harbor | bundled generated | placeholder | none | footprint | none | project (generated) | RP | 5 KB | all | P3 | as Harbor |
| NPC (paleontologist guide) | camp | NPC | none today (`npcs: []`) | **missing** | missing | — | — | — | — | NPC ≤ 10,000 | ≤ 1.5 MB | — | P3 | Quaternius Ultimate Modular Men (CC0, 9 unimported characters, zip on disk) |
| sky | camp | texture | warm afternoon | backgroundColor 0xf0d9a8 | placeholder | — | — | — | — | SKY | ≤ 600 KB | — | P3 | Poly Haven CC0 HDRI |
| ambience: dry wind, insects, distant birds | camp | sound | ambience | **missing** | missing | — | — | — | — | AMB | ≤ 1 MB | Sanctuary | P3 | Library `ambient-treasure-rush-wind` (CC0, imported) |
| SFX: brush/dig, bone found, bone placed | camp | sound | feedback | **missing** | missing | — | — | — | — | SFX | ≤ 100 KB | — | P3 | Kenney Impact Sounds (on disk); library `sfx-treasure-reveal`, `sfx-reward-collect` |
| music | camp | music | theme | **missing** | missing | — | — | — | — | MUS | ≤ 3 MB | — | P3 | commission / CC0 |

---

## B.6 Bolt's Workshop (`bolts-workshop`) — PHASER-ONLY LEGACY

A secret spot, unlocked by `ROBOT_RESCUE_COMPLETE`. `BoltsWorkshopWorldView.tsx` imports Phaser; `scenes/BoltsWorkshopScene.ts` + `boltsWorkshopTilemap.ts` + `boltsWorkshopDecor.ts`. There is **no Three.js manifest, region or location** for it, and ADR-020 forbids adding features to Phaser worlds. Its two decor items are `LocationScene` vector shapes (`shape: 'ROBOT'` for Bolt, `shape: 'TOOLBOX'`), so **no files exist and none should be sourced for the Phaser version**.

Expected assets for a future Three.js conversion (`docs/MODELS_NEEDED.md` section 6; not designed in more detail anywhere): Bolt the robot (rigged; named character, **commission**, no CC0 match recorded; Quaternius robot packs worth checking), workbench, tools, spare parts, shelving (KayKit Dungeon Remastered + KayKit Furniture Bits, CC0; Quaternius Fantasy Props MegaKit, on disk), workshop floor/wall textures (ambientCG CC0 metal, wood), SFX (Kenney Impact Sounds and Interface Sounds, on disk), ambience (hum, ticking). Reuse: Clockwork Harbor's machinery kit would cover most props. Priority P3 (conversion not scheduled).

---

## B.7 Clockwork Harbor (`clockwork-harbor`) — IMPLEMENTED, EARLY (Three.js bundled manifest; MVP environment + chapter one)

Layout: `three/runtime/manifests/clockworkHarbor.ts` (396 lines), `three/clockworkHarborRegion.ts` (harbor ground, water, dock deck, market stalls, clock tower, lighthouse building, harbor gate, Golden Gear collectibles, lighthouse mechanism). Extensions: `clockwork-machinery` (lighthouse mechanism, lamp, clock face with backward-running hand, a brass gear in each Golden Gear: 1 Box, 3 Cylinder, 2 Torus geometries; header: "placeholder art drawn from code primitives") and `adaptive-adventure-entrance`. Asset ids: `ground-tile`, `wall-stone`, `roof`, `door`, `rock` + **two production Quaternius NPCs**. Design: `docs/regions/clockwork.md` section 27 (3D assets: 10 environment, 10 mechanical, 6 characters, 6 creatures) and section 28 (11 audio cues). `docs/MODELS_NEEDED.md` section 4 estimates ~32 models and says "the town is buyable, the machinery mostly is not, and the seven named characters are not at all". Priority P3.

| id | location / area | category | purpose | current implementation | prod / placeholder | animations | collision | textures | licence | recommended tris / tex | est. size (today → target) | reuse | priority | recommended source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `ground-tile` (`harbor-ground`) | town | texture | ground (cobbles wanted) | bundled generated | placeholder | none | walkable | none | project (generated) | TEX 1024² cobblestone | 1 KB → ≤ 300 KB | Welcome Harbor | P3 | ambientCG / Poly Haven CC0 cobblestone |
| water surfaces (`${water.id}:surface`), `dock-deck` | harbor | texture / primitive | sea, dock | primitive FLAT_PLANE / BOX | placeholder | none | authored | none | n/a | TEX water, planks | 0 → ≤ 300 KB | Harbor, PBB | P3 | Poly Haven / ambientCG CC0 |
| `wall-stone` (`market-stalls` cluster) | market | model | market stalls drawn as stone walls | bundled generated wall-stone (2 tris) | placeholder, wrong object | none | `collider:${stall.id}` authored | none | project (generated) | SP ≤ 3,000 per stall, 512² | 1 KB → ≤ 200 KB | Make-Believe Market, Care Beach | P3 | Kenney Fantasy Town Kit 2.0 stalls (zip on disk; 1 file imported) |
| lighthouse (building: `wall-stone`, `roof`, `door`) | point | model (landmark) | Chapter One "The Dark Lighthouse" | bundled generated building | placeholder | lamp lit/dark via extension | building walls | none | project (generated) | SP ≤ 5,000, 1024² | ≤ 500 KB | Care Beach / Tide Pools | P3 | **No CC0 match found** (MODELS_NEEDED); Kenney Pirate Kit has a tower candidate (on disk, unverified); commission otherwise |
| clock tower (`collider:${CLOCK_TOWER.id}`) + clock face and hand | square | model (landmark) | backward-running clock | extension primitives | placeholder | hand rotation (engine) | authored | none | n/a | SP ≤ 5,000 | ≤ 500 KB | — | P3 | No CC0 match found; commission or Kenney Castle Kit tower + generated clock face |
| `harbor-gate` (BOX) / drawbridge | gate | model (gameplay) | Chapter Three "The Broken Drawbridge" | primitive BOX + `collider:harbor-gate` | placeholder | open (engine) | authored | none | n/a | SP ≤ 5,000 | ≤ 300 KB | PBB bridge | P3 | No CC0 match; Kenney Castle Kit drawbridge pieces (zip on disk) as a base |
| `rock` (`dock-clutter`) | dock | model | clutter | bundled Kenney rock | production (CC0) | none | footprint | Kenney colormap | `kenney-rock-small.glb` row | RP | 23 KB | all | done | Kenney Pirate Kit crates/barrels/ropes would read better |
| Golden Gears (collectible, "a golden gear") + lighthouse mechanism | town, lighthouse | model (collectible / gameplay) | gear collectibles; mechanism | extension primitives (Torus, Cylinder) | placeholder | spin (engine) | trigger / prop | none | n/a | CO ≤ 500 | ≤ 60 KB | Bolt's Workshop | P3 | KayKit Platformer Pack gears (CC0, not on disk) or generated |
| levers, valves, pipes, cranks, chains, pulleys, gauges, generators, power crystals | underground, workshop | model | mechanical kit (section 27) | **missing** | missing | some need simple clips | per piece | — | — | RP ≤ 1,000 each, shared 512² metal atlas | ≤ 1.5 MB total | Bolt's Workshop | P3 | KayKit (gears only); Quaternius Fantasy Props MegaKit (on disk) for chains/levers; rest generated or commissioned |
| houses, workshop, boats, underground tunnels | town, sea, under | model | environment (section 27) | **missing** | missing | none | per piece | — | — | RP / SP | ≤ 2 MB | Harbor, PBB | P3 | Kenney Fantasy Town Kit (on disk), Kenney Pirate Kit + Watercraft Pack (on disk), KayKit Dungeon (on disk) for tunnels |
| `npc-harbor-master` | dock | NPC | Harbor Master | bundled **Quaternius Ultimate Modular Men `Worker`**, 5,240 tris, 852 KB | production (CC0) | Idle, Walk, Wave (no Talk / react clip) | derived NPC box | none (vertex/material colours) | ASSET_LICENCES "Models - shipped to users" row `npc-harbor-master.gltf` (CC0) | NPC (within) | 852 KB | Welcome Harbor dock worker | done; P3 add Talk | pack has more clips: re-import with Talk via `scripts/import-character-assets.ts` |
| `npc-professor-ticktock` | workshop | NPC (named) | Professor Ticktock | bundled **Quaternius `Suit`**, 7,674 tris, 1,162 KB; ledger calls it a stand-in | stand-in (production licence, not on-identity) | Idle, Walk, Wave | derived NPC box | none | row `npc-professor-ticktock.gltf` (CC0) | NPC | 1.16 MB | — | P3 | Commission (named character, MODELS_NEEDED section 7) |
| sailors, merchants, fishermen, dock workers | town | NPC | townsfolk | **missing** | missing | Idle, Talk, Wave | — | — | — | NPC; ≤ 4 animating at once | ≤ 1.5 MB each | Harbor, Market | P3 | Quaternius Ultimate Modular Men (CC0): 9 characters already on disk, unimported |
| Cog, Clockwork Fox, Brass Turtle, Gearwing Owl, Springtail Rabbit, Copper Crab | menagerie | NPC (creatures) | the Mechanical Menagerie | **missing** | missing | Idle, Walk, react | — | — | — | NPC ≤ 10,000 | ≤ 1.5 MB each | Bolt's Workshop | P3 | **Commission** (MODELS_NEEDED: "Nothing exists") |
| `harbor-gull` (SPLINE_LOOP) | sky | VFX | gull | primitive CONE | placeholder | spline | none | none | n/a | RP | ≤ 60 KB | Welcome Harbor | P3 | as Welcome Harbor |
| sky | town | texture | sky | backgroundColor | placeholder | — | — | — | — | SKY | ≤ 600 KB | — | P3 | Poly Haven CC0 |
| ambience: harbor, ocean, seagulls, underground water | town | sound | section 28 | **missing** | missing | — | — | — | — | AMB | ≤ 1 MB each | Harbor, PBB | P3 | Library `ambient-treasure-rush-ocean`, `-cave` (CC0, imported); Freesound CC0 gulls |
| SFX: ship bells, clock ticking, gears, steam, metal impacts, machine startup, lighthouse machinery | town | sound | section 28 | **missing** | missing | — | — | — | — | SFX | ≤ 100 KB each | Bolt's Workshop | P3 | Kenney Impact Sounds (on disk), Freesound CC0; library `sfx-bell-ring-1..3` (CC0, imported) for ship bells |
| music | town | music | theme | **missing** | missing | — | — | — | — | MUS | ≤ 3 MB | — | P3 | commission / CC0 |

---

## B.8 Pirate's Leap (inside Treasure Cove) — IMPLEMENTED (Django-seeded platforming course, Three.js play API)

Seed: `lai/apps/regions/pirates_leap_seed.py` (course in `WorldRegion.scene["platforming"]`, versioned separately from the cove's scenery), `pirates_leap_course.json`, `pirates_leap_bridge.json`; design `docs/PIRATES_LEAP.md`, `docs/PLATFORMING.md`. Six sections in the cove's south-west, each with a walking route. It lives in the Treasure Cove region (`treasure-rush-cove`), so models resolve through the **Django library** with bundled fallback. The cove scenery around it (palms, logs, barrels, Treasure Rush audio) belongs to the excluded Treasure Rush inventory; below are only the course's own pieces.

| id | location / area | category | purpose | current implementation | prod / placeholder | animations | collision | textures | licence | recommended tris / tex | est. size | reuse | priority | recommended source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `leap-step-1..3` | Learn to Leap | model (platform) | three low steps | seed `_box` platform primitives, colour WOOD | placeholder | none | platform box (engine) | none | n/a | RP ≤ 1,000 | ≤ 60 KB | PBB redesign gangplanks | P3 | Kenney Pirate Kit planks/crates (on disk) |
| `leap-barrel-1..3` | Barrel Crossing | model (platform) | barrels over a pool | `_box` with `assetId="barrel"` (resolves `barrel`: library version if published, else bundled generated 40-tri barrel) | placeholder (generated) unless library override | none | platform box | none | generated: project | RP | 3 KB | PBB, Treasure Cove | P3 | Library `prop-wooden-barrel` (Quaternius, CC0, imported) |
| `leap-log-1..3` | Fallen Log Trail | model (platform) | logs over a pool | `_box` colour 0x7B5235 | placeholder | none | platform box | none | n/a | RP | ≤ 60 KB | Wonderwild | P3 | Library `nature-wood-log` (CC0, imported) |
| moving dock (ferry) | Moving Dock | model (moving platform) | ferry that waits at each bank | `_box` primitive with mover | placeholder | engine-driven | platform box | none | n/a | SP ≤ 2,000 | ≤ 150 KB | PBB redesign | P3 | Kenney Pirate Kit / Watercraft Pack raft (on disk); library `tr2-lily-raft` (Kenney, CC0) |
| lift + `leap-lift-plate` (latching pressure plate) | Pirate Lift | model (gameplay) | plate wakes a lift | `_box` primitives | placeholder | engine-driven | platform / plate | none | n/a | SP ≤ 2,000 | ≤ 150 KB | Clockwork drawbridge | P3 | Kenney Pirate Kit / generated |
| `leap-ledge` (STONE), `leap-nest` (crow's nest, WOOD), `leap-goal-nest` | Secret Treasure | model (landmark) | treasure ledge, crow's nest | `_box` primitives | placeholder | none | platform boxes | none | n/a | SP ≤ 5,000 | ≤ 300 KB | PBB redesign | P3 | Kenney Pirate Kit mast/crow's nest (on disk) |
| `leap-bounce-drum` | Secret Treasure | model (gameplay) | bounce shortcut (3.8 m) | `_box` colour 0xF26B8A, `bounce` | placeholder | squash (engine) | platform box | none | n/a | RP ≤ 1,000 | ≤ 60 KB | Treasure Rush 2.0 bounce pieces | P3 | Library `tr2-bouncing-coconut` / generated drum |
| hidden plank bridge (`pirates_leap_bridge.json`) | barrel pool | model | raised by Pip's riddle | primitive planks | placeholder | raise (engine) | platform | none | n/a | RP | ≤ 60 KB | Harbor/PBB `bridge-plank` | P3 | reuse `bridge-plank-repaired` |
| Parrot Feather collectible (`LEAP_FEATHER_ID`) | course | model (collectible) | collectible | Library **`feather`** once published (`link_feather_model`), else a primitive feather | production model, **CC-BY-4.0** (dudecon, Sketchfab; ASSET_LICENCES line 136) | engine bob | trigger | embedded texture | ledger row `feather` (**CC-BY: attribution owed**, not CC0) | CO ≤ 500 | unknown | — | (TR workstream) | Keep, with the attribution surface the ledger requires; or a CC0 replacement |
| signpost (seed `asset_id: "signpost"`) | course entry | model | sign | bundled generated / library | placeholder | none | footprint | none | project (generated) | RP | 5 KB | all | P3 | as Harbor |
| checkpoints `leap-cp-yard/-barrels/-logs/-dock`, pools `leap-pool-*` | course | VFX / texture | checkpoint markers, water | engine checkpoint markers; pools as water rects | unknown (rendered by the shared platforming system) | — | triggers | — | — | — | — | — | — | Library `tr2-checkpoint-flag` (Quaternius, CC0, imported); water as Treasure Cove |
| sounds | course | sound | jump, land, bounce, checkpoint, splash | Treasure Rush library cues `sfx-player-jump`, `sfx-player-land`, `sfx-platform-bounce`, `sfx-platform-checkpoint`, `sfx-water-splash` exist (CC0); whether the Leap course plays each was not verified | unknown | — | — | — | ASSET_LICENCES audio section (CC0) | SFX | — | all platforming | — | already imported |

---

## B.9 Creature Care Cove (`cove-care-beach`, `lantern-tide-pools`) — CARD ADVENTURES ONLY (no explorable scene)

A second world (`worlds/packs/creatureCareCove.ts`, ROADMAP Phase 29). Adventures are React card flows (`adventures/content/creatureCareCoveAdventures.ts`); there is no Phaser scene and no Three.js manifest, so **no 3D assets are referenced**. Expected assets if it becomes explorable (`docs/MODELS_NEEDED.md` section 6): Care Beach: care pens, sand/beach kit, feeding props, rescued sea creatures (rigged). Lantern Tide Pools: rock pools, lanterns, water surface, small pool creatures; Nella (NPC). Sources: Kenney Pirate Kit (beach, on disk); Quaternius Animated Fish Pack and Cute Fish Pack (CC0, **on disk**, FBX/OBJ/Blend only: needs a glTF conversion step); KayKit Dungeon `torch_*`/`candle_*` (CC0, on disk) for lanterns; Quaternius Ultimate Modular Men for Nella. Priority P3.

---

## B.10 Planned / vision-only realms

No layout, manifest or asset list beyond the lines cited. Expected assets, briefly, inferred only from the one-line descriptions (flagged as inference):

| Realm | Source | Learning focus | Expected asset families (inference) | Best-fit CC0 packs |
|---|---|---|---|---|
| Robot Repair Reef | PRODUCT_VISION "Future locations" | logic, decomposition, cause and effect | reef/underwater kit, robot characters, repairable machine parts, underwater ambience | Quaternius fish packs (on disk), Kenney Pirate Kit rocks, Clockwork mechanical kit; robots: commission (shares Bolt's need) |
| Mystery Marsh | same | evidence, memory, inference | marsh terrain, reeds, boardwalks, clue props, fog | Quaternius Ultimate / Stylized Nature, Wonderwild `reed`/`lily-pad`, KayKit props |
| Invention Volcano | same | design thinking, testing | volcano terrain, workshop props, contraptions | Firepeak kit (excluded realm, reuse), Clockwork mechanical kit |
| Make-Believe Market | same | role-play, counting, budgeting | stalls, goods, coins, shopkeeper NPCs | Kenney Fantasy Town Kit (on disk), Kenney Food Kit (1 file imported), `tr2-doubloon`, Quaternius Modular Men |
| Music and Motion Lagoon | same | rhythm, patterns, listening | lagoon water, instruments, musical stones, many audio stems | Kenney Music Jingles (on disk), library `sfx-bell-ring-*`, Treasure Cove palms; instruments: generated/commission |
| Ember Mountain (adventure) | EXPLORABLE_WORLD_ROADMAP section 12 | — | broken path, whispering forest, dragon tracks, dragon's cave; Ember | Reuses Wonderwild + Sanctuary kits; Ember as section 4 |
| Lost Unicorn Kingdom (adventure) | section 13 | — | unicorn (rigged), castle/meadow | Kenney Castle Kit (on disk); unicorn: commission |
| Dinosaur Expedition (adventure) | section 14 | — | dinosaurs, dig site | Fossil Ridge Camp kit (section 5); rigged dinosaurs: Quaternius Ultimate Monsters / animated dinosaur packs (CC0, verify) |

---

## B.11 Reusable packs

Import state is from `docs/ASSET_LICENCES.md` ("Models - shipped to users", "Source archives", the library sections) and `scripts/import-kenney-assets.ts` (note: the script is at the **repo root** `scripts/`, not `react/scripts/`; it imports exactly three files: `rock-small.glb`, `tree-large.glb`, `tree-small.glb`). "On disk" = archive under the git-ignored `assets/*.zip`, hash recorded, nothing imported.

| Pack | Licence | State today | Gaps it would cover (realm sections) | Notes |
|---|---|---|---|---|
| **Kenney Pirate Kit** | CC0 | **On disk, nothing imported** | PBB planks, dock, mooring posts, crates, chest, shipwreck, crow's nest (2, 8); Welcome Harbor bridge, dock, signs (1); Clockwork dock/boats (7); Care Beach / Tide Pools (9); redesign `pbb-cargo-hold`, `pbb-gangplank`, `pbb-map-table` (REALM_REDESIGN section 5) | Highest-value single import: one style family for the three sea-side realms |
| Kenney Pirate Pack (2D) / Watercraft Pack | CC0 | On disk, not imported | Boats (Clockwork, PBB shipwreck variant, Leap ferry) | Pirate Pack is sprites only (UI/realm cards) |
| **Kenney Nature Kit** | CC0 | **Not downloaded** | Wonderwild rocks, stones, logs, plants (3); Sanctuary roost stones (4); Mystery Marsh (10) | Matches the Kenney trees and rock already shipped; avoids mixing styles |
| **Kenney Castle Kit 2.0** | CC0 | On disk; **2 files imported** (`tree-large`, `tree-small`) | Sanctuary gates, walls (4); Clockwork clock tower base, drawbridge (7); Lost Unicorn Kingdom (10) | — |
| Kenney Fantasy Town Kit 2.0 | CC0 | On disk; **1 file imported** (`rock-small`) | Harbor buildings, doors, fences, signs (1); Clockwork houses and market stalls (7); Make-Believe Market (10) | — |
| Kenney Survival Kit 2.0 | CC0 | `campfire` imported into the library (owner-supplied) | Fossil Ridge tent, tools, sieve (5); Sanctuary forge fire (4); signs | Zip not in the on-disk list |
| Kenney Food Kit 2.0 | CC0 | `tr2-bouncing-coconut` in the library | Make-Believe Market goods, Care Beach feed | — |
| Kenney Modular Dungeon Kit | CC0 | On disk, not imported | Clockwork tunnels (7), Bolt's Workshop (6) | — |
| KayKit Dungeon Remastered | CC0 | On disk; 2 floor tiles bundled (`ground-tile-stone`, `ceiling-tile`, used by the Castle) | Sanctuary ruins, rubble, stairs, gates (4); Clockwork tunnels (7); Tide Pools torches/candles (9) | — |
| Kenney audio: Music Jingles, UI Audio, RPG Audio, Impact Sounds, Interface Sounds | CC0 | On disk, not imported | Every realm's missing SFX and stingers (sections 1 to 7) | Treasure Rush's CC0 library cues (`sfx-world-bridge-open`, `sfx-chest-open`, `sfx-water-splash`, `sfx-learning-*`, `sfx-bell-ring-*`, `ambient-treasure-rush-ocean/-jungle/-wind/-cave`) are already imported and reusable as is |
| **Quaternius Ultimate Stylized Nature** | CC0 (owner-confirmed 2026-11-14) | **Subset in the library**: `nature-bush-*`, `nature-flower-tropical-*`, `nature-grass-*`; palms (`nature-palm-tree-*`) and logs (`nature-wood-log*`) from Poly Pizza Quaternius pages | Harbor and PBB palms, bushes (1, 2); Wonderwild bushes, reeds, logs (3); Fossil Ridge (5) | Already in the library: a bundled region only needs to reference them through the Django resolver (today bundled manifests use `BUNDLED_ASSET_RESOLVER`) |
| **Quaternius Ultimate Nature** | CC0 | **Not downloaded** (ASSET_SOURCING "Still not downloaded") | Sanctuary cliffs, rocks, vegetation (4); Wonderwild mushrooms, ferns, leaf piles (3); Fossil Ridge cliffs (5) | Named by MODELS_NEEDED section 5 |
| Quaternius Stylized Nature MegaKit | CC0 | **Not on disk, not recorded anywhere** | Same gaps as Ultimate Nature, plus modular cliffs (4, 5) | Confirm style match against the shipped Stylized Nature subset before choosing |
| **Quaternius Fantasy Props MegaKit [Pro]** | CC0 (`License_Pro.txt`: still CC0) | **On disk (211 models), nothing imported**; `[Source]` zip is truncated (delete) | Chests, tools, barrels, lanterns, runestones, beehive alt (2, 3, 4, 5, 6, 7) | Broadest prop coverage on disk |
| Quaternius Ultimate Modular Men | CC0 | On disk; 2 imported (`npc-harbor-master`, `npc-professor-ticktock`); **9 characters unimported** | Clockwork townsfolk (7); Fossil Ridge guide (5); Sanctuary keeper (4); Nella (9) | Re-import with a Talk clip to meet the NPC standard |
| Quaternius Ultimate Monsters | CC0 | On disk but **truncated** (re-download) | Ember base (4); Dinosaur Expedition (10) | Only near-miss for Ember |
| Quaternius Animated Fish / Cute Fish | CC0 | On disk, not imported (FBX/OBJ/Blend: needs glTF conversion) | Care Beach and Tide Pools creatures, Welcome Harbor tide pool (1, 9), Robot Repair Reef | — |
| **Poly Haven** (textures, HDRIs) | CC0 | **Nothing imported**; the LAI-ENV material/SKY pipeline exists (`docs/ENVIRONMENT_ASSETS.md`) | Every realm's sky and water normal (1 to 7) | ASSET_SOURCING section 5 warns that surface texture is not the main problem; use for skies and water first |
| **ambientCG** (PBR textures) | CC0 | **Nothing imported** | Ground, sand, path, planks, cobbles, sandstone, moss for every realm (1 to 7) | Through the LAI-ENV `material` kind at 1024² WebP / 512² LOW |
| Poly Pizza (CC0 models only) | per model | Several Quaternius/Kenney items in the library (`tr2-*`, palms, logs, barrel) | Gull, frog, butterfly (1, 3); per-model licence check required | Many Poly Pizza models are CC-BY (e.g. parrots): check each page |
| Freesound (CC0 only) | per sound | Some TR cues sourced there (see ledger audio section) | Creature and machine sounds (3, 4, 7) | Filter to CC0; no scary sounds (child safety) |

**Commission-only items (no CC0 match recorded):** Chatty the Parrot (3D, on-style), Ember the dragon (13 clips; over the 8-clip NPC budget), Bolt the robot, Professor Ticktock + six clockwork creatures, the Fossil Ridge sauropod skeleton, the Clockwork lighthouse and clock tower. No price is recorded for any (MODELS_NEEDED section 7). **Licence blockers:** `npc-pip-pirate` (ledger: "Not recorded"); `feather` is CC-BY-4.0 (attribution owed, not a blocker if credited). Paid items under $5: none identified in this pass.
