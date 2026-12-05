# Storykeeper Castle 2.0: asset, animation and audio requirements (LAI 07 handoff)

- **Status:** Proposed. Requirements only, batched to LAI 07 through LAI 05 after the Crocodile Creek items. Nothing is to be purchased, commissioned or generated without owner approval. Stand-ins are enough for the first playable slice (the Treasure Rush 2.0 precedent).
- **Owner:** Project owner
- **Last reviewed:** 2026-11-30 (against `main` `d17b530f`)
- **Related ADRs:** ADR-028 (licensing and castle art), ADR-049 (speech), ADR-050 (Sound Manager, Proposed)
- **Related tickets:** SC-R13-05 (this handoff); SC-R06 (Trello #165) and SC-R12 (Trello #171), which own the shipped castle's 18 cues; LAI-ENV-08 (castle environmental rollout, Trello #280); TR2-07 (GitHub #137)
- **Canonical sources:** [asset standard](adventures/asset-standard.md); [audio standard](adventures/audio-standard.md); [NPC standard](adventures/npc-standard.md); [ASSET_LIBRARY.md](ASSET_LIBRARY.md); [ASSET_INTAKE_CHECKLIST.md](ASSET_INTAKE_CHECKLIST.md); [ASSET_LICENCES.md](ASSET_LICENCES.md); [regions/storykeeper_castle_asset_manifest.md](regions/storykeeper_castle_asset_manifest.md); [audio/STORYKEEPER_CASTLE_AUDIO.md](audio/STORYKEEPER_CASTLE_AUDIO.md); [MODELS_NEEDED.md](MODELS_NEEDED.md)

## 1. Rules

- Sources: CC0, owner-made, owner-commissioned or a paid licence permitting redistribution
  (intake rule L1); no CC-BY, NC, ND or SA; AI-generated files only with owner sign-off (L2); a
  ledger row in `ASSET_LICENCES.md` before use (L3); audio calm (L5).
- Original identity: nothing resembling a commercial character, game, film or brand (P14).
- Through the Asset Library and Django Admin only; ids, never URLs; no new binaries in Git
  (asset standard A1 to A8, section 11).
- Gameplay geometry (plates, stones, blocks with state pairs) stays generated so colliders and
  state pairs keep identical vertices.
- Missing assets never block play: stand-in shapes and silence.
- Budgets: up to 200 KB per prop, 2 MB per character (castle art direction, section 7); wings
  within about 150 draw calls each.
- Animation vocabulary for NPCs: Idle, Talk, Wave, Point, Celebrate, ReactConcerned, Walk
  (NPC standard, section 8).
- Proposed ids use the `sc2-` prefix; cue ids use `<channel>.<group>.<name>`.

## 2. Existing assets to reuse first

| Need | Asset id | Source |
|---|---|---|
| Castle structure and furniture | `wall-stone`, `archway`, `door`, `secret-door` / `-ajar`, `bookshelf` / `-ajar`, `reading-table`, `lectern`, `writing-desk`, `story-book-shelved`, `wall-sconce` / `-lit`, `hearth` / `-lit`, `tapestry`, `portrait-frame` | Castle kit (generated), `manifest.ts` |
| Floors | `ground-tile-stone`, `ceiling-tile` | KayKit CC0 |
| Clues and carvings | `clue-diary`, `clue-map`, `clue-note`, `star-carving`, `moon-carving`, `carving-worn` / `-revealed` | Castle kit |
| Mechanism parts | `rod-rack`, `rod-silver`, `rod-iron`, `rod-brass` | Castle kit |
| Garden | `ground-tile-moss`, `path-forest`, `fern`, `flower-cluster`, `flower-patch-bare` / `-bloomed`, `mushroom-cluster`, `log-fallen`, `lily-pad`, `glow-moss`, `standing-stone`, `foliage-tree`, `foliage-bush`, `nature-bush-*`, `nature-grass-*` | Wonderwild kit; Kenney CC0; Asset Library CC0 |
| Platforms and pads | `tr2-stepping-stone`, `tr2-spring-lily`, `tr2-pattern-pad` | Asset Library CC0 (TR2) |
| Breakables and props | `crate`, `barrel`, `prop-wooden-barrel`, `treasure-chest` (clip `Open`), `collectible-gem`, `rock` | Bay kit; Asset Library |
| Collectible shape | `tr2-doubloon` | Asset Library CC0 |
| NPC stand-in bodies | `npc-quill` (generated), `npc-professor-ticktock` (Quaternius CC0, Orion stand-in), `npc-harbor-master` (CC0), `npc-pip` (Ember stand-in) | Existing |
| Shared sound effects | `sfx-player-jump`, `-land`, `-recover`, `sfx-platform-bounce`, `-checkpoint`, `sfx-water-splash`, `sfx-crate-break`, `sfx-target-commit`, `sfx-bell-ring-1..3` | CC0, ledger (TR2-07) |
| Shared cues | `sfx.learning.correct`, `.retry`, `sfx.quest.complete`, `sfx.treasure.reveal`, `sfx.reward.collect` | `treasure_rush_cues.py` |
| Narration | Voice profiles `keeper-quill`, `narrator`, `tutor`; castle speech line pattern | `seed_speech_voices.py`, `castle_lines.py` |

**CC0 kits already measured but not imported** (`MODELS_NEEDED.md`, section 8): Kenney Castle
Kit 2.0 (76 models), Fantasy Town Kit 2.0 (167), Modular Dungeon Kit 1.0 (39). Importing them is
the cheapest route to castle wings, the Undercroft and the Mixed-Up Market (decision CD-16). Importing
any of them reverses the owner's 2026-08-28 decision that no third-party castle kit is imported
(`STORYKEEPER_CASTLE_3D_ROADMAP.md`, "Third-party asset kits"). It also needs a test strategy for
textured models, because today's loader tests rely on the generated models having no textures.
The shipped castle's generated kit is not part of this decision.

## 3. Requirements matrix

Priority: **P0** the slice, **P1** Phases 3 and 4, **P2** Phases 5 and 6.

### 3.1 Castle environments and structures

| Asset (proposed id) | Purpose | Type | Collision | Animation | Licence route | Exists? | Priority | Fallback |
|---|---|---|---|---|---|---|---|---|
| `sc2-garden-wall` | Gardens boundary | Modular wall | Solid | None | Kenney Castle Kit 2.0 | Kit measured | P0 | `wall-stone` |
| `sc2-hedge-topiary` | Book-spine hedges on the terraces | Prop set (3 heights) | Solid | None | Generated | No | P0 | `foliage-bush` |
| `sc2-garden-ramp` | Terrace ramps with railings | Generated gameplay geometry | Walkable | None | Generated | No | P0 | Stand-in box |
| `sc2-bandstand` | Finale stage | Prop | Walkable deck, solid posts | None | Generated or Fantasy Town Kit | No | P0 | Stand-in |
| `sc2-moonwell` | Finale centre | Prop | Solid rim | Glow state pair | Generated | No | P0 | `standing-stone` |
| `sc2-wing-door` | Hub door hooks D1 to D6 | Prop with state pair | Trigger | Open | Generated | `door`, `secret-door` exist | P0 | `door` |
| `sc2-bookcase-turning` | Clockwork Library turning shelves | Gameplay mechanism | Per state (CR-1) | Turn | Generated | No | P1 | `bookshelf` |
| `sc2-shelf-lift` | Library lifts | Moving platform | Walkable | None | Generated | No | P1 | Stand-in |
| `sc2-workbench`, `sc2-sorting-machine`, `sc2-conveyor` | Wordsmith Workshop | Props | Solid; conveyor force | Belt scroll | Generated or Fantasy Town Kit | No | P1 | Stand-ins |
| `sc2-clock-face`, `sc2-cog-platform`, `sc2-cog-lift` | Clock Tower | Mechanism and platforms | Walkable | Rotate (ER-11) | Generated | No | P1 | Stand-ins |
| `sc2-telescope-ring` | Star Stair | Mechanism | Solid | Rotate | Generated | No | P1 | `rod-rack` |
| `sc2-undercroft-vault` set | Undercroft arches, braziers, vault door | Modular set | Solid | Brazier light state | Kenney Modular Dungeon Kit | Kit measured | P2 | `wall-stone`, `archway` |
| Story-world sets (8) | One per world | Modular sets | Mixed | Mixed | CC0 kits first, commission only with approval | No | P2 | Stand-ins |

### 3.2 Furniture, books and magical objects

| Asset (proposed id) | Purpose | Type | Collision | Animation | Exists? | Priority | Fallback |
|---|---|---|---|---|---|---|---|
| `sc2-letter-stone` | Letter Leap stones with a letter face (face drawn by the puzzle layer, CR-4) | Gameplay platform | Walkable top | Sink and rise | No (`tr2-stepping-stone` base) | P0 | `tr2-stepping-stone` |
| `sc2-flower-plate` | Flower Gate plates | Gameplay plate | Walkable | Droop, bloom | No | P0 | `tr2-pattern-pad` |
| `sc2-word-block` | Floating word blocks | Gameplay block | Solid underside for bump | Wobble, open | No | P0 | `crate` |
| `sc2-page-plate` | Missing Page plates | Gameplay plate | Walkable | Glow | No | P0 | `tr2-pattern-pad` |
| `sc2-ink-barrel` | Breakable ink barrel | Breakable | Solid until broken | Burst | No (`barrel` re-tint) | P0 | `barrel` |
| `sc2-story-page` | The page collectible and flying page | Prop | None | Flutter | No | P0 | `clue-note` |
| `sc2-lost-letter` | Lost Letter collectible: one shared instanced mesh (ER-07, about 20 per wing) under the Doubloon pickup rules; the sparkle (section 3.4) and `sfx.garden.letter_collect` belong to it | Pickup | Trigger | Spin and bob; sparkle | No (`tr2-doubloon` base, re-shaped as a letter tile) | P0 | `tr2-doubloon` |
| `sc2-dandelion` | Dandelion Puff pickup | Pickup | Trigger | Sway | No | P0 | `flower-cluster` |
| `sc2-word-book` | Carryable books for Word Shelves | Carryable | Solid | None | No (`story-book-shelved` base) | P1 | `story-book-shelved` |
| `sc2-gear` | Carryable gears | Carryable | Solid | Spin | No | P1 | `rod-brass` |
| `sc2-lantern` | Lantern Light pickup | Pickup | Trigger | Flicker | No | P2 | `wall-sconce-lit` |
| Great Storybook chapter book | 3D book on the dais with chapter spreads (CD-7) | Prop | Solid | Page turn | No (procedural boxes today) | P1 | Existing procedural book |

### 3.3 Characters

| Character (proposed id) | Purpose | Clips | Exists? | Priority | Fallback |
|---|---|---|---|---|---|
| `npc-mo-bramble` | Gardener (slice) | Idle, Talk, Wave, Point, Celebrate, Walk | No | P0 | `npc-harbor-master` variant |
| `npc-inkling` | The mystery creature | Idle, Walk, Peek, Wave, Celebrate (Peek maps to ReactConcerned if absent) | No | P0 | A simple generated ink blob |
| `npc-tilly-tock` | Clockmaker's apprentice | Idle, Talk, Wave, Point, Celebrate, Walk | No | P1 | Quaternius CC0 variant |
| Final Keeper Quill, Professor Orion, Ember | Existing owner TODOs (ADR-028) | Existing vocabulary | Stand-ins | P1 | Existing stand-ins |
| Story-world hosts (8) | One per world | Standard vocabulary | No | P2 | CC0 modular bodies |

Bespoke character models are the most expensive items; each needs the owner's approval to
commission (decision CD-16).

### 3.4 Environmental effects

| Effect | Purpose | Reduced motion |
|---|---|---|
| Ink drain (grey to colour) on a world change (CR-3) | Every restoration | Slow fade |
| Letters flying back onto signs | Restoration feedback | Instant appear |
| Bloom in the shape of a word | Garden success | Fade |
| Lost Letter sparkle | Collectible readability | Static glow |
| Page flight | Finale | Fade out and in |
| Dandelion seeds | Ability zone | Off |
| Lantern glow (CR-6) | Undercroft | Static |

Effects use the engine particle system with tier budgets; no screen shake, no confetti bursts.

### 3.5 Music and ambience

| Cue | Purpose | Format | Priority | Fallback |
|---|---|---|---|---|
| The 18 existing castle cues (`ambient.castle.*`, `music.castle.explore`, `.story`, `sfx.castle.*`, `ui.castle.door`) | The hub; currently silent. **Not owned by 2.0:** delivered through SC-R06 and SC-R12 (section 4). 2.0 only depends on them | MP3, -16 LUFS effects, -20 LUFS music and beds | Dependency, not a 2.0 deliverable | Silence |
| `ambient.garden.day` | Gardens bed | MP3, -20 LUFS | P0 | `ambient.castle.hall` |
| `music.garden.explore` | Gardens music | MP3, -20 LUFS | P0 | `music.castle.explore` |
| `music.castle.restored` | Stinger for a restored page | MP3 | P0 | `sfx.quest.complete` |
| `ambient.library.clockwork`, `ambient.workshop.machines`, `ambient.tower.clock`, `ambient.stair.night`, `ambient.undercroft.warm` | Wing beds | MP3 | P1, P2 | `ambient.castle.hall` |
| `music.<wing>.explore` (5) | Wing music | MP3 | P1, P2 | `music.castle.explore` |
| `music.castle.finale` | The ending | MP3 | P2 | `music.castle.story` |

### 3.6 Sound effects

| Cue | Purpose | Priority | Fallback |
|---|---|---|---|
| `sfx.garden.bloom` | Flowers bloom | P0 | `sfx.learning.correct` |
| `sfx.garden.letter_collect` | Lost Letter pickup | P0 | `sfx-collect-doubloon` |
| `sfx.garden.page_restore` | Page knits together | P0 | `sfx.castle.page_restore` |
| `sfx.garden.vines` | Gate opens | P0 | `ui.castle.door` |
| `sfx.word.block_bump` | Word block bump | P0 | `sfx-target-commit` |
| `sfx.inkling.peek` | Sighting (soft, friendly) | P0 | None |
| `sfx.shelf.turn`, `sfx.gear.click`, `sfx.clock.chime`, `sfx.star.light`, `sfx.lantern.on` | Wing mechanisms | P1, P2 | `sfx-target-commit` |

### 3.7 Narration

| Lines | Voice profile | How | Priority |
|---|---|---|---|
| Every prompt, option label and hint in the slice (about 120 lines across bands) | `narrator`, `keeper-quill` | Django speech lines, Polly on first request, cached (ADR-049); the `castle_lines.py` pattern | P0 |
| Mo Bramble's lines | New profile (decision CD-4; an allowed Polly voice from `voices.py`) | Same | P0 |
| The Inkling | No voice (it speaks through written notes, read by `narrator`) | Same | P0 |
| Tilly Tock and story-world hosts | New profiles | Same | P1, P2 |

Voice consent for parents is an open owner item; narration stays optional per the existing audio
settings.

## 4. Coordination

| Existing work | How 2.0 uses it | Owner |
|---|---|---|
| The 18 missing castle cues (`STORYKEEPER_CASTLE_AUDIO.md`, section 4) | A dependency only. Delivery stays with the shipped castle's cards, SC-R06 (Trello #165) and SC-R12 (Trello #171), under the owner's MVP QA; related GE-090-D7 cluster C (castle audio-manifest 404 in end-to-end) | Existing cards (LAI 07 delivers the audio) |
| LAI-ENV-08 castle environmental rollout (Trello #280) | Environment images for wing walls and floors | LAI 02 with LAI 07 |
| TR2-07 asset intake and ledger | Same process, same ledger | LAI 07 |
| Kenney Castle, Fantasy Town and Modular Dungeon kits | Proposed import (CD-16) | LAI 07, owner approval |
| Final Quill, Orion, Ember models | Existing owner TODOs; not blocking 2.0 | Owner, LAI 07 |
