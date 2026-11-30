# Treasure Rush 2.0: Crocodile Creek asset readiness (TR2-07)

- **Status:** Development. Assets sourced, licensed and validated in local development only. Nothing is in shared storage, no sound release is published outside local development, and nothing is owner-accepted.
- **Owner:** Project owner (decisions); LAI 07 (assets); LAI 01 (runtime integration)
- **Last reviewed:** 2026-11-30, against `main` `d17b530f`
- **Related tickets:** GitHub #137, Trello #293 (TR2-07); #252 (cove cues); #279 (LAI-ENV-07); #124; LAI-JMP-01e. PRs: #163 (merged, P0 sourcing), this branch `feature/TR2-07b-creek-readiness`
- **Related documents:** [requirements matrix](TREASURE_RUSH_2_ASSET_REQUIREMENTS.md), [ASSET_LICENCES.md](ASSET_LICENCES.md), [ASSET_INTAKE_CHECKLIST.md](ASSET_INTAKE_CHECKLIST.md), [ASSET_LIBRARY.md](ASSET_LIBRARY.md) section 23, [audio inventory](audio/TREASURE_RUSH_AUDIO_INVENTORY.md), [creek feature page](regions/crocodile-creek.md)

This is the readiness record for the slice. It does not replace the requirements matrix; it says
where each required item stands. A merged pack definition is **not** a model in the deployed game:
the file must also be imported and published in that environment, and a scene must name it.

## 1. Readiness stages

| # | Stage | Meaning |
|---|---|---|
| 1 | Identified | A specific file, or the reuse of an existing asset, is chosen |
| 2 | Licence verified | The source page or licence file was read; CC0 or owned; recorded in `ASSET_LICENCES.md` |
| 3 | Definition merged | The pack declaration (model or sound) is on `main` |
| 4 | Validated locally | Prepared and passed the Asset Library's validation in local development |
| 5 | Published locally | Published version in a local database (and, for sounds, a local sound release) |
| 6 | Published shared | Published in a shared environment (dev or prod). **Needs the owner's authorization** |
| 7 | Runtime integrated | A scene on `main` names the asset id (or the cue is played) so it is drawn or heard |
| 8 | Owner accepted | The owner has seen or heard it in the game and accepted it |

Legend: ✅ done, 🔶 in this PR (not merged), ⏳ waiting, ❌ not available, n/a.

## 2. Models

