# Firepeak 2.0 asset and audio requirements

- **Status:** Proposed (identification only). Nothing is purchased, commissioned or generated without owner approval; intake follows the Asset Library and Sound Manager pipelines (LAI 07).
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01
- **Related ADRs:** ADR-028 (licensing), ADR-033
- **Related tickets:** #137 (TR2-07, LAI 07); Trello #244, #246, #247 (intake), #281 (LAI-ENV-09); Firepeak 2.0 epic, FP2-07 (see [FIREPEAK_2_IMPLEMENTATION_PLAN.md](FIREPEAK_2_IMPLEMENTATION_PLAN.md) section 4)
- **Canonical sources:** [asset standard](adventures/asset-standard.md), [audio standard](adventures/audio-standard.md), [firepeak/FIREPEAK_ASSET_INVENTORY.md](firepeak/FIREPEAK_ASSET_INVENTORY.md), [firepeak/FIREPEAK_AUDIO_INVENTORY.md](firepeak/FIREPEAK_AUDIO_INVENTORY.md), [regions/firepeak_assets.md](regions/firepeak_assets.md), [ASSET_LICENCES.md](ASSET_LICENCES.md)

## 1. Rules

The same as North Pole 2.0 (`docs/NORTH_POLE_2_ASSET_REQUIREMENTS.md` in PR #170,
section 1): reuse first, stable ids, missing assets never block play, captions always, original
or licensed only, tablet budgets as in the shipped inventory. Firepeak adds:

- **Friendly hazards:** glow-flow is bright orange-pink and bubbly, never realistic molten rock;
  rocks are rounded and cartoonish; steam is soft and white. No injury, smoke-darkness or scary
  imagery.
- Candidate sources (owner approval per pack): the owner-confirmed CC0 packs recorded in
  [ASSET_LICENCES.md](ASSET_LICENCES.md) and `lai/apps/assets/model_packs.py`.

## 2. Reused assets

### 2.1 Models (shipped ids, all stand-ins today)

| Existing ids | 2.0 use |
|---|---|
| `firepeak-professor-basalt`, `firepeak-kindle`, `firepeak-flint`, `firepeak-cinder`, `firepeak-ignis`, `firepeak-professor-ember` | The cast |
| `firepeak-lava-river`, `firepeak-lava-glow`, `firepeak-lava-stone`, `firepeak-stone-small`, `firepeak-stone-middle`, `firepeak-stone-big`, `firepeak-stone-platform`, `firepeak-gap-*` | Glow-flow, stepping stones, slabs (slice) |
| `firepeak-steam`, `firepeak-steam-pipe`, `firepeak-steam-valve`, `firepeak-valve-red`, `firepeak-valve-green`, `firepeak-valve-blue`, `firepeak-pipes`, `firepeak-sky-vent` | Steam lifts and valves (slice) |
| `firepeak-rock`, `firepeak-rock-sample` | Rock samples (slice) |
| `firepeak-cave-crystal`, `firepeak-crystal`, `firepeak-crystal-cluster-east`, `firepeak-crystal-cluster-west`, `firepeak-crystal-glow`, `firepeak-crystal-pedestal`, `firepeak-ember-crystal`, `firepeak-heart-crystal`, `firepeak-heart` | Caverns, crystals, the Heart |
| `firepeak-gear`, `firepeak-forge-switch`, `firepeak-circuit-lamp` | Ancient Forge |
| `firepeak-tree`, `firepeak-log`, `firepeak-path-marker`, `firepeak-map-sign`, `firepeak-sign`, `firepeak-campfire`, `firepeak-tent`, `firepeak-telescope`, `firepeak-arch`, `firepeak-summit`, `firepeak-volcano-main` | Trail, Basecamp, Summit |
| `firepeak-ember-shard`, `firepeak-shape-stone`, `firepeak-count-card`, `firepeak-story-stone` | Collectible and puzzle props |

### 2.2 Shared assets

Corrected 2026-12-01 against LAI 07's inventory (`docs/REALM_REDESIGN_ASSET_INVENTORY.md`, PR
#209):

