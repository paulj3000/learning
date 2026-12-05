# Treasure Rush 2.0: Crocodile Creek asset readiness (TR2-07)

- **Status:** Development. Assets are sourced, licensed, validated and published in **local development only**. Nothing is in shared storage, no sound release is published outside local development, nothing has been seen or heard in gameplay, and nothing is owner-accepted.
- **Owner:** Project owner (decisions); LAI 07 (assets); LAI 01 (runtime integration); LAI 04 (engine views and LAI-ENV runtime); LAI 05 (integration)
- **Last reviewed:** 2026-12-01, against `main` `d17b530f` and the open Creek PRs #164, #166, #167, #181, #184 to #186, #188, #190 to #193, #195 and #196
- **Related tickets:** GitHub #137, Trello #293 (TR2-07); #252 (cove cues); #279 (LAI-ENV-07); #124; LAI-JMP-01e. PRs: #163 (merged, P0 sourcing), this branch `feature/TR2-07b-creek-readiness` (PR #178)
- **Related documents:** [requirements matrix](TREASURE_RUSH_2_ASSET_REQUIREMENTS.md), [ASSET_LICENCES.md](ASSET_LICENCES.md), [ASSET_INTAKE_CHECKLIST.md](ASSET_INTAKE_CHECKLIST.md), [ASSET_LIBRARY.md](ASSET_LIBRARY.md) section 23, [audio inventory](audio/TREASURE_RUSH_AUDIO_INVENTORY.md), [creek feature page](regions/crocodile-creek.md)

This is the readiness record for the slice. It does not replace the requirements matrix; it says
where each required item stands. **A declaration in Git is not a model in the game.** The file
must also be uploaded and published in that environment, and a scene must name its id and draw
it.

## 1. Readiness stages

| # | Stage | Meaning | Evidence |
|---|---|---|---|
| 1 | Declaration exists | The pack declaration, or the bundled asset, is in Git | `model_packs.py`, `sound_packs.py`; ✅ on `main`, 🔶 in PR #178 only |
| 2 | Source acquired | The source file is downloaded and its SHA-256 recorded | `/Coding/asset-sources/` (outside Git), and the pin in the declaration |
| 3 | Licence verified | The source page or licence file was read; CC0 or owned | `ASSET_LICENCES.md` row |
| 4 | Validation completed | The prepared file passed the Asset Library's validation (glTF or audio checks, budgets, size) | The import report, with no findings |
| 5 | Locally uploaded | A VALIDATED `AssetVersion` exists in a local database | The local DB `lai_tr2_assets` |
| 6 | Locally published | Published and the default version; for sound, also a cue and a LIVE local sound release | Local release 2: 33 cues; the creek manifest lists 33 |
| 7 | Shared storage uploaded | A VALIDATED version in a shared environment's S3. **Needs the owner's authorization** | Not done |
| 8 | Shared release published | Models: published as the default in the shared environment. Sounds: in a published sound release. **Owner authorization** | Not done |
| 9 | Visually verified in gameplay | Seen (or heard) in the game, in a shared environment, by a person. Owner acceptance follows | Not done |

The "Runtime" column is not a stage. It says whether any scene names the id, on `main` or in an
open PR, and what is drawn today. An item can reach stage 8 and still be invisible if no scene names
it.

Legend: ✅ done; 🔶 done in this PR, not merged; ⏳ waiting; ❌ not available; — not applicable.

## 2. Models

Stages 2 to 6 were done with the `import_treasure_rush_environment` pack importer on 2026-11-29
and 2026-11-30. Every model is checked against its declaration, with these results:
- every collision profile is `NONE / DECORATIVE`, so the course layout owns all collision and no model brings a collider;
- every base sits at y = 0;
- no model has skins or animations;
- every model is within its triangle, texture and file budgets (section 5).

**Thumbnails** are a staff capture in Django Admin's model preview (ADR-069), taken in a browser.
None has been captured yet. Capture them after the shared publication; they are not needed for
play.

