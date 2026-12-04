# Treasure Rush 2.0: asset, animation and audio requirements (LAI 07 handoff)

- **Status:** Design direction approved by the owner on 2026-11-28 (decisions O-1 to O-6 and O-8 to O-10, recorded in [the implementation plan](TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md), section 6; O-7, O-11 and O-12 are returned for review). Phase 1 authorized. Not yet implemented. LAI 07 sources and delivers (#137); stand-ins are sufficient for initial course development (owner).
- **Owner:** Project owner
- **Last reviewed:** 2026-11-28
- **Related ADRs:** ADR-028 (licensing), ADR-050 (Sound Manager, Proposed), ADR-057 (avatar), ADR-070 (GLB optimization), ADR-074 (environment images)
- **Related tickets:** Trello #293 (TR2-07), #252 (16 missing cove cues), #279 (LAI-ENV-07 environment pilot), #124 (Treasure Rush expansion), LAI-JMP-01e (avatar models)
- **Canonical sources:** [asset standard](adventures/asset-standard.md); [audio standard](adventures/audio-standard.md); [ASSET_LIBRARY.md](ASSET_LIBRARY.md); [ASSET_INTAKE_CHECKLIST.md](ASSET_INTAKE_CHECKLIST.md); [ASSET_LICENCES.md](ASSET_LICENCES.md); [audio/TREASURE_RUSH_AUDIO_INVENTORY.md](audio/TREASURE_RUSH_AUDIO_INVENTORY.md); [TREASURE_RUSH_ASSET_REQUIREMENTS.md](TREASURE_RUSH_ASSET_REQUIREMENTS.md) (current cove)

**Readiness (2026-11-30):** where each item stands, from licence to shared publication and
runtime, is in [TREASURE_RUSH_2_CREEK_ASSET_READINESS.md](TREASURE_RUSH_2_CREEK_ASSET_READINESS.md).
The "Exists?" column below is the state when the matrix was written.

This matrix adds to the existing lists; it does not duplicate them. The 16 required cove cues stay
on #252 and the environment surfaces stay on #279. Everything below is delivered through the
Asset Library and the Sound Manager.

## 1. Rules

- **Licences (ADR-028, intake checklist L1 to L3):** CC0, owner-made, commissioned, or a paid
  licence that allows in-app redistribution. No CC-BY (there is no parent-reachable attribution
  surface), NC, ND or SA. No AI-generated models, images or audio without owner sign-off. Every
  file recorded in `docs/ASSET_LICENCES.md`.
- **Original identity:** nothing that resembles a character, sound, tune or level from the
  reference games. Grumblebeard, Snappy and the Clatter Crabs are original designs.
- **Not in Git:** third-party files are uploaded to the Asset Library and served from it, never
  committed (ASSET_LICENCES, ASSET_LIBRARY section 23).
- **Gameplay geometry stays generated:** colliders come from the layout, not from a model
  (ADR-028). A model only draws.
- **Missing is safe:** every gameplay object has a stand-in shape (`scene.effects.standIns`,
  `STAND_IN_SHAPES`), and every missing sound is silence.
- **Budgets (provisional):** under 5,000 triangles per prop, under 1,000 for anything placed more
  than five times (doubloons, stones), under 500 for torches; one material where possible;
  textures at most 1024 px (512 for repeated props); files under 2 MB; no Draco; Meshopt and KTX2
  only when their switches are on (ADR-070).
- **Animation:** in place (no root motion), clip names from the vocabulary in
  `animationVocabulary.ts` (Idle, Walk, Talk, Wave, Point, Celebrate, ReactHappy, ReactConcerned,
  Open, Close, Activate, Run, Jump, Fall, Land).

## 2. Existing assets the slice reuses

| Need | Asset id | Source |
|---|---|---|
| Crates (breakable) | `crate` | Bundled |
| Barrels | `barrel`, `prop-wooden-barrel` | Bundled; Asset Library (CC0, when published) |
| Logs (rolling, low hops) | `log-fallen`, `nature-wood-log`, `nature-wood-log-moss` | Bundled; Asset Library (CC0) |
| Palm trees, jungle canopy | `nature-palm-tree-*`, `foliage-tree`, `fern`, `reed`, `lily-pad`, `mushroom-cluster`, `glow-moss` | Asset Library; bundled |
| Rocks | `rock`, `standing-stone` | Bundled |
| Cave entrance | `cave-mouth`, `cave-mouth-lit` | Bundled |
| Chest | `treasure-chest` (`Open` clip) | Bundled |
| Signposts | `signpost` | Bundled |
| Gem | `collectible-gem` | Bundled |
| Rope, planks | `rope-coil`, `bridge-plank`, `bridge-plank-repaired` | Bundled |
| Pip | `npc-pip` (Idle, Talk, Wave) | Bundled. `npc-pip-pirate` has no recorded licence: do not ship it |

## 3. Requirements matrix

Priority: **P0** slice must-have to feel right (a stand-in is playable but weak); **P1** slice
nice-to-have; **P2** later courses.

### 3.1 Models

| Asset (proposed id) | Gameplay purpose | Type | Collision | Animation | Licence | Exists? | Priority | Fallback |
|---|---|---|---|---|---|---|---|---|
| `tr2-doubloon` | Doubloon trails (about 20 per course) | Model, under 300 tris, instanced | Pickup radius only | Idle spin (engine-driven, still under reduced motion) | CC0 or commissioned | No (gap) | P0 | Recoloured `collectible-gem` or a STAR stand-in |
| `tr2-stepping-stone` (numbered face via decal) | L1 number stones | Model plus numeral/dot decals | Layout box 1.2 x 1.2 m | None; glow by material | CC0 or generated | No (STONE stand-in today) | P0 | STONE stand-in. Since layout version 2 (#128) the number and glow show on a flat placement on each stone top, `tr2-stone-mark` (MARKER stand-in, 0.8 x 0.8 m), which stays the label carrier when the model ships |
| `tr2-snappy` | Snappy the crocodile | Rigged character | Layout collider when he is a bridge | Idle (sleep), ReactHappy (tail splash), Activate (roll over into a bridge), Celebrate | Commissioned or CC0 | No (ANIMAL stand-in) | P0 | ANIMAL stand-in |
| `tr2-spring-lily` | Bounce pads (1.6 x 1.6 m tops as built) | Model | Layout box | Activate (squash) | CC0 or generated | No | P0 | Platform box with a ring |
| `tr2-lily-raft` | Moving platforms | Model | Layout box | None | CC0 or generated | No | P1 | `lily-pad` scaled or a box |
| `tr2-pattern-pad` | L2 pattern bounce pads with a symbol or number face | Model plus decals | Layout box | Activate | CC0 or generated | No | P0 | Pad box with a label |
| `tr2-coconut-bell` | L3 grotto bells (head bump) | Model | Layout box | Activate (swing) | CC0 or generated | No (LANTERN stand-in) | P0 | LANTERN stand-in |
| `tr2-bouncing-coconut` | Power-up pickup | Model | Pickup radius | Idle bob | CC0 or generated | No | P1 | STAR stand-in |
| `tr2-checkpoint-flag` | Checkpoint flags | Model | None | Activate (unfurl) | CC0 or generated | Procedural FLAG today | P1 | Procedural flag |
| `tr2-log-chute` | Rolling log source | Model | Layout box | None | CC0 or generated | No | P1 | `wood-pile` |
| `tr2-treehouse`, `tr2-rope-bridge` | Canopy route | Kit pieces | Layout boxes | None (sway is engine-driven) | CC0 kit | No | P1 | Platform boxes and `bridge-plank` |
| `tr2-waterfall` | Grotto waterfall | Mesh plus scrolling texture | None (gate collider in layout) | Texture scroll (slower under reduced motion) | CC0 or generated | No | P1 | Translucent plane |
| `tr2-trail-portal` | Cove to course transition | Model (a jungle arch) | Trigger | Idle glow | CC0 or generated | `archway` exists | P1 | `archway` |
| `tr2-grumblebeard` | Rival at story points | Rigged character | None | Idle, Talk, ReactConcerned (grumble), Celebrate (comic), Point | Commissioned (original design) | No | P2 (not in the slice) | FIGURE stand-in |
| `tr2-clatter-crab` | Crew gag | Rigged small character | None | Walk, Idle | CC0 or commissioned | No | P2 | ANIMAL stand-in |
| `tr2-sailing-boat` (repairable) | Shipwreck Run | Model with damaged and repaired variants from one producer | Layout | Open/Close for holds | CC0 kit or commissioned | `shipwreck` rowboat only | P2 | `shipwreck` |
| `tr2-cargo-*` (crates, barrels, sacks) | Carry and deposit | Models | Carry collider | None | CC0 | Partly (`crate`, `barrel`) | P2 | Existing crate and barrel |
| `tr2-temple-*` (plates, rotating blocks, lifts, boulder) | Temple Trials | Kit | Layout | Activate | CC0 kit | Partly (`archway`, carvings) | P2 | BOX, GEAR, SWITCH stand-ins |
| `tr2-machine` | Sunstone Cavern | Model | Layout | Activate, idle wobble | Commissioned | No | P2 | PIPE, VALVE, GEAR stand-ins |
| `tr2-lighthouse` | Finale and hub landmark | Model, lit and unlit states from one producer | Layout | Light on (emissive) | CC0 or commissioned | No | P2 | Procedural tower |
| Player avatars (Fox, Owl, Otter, Dragon, Robot, Mermaid) | Every course | Rigged characters | Footprint is code | Idle, Walk, Run, Jump, Fall, Land, Celebrate | CC0, owned or commissioned | No (LAI-JMP-01e) | P1 (platforming reads much better with a real avatar) | Procedural explorer |
| Pip clips Cheer and Point | Celebrations, demonstrations | Animation additions | None | Celebrate, Point | Same producer as `npc-pip` | Missing (#124) | P1 | Wave |

### 3.2 Audio

The 16 required cove cues (#252: ambience ocean, jungle, cave, wind; music explore, puzzle,
victory; chest open, treasure reveal, key discover, reward collect, bridge open, learning correct,
retry and complete; quest complete) remain required. 2.0 adds:

| Cue (proposed id) | Purpose | Format | Priority | Fallback |
|---|---|---|---|---|
| `sfx.player.jump`, `sfx.player.land` | Jump feel (already optional cues) | Mono MP3, under 0.4 s | P0 | Silence |
| `sfx.platform.bounce` | Bounce pads (already optional) | Mono | P0 | Silence |
| `sfx.platform.checkpoint` | Flag reached (the existing optional cue; there is no `sfx.course.*` id) | Mono | P0 | Silence |
| `sfx.player.recover` | Recovery (already optional) | Mono, gentle | P0 | Silence |
| `sfx.collect.doubloon` | Doubloon pickup (reserved `coin` cue exists) | Mono, a short rising chime; pitch steps along a trail | P0 | Silence |
| `sfx.water.splash` | Falling in the creek | Mono, soft | P0 | Silence |
| `sfx.crate.break` | Breakable crate | Mono, a soft wooden pop, not violent | P0 | Silence |
| `sfx.target.commit` | A stone, pad or bell commits | Mono, a soft tone | P0 | Silence |
| `sfx.powerup.gain`, `sfx.powerup.end` | Bouncing Coconut | Mono | P1 | Silence |
| `sfx.hazard.log_warn`, `sfx.hazard.log_roll` | Rolling log telegraph (needed for the warning to be heard, not only seen) | Mono | P1 | Visual dust only |
| `sfx.bell.ring_1` to `_3` | L3 grotto bells, three pitches | Mono | P0 | Silence (with a visual swing) |
| `sfx.snappy.yawn`, `sfx.snappy.splash` | Snappy's reactions | Mono, comic, never menacing | P1 | Silence |
| `ambient.treasure_rush.waterfall`, `ambient.treasure_rush.creek` | Course ambience | Stereo loop | P1 | The existing jungle loop |
| `music.treasure_rush.course` | Course music, upbeat and original | Stereo loop, -18 LUFS | P1 | `music.treasure_rush.explore` |
| `music.treasure_rush.finale` | Chest and celebration | Stereo, short | P1 | `music.treasure_rush.victory` |

Rules: Sound Manager cue ids map to audio asset ids (dots and underscores to dashes); a sound
release is published by staff; per-child mute and volume and `reducedIntensity` are respected;
Pip's voice is Polly (off locally). Celebration sounds never imitate a slot machine or a loot box.

### 3.3 Visual effects

| Effect | Status | Reduced motion |
|---|---|---|
| Splash particles on water entry | Engine particles exist | Count 0.4x, speed 0.3x (existing) |
| Crate burst into doubloons | New (uses particles) | A fade instead of a burst |
| Doubloon sparkle trail | New | Still glow |
| Checkpoint flag unfurl | New | Instant |
| Log dust telegraph | New | Kept (it is a warning), slower |
| Chest celebration (confetti) | Not found; new | Still confetti, no motion |
| Waterfall parting | New | Fade |

## 4. Coordination

| Existing work | How 2.0 uses it | Owner |
|---|---|---|
| #252: 16 required cove cues | Unchanged; still required, still tracked there | LAI 07 sources, LAI 01 wires |
| #279 / LAI-ENV-07: environment pilot (sand, shells, starfish, footprints, treasure X, distant islands) | The hub and the creek course use the same surfaces; no second texture set | LAI 01 (pilot), LAI 07 |
| #124: Treasure Rush expansion (Pip clips, key and pedestal art, puzzle kinds) | Pip Cheer and Point carried into the matrix above; no duplicate card | LAI 07 |
| LAI-JMP-01e: avatar models | P1 for the slice | LAI 07 |
| `docs/ASSET_INTAKE_CHECKLIST.md` | New rows for the P0 and P1 items above | LAI 07 |
