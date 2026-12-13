# Realm redesigns: asset inventory and reuse plan (LAI 07)

- **Status:** Planning. Nothing here is sourced, imported, purchased or commissioned. Each realm's design is still waiting for owner approval (gate D2), and runtime work waits for Crocodile Creek to be accepted (GitHub #136).
- **Owner:** Project owner (decisions); LAI 07 (assets); realm leads LAI 02 (Storykeeper Castle), LAI 03 (North Pole, Firepeak), LAI 01 (Pirate Builder Bay); LAI 05 (integration)
- **Last reviewed:** 2026-12-01, against `main` `d17b530f` and the open design PRs #177, #170 and #182
- **Related tickets:** GitHub #176 (SC-R13-05), #168 / #169 (North Pole 2.0), #179 / #180 (Firepeak 2.0), #137 (TR2-07); Trello #293 (TR2-07), #313 (North Pole 2.0 epic), #328 (Firepeak 2.0 epic), #280 (LAI-ENV-08), #281 (LAI-ENV-09)
- **Related documents:** [Pirate Builder Bay redesign](PIRATE_BUILDER_BAY_REDESIGN.md), [ASSET_LICENCES.md](ASSET_LICENCES.md), [ASSET_INTAKE_CHECKLIST.md](ASSET_INTAKE_CHECKLIST.md), [ENVIRONMENT_ASSETS.md](ENVIRONMENT_ASSETS.md), [Treasure Rush 2.0 asset requirements](TREASURE_RUSH_2_ASSET_REQUIREMENTS.md)