| Item | Asset id | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | Runtime today (open PRs) | Next step and owner |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Doubloons | `tr2-doubloon` | ✅ #163 | ✅ | ✅ | ✅ | ✅ | ✅ | ⏳ | ⏳ | ⏳ | #184 names it on the 20 pickups, but the instanced pickup is drawn as a built coin (`pickupLook` → `COIN`) | LAI 01 / LAI 04: confirm that the published model replaces the built coin. Otherwise the model is never seen |
| Number stones | `tr2-stepping-stone` (+ engine-drawn `tr2-stone-mark`) | 🔶 refit | ✅ | ✅ | ✅ | ✅ v2 | ✅ v2 | ⏳ | ⏳ | ⏳ | Colour box platforms `cc-stone-*`; the id is not referenced | LAI 01 increment 4: platform `assetId` on `cc-stone-a..e` and the decoys |
| Spring lilies | `tr2-spring-lily` | ✅ #163 | ✅ | ✅ | ✅ | ✅ | ✅ | ⏳ | ⏳ | ⏳ | BOUNCE colour boxes `cc-bounce-*`; not referenced | LAI 01 increment 4 |
| Pattern pads | `tr2-pattern-pad` | 🔶 refit | ✅ | ✅ | ✅ | ✅ v2 | ✅ v2 | ⏳ | ⏳ | ⏳ | #166 names it on `cc-pad-*`; the bounce drum is a separate layout box | None: drawn once published (the drum stays a stand-in) |
| Pattern pad drums | none | ❌ | — | — | — | — | — | — | — | — | Colour box | No CC0 drum fits the 1.1 x 0.45 x 1.1 m box; the stand-in stays |
| Coconut bells | `tr2-coconut-bell` | ✅ #163 | ✅ | ✅ | ✅ | ✅ | ✅ | ⏳ | ⏳ | ⏳ | #166 names it on the answer prop; the hanging BUMP coconut is a layout box | None for the prop. Owner and LAI 01: is a 0.6 m bell inside a 0.9 m box acceptable? |
| Breakable crates | `crate` (bundled, owned) | ✅ | ✅ | ✅ owned | ✅ | — bundled | — bundled | — | ✅ bundled | ⏳ | #185 draws a `BoxGeometry` stand-in with no `assetId` | LAI 01 / LAI 04: name `crate` in the breakable view. Wood texture: LAI-ENV (section 5) |
| Rolling logs | `nature-wood-log`, `-moss` (CC0, TR-ENV) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | not verified by LAI 07 | not verified | ⏳ | #185 draws a `CylinderGeometry` stand-in | LAI 01 / LAI 04: name `nature-wood-log` in the roller view. No new asset |
| Moving rafts | `tr2-lily-raft` | 🔶 | ✅ | ✅ | ✅ | ✅ | ✅ | ⏳ | ⏳ | ⏳ | LILY colour boxes `cc-raft-*`; not referenced | LAI 01 increment 4 |
| Checkpoint flags | `tr2-checkpoint-flag` | 🔶 | ✅ | ✅ | ✅ | ✅ | ✅ | ⏳ | ⏳ | ⏳ | Nothing is drawn at a checkpoint | A checkpoint `assetId` in the view (LAI 01 / LAI 04) |
| Bouncing Coconut | `tr2-bouncing-coconut` | 🔶 | ✅ | ✅ | ✅ | ✅ | ✅ | ⏳ | ⏳ | ⏳ | #191 names it; the stand-in is ROCK until it is published | **#191 needs #178 merged first** |
| High nest gem | `tr2-nest-gem` | 🔶 | ✅ | ✅ | ✅ | ✅ | ✅ | ⏳ | ⏳ | ⏳ | #191 names it on `cc-nest-gem` (0.4 x 0.5 x 0.4 slot); CRYSTAL stand-in until published | None: drawn once published (LAI 01 asked for it, 2026-12-01) |
| Treasure chest | `treasure-chest` (bundled, `Open` clip) | ✅ | ✅ | ✅ owned | ✅ | — | — | — | ✅ bundled | ⏳ | On `main`: the region chest's default asset, `openClip` "Open" | None |
| Secret tunnel and cavern | `cave-mouth`, `cave-mouth-lit`, `glow-moss` (bundled) | ✅ | ✅ | ✅ owned | ✅ | — | — | — | ✅ bundled | ⏳ | #190: walls are `tr2-ravine-rock` boxes, glow moss is a flat plane, the gates are `tr2-gate-curtain` boxes | LAI 01: name `cave-mouth-lit` at the tunnel mouth and `glow-moss` inside. Rock and vine-curtain models: see below |
| Ravine and cavern rock walls | `tr2-ravine-rock` (3 x 3 x 1 m segment) | 🔶 | ✅ | ✅ | ✅ | ✅ | ✅ | ⏳ | ⏳ | ⏳ | #190 draws one BOX per wall (`cc-falls-wall-*-rock`, `cc-cavern-wall-*-rock`) | **LAI 01:** a placement draws a model at native size, so place one segment per 3 m of wall (about 16 in all) instead of one stretched box. Triangle budget: section 5 |
| Gate curtains, number posts | `tr2-gate-curtain`, `tr2-number-post` | ❌ | — | — | — | — | — | — | — | — | Box stand-ins | Stand-ins for the slice (LAI 01, 2026-12-01); a vine curtain can come with the art pass |
| Jungle scenery | `foliage-tree`, `fern`, `reed`, `log-fallen` (bundled); `ground-tile-moss`; palms, bushes, flowers, grass (Asset Library, CC0) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | not verified by LAI 07 | bundled ✅ | ⏳ | On `main`: trees, ferns, reeds and logs | Optional: instanced palms and bushes along the edges (section 5) |
| Waterfall | `tr2-waterfall` (P1) | ❌ | — | — | — | — | — | — | — | — | Translucent plane | Needs the material runtime (LAI-ENV-04, #276) |
| Snappy | `tr2-snappy` | ❌ | ❌ | ❌ | — | — | — | — | — | — | ANIMAL stand-in | **Owner decision** (section 7) |
| Treasure and reward effects | none yet (PARTICLE sprites, ENVIRONMENT_ASSETS) | ❌ | — | — | — | — | — | — | — | — | #188 water splash is a ring mesh; chest sparkle is engine-built | LAI-ENV-05 and 06 (LAI 04, not scheduled). The sparkle and puff sprites are in the image pack plan (section 5) |

**Totals:**
- **10 creek models are in the pipeline.** Five merged in #163; five, plus two refits, are in #178.
- **All 10 are at stage 6, locally published. None is past it.**
- **Scenes name only some of them, all in open PRs:**
  - `tr2-pattern-pad`, `tr2-coconut-bell`, `tr2-bouncing-coconut` and `tr2-nest-gem` are named;
  - `tr2-doubloon` is named too. Until it is published it draws as a built coin; LAI 01 confirmed the published model replaces the coin, so check it in the browser after publication;
  - `tr2-ravine-rock` needs one placement per segment.

## 3. Sounds

There are 33 files in two packs. Both are SHA-256 pinned and imported through `upload_version`:
- `tr2-creek-sounds`: 23 files;
- `tr2-cove-sounds`: 10 files, added 2026-12-01, which are 10 of #252's required cove cues.

All 33 are published locally. `seed_treasure_rush_sound` made them into 33 cues, and local sound
release 2 is LIVE with 0 problems. The creek's local manifest (`build_manifest("area",
"crocodile-creek", ...)`) lists 33.

**Automated validation is not listening.** Stage 4 means the file parsed, is within its size
and length limits, and matches its pin. Stage 9 means a person heard it in the game (section 8.2).

| Need | Cue | Pack | 1 | 2–6 | 7 | 8 | 9 Heard | Played by |
|---|---|---|---|---|---|---|---|---|
| Jumping | `sfx.player.jump` | creek | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` (`PlayerJumped`) |
| Landing | `sfx.player.land` | creek | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` |
| Bouncing | `sfx.platform.bounce` | creek | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` |
| Doubloon collection | `sfx.collect.doubloon` | creek | ✅ | ✅ | ⏳ | ⏳ | ⏳ | #193 (`doubloonCollect`) |
| Checkpoints | `sfx.platform.checkpoint` | creek | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main`; #193 `checkpointCue` |
| Water splash | `sfx.water.splash` | creek | ✅ | ✅ | ⏳ | ⏳ | ⏳ | #193 (`recoverCue`) |
| Gentle recovery | `sfx.player.recover` | creek | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` |
| Crate breaking | `sfx.crate.break` | creek | ✅ | ✅ | ⏳ | ⏳ | ⏳ | **Not played**: waits for #181 on `main`, then a mapping |
| Target choice (neutral) | `sfx.target.commit` | creek | ✅ | ✅ | ⏳ | ⏳ | ⏳ | #193 (`targetCommit`) |
| Coconut bells | `sfx.bell.ring_1` to `_3` | creek | ✅ | ✅ | ⏳ | ⏳ | ⏳ | #193 (`7d9d17a5`): `cc-bell-a` → `ring_1`, `-b` → `ring_2`, `-c` → `ring_3`; unit-tested, not yet heard |
| Correct answer | `sfx.learning.correct` | cove | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` (cove); #193 `answerRight` |
| Incorrect: try again | `sfx.learning.retry` | cove | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` (cove); #193 `answerRetry`, `stoneWrong` |
| Challenge complete | `sfx.learning.complete` | cove | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` (cove); #193 `stoneRight` |
| Chest opening | `sfx.chest.open` | creek | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` (cove); #193 `chestOpen` |
| Treasure discovery | `sfx.treasure.reveal` | cove | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` (cove); #193 `chestOpen` |
| Key found | `sfx.key.discover` | cove | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` (cove) |
| Reward collected | `sfx.reward.collect` | cove | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` (cove); #193 `celebrate` |
| Bridge opens | `sfx.world.bridge_open` | cove | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` (cove) |
| Adventure completion | `sfx.quest.complete` | creek | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` (cove); #193 `questComplete` |
| Ambience: jungle | `ambient.treasure_rush.jungle` | creek | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` (cove grove); #193 ravine and high nest |
| Ambience: creek | `ambient.treasure_rush.creek` | creek | 🔶 | ✅ | ⏳ | ⏳ | ⏳ | #193 entry, trailhead and shallows (**the cue id needs #178**) |
| Ambience: waterfall | `ambient.treasure_rush.waterfall` | creek | 🔶 | ✅ | ⏳ | ⏳ | ⏳ | #193 grotto (**needs #178**) |
| Ambience: cave | `ambient.treasure_rush.cave` | cove | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` (cove ruins); #193 cavern |
| Ambience: ocean | `ambient.treasure_rush.ocean` | cove | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` (cove) |
| Ambience: wind | `ambient.treasure_rush.wind` | cove | ✅ | ✅ | ⏳ | ⏳ | ⏳ | `main` (cove) |
| Rolling log | `sfx.hazard.log_warn`, `.log_roll` | creek | 🔶 | ✅ | ⏳ | ⏳ | ⏳ | **Not played** (waits for #181 and a mapping) |
| Bouncing Coconut | `sfx.powerup.gain`, `.end` | creek | 🔶 | ✅ | ⏳ | ⏳ | ⏳ | **Not played** (the same) |
| Snappy | `sfx.snappy.yawn`, `.splash` | creek | 🔶 | ✅ | ⏳ | ⏳ | ⏳ | **Not played** (needs Snappy) |

**Still missing:**
- The three cove music tracks (`music.treasure_rush.explore`, `.puzzle`, `.victory`). The Creek inherits them.
- The P1 course music (`music.treasure_rush.course`, `.finale`).

Original music is an owner decision: a commission, or chosen CC0 tracks. Until then, music cues are
silent, which is safe.

**Doubtful, for the listening pass:**
- `sfx.snappy.yawn` is a real dog's yawn.
- `sfx.hazard.log_roll` is a chair on a wooden floor.
- `sfx.powerup.end` must not sound like failing.
- The creek ambience has a few louder splashes.
- `sfx.learning.retry` must never read as a fail sound; it is as loud as the correct sound, so consider a lower cue volume.
- `sfx.key.discover` is a keychain with no sparkle.
- `sfx.world.bridge_open` is a gate creak and thunk with about 0.6 s of near-silence in the middle.
- The cave ambience was raised about 21 dB; check for hiss and that it is not oppressive.
- The ocean has a few songbirds.
- The wind was made with breath; check that it does not sound human.

## 4. Runtime integration handoff to LAI 01

Agreed with LAI 01 on 2026-11-30. LAI 01 adds the asset ids in creek increment 4, after this PR
merges, so the scene never names a model that is not on `main`.

| Asset | Prepared size (x, y, z), origin | Drawn by | Fit | Action (LAI 01) |
|---|---|---|---|---|
| `tr2-stepping-stone` | 1.2 x 0.3 x 1.2 m, footprint centred, base at y 0 | Engine bridge platform `assetId` | Platform models are fitted into the platform box **uniformly** (`fitInto`); this one fills the stone box exactly | `assetId` on `cc-stone-a..e` and the two decoys. `tr2-stone-mark` stays the label carrier on top |
| `tr2-spring-lily` | 1.2 x 0.22 x 1.19 m, centred | Platform `assetId` | Uniform fit into 1.6 x 0.3 x 1.6 gives about 1.6 x 0.29 m | `assetId` on `cc-bounce-1..3` |
| `tr2-lily-raft` | 2.4 x 0.4 x 2.4 m, centred | Platform `assetId` | Fills the raft box exactly (it rides 0.2 m into the water) | `assetId` on `cc-raft-1`, `cc-raft-2` |
| `tr2-pattern-pad` | 1.0 x 0.2 x 1.0 m, centred | Placement (stand-in entity) | Placements draw at **native size x scale** (`drawEntity`) | Nothing: `cc-pad-*` already names it at scale 1 |
| `tr2-coconut-bell` | 0.6 x 0.3 x 0.6 m, dome up, bottom at y 0 | Placement, or v3 BUMP platform | As a platform in a 0.9 x 0.3 x 0.9 box it draws 0.6 m wide (uniform fit) | Accept 0.6 m, or ask for a refit; the rope and swing are the view's |
| `tr2-doubloon` | 0.3 x 0.32 x 0.09 m, upright coin, bottom at y 0 | Pickup `assetId` (ER-07 instancing) | Native | Spin it (engine), or it can read edge-on; consider a glow (section 5) |
| `tr2-bouncing-coconut` | 0.5 m cube, centred | Pickup `assetId` | Native | Bob and glow in the view |
| `tr2-checkpoint-flag` | 0.91 x 1.8 x 0.12 m, pole foot at the origin | Not yet: checkpoints draw a procedural flag | n/a | A checkpoint `assetId` in the view. The pennant is its own primitive (material `LightRed`) for an unfurl |
| `treasure-chest` | bundled, `Open` clip | Chest `assetId` + `openClip` | Native | Set them on the creek chest |
| `tr2-snappy` | none | ANIMAL stand-in | n/a | About 3 m long (LAI 01). The 12 m `cc-snappy-bridge` is his back plus floating `nature-wood-log` scenery |

**Sounds wired (2026-12-01).** PR #193 adds the Creek `REGION_AUDIO` entry:
- creek ambience at the entry, trailhead and shallows;
- jungle ambience in the ravine and high nest;
- waterfall ambience in the grotto, and cave ambience in the cavern.

It also plays the doubloon, target, splash, checkpoint, learning, chest, reward and quest cues.
Three points for LAI 01:

1. **#193 depends on #178.** `ambient.treasure_rush.creek` and `.waterfall` are cue ids that only
   #178 adds to `treasure_rush_cues.py`.
2. **Bells: done** on #193 (`7d9d17a5`, 2026-12-01). Each bell plays its own note (`ring_1`, `_2`, `_3`),
   whether it is bumped or added from the panel. The mapping is unit-tested and not yet heard.
3. **Not mapped yet:**
   - `sfx.crate.break`;
   - `sfx.hazard.log_warn` and `.log_roll`;
   - `sfx.powerup.gain` and `.end`.

   #181 forwards their events, and they need a cue mapping once it is on `main`. The Snappy cues
   wait for Snappy.

**Drawn as primitives today (LAI 04 / LAI 01).**
- PR #185 draws breakables as boxes and rollers as cylinders, with no `assetId`.
- Ability pickups have no model view.
- The bundled `crate` and the published `nature-wood-log` are ready. Naming them in the views is
  the only change the art needs.
- The image pack (section 5) adds crate-plank and bark textures for LAI-ENV-04, for when materials
  can draw.

**Layout ids with no model** (`main` and #190/#191):
- `tr2-number-post`, `tr2-ravine-rock`, `tr2-gate-curtain`, `tr2-nest-gem` and `tr2-snappy`;
- `tr2-stone-mark` is engine-drawn on purpose.

They always draw their box stand-ins. Except for Snappy, LAI 07 can source CC0 models on LAI 01's
request; nothing is sourced for them yet.

## 5. Visual polish and performance audit

**Architecture used:** the creek is drawn by the established region-play runtime: flat water
planes, engine-bridge platforms with `assetId`, placements with stand-ins, and the generic Area
atmosphere (`docs/engine/AREA_ATMOSPHERE.md`). Terrain *materials* (ADR-074) cannot draw yet: the
material runtime is LAI-ENV-04 (Trello #276), which is in the backlog and not scheduled (LAI 04,
2026-12-01). Nothing here needs a new renderer.

**Environment images.** LAI 04 agreed the first image set on 2026-12-01: the surfaces, sprites and
skies of the #279 pilot, plus bark, wet stepping-stone rock and weathered crate planks for the
Creek's primitive stand-ins. Maps are base colour and normal only (no ORM), at 1024 px WebP, and
2048 px only for the sky. LAI 07 prepares them on the library side and hands LAI 04 the ids, which
it wires when #276 is assigned. Each is SHA-pinned and licence-checked, and none goes into realm
content before the art direction is decided (section 10).

| Area | Today | Recommendation (data only, LAI 01) |
|---|---|---|
| Jungle atmosphere | Background colour only | `environment.lighting` warm green ambient and a soft sun; `atmosphere.fog` near the background colour, about 30 to 90 m (the course is 64 m long) |
| Water and waterfall | Two flat planes; the waterfall is the gate | Keep the planes; a translucent waterfall plane until #276; waterfall ambience in the grotto |
| Terrain | `ground-tile-moss` | Unchanged until #276; the #279 surfaces are shared, never duplicated |
| Lighting | Defaults | A warm point light by each grotto bell (`effects.lights`), shown once the pads are solved |
| Foliage | 8 trees, 5 reeds, 5 ferns | Instanced palms and bushes from the Asset Library along the edges (no colliders) |
| Hidden cavern | Not in the layout | `cave-mouth-lit` and `glow-moss` when ER-02's tunnel is placed |
| Collectible readability | n/a | Doubloon gold on moss has **1.24:1** luminance contrast (hue carries it): give doubloons a glow or sparkle, and spin them so the coin is never edge-on |
| Learning-target readability | Marks 0xE8E2D0 on stone 0xA7A9AC: **1.82:1** | The numeral or dots on the mark carry the meaning; check their contrast against the mark, not the stone |
| Bells in the grotto | Coconut on moss **1.01:1** | The warm light and the rope make them read; worth checking in the owner's visual QA |
| Lily on water | Lily green on water **1.85:1** (pink flower 1.37:1) | The bounce ring stays; consider keeping the yellow pad colour under the lily |

Contrast figures are WCAG relative-luminance ratios computed from the models' base colours and the
layout colours; they ignore lighting and are a guide for the visual QA, not a pass or fail.

**Model cost (prepared, local):**

| Asset | Tris | Placed | Scene tris | Materials | Texture | File |
|---|---|---|---|---|---|---|
| `tr2-doubloon` | 206 | 20 (instanced) | 4,120 | 2 | none | 12.9 KB |
| `tr2-stepping-stone` | 52 | 7 | 364 | 1 | 256 px PNG (was 512 px, 298.6 KB; 2026-12-04) | 97.0 KB |
| `tr2-spring-lily` | 372 | 3 | 1,116 | 2 | none | 22.9 KB |
| `tr2-pattern-pad` | 478 | 3 | 1,434 | 1 | 512 px PNG | 53.1 KB |
| `tr2-coconut-bell` | 98 | 3 | 294 | 2 | none | 8.7 KB |
| `tr2-lily-raft` | 224 | 2 | 448 | 2 | none | 14.9 KB |
| `tr2-checkpoint-flag` | 216 | 5 | 1,080 | 2 | none | 13.5 KB |
| `tr2-bouncing-coconut` | 76 | 1 to 3 | 228 | 1 | 512 px PNG (Kenney atlas) | 17.1 KB |
| `tr2-nest-gem` | 98 | 1 | 98 | 1 | 256 px | 10.8 KB |
| `tr2-ravine-rock` | 1,670 | about 16 | **about 26,700** | 3 | none | 88.1 KB |
| **Total** | | | **about 36,000** (9,200 without the rock) | | **4 textures** | **about 340 KB** |

**The rock is the exception.** At 1,670 triangles it is above the provisional budget of under 1,000 for anything placed more than five times, and about 16 segments quadruple the creek's model triangles. The scene total, about 36,000, is still small for a tablet. The options, for LAI 01 and LAI 04:
- accept it, and check the frame rate on the LOW tier;
- place segments only on the walls the camera sees;
- use Kenney's 136-triangle formation, which looks like pillars.

**LAI 01's decision (2026-12-01):** segments go only on the walls the camera sees: the falls walls along
the log lane and the cavern entrance. That is about 8 segments, about 13,000 triangles. The other walls
keep their box stand-ins. LAI 01 checks the frame rate on the LOW tier, and falls back to the Kenney
formation for the far segments if it dips. This is in increment 4, after #178 merges; the colliders
do not change.

Every other model is under its budget (under 1,000 tris for anything placed more than five times, under
5,000 otherwise; textures at most 512 px; files under 2 MB; no Draco; no skins or animations).

**The stone's texture (2026-12-04).** The proposed per-asset budget
(`ASSET_PERFORMANCE_BUDGETS.md` section 1, PR #226) is 150 KB for a repeated prop.
At 512 px the stone was 298.6 KB, almost all of it its one moss texture. The pack now prepares it at
256 px: 99,324 bytes (97.0 KB), measured by a local dry run. The stone is about 1.2 m across, so
256 px is still about 210 px per metre. LAI 01 reuses this stone for the cove's creek stones.

The importer never re-prepares a **published** version for a texture-only change (same source, same
size). A fresh environment, including shared storage where nothing is published yet, therefore gets
the 256 px stone as version 1. A local machine that already published version 2 keeps it; the
difference is texture sharpness only, never size or collision.
GPU texture memory is about 1.3 MB per 512 px RGBA texture with mipmaps, about 4 MB in all. The
doubloons are one instanced batch per mesh (ER-07), so 20 cost about 2 draw calls. Sounds: the 20
effects total about 390 KB; the three ambience loops are 0.5 to 0.65 MB each and stream. No
animation clips are added (Snappy's are the only ones the slice needs), so there is no animation
cost yet.

## 6. Licensing and provenance

Every file is CC0 (Poly Pizza "Licence: CC0 1.0", Kenney's `License.txt`, Freesound "Creative
Commons 0") or owned (the bundled, project-generated models). The rows, with source URLs, authors,
SHA-256 of the source and the prepared file, and every change made, are in
[ASSET_LICENCES.md](ASSET_LICENCES.md). No CC-BY, NC, ND or SA file, no AI-generated file and no
commercial game asset is used. No binary is in Git; the sources and prepared files live outside the
repository (`/Coding/asset-sources/tr2-07b/` on the development machine; see section 9).

**Rejected, on licence:** every crocodile and alligator model found (all CC-BY 3.0 on Poly
Pizza); Poly by Google's coconut and log rafts (CC-BY); several flags (CC-BY). **Rejected, on
fit:** chiptune and 1-UP style sounds (franchise imitation), a loot-box sound, horror-tagged creaks,
howler monkeys, a "strong" waterfall. **Not used:** a Quaternius fern (CC0, 1024 px texture over the
512 px budget until downscaled; the bundled `fern` already serves).

## 7. Snappy recommendation (owner decision)

**Facts:**

- **No CC0 crocodile exists** in the sources searched (Poly Pizza, Quaternius, Kenney, KayKit).
  Every crocodilian on Poly Pizza is CC-BY 3.0, which ADR-028 bars. No existing approved model fits.
- **No CC0 "roll over into a bridge" clip** exists anywhere; it must be animated by hand.
- CC0 rigs that could serve as a reference: Quaternius "Snake" (15-joint chain) and "Dino".
  Reshaping them is a new model in practice.

**Options:**

| Option | Licence | Rough cost | Quality and risk |
|---|---|---|---|
| A. Commission a 3 m stylised low-poly crocodile, rigged, with Idle (asleep), ReactHappy (tail splash), Activate (roll over into a bridge, in place) and Celebrate | Written assignment of copyright to the owner, moral rights waived where allowed, source files delivered, warranty of originality (no AI, no stock, no franchise resemblance) | Unverified market ranges: about US$150 to 800 (marketplace freelancer), $800 to 3,000 (experienced freelancer), $3,000+ (studio) | Best result; needs procurement and a contract |
| B. An original model made by hand by the team (Blender), flat colours, about 1,000 to 3,000 tris, spine and tail chain rig, four hand-keyed clips | Owned | Staff time only | Depends on in-house skill; no procurement |
| C. Keep the ANIMAL stand-in for the slice | n/a | none | Playable; the matrix rates it weak |

**Recommendation:** commission (A) as the target. Keep the stand-in (C) until it arrives, so the
slice is never blocked. LAI 07 will write the brief (sizes, pivot, clip list, budgets, original
design rules, the contract terms above) once the owner chooses. No purchase, commission or AI
generation happens without the owner's explicit authorization.

## 8. Acceptance checklists

Automated validation (done, local) is **not** acceptance. A person must see and hear each item in
the game.

### 8.1 Model acceptance (owner visual QA, after shared publication and LAI 01's increment 4)

For each model:

- [ ] Reads at a glance at the default camera distance, on a tablet and on a phone.
- [ ] Original look: no resemblance to a character or object from a reference game.
- [ ] Child-appropriate: friendly, nothing sharp or menacing.
- [ ] Size matches its collider. The child never stands on air, and no collider edge shows.
- [ ] No z-fighting with the water planes; nothing floats.
- [ ] Contrast is enough against moss, water and stone (section 5), including with colour-blind simulation.
- [ ] The engine-driven motion (spin, bob, squash, swing, unfurl) stills under reduced motion.
- [ ] Frame rate holds on the LOW render tier.

Item notes:

- **Stones:** the numeral or dots on `tr2-stone-mark` read clearly; the decoys look the same as the answer stones.
- **Pattern pads:** the symbol group is readable above the face.
- **Bells:** each of the three is told apart by sound and face; rung by a head bump.
- **Rafts:** clearly not a bounce pad.
- **Flag:** reads as a checkpoint, not a goal.

### 8.2 Listening checklist (human, separate from file validation)

Listen on tablet speakers and on headphones at the default volume, with `reducedIntensity` on and
off. For every cue:

- [ ] Gentle, warm, never alarming, never a buzzer.
- [ ] Not a franchise sound, tune or jingle; not a slot machine or loot box.
- [ ] No clicks at the start or end; no clipping. The files peak at about -3 dBFS.
- [ ] Level matches its neighbours; mute and the volume sliders work.

| Cue | Listen for | Verdict |
|---|---|---|
| `sfx.player.jump` | A light hop, not cartoon-boing | |
| `sfx.player.land` | A soft thud, not a crash | |
| `sfx.platform.bounce` | Springy, not shrill | |
| `sfx.platform.checkpoint` | Cheerful chime | |
| `sfx.player.recover` | Soft whoosh, never a failure sound | |
| `sfx.collect.doubloon` | Short rising chime; fine when repeated 20 times quickly | |
| `sfx.water.splash` | Soft splash, not alarming | |
| `sfx.crate.break` | A soft wooden pop, not violent | |
| `sfx.target.commit` | A soft tone, distinct from the doubloon | |
| `sfx.bell.ring_1` to `_3` | C, E, G clearly different; the pitch-shifted bells have no artefacts | |
| `sfx.chest.open` | A friendly creak, not a horror door | |
| `sfx.quest.complete` | Happy, about 2 s; not a payout jingle | |
| `ambient.treasure_rush.jungle` | Birds and insects; no sudden calls; the loop point is inaudible | |
| `ambient.treasure_rush.creek` | Babbling; the few louder splashes are not startling; seamless loop | |
| `ambient.treasure_rush.waterfall` | Soft, never roaring; seamless loop | |
| `sfx.hazard.log_warn` | Three knocks, clearly a warning, not frightening | |
| `sfx.hazard.log_roll` | Reads as a log, not furniture | |
| `sfx.powerup.gain` | Bright and springy; not a 1-UP imitation | |
| `sfx.powerup.end` | A gentle fade, never a "you lost" | |
| `sfx.snappy.yawn` | Reads as a sleepy crocodile, not a dog; comic | |
| `sfx.snappy.splash` | Playful | |
| `sfx.learning.correct` | Warm and short; clearly different from `sfx.target.commit` and the doubloon | |
| `sfx.learning.retry` | Gentle; never "wrong", a buzzer or a sad fall; quieter than correct is fine | |
| `sfx.learning.complete` | Bright, smaller than quest complete; not a known tune | |
| `sfx.treasure.reveal` | A soft shimmer; distinct from the doubloon | |
| `sfx.key.discover` | Reads as a key; a sparkle would help (the alternative is sparklier) | |
| `sfx.reward.collect` | Pleasant, short; distinct from the doubloon | |
| `sfx.world.bridge_open` | Wooden and friendly; the mid-sound pause is not odd | |
| `ambient.treasure_rush.ocean` | Calm waves and gulls; no voices; seamless loop | |
| `ambient.treasure_rush.cave` | Calm, not oppressive; no hiss from the gain; drips not startling | |
| `ambient.treasure_rush.wind` | Soft wind, not breath | |

## 9. Authorized shared publication: exact steps

**Do none of this until the owner authorizes each step** (LAI 05's rule). Each step is
reversible in Django Admin (retire a version, roll back a sound release). Nothing writes to S3
without `--allow-shared-storage`, and the commands never publish on a shared environment.

**What to bring (never through Git):**

- **Models:** `/Coding/asset-sources/tr2-07b/models/` (10 GLBs, `Textures/colormap.png`, Kenney's
  licence file). The importer checks each source's SHA-256 against the pack declaration.
- **Sounds:** `/Coding/asset-sources/tr2-07b/audio/` (23 MP3s and `SHA256SUMS`) and
  `/Coding/asset-sources/tr2-07c/audio/` (10 MP3s and `SHA256SUMS`, the cove pack). The importer
  refuses any file whose SHA-256 differs from the declaration.

There is no allowlisted bootstrap task for these imports (`scripts/aws/bootstrap-django.sh` covers
`import-assets` for bundled files only). The transfer to the instance, for example a staging prefix
the owner approves, is an owner and LAI 05 decision. A new bootstrap task would be an
infrastructure change for LAI 05.

**On the instance, in the release's Django container** (`scripts/aws/manage-dev.sh connect` for
dev):

```bash
# 1. Report only; writes nothing.
python manage.py import_treasure_rush_environment --source <models dir> --category tr2-creek --dry-run
python manage.py import_sound_pack --pack tr2-creek-sounds --source <audio dir> --dry-run
python manage.py import_sound_pack --pack tr2-cove-sounds --source <cove audio dir> --dry-run

# 2. With the owner's authorization: store VALIDATED versions in S3 (never published by the command).
python manage.py import_treasure_rush_environment --source <models dir> --category tr2-creek --allow-shared-storage
python manage.py import_sound_pack --pack tr2-creek-sounds --source <audio dir> --allow-shared-storage
python manage.py import_sound_pack --pack tr2-cove-sounds --source <cove audio dir> --allow-shared-storage
```

3. **Django Admin, Asset library, Asset versions:** filter on the 43 ids (10 `tr2-*` models, 33
   sounds) and run **Publish selected versions**. The first published version becomes the default;
   in a fresh environment the stone and pad are published at their refitted sizes as version 1.
4. **Sound cues**, with authorization:
   `python manage.py seed_treasure_rush_sound --dry-run` (expect "Would create 33 cue(s)" in an
   environment with no Treasure Rush cues), then without `--dry-run`. It creates cues only for
   published audio.
5. **Django Admin, Sound library: Publish the sound library**, with the owner's authorization.
   Until then the game is silent, which is safe.
6. **Verify:** each id resolves in the play API's region catalog. For sound, the child-scoped
   region manifest (`/api/v1/children/<child>/audio/manifests/regions/crocodile-creek/`) lists the cues; locally
   `build_manifest("area", "crocodile-creek", ...)` lists 33.

**Local development (already done, repeatable):**

```bash
python manage.py import_treasure_rush_environment --source <models dir> --category tr2-creek --publish
python manage.py import_sound_pack --pack tr2-creek-sounds --source <audio dir> --publish
python manage.py import_sound_pack --pack tr2-cove-sounds --source <cove audio dir> --publish
python manage.py seed_treasure_rush_sound
```

A local machine that imported the older stone or pad (version 1 at the old size) gets a version 2
at the new size. Make it the default in Admin ("Make default").

## 10. Owner decisions needed

1. **Shared publication:** authorize each step in section 9: transfer, model import, sound import,
   the Admin publish, the cue seed and the sound release.
2. **Snappy:** option A (commission), B (in-house) or C (stand-in for now). Section 7.
3. **Listening pass:** who listens, and when (section 8.2).
4. **Music:** the three cove tracks and the course music. Choose between a composer commission
   and LAI 07 proposing CC0 tracks for approval. Nothing is sourced; the cues stay silent.
5. **Art direction for environment textures** (with LAI 04): stylized, posterised photographic, or
   flat colour. See section 5 and `docs/REALM_REDESIGN_ASSET_INVENTORY.md` section 7.

The realm leads have their own questions, which do not need the owner:
- **LAI 01:**
  - models for `tr2-nest-gem`, `tr2-ravine-rock`, `tr2-gate-curtain` and `tr2-number-post`, or boxes for the slice;
  - the bell cue mapping;
  - whether the doubloon pickup draws the model.
- **LAI 04:** naming `crate` and `nature-wood-log` in the #185 views.
