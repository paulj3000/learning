# North Pole 2.0 asset and audio requirements

- **Status:** Proposed (identification only). No asset or sound is purchased, commissioned or generated without owner approval; intake follows the Asset Library and Sound Manager pipelines (LAI 07).
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01
- **Related ADRs:** ADR-028 (licensing), ADR-033
- **Related tickets:** Treasure Rush 2.0 #137 (TR2-07, LAI 07); Trello #244, #246, #247 (asset intake), #281 (LAI-ENV-09 environment rollout); North Pole 2.0 epic, NP2-07 (see [NORTH_POLE_2_IMPLEMENTATION_PLAN.md](NORTH_POLE_2_IMPLEMENTATION_PLAN.md) section 4)
- **Canonical sources:** `docs/REALM_REDESIGN_ASSET_INVENTORY.md` (LAI 07, PR #209), [asset standard](adventures/asset-standard.md), [audio standard](adventures/audio-standard.md), [ASSET_LIBRARY.md](ASSET_LIBRARY.md), [ASSET_LICENCES.md](ASSET_LICENCES.md), [north-pole/NORTH_POLE_ASSET_MANIFEST.md](north-pole/NORTH_POLE_ASSET_MANIFEST.md), [north-pole/NORTH_POLE_AUDIO_INVENTORY.md](north-pole/NORTH_POLE_AUDIO_INVENTORY.md)

## 1. Rules

- Reuse before proposing anything new; every asset and cue is referenced by a stable id.
- A missing asset or sound never blocks play: stand-in shapes and silence are acceptable for the
  first playtest (asset standard A3, audio standard S6).
- Audio is never the only carrier of meaning; every voice line has a caption (S3, S7).
- Original or licensed under ADR-028 only. No characters, music or art from existing games or
  Christmas media.
- Kid-friendly, rounded, low-poly, tablet budgets as in the shipped manifest (GLB, under the
  per-asset triangle and texture budgets recorded there).
- **Candidate sources** for sourcing proposals (owner approval per pack still required): packs the
  owner has already confirmed as CC0 (Quaternius, 2026-11-14, `lai/apps/assets/model_packs.py`;
  Kenney packs recorded in [ASSET_LICENCES.md](ASSET_LICENCES.md)).

## 2. Reused assets

### 2.1 Models (the shipped North Pole manifest, all stand-ins today)

| Existing id | 2.0 use |
|---|---|
| `north-pole-workshop`, `north-pole-workshop-machine` | Workshop shell and machines (slice) |
| `north-pole-toy-train`, `north-pole-toy-blocks`, `north-pole-present` | Toys on belts, the build-the-toy train, gift parcels (slice) |
| `north-pole-elf-tinker` and the other `north-pole-elf-*` (Jingle, Peppermint, Frosty, Noel, Ginger, Polaris) | Supporting cast |
| `north-pole-santa`, `north-pole-mrs-claus` | Hub and finale |
| `north-pole-reindeer`, `north-pole-reindeer-calf`, `north-pole-stable` | Reindeer Rescue |
| `north-pole-snowy-pine`, `north-pole-snowbank`, `north-pole-snow-texture`, `north-pole-snow-platform` | Outdoor courses and the hub |
| `north-pole-ice-platform`, `north-pole-ice-formation` | Frozen Lake |
| `north-pole-gingerbread-house`, `north-pole-gingerbread-cookie`, `north-pole-cookie-platform`, `north-pole-peppermint-platform`, `north-pole-candy-cane`, `north-pole-candy-cane-tall` | Gingerbread Builder, Candy Cane Express, springs |
| `north-pole-observatory`, `north-pole-telescope` | Northern Lights Mystery |
| `north-pole-sleigh`, `north-pole-sleigh-bell`, `north-pole-lantern`, `north-pole-signpost`, `north-pole-christmas-tree`, `north-pole-christmas-lights`, `north-pole-christmas-star`, `north-pole-cottage`, `north-pole-bridge` | Hub, finale, props |

Not reused: `north-pole-snowman` (2.0 has no snowman character; it may stay as scenery only, NP-D6).

### 2.2 Shared and Treasure Rush 2.0 assets

| Asset | Source | 2.0 use |
|---|---|---|
| Breakable crate | The bundled Pirate Builder Bay `crate` | Iced crates (retextured or tinted) |
| `tr2-spring-lily` | Crocodile Creek props (TR2-07, PR #163) | Toy springs (re-tinted) |
| `tr2-pattern-pad`, `tr2-stepping-stone` | PR #163 | Counter pads, pattern pads and floor plates, with engine-drawn faces (numbers, shapes, symbols) |
| `tr2-coconut-bell` | PR #163 | The pattern for the overhead part blocks (bump targets) |
| `tr2-checkpoint-flag` | PR #178 (not merged) | Checkpoint flags; the shipped stand-in until #178 merges |
| One boots model | Shared with Firepeak's Pumice Boots (LAI 07, PR #209) | Spring Boots |
| One lever model | Shared with Firepeak's submit levers (PR #209) | The Run, Stamp and Test drive levers |
| Avatar, animations | Player avatar (shared) | Unchanged |

### 2.3 Audio (the shipped cue ids, no files exist yet)

LAI 07 proposes reusing the Crocodile Creek sound files under North Pole cue ids (the same audio
asset, a Sound Manager assignment, PR #209): crate break, bounce, target, bell, collectible
(doubloon) and retry. No new file is needed for those cues.

`music.north_pole.village`, `music.north_pole.forest`, `music.north_pole.celebration`; ambients
`ambient.north_pole.workshop`, `.forest`, `.lake`, `.stables`, `.gingerbread`, `.mountain_wind`,
`.observatory`, `.landing`, `.wind`; `voice.north_pole.npc_greet`; the shared `sfx.player.jump`
and `sfx.player.land`; the rest of the 25 cues in `lai/apps/audio/north_pole_cues.py`. 2.0 reuses
them where the location matches and adds the `np2` cues below.

## 3. Matrix

Priority: **S** needed for the slice playtest (stand-ins acceptable), **P2..P5** the phase that
needs it. Everything new is a proposal for owner approval.

### 3.1 Models and animation

| Category | Item (proposed id) | Kind | Animation | Priority |
|---|---|---|---|---|
| Characters | Juno Sparkwright (`np2-juno`) | New character | Idle, talk, demonstrate, cheer, point | S |
| Characters | Kip the snowpuff (`np2-kip`) | New character | Idle, peek, hop, sneeze, cheer, hide | S |
| Characters | Captain Marisol Vega (`np2-captain-vega`) | New character (human) | Idle, talk, point at map, cheer | P2 |
| Terrain and materials | Workshop floor and walls kit, belt texture (scrolling), gallery railings | New kit | Belt texture scroll | S |
| Terrain and materials | Snow, packed snow, ice, frozen lake (reuse `north-pole-snow-texture`), rock, gingerbread, candy stripe | Reuse plus 2 new materials | None | P2 |
| Environmental objects | Toy shelves, ribbon racks, wrapping-paper rolls, workbench, lift cage | New props | Lift cage moves | S |
| Interactive mechanisms | Conveyor belt module, chute and bin, floor plate, big lever, counter pad, overhead part block, reset bell, pattern press display | New props | Lever pull, plate press, block bump, press stamp | S |
| Interactive mechanisms | Track switch, train engine and cars, signpost arrow, scale, lantern stand, prism mirror, aurora engine | New props | Switch throw, wheels, mirror turn | P3 to P5 |
| Educational targets | Number and dot pads, shape floes, letter pads, house signs, constellation cards (symbols always paired with colour) | New props or decals | Glow, wobble | S (pads), P2+ |
| Collectibles | Gift bow (`np2-bow`), Toy Token (`np2-toy-token`), Aurora Shard (`np2-aurora-shard`), Spring Boots | New (the bow is instanced) | Spin, bob | S |
| Hazards (friendly) | Rolling snowball, soft toy pit balls | New | Roll, squash | P2 (snowball), S (pit) |
| Environmental effects | See 3.3 | | | |

### 3.2 Audio

| Category | Cue (proposed id) | Description | Priority |
|---|---|---|---|
| Music | `music.north_pole.np2_workshop` | Clockwork percussion, celesta, pizzicato; loopable | S |
| Music | `music.north_pole.np2_outdoors`, `.np2_lake`, `.np2_summit`, `.np2_observatory`, `.np2_finale` | Theme variations per course | P2 to P5 |
| Ambience | Reuse `ambient.north_pole.workshop` (adds belt hum layer) | | S |
| Sound effects | `sfx.north_pole.np2_belt_loop`, `.np2_crate_break_ice`, `.np2_spring_boing`, `.np2_plate_click`, `.np2_lever_pull`, `.np2_counter_stamp`, `.np2_press_stamp`, `.np2_block_bump`, `.np2_reset_bell`, `.np2_machine_start`, `.np2_bow_pickup`, `.np2_wrong_boop`, `.np2_toy_pit_bounce` | Short, soft, non-startling | S |
| Sound effects | Snow slide whoosh, skate glide, snowball roll and puff, train whistle, sleigh bells loop, aurora shimmer | | P2 to P5 |
| Voice (optional narration) | Juno, Kip (sound-only with captions), Captain Vega lines; Polly voices only if the owner enables Polly (the shipped realm is captions-only today) | Short lines, readable aloud | S (captions), voice optional |

### 3.3 Visual effects

| Effect | Use | Reduced motion | Priority |
|---|---|---|---|
| Snow puff | Recovery, crate break | Smaller, no scatter | S |
| Machine steam and sparkle | Correct answers | Static glow | S |
| Belt motion | Texture scroll | Slower | S |
| Indoor dust motes, warm light | Workshop mood | Off | S |
| Aurora | Finale and hub after Northern Lights | Fades in, no flicker | P5 |
| Snowfall | Outdoor courses (existing SNOW weather) | Lighter | P2 |

## 4. Coordination

- LAI 07 reviews this matrix after the Crocodile Creek items (Priority 1). Questions go through
  LAI 05.
- The slice can be playtested on stand-in shapes; the owner decides whether a slice playtest
  needs real models (NP2-O9).
- The shipped North Pole's own intake (Trello #244, #246, #247) and environment rollout
  (LAI-ENV-09, #281) are not duplicated here: 2.0 reuses whatever those deliver.
- New character designs (Juno, Kip, Captain Vega) need owner approval of names, looks and voices
  before any model work (NP2-O3; the Realm Stars epic, Trello #250).