| Item | Asset id | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | Next step and owner |
|---|---|---|---|---|---|---|---|---|---|---|
| Doubloons | `tr2-doubloon` | ✅ | ✅ | ✅ #163 | ✅ | ✅ | ⏳ | ⏳ | ⏳ | LAI 01 places `DOUBLOON_SPOTS` as pickups with `assetId` (ER-07 instancing is merged) |
| Numbered stepping stones | `tr2-stepping-stone` (+ `tr2-stone-mark`, drawn by the engine) | ✅ | ✅ | 🔶 refit | ✅ | ✅ | ⏳ | ⏳ | ⏳ | Refit to the 1.2 x 0.3 x 1.2 m stone box (section 4). LAI 01 adds `assetId` to `cc-stone-*` (increment 4) |
| Spring lilies | `tr2-spring-lily` | ✅ | ✅ | ✅ #163 | ✅ | ✅ | ⏳ | ⏳ | ⏳ | LAI 01 adds `assetId` to `cc-bounce-*` |
| Pattern pads | `tr2-pattern-pad` | ✅ | ✅ | 🔶 refit | ✅ | ✅ | ⏳ | ✅ placed | ⏳ | Refit to 1.0 m (LAI 01's request); the `cc-pad-*` placements already name it |
| Pattern pad drums (v3) | none | ❌ | n/a | n/a | n/a | n/a | n/a | n/a | n/a | No CC0 drum that fits a 1.1 x 0.45 x 1.1 m box; stand-in box (LAI 01) |
| Coconut bells | `tr2-coconut-bell` | ✅ | ✅ | ✅ #163 | ✅ | ✅ | ⏳ | ✅ placed | ⏳ | Placed; v3 BUMP boxes are 0.9 m, the model draws 0.6 m inside (section 4) |
| Breakable crates | `crate` (bundled, project-generated) | ✅ | ✅ owned | ✅ | ✅ | n/a bundled | ✅ bundled | ⏳ | ⏳ | ER-02 is merged, but no React view draws a breakable yet (LAI 01 / LAI 04) |
| Moving rafts | `tr2-lily-raft` | ✅ | ✅ | 🔶 | ✅ | ✅ | ⏳ | ⏳ | ⏳ | Plank raft fitted to the 2.4 x 0.4 x 2.4 m raft box; LAI 01 adds `assetId` to `cc-raft-*` |
| Rolling logs | `nature-wood-log`, `nature-wood-log-moss` (CC0, TR-ENV) | ✅ | ✅ | ✅ | ✅ | ✅ | not verified by LAI 07 | ⏳ | ⏳ | ER-03 is merged, but no React view draws a roller yet. The creek's two static logs use bundled `log-fallen`. No new asset (no duplicate) |
| Checkpoint flags | `tr2-checkpoint-flag` | ✅ | ✅ | 🔶 | ✅ | ✅ | ⏳ | ⏳ | ⏳ | Checkpoints draw a procedural flag today; drawing a model needs a checkpoint `assetId` in the view (LAI 01 / LAI 04) |
| Bouncing Coconut | `tr2-bouncing-coconut` | ✅ | ✅ | 🔶 | ✅ | ✅ | ⏳ | ⏳ | ⏳ | ER-04 abilities are merged; the pickup that grants it needs `assetId` (LAI 01) |
| Treasure chest | `treasure-chest` (bundled, `Open` clip) | ✅ | ✅ owned | ✅ | ✅ | n/a bundled | ✅ bundled | ⏳ | ⏳ | The creek chest draws the built chest; set `assetId: "treasure-chest"`, `openClip: "Open"` (LAI 01). No new asset |
| Secret cavern | `cave-mouth`, `cave-mouth-lit`, `glow-moss` (bundled) | ✅ | ✅ owned | ✅ | ✅ | n/a | ✅ bundled | ⏳ | ⏳ | ER-02's secret tunnel is not in the creek layout yet (LAI 01) |
| Jungle scenery | `foliage-tree`, `fern`, `reed` (bundled); palms, bushes, flowers, grass, logs (Asset Library, CC0) | ✅ | ✅ | ✅ | ✅ | ✅ | not verified by LAI 07 | ✅ trees, ferns, reeds | ⏳ | Optional upgrade: Quaternius "Fern" (CC0, downloaded, not imported). Section 6 |
| Waterfall | `tr2-waterfall` (P1) | ❌ | n/a | n/a | n/a | n/a | n/a | ⏳ plane | ⏳ | A scrolling-texture mesh needs the material runtime (LAI-ENV-04, #276). Until then a translucent plane (LAI 01) |
| Snappy | `tr2-snappy` | ❌ | n/a | n/a | n/a | n/a | n/a | ✅ stand-in | ⏳ | **Owner decision** (section 7). ANIMAL stand-in meanwhile |

**Totals:** 8 creek models in the pipeline (5 merged in #163, 3 added here). All 8 are
validated and published in local development. None is in shared storage. The pattern pad and
the coconut bell are already named by the creek scene; the rest wait for LAI 01's increment 4.

## 3. Sounds

All 23 files are in the sound pack `tr2-creek-sounds` (`apps/assets/sound_packs.py`). Each file is
SHA-256 pinned, imported through `upload_version`, published locally, made into a cue by
`seed_treasure_rush_sound` (23 created), and frozen in a local sound release. The creek's local
manifest (`build_manifest("area", "crocodile-creek", ...)`) lists all 23.

| Need | Cue | Priority | 1–5 | 6 Shared | 7 Runtime (played on `main`) | 8 Heard |
|---|---|---|---|---|---|---|
| Jumping | `sfx.player.jump` | P0 | ✅ | ⏳ | ✅ (`PlayerJumped`) | ⏳ |
| Landing | `sfx.player.land` | P0 | ✅ | ⏳ | ✅ | ⏳ |
| Bouncing | `sfx.platform.bounce` | P0 | ✅ | ⏳ | ✅ | ⏳ |
| Doubloon collection | `sfx.collect.doubloon` | P0 | ✅ | ⏳ | ⏳ LAI 01 | ⏳ |
| Checkpoints | `sfx.platform.checkpoint` | P0 | ✅ | ⏳ | ✅ | ⏳ |
| Water splashes | `sfx.water.splash` | P0 | ✅ | ⏳ | ⏳ LAI 01 | ⏳ |
| Gentle recovery | `sfx.player.recover` | P0 | ✅ | ⏳ | ✅ | ⏳ |
| Crate breaking | `sfx.crate.break` | P0 | ✅ | ⏳ | ⏳ (no breakable view yet) | ⏳ |
| Correct target | `sfx.target.commit` | P0 | ✅ | ⏳ | ⏳ LAI 01 | ⏳ |
| Coconut bells | `sfx.bell.ring_1` to `_3` | P0 | ✅ | ⏳ | ⏳ LAI 01 | ⏳ |
| Chest opening | `sfx.chest.open` (#252) | required | ✅ | ⏳ | ✅ (cove chest moment) | ⏳ |
| Adventure completion | `sfx.quest.complete` (#252) | required | ✅ | ⏳ | ✅ (quest complete moment) | ⏳ |
| Ambience: jungle | `ambient.treasure_rush.jungle` (#252) | required | ✅ | ⏳ | ⏳ creek zones (LAI 01) | ⏳ |
| Ambience: creek | `ambient.treasure_rush.creek` | P1 | ✅ | ⏳ | ⏳ creek zones (LAI 01) | ⏳ |
| Ambience: waterfall | `ambient.treasure_rush.waterfall` | P1 | ✅ | ⏳ | ⏳ grotto zone (LAI 01) | ⏳ |
| Rolling log warning | `sfx.hazard.log_warn`, `sfx.hazard.log_roll` | P1 | ✅ | ⏳ | ⏳ (hazard warning table, LAI 01) | ⏳ |
| Bouncing Coconut | `sfx.powerup.gain`, `sfx.powerup.end` | P1 | ✅ | ⏳ | ⏳ LAI 01 | ⏳ |
| Snappy | `sfx.snappy.yawn`, `sfx.snappy.splash` | P1 | ✅ | ⏳ | ⏳ (needs Snappy) | ⏳ |

**Still missing (not sourced):** 13 of #252's 16 required cove cues (ocean, cave and wind
ambience; the three music tracks; treasure reveal, key discover, reward collect, bridge open,
learning correct, retry and complete), and the P1 course music (`music.treasure_rush.course`,
`.finale`). These stay on #252 and the requirements matrix; nothing here duplicates them.

**Unsuitable or doubtful, for the listening pass:** `sfx.snappy.yawn` is a real dog's yawn and may
read as a dog, not a comic crocodile; `sfx.hazard.log_roll` is a chair rolling on a wooden floor (a
stand-in); `sfx.powerup.end` was chosen over a sound tagged "hurt", but it must not sound like a
failure; the creek ambience has a few louder transients; land is exactly 0.40 s (the matrix asks
for under 0.4 s).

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

**Sounds to wire (LAI 01 agreed):** `sfx.collect.doubloon`, `sfx.bell.ring_1..3`,
`sfx.target.commit` and `sfx.water.splash`, plus a Creek `REGION_AUDIO` entry. The creek has none
today, so it falls back to Treasure Cove's tables: its entry ambience is the cove's ocean. Proposed:
entry and the trailhead and shallows zones `ambient.treasure_rush.creek`, the ravine
`ambient.treasure_rush.jungle`, the grotto `ambient.treasure_rush.waterfall`; music stays the cove
cues until course music exists. The log, power-up and Snappy cues wait for their views.

**Not drawn yet by any view (LAI 04 / LAI 01):** breakables (ER-02), rollers (ER-03) and the
ability pickup (ER-04) have engine components but no React view that loads a model. The crate,
log and coconut models are ready for when they do.

## 5. Visual polish and performance audit

**Architecture used:** the creek is drawn by the established region-play runtime: flat water
planes, engine-bridge platforms with `assetId`, placements with stand-ins, and the generic Area
atmosphere (`docs/engine/AREA_ATMOSPHERE.md`). Terrain *materials* (ADR-074) cannot draw yet: the
material runtime is LAI-ENV-04 (#276), not merged. Nothing here needs a new renderer.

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
| `tr2-stepping-stone` | 52 | 7 | 364 | 1 | 512 px PNG | 298.6 KB |
| `tr2-spring-lily` | 372 | 3 | 1,116 | 2 | none | 22.9 KB |
| `tr2-pattern-pad` | 478 | 3 | 1,434 | 1 | 512 px PNG | 53.1 KB |
| `tr2-coconut-bell` | 98 | 3 | 294 | 2 | none | 8.7 KB |
| `tr2-lily-raft` | 224 | 2 | 448 | 2 | none | 14.9 KB |
| `tr2-checkpoint-flag` | 216 | 5 | 1,080 | 2 | none | 13.5 KB |
| `tr2-bouncing-coconut` | 76 | 1 to 3 | 228 | 1 | 512 px PNG (Kenney atlas) | 17.1 KB |
| **Total** | | | **about 9,100** | | **3 textures** | **442 KB** |

Every model is under its budget (under 1,000 tris for anything placed more than five times, under
5,000 otherwise; textures at most 512 px; files under 2 MB; no Draco; no skins or animations).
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

## 9. Authorized shared publication: exact steps

**Do none of this until the owner authorizes each step** (LAI 05's rule). Each step is
reversible in Django Admin (retire a version, roll back a sound release). Nothing writes to S3
without `--allow-shared-storage`, and the commands never publish on a shared environment.

**What to bring (never through Git):**

- **Models:** `/Coding/asset-sources/tr2-07b/models/` (8 GLBs, `Textures/colormap.png`, Kenney's
  licence file). The importer checks each source's SHA-256 against the pack declaration.
- **Sounds:** `/Coding/asset-sources/tr2-07b/audio/` (23 MP3s and `SHA256SUMS`). The importer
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

# 2. With the owner's authorization: store VALIDATED versions in S3 (never published by the command).
python manage.py import_treasure_rush_environment --source <models dir> --category tr2-creek --allow-shared-storage
python manage.py import_sound_pack --pack tr2-creek-sounds --source <audio dir> --allow-shared-storage
```

3. **Django Admin, Asset library, Asset versions:** filter on the 31 ids (8 `tr2-*` models, 23
   sounds) and run **Publish selected versions**. The first published version becomes the default;
   in a fresh environment the stone and pad are published at their refitted sizes as version 1.
4. **Sound cues**, with authorization:
   `python manage.py seed_treasure_rush_sound --dry-run` (expect "Would create 23 cue(s)" in an
   environment with no Treasure Rush cues), then without `--dry-run`. It creates cues only for
   published audio.
5. **Django Admin, Sound library: Publish the sound library**, with the owner's authorization.
   Until then the game is silent, which is safe.
6. **Verify:** each id resolves in the play API's region catalog. For sound, the child-scoped
   region manifest (`/api/v1/children/<child>/audio/manifests/regions/crocodile-creek/`) lists the cues; locally
   `build_manifest("area", "crocodile-creek", ...)` lists 23.

**Local development (already done, repeatable):**

```bash
python manage.py import_treasure_rush_environment --source <models dir> --category tr2-creek --publish
python manage.py import_sound_pack --pack tr2-creek-sounds --source <audio dir> --publish
python manage.py seed_treasure_rush_sound
```

A local machine that imported the older stone or pad (version 1 at the old size) gets a version 2
at the new size. Make it the default in Admin ("Make default").

## 10. Owner decisions needed

1. **Shared publication:** authorize each step in section 9: transfer, model import, sound import,
   the Admin publish, the cue seed and the sound release.
2. **Snappy:** option A (commission), B (in-house) or C (stand-in for now). Section 7.
3. **Listening pass:** who listens, and when (section 8.2).
4. **#252's 13 remaining cove cues** and the course music: whether LAI 07 sources them next.
   They are still required for Treasure Cove's audio acceptance.