The realm design documents are still on their PR branches:
- `docs/STORYKEEPER_CASTLE_2_ASSET_REQUIREMENTS.md` (PR #177);
- `docs/NORTH_POLE_2_ASSET_REQUIREMENTS.md` (PR #170);
- `docs/FIREPEAK_2_ASSET_REQUIREMENTS.md` (PR #182).

They are cited by path and line, not linked, so this page does not break when they move. Each
realm's own requirements document stays the authority for *what* the realm needs. This page says
what LAI 07 can reuse, what is new, and what needs the owner.

## 1. Principle: model once, reuse everywhere

The four redesigns are built from the same mechanics as Crocodile Creek: answer stones, pads,
springs, breakables, bump targets, instanced collectibles, a power-up, rollers and checkpoints. Each
of these mechanics gets **one** model asset, re-tinted or re-materialled per realm. A realm never
gets a duplicate file for the same shape.

How a re-tint works without a new file:
- Engine-drawn faces such as `tr2-stone-mark` carry the letter or number.
- A per-realm material comes from LAI-ENV-04, once #276 lands.
- Until then, a tint or a stand-in.

| Shared item | Realms | One asset | Sound |
|---|---|---|---|
| Checkpoint flag | All four | `tr2-checkpoint-flag` (PR #178). The pennant is its own primitive, so it is recoloured per realm | `sfx.platform.checkpoint` |
| Answer stone | Castle letter stone; Firepeak number and cooling stones; Bay grid | `tr2-stepping-stone` (fills a 1.2 m box) | `sfx.target.commit` |
| Answer pad or plate | Castle flower and page plates; North Pole number, floor and counter pads; Firepeak plates and sample pads; Bay map grid | `tr2-pattern-pad` (1.0 m) | `sfx.target.commit`, `sfx.platform.bounce` |
| Spring | Castle dandelion zone; North Pole toy springs | `tr2-spring-lily` | `sfx.platform.bounce` |
| Breakable | Castle ink barrel; North Pole iced crate; Firepeak rock crate; Bay crates | Bundled `crate`, `barrel` / `prop-wooden-barrel` (re-tints) | `sfx.crate.break` |
| Bump target | Castle word block; North Pole part block and reset bell; Firepeak valve wheel | Each realm's own model on the `tr2-coconut-bell` bump pattern (shape differs per realm) | `sfx.target.commit`, `sfx.bell.ring_*` |
| Instanced collectible | `tr2-doubloon`; `np2-bow`; `fp2-ember-sample`; Castle Lost Letter | One instanced-pickup spec. Each realm needs its own small model (the shape is the realm's identity); PR #165 asks North Pole and Firepeak for one realm-neutral answer | `sfx.collect.doubloon` pattern |
| Power-up | Bouncing Coconut; Spring Boots (North Pole); Pumice Boots (Firepeak) | `tr2-bouncing-coconut` for Creek; **one boots model** for both North Pole and Firepeak | `sfx.powerup.gain`, `.end` |
| Raft | Creek; Firepeak glow-flow rafts | `tr2-lily-raft` (re-tinted basalt or wood) | `sfx.water.splash` |
| Rolling hazard | Creek log; Firepeak rolling rock; North Pole snowball | `nature-wood-log`. One generated rounded rock and one sphere for the other two | `sfx.hazard.log_warn`, `.log_roll` |
| Lever | North Pole big lever; Firepeak submit lever | One lever model | New: one lever-pull sound |
| Crane | Firepeak slab crane; Bay `pbb-crane` | One crane model | New: one crane-swing sound |
| Recovery puff | North Pole snow puff; Firepeak sparkle puff; Creek splash | One particle sprite (ENVIRONMENT_ASSETS PARTICLE role), tinted | `sfx.player.recover` |

The generic sounds (jump, land, bounce, splash, recover, checkpoint, collect, correct and retry)
are cue ids in `lai/apps/audio/treasure_rush_cues.py`, delivered in PR #178 and the later
cove-cue batch. They are regional *cues*, so another realm reuses the same audio asset under its
own cue (Sound Manager assignment), never a second copy of the file.

**Correction for the realm leads.** North Pole (`NORTH_POLE_2_ASSET_REQUIREMENTS.md:47`) and
Firepeak (`FIREPEAK_2_ASSET_REQUIREMENTS.md:39`) cite a "Creek breakable crate, spring pad and
checkpoint flag" from PR #163. In fact:
- PR #163 delivered `tr2-doubloon`, `tr2-stepping-stone`, `tr2-spring-lily`, `tr2-pattern-pad` and `tr2-coconut-bell`.
- The crate is the bundled Bay kit `crate`.
- The spring pad is `tr2-spring-lily`.
- The checkpoint flag is `tr2-checkpoint-flag`, from PR #178 (not merged).

## 2. Storykeeper Castle 2.0: Enchanted Gardens and scattered letters

- **Lead:** LAI 02.
- **Assets:** LAI 07, GitHub #176 (SC-R13-05).
- **Source:** `docs/STORYKEEPER_CASTLE_2_ASSET_REQUIREMENTS.md` on PR #177.

| Item (line) | Priority | Route |
|---|---|---|
| `sc2-letter-stone` (:74) | P0 | Reuse `tr2-stepping-stone`; the letter is engine-drawn (CR-4) |
| `sc2-flower-plate`, `sc2-page-plate` (:75, :77) | P0 | Reuse `tr2-pattern-pad`; a flower or page material later (LAI-ENV-08) |
| `sc2-word-block` (:76) | P0 | `crate` stand-in, then a generated block |
| `sc2-ink-barrel` (:78) | P0 | Re-tint `barrel` / `prop-wooden-barrel` |
| `sc2-story-page` (:79) | P0 | `clue-note` stand-in, then a generated flat quad |
| `sc2-dandelion` (:80) | P0 | `foliage-flower-*` stand-in (generated; the Quaternius `nature-flower-tropical-*` are quarantined, OD-18); CC0 search with OD-7 evidence |
| `sc2-garden-wall` (:56), `sc2-bandstand` (:59) | P0 | Kenney Castle Kit and Fantasy Town Kit, both CC0 and measured but not imported. **Owner decision CD-16** |
| `sc2-hedge-topiary` (:57) | P0 | `foliage-bush-*` (generated; the Quaternius `nature-bush-*` are quarantined, OD-18), then a generated topiary |
| `sc2-garden-ramp` (:58), `sc2-moonwell` (:60) | P0 | Generated gameplay geometry. The layout owns collision; the model is decorative |
| `sc2-wing-door` (:61) | P0 | Reuse `door` / `secret-door` |
| P1 mechanisms (:62–66) | P1 | Fantasy Town Kit, or generated |
| `sc2-undercroft-vault` (:67) | P2 | Kenney Modular Dungeon Kit (CD-16) |
| Story-world sets (:68) | P2 | CC0 kits first; a commission only with approval |
| Great Storybook (:84) | P1 | Bespoke hero prop: **commission or generated, owner decision** |
| Characters: Mo Bramble, Inkling (:90–91) | P0 | **Commission (owner).** Stand-ins: a `npc-harbor-master` variant and a generated ink blob |
| Tilly Tock (:92) | P1 | Quaternius CC0 character variant |
| Effects: ink drain, flying letters, word bloom, Lost Letter sparkle, page flight, dandelion seeds, lantern glow (:101–109) | P0–P1 | PARTICLE and SPRITE image profiles (ENVIRONMENT_ASSETS s.3). LAI 04 draws them |
| Audio, P0 (:118–135) | P0 | Fallbacks: `sfx.garden.letter_collect` uses the doubloon file, `sfx.word.block_bump` uses `sfx-target-commit`. New: `sfx.garden.bloom`, `.page_restore`, `.vines`, `sfx.inkling.peek` (Freesound CC0). Music beds `music.garden.explore` and `music.castle.restored` are **owner decisions** (section 6) |
| Narration | P0 | Mo needs a new Polly voice profile (CD-4) |

**`sc2-lost-letter` (settled by LAI 02, 2026-12-01).** It is a P0 model: the shared instanced
pickup (ER-07, about 20 per wing, under the doubloon pickup rules), with `tr2-doubloon` as its
stand-in. The final asset reshapes the coin as a letter tile. The "Lost Letter sparkle" effect and
`sfx.garden.letter_collect` belong to it and are not separate assets. The row is in section 3.3 of
`docs/STORYKEEPER_CASTLE_2_ASSET_REQUIREMENTS.md` (PR #177, `17e369f9`). The letters are placed as
data only (PR #206) until the bridge pickups (PR #184) land.

## 3. North Pole 2.0: the Great Toy Workshop

- **Lead:** LAI 03.
- **Assets:** LAI 07 (NP2-07).
- **Source:** `docs/NORTH_POLE_2_ASSET_REQUIREMENTS.md` on PR #170. S means the slice needs it.
- **Existing assets:** the 49 `north-pole-*` ids (:30–39) are all still stand-ins (`docs/north-pole/NORTH_POLE_ASSET_MANIFEST.md`).
- **Existing audio:** none of the 25 shipped cues in `north_pole_cues.py` has a file yet. That gap belongs to the shipped realm, not to 2.0.

| Item (line) | Need | Route |
|---|---|---|
| Iced crates, toy springs, checkpoint flags (:47) | S | `crate` re-tint, `tr2-spring-lily`, `tr2-checkpoint-flag` |
| Workshop floor and wall kit, gallery railings (:70) | S | Kenney Factory or Conveyor Kit (CC0) |
| Conveyor belt surface (:70) | S | A SURFACE texture with scrolling. The scroll is LAI 04's; the image is an image pack (section 7) |
| Gingerbread and candy-stripe materials (:71) | P2 | New materials. Snow and ice reuse `north-pole-snow-texture` |
| Toy shelves, ribbon racks, wrapping rolls, workbench, lift cage (:72) | S | Kenney Furniture or Fantasy Town (CC0) |
| Floor plate, counter pad, number/letter/shape pads (:73, :75) | S | `tr2-pattern-pad` with engine faces |
| Overhead part block, reset bell (:73) | S | `crate`-like block; the bell is the `tr2-coconut-bell` pattern, reskinned |
| Conveyor module, chute and bin, big lever, press display (:73) | S | Generated or Kenney Factory. The lever is shared with Firepeak |
| Track switch, train, scale, prism mirror, aurora engine (:74) | P3–5 | Later; the aurora engine is a hero prop |
| `np2-bow`, `np2-toy-token`, `np2-aurora-shard` (:76) | S | New small models on the instanced-pickup path |
| Spring Boots (:76) | S | The shared boots model (section 1) |
| Toy pit balls (:77) | S | Generated spheres; no asset file needed |
| Rolling snowball (:77) | P2 | Generated sphere |
| Characters Juno, Kip (6 clips), Captain Vega (:111) | S, S, P2 | **Commission (owner NP2-O3)** |
| Effects: snow puff, steam and sparkle, belt scroll, dust motes, aurora, snowfall (:95–100) | S–P2 | PARTICLE / SPRITE profiles; LAI-ENV-06 draws them |

**Audio (:84–89).**
- **Reused from the Creek pack** (the same file, a North Pole cue):
  - `np2_crate_break_ice` ← `sfx-crate-break`;
  - `np2_spring_boing` ← `sfx-platform-bounce`;
  - `np2_block_bump` ← `sfx-target-commit`;
  - `np2_reset_bell` ← `sfx-bell-ring-*`;
  - `np2_bow_pickup` ← `sfx-collect-doubloon`;
  - `np2_wrong_boop` ← `sfx-learning-retry`.
- **New sounds** (Freesound CC0): `np2_belt_loop`, `np2_lever_pull` (shared with Firepeak), `np2_counter_stamp`, `np2_press_stamp`, `np2_machine_start`, `np2_toy_pit_bounce`, `np2_plate_click`.
- **Music** (`music.north_pole.np2_workshop`): an owner decision (section 6).
- **Ambience:** reuses `ambient.north_pole.workshop`.

## 4. Firepeak 2.0: Lava River Crossing

- **Lead:** LAI 03.
- **Assets:** LAI 07 (FP2-07).
- **Source:** `docs/FIREPEAK_2_ASSET_REQUIREMENTS.md` on PR #182.
- **Existing assets:** the `firepeak-*` set (:28–35) is "Missing" per `docs/firepeak/FIREPEAK_ASSET_INVENTORY.md`.

| Item (line) | Need | Route |
|---|---|---|
| Rock crate, checkpoint flags (:39) | S | `crate` re-tint, `tr2-checkpoint-flag` |
| Glow-flow rafts (`FIREPEAK_2_VERTICAL_SLICE.md:56`, :77, :106) | S | **Missing from the asset doc.** Reuse `tr2-lily-raft` re-tinted |
| Basalt, cooled stone, ash materials (:59) | S | Image pack with CC0 textures (section 7); LAI-ENV-09 draws them |
| Slab crane, research hut, river resonator, steam pipe runs (:60) | S | The crane is shared with the Bay; the pipes are `firepeak-steam-pipe`; the hut is Kenney Fantasy Town (CC0); the resonator is generated |
| Valve wheel (:61) | S | Its own model on the bump pattern |
| Submit lever (:61) | S | Shared with North Pole |
| Plates and sample pads (:61) | S | `tr2-pattern-pad` |
| Numbered cooling stones (:61) | S | `tr2-stepping-stone` with a "cooled" material state |
| Samples: pumice, obsidian, basalt; metre-marked slabs (:63) | S | Generated simple shapes on the rock materials |
| `fp2-ember-sample`, journal pickups, 4 elemental crystals (:64) | S | Instanced-pickup path; small new models |
| Pumice Boots (:64) | S | The shared boots model |
| Rolling rock (:65) | S | ER-03 roller; one generated rounded rock |
| Glow-flow bubbles (:65) | S | Particle |
| Expedition Scanner (:66) | P2 | Bespoke hero prop: **owner decision** |
| Tam, Mira Sol (:98); new clips for Basalt and Kindle (:58) | S, P2, S | **Commission (owner FP2-O3)** |
| Later mechanisms (:62) | P3–4 | Later |

**Audio (:72–77).**
- **Reused:**
  - `fp2_sample_bounce` ← `sfx-platform-bounce`;
  - `fp2_rock_roll` ← `sfx-hazard-log-roll`;
  - `fp2_rock_rumble` ← `sfx-hazard-log-warn`;
  - `fp2_sample_pickup` ← `sfx-collect-doubloon`;
  - `fp2_wrong_fizz` ← `sfx-learning-retry`.
- **New sounds** (Freesound CC0): `fp2_crane_swing` (shared with the Bay), `fp2_slab_drop`, `fp2_valve_turn`, `fp2_steam_whoosh`, `fp2_stone_cool`, `fp2_resonator_ring`.
- **Needs care:** `fp2_too_toasty` is a warning, and it must never sound like a failure.
- **Music** (`music.firepeak.fp2_river`): an owner decision.
- **Ambience:** reuses `ambient.firepeak.lava`.

**Note for LAI 03.** `docs/firepeak/FIREPEAK_AUDIO_INVENTORY.md` still says "puzzleComplete never
called" (lines 94 to 96 of PR #182's copy). Please confirm that the note is stale.

## 5. Pirate Builder Bay redesign (LAI-2202)

- **Lead:** LAI 01.
- **New props:** LAI 07.
- **Source:** [PIRATE_BUILDER_BAY_REDESIGN.md](PIRATE_BUILDER_BAY_REDESIGN.md), section 6. The design is merged (#162); the owner's decisions PBB-1 to PBB-5 are still open.

| Item (line) | Route |
|---|---|
| Crates, barrels, rope coil, toolbox, mooring posts, shipwreck, planks, signposts (:95) | Existing bundled Bay kit. Nothing new |
| `pbb-cargo-hold` hatches in 3 to 4 colours with symbols (:96) | Kenney Pirate Kit (CC0), or generated. The symbols are engine-drawn (the `tr2-stone-mark` pattern) |
| `pbb-gangplank` (:97) | Kenney Pirate Kit, or `tr2-lily-raft` planks |
| `pbb-crane` (:97) | The shared crane (section 1) |
| Crew barrel lids (:98) | `barrel` plus an engine-drawn lid mark |
| `pbb-map-table` and grid tiles (:99) | Kenney Pirate Kit table; the tiles are `tr2-pattern-pad` |
| Doubloons (:100) | `tr2-doubloon` (exists) |
| `npc-pip` (:101) | Exists. **`npc-pip-pirate.glb` has no licence record: do not ship it** until the owner supplies provenance (LAI-ENV-02a) |
| Checkpoint per dock | `tr2-checkpoint-flag` |
| Cues (:102) | The 7 Creek cues, plus new `sfx.crate.pickup`, `sfx.crate.drop` and `sfx.hold.correct` (Freesound CC0; `hold.correct` may reuse `sfx-learning-correct`) |
| Splash recovery (:79, :156) | `sfx-water-splash`, ER-09 |

## 6. Needs an owner decision (purchase, commission or approval)

Nothing in this list is started. The rule for every item: no purchase, commission or AI
generation without the owner's approval, and a ledger row before use (ADR-028).

| Item | Realm | Why |
|---|---|---|
| Snappy | Creek | No CC0 crocodile exists (all found are CC-BY); see the Creek readiness record, section 7 |
| Mo Bramble, Inkling; final Quill, Orion, Ember; 8 story-world hosts | Castle | Named characters with a fixed look and animation set |
| Juno, Kip, Captain Vega | North Pole (NP2-O3) | The same |
| Tam, Mira Sol; new clips for Basalt and Kindle | Firepeak (FP2-O3) | The same |
| Great Storybook, Expedition Scanner, aurora engine | Castle, Firepeak, North Pole | Bespoke hero props |
| Music beds (every realm, and the Treasure Rush course music) | All | Original, consistent music is rarely CC0. A composer commission, or the owner's choice of CC0 library tracks |
| Importing the Kenney Castle, Fantasy Town and Modular Dungeon kits | Castle (CD-16); also North Pole and Firepeak props | CC0 and free, but a large import. It is an architecture call (the catalogue grows by hundreds of models), so it needs the owner's go-ahead |
| `npc-pip-pirate.glb` provenance | Bay | No licence record |

**Plausible CC0 sources** (no cost; licence checked per file, as for TR2-07):
- **Kenney:** Pirate, Factory or Conveyor, Furniture, Food, Castle, Fantasy Town and Modular Dungeon kits.
- **Quaternius:** nature packs and animated CC0 characters, as variants.
- **Poly Pizza:** CC0 items only.
- **Freesound:** CC0 for every mechanism sound.
- **ambientCG and Poly Haven:** CC0 surface textures (section 7).

## 7. Environment images (LAI-ENV) the realms share

Surfaces and sprites are image assets with an `ImageProfile` (ADR-074, `env-assets/1`), and
materials are `MaterialDefinition` rows over them. They are drawn by LAI-ENV-04 to 06, which are
LAI 04's and not started (Trello #276 to #278). Shared images:

| Image | Used by |
|---|---|
| Sand (dry and wet), grass, rock, mud and bank | Treasure Rush pilot (#279), Creek, Bay |
| Stone, cobblestone, wood planks | Castle (LAI-ENV-08), Bay, Creek dock |
| Basalt, cooled stone, ash | Firepeak (LAI-ENV-09) |
| Snow, ice; conveyor belt | North Pole (LAI-ENV-09) |
| One particle sheet each: sparkle, puff, smoke, flame, snowflake | All realms (recovery puff, rewards, weather) |
| Equirectangular sky, distant backdrop cards | All realms (LAI-ENV-06) |

**Open art-direction question (owner and LAI 04).** The game's models are stylized low-poly
(Kenney, Quaternius), while ambientCG and Poly Haven textures are photographic. #279 asks for
*stylized* seamless textures. The options:
- hand-painted or flat-colour stylized textures (fewer CC0 sources, or made in-house);
- photographic textures, simplified and desaturated (posterised) at preparation;
- vertex or flat colours only, until a style is chosen.

LAI 07 will not import photographic textures into realm content until this is decided.