| Asset | Source | 2.0 use |
|---|---|---|
| Breakable crate | The bundled Pirate Builder Bay `crate` | Breakable rocks (retextured) |
| `tr2-lily-raft` | Crocodile Creek props (PR #163) | Glow-flow rafts in S3 (re-tinted) |
| `tr2-spring-lily` | PR #163 | Spring pads, if a course uses them |
| `tr2-pattern-pad`, `tr2-stepping-stone` | PR #163 | Slab plates, sample pads and cooling stones, with engine-drawn faces (numbers, symbols) |
| `tr2-coconut-bell` | PR #163 | The pattern for the overhead valve wheels (bump targets) |
| `tr2-checkpoint-flag` | PR #178 (not merged) | Checkpoint flags; the shipped stand-in until #178 merges |
| One boots model | Shared with North Pole's Spring Boots | Pumice Boots |
| One lever model | Shared with North Pole's levers | The Open and Cool! levers |
| Player avatar | Shared | Unchanged |

### 2.3 Audio (shipped cue ids, no files yet)

LAI 07 proposes reusing the Crocodile Creek sound files under Firepeak cue ids: the same audio
asset, assigned in Sound Manager (PR #209). The cues are bounce, log roll and log warning (for the
rolling rocks), collectible (doubloon) and retry. No new file is needed for those cues.

`music.firepeak.realm`, `music.firepeak.finale`; `ambient.firepeak.landing`, `.forest`, `.lava`,
`.cave`, `.forge`, `.summit_wind`, `.heart`; `voice.firepeak.npc_greet`; the rest of the 19 cues
in `lai/apps/audio/firepeak_cues.py`.

## 3. Matrix

Priority: **S** slice (stand-ins acceptable), **P2..P6** the phase that needs it.

### 3.1 Models and animation

| Category | Item (proposed id) | Kind | Animation | Priority |
|---|---|---|---|---|
| Characters | Tam Okafor (`fp2-tam`) | New character | Idle, talk, demonstrate, cheer, scan | S |
| Characters | Dr. Mira Sol (`fp2-mira-sol`) | New character | Idle, talk, point, crouch-observe | P2 |
| Characters | Professor Basalt, Kindle | Reuse; new clips: point, cheer (Basalt); hop, sparkle (Kindle) | Clips | S |
| Terrain and materials | Basalt rock, cooled-stone, ash ground, river bank, terrace walls | 3 new materials, the rest reused | None | S |
| Environmental objects | Slab crane, research hut, river resonator, steam pipe runs | New props | Crane swing and lower; resonator glow | S |
| Interactive mechanisms | Overhead valve wheel (BUMP target), submit lever, plates, sample pads, numbered cooling stones | New or retextured | Wheel turn, lever pull, stone cool-down | S |
| Interactive mechanisms | Crystal mirror, beam receiver, gears, bellows, moulds, anvil, sensor posts, chart wall | New | Rotate, pump, glow | P3 to P4 |
| Educational targets | Pumice, obsidian and basalt samples with symbols; metre-marked slabs; number stones | New | Glow, wobble | S |
| Collectibles | Ember Sample (`fp2-ember-sample`, instanced), Field Journal specimen pickups, elemental crystals (Leaf, Fire, Earth, Sky), Pumice Boots | New | Spin, bob | S |
| Hazards (friendly) | Rolling rock (rounded), glow-flow bubbles | New | Roll, bubble | S |
| Tools | Expedition Scanner (held prop) | New | Sweep (off under reduced motion) | P2 |

### 3.2 Audio

| Category | Cue (proposed id) | Description | Priority |
|---|---|---|---|
| Music | `music.firepeak.fp2_river` | Adventurous hand drums, marimba, brass; loopable | S |
| Music | `music.firepeak.fp2_basecamp`, `.fp2_trail`, `.fp2_caverns`, `.fp2_station`, `.fp2_forge`, `.fp2_summit`, `.fp2_heart` | Course variations | P2 to P5 |
| Ambience | Reuse `ambient.firepeak.lava` (bubbling, gentle) | | S |
| Sound effects | `sfx.firepeak.fp2_crane_swing`, `.fp2_slab_drop`, `.fp2_valve_turn`, `.fp2_steam_whoosh`, `.fp2_rock_rumble`, `.fp2_rock_roll`, `.fp2_sample_bounce`, `.fp2_stone_cool`, `.fp2_resonator_ring`, `.fp2_sample_pickup`, `.fp2_too_toasty`, `.fp2_wrong_fizz` | Soft, non-startling; the rumble telegraph is clear but never loud | S |
| Sound effects | Scanner beep and reveal, crystal chimes, beam hum, bellows, anvil, wind on ledges | | P2 to P5 |
| Voice (optional) | Basalt, Tam, Kindle (sounds with captions), Mira Sol | Short lines, captions always; Polly only if the owner enables it | S (captions) |

### 3.3 Visual effects

| Effect | Use | Reduced motion | Priority |
|---|---|---|---|
| Glow-flow shader | River, channels (reuse the shipped plane) | Slower bubbling | S |
| Sparkle puff | Recovery | Smaller | S |
| Steam plumes | Lifts, valves | Fewer particles | S |
| Rock telegraph dust | Rolling rocks | Static marker instead of dust | S |
| Stone cooling | L4 success | Instant colour change | S |
| Crystal glow and beams | Caverns, finale | No flicker | P3 |
| Heart pulse to steady glow | Hub and finale | Fade only | P5 |

## 4. Coordination

- LAI 07 reviews after Crocodile Creek; questions go through LAI 05.
- The shipped Firepeak asset and audio intake (all ids missing) is not duplicated: 2.0 reuses
  whatever arrives for the shipped Places, and the stale "puzzleComplete never called" note in
  [FIREPEAK_AUDIO_INVENTORY.md](firepeak/FIREPEAK_AUDIO_INVENTORY.md) is reported to LAI 07 (the
  cues are now wired through `puzzleSolveCues`).
- New characters (Tam Okafor, Dr. Mira Sol) need owner approval of names, looks and voices first
  (FP2-O3).
