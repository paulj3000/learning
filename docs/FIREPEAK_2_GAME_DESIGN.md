# Firepeak 2.0: The Firepeak Expedition (gameplay-first design)

- **Status:** Approved in part by the owner on 2026-12-01: the story, the slice, the new characters' names, the new objectives and stand-in playtests. Open decisions are in [FIREPEAK_2_IMPLEMENTATION_PLAN.md](FIREPEAK_2_IMPLEMENTATION_PLAN.md) section 6. The slice may start on capabilities already on `main`; later phases still need owner approval (`docs/REALM_REDESIGN_ROADMAP.md`, LAI 05's PR #165).
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01
- **Related ADRs:** ADR-020, ADR-033, ADR-059, ADR-073 (Heart of Firepeak as its own Place), ADR-076 and ADR-077 (Proposed, gameplay submissions), ADR-078 (Proposed, rolling movers). This design proposes no new ADR.
- **Related tickets:** Trello #13 (Firepeak subproject), #200 (FPV-24 owner QA), #250 (Realm Stars), #281 (LAI-ENV-09), #285 (Treasure Rush 2.0); GitHub #100 (entry, owner playtest), #133 (Treasure Rush 2.0 epic). Firepeak 2.0: GitHub #179 (epic), #180 (slice); Trello #328 (epic), #329 (FP2-00), #330 (FP2-02).
- **Canonical sources:** [GAMEPLAY_DESIGN_PRINCIPLES.md](GAMEPLAY_DESIGN_PRINCIPLES.md) (P1 to P14), [firepeak/HEART_OF_FIREPEAK_DESIGN.md](firepeak/HEART_OF_FIREPEAK_DESIGN.md) (the shipped story), [FIREPEAK_VOLCANO_ROADMAP.md](FIREPEAK_VOLCANO_ROADMAP.md), `docs/NORTH_POLE_2_GAME_DESIGN.md` (PR #170) (the sibling redesign), the [adventure standards](adventures/README.md)

## Document set

| Document | What it holds |
|---|---|
| This document | Audit summary, story, characters, world, adventure catalog, mechanics, difficulty, accessibility, progression |
| [FIREPEAK_2_LEVEL_SCHEMATICS.md](FIREPEAK_2_LEVEL_SCHEMATICS.md) | The basecamp hub and a schematic for every adventure |
| [FIREPEAK_2_LEARNING_DESIGN.md](FIREPEAK_2_LEARNING_DESIGN.md) | Objectives by age band, submission design, evidence, rewards |
| [FIREPEAK_2_VERTICAL_SLICE.md](FIREPEAK_2_VERTICAL_SLICE.md) | Lava River Crossing: the 5 to 10 minute slice, in full |
| [FIREPEAK_2_ENGINE_REQUIREMENTS.md](FIREPEAK_2_ENGINE_REQUIREMENTS.md) | Shared engine dependency matrix |
| [FIREPEAK_2_ASSET_REQUIREMENTS.md](FIREPEAK_2_ASSET_REQUIREMENTS.md) | Models, animation, VFX, music, sound, narration; reuse first |
| [FIREPEAK_2_IMPLEMENTATION_PLAN.md](FIREPEAK_2_IMPLEMENTATION_PLAN.md) | Phases, sprints, tickets, owner decisions, risks |
| [FIREPEAK_2_PLAYTEST_CHECKLIST.md](FIREPEAK_2_PLAYTEST_CHECKLIST.md) | The owner's playtest of the slice |

The shipped Firepeak documents in [docs/firepeak/](firepeak/) remain the record of what is on
`main`. This set does not replace them.

## 1. Why a 2.0

### 1.1 What exists on `main` (audit, 2026-11-30, `d17b530f`)

Firepeak is two Places on the home island:

| Place | What is there | Source |
|---|---|---|
| `firepeak-volcano`, *The Volcano Awakens* | One Area, four sections (Base Camp, Lava River Crossing, Steam Vent Passage, Crystal Chamber); first-person; Professor Ember; 5 puzzles, including the tactile **PLACE_PLATFORMS** crossing (carry stones sized to the gaps) and **VALVE_SEQUENCE** steam; world change `FIREPEAK_VOLCANO_AWAKENED`; owner-playtested 2026-11-01 | `lai/apps/regions/firepeak_seed.py`, [FIREPEAK_VOLCANO_ROADMAP.md](FIREPEAK_VOLCANO_ROADMAP.md) |
| `firepeak-heart`, *The Heart of Firepeak* (ADR-073) | One Area, 64 x 192 m, seven zones all built (Explorer's Landing, Emberwood Forest, Lava Crossing, Crystal Caverns, Ancient Forge, Firepeak Summit, Heart Chamber); six gate colliders; eight checkpoints; 14 server-graded puzzles in a strict chain; 5 NPCs; 4 elemental crystals, 7 ember shards, 9 keepsake badges, 4 journal items, 14 reward rules; `FIREPEAK_HEART_COMPLETE` | `firepeak_heart_layout.py`, [HEART_OF_FIREPEAK_DESIGN.md](firepeak/HEART_OF_FIREPEAK_DESIGN.md) |

| Area | State |
|---|---|
| Age bands | Pathfinders and Explorers only; Sprouts excluded (FPV decision) |
| Engine | Jump with coyote and buffer, signal bridge and lift, a moving shuttle, 4 jumpable logs, lava `gameplay.hazards`, telegraphed falling rocks on optional summit hops, a forge steam push (WIND force), a crumbling stone, recovery copy |
| Learning | 11 of 14 Heart encounters are choose or order panels on prop stand-ins; objectives include `patterns`, `addition-within-ten`, `multiplication-facts`, `simple-circuits`, `equal-sharing`, `earth-science`, `sequencing`, `reading-comprehension`; FPV-D10 evidence merged |
| Security | Owning family only, Sprouts refused, server is the only judge (`test_heart_of_firepeak_security.py`) |
| Assets and audio | All 29 Heart and 11 Volcano model ids missing (procedural stand-ins); 19 audio cues, no files |
| State | Never browser-verified by a development session; FPV-24 owner QA prepared, never run; entry QA F-E1 to F-E7 open; GitHub #100 open for the owner's playtest; the Heart's e2e spec is all `fixme`; Storykeeper integration (FPV-22) awaiting owner decisions |
| Planned | Six future adventures in [FIREPEAK_FUTURE_ADVENTURES.md](firepeak/FIREPEAK_FUTURE_ADVENTURES.md) (specs only) |

### 1.2 What 2.0 fixes

| Principle | Shipped Heart | 2.0 |
|---|---|---|
| P1 Movement is fun | A few optional hops, one shuttle, one lift | Every course is built on traversal: stepping stones, rafts, steam lifts, cliffs, lifts, mine-rail cars |
| P2 Learn by doing | 11 panel quizzes on prop buttons | Answers are actions: press, bump, bounce, land, carry, scan-then-choose |
| P5 Compact spaces | A 64 x 192 m corridor of walled bands | Courses of about 48 x 40 m with real height (up to about 20 m at the summit) |
| P6 Many ways through | One line through gate doors | Main, alternative, accessible and secret routes |
| P8 Variety | The same panel repeated | No two consecutive interactions share a mechanic |
| P10 Characters guide | Kindle follows the child | Kindle appears at story points only |

### 1.3 What 2.0 preserves

Both shipped Places are the owner's MVP QA baseline and stay unchanged until the owner accepts a
replacement (section 19):

- The Heart of Firepeak story, its five characters and personas, its seven zone names and order,
  its crystal-in-journey-order finale, and the science-versus-magic rule (Basalt's "Real
  volcanoes..."; the Heart is island magic).
- Every shipped id, world-change key, puzzle, reward rule, quest stage and item set, so every
  child's progress stays valid.
- The safe-failure rules (no lives, no timers, a walkable route always available; FPV-D7, FPV-D8).
- The banded, curriculum-tagged puzzle content of both Places, which becomes 2.0's question banks.
- The Volcano Awakens' two best mechanics (carry stones to gaps; valve cause and effect), which 2.0
  builds two adventures around.
- Server grading, the security tests' rules (owning family only) and practice replay.

## 2. Gameplay philosophy

Firepeak 2.0 follows P1 to P14 ([GAMEPLAY_DESIGN_PRINCIPLES.md](GAMEPLAY_DESIGN_PRINCIPLES.md)).
Applying them to Firepeak is owner decision FP2-O1 (the realm-wide question is TR2 O-11).

Firepeak's identity, distinct from Treasure Rush and North Pole:

| | Treasure Rush 2.0 | North Pole 2.0 | Firepeak 2.0 |
|---|---|---|---|
| Feel | Jungle dash and pirate fun | Cosy machines, toys and snow | **A real expedition: discover, measure, cross, climb** |
| Main verbs | Run, jump, bounce | Ride, slide, sort, build, light | **Scan, cross, climb, activate, forge** |
| Trouble | A comic rival | An accident | **A mystery to investigate** |
| Signature tool | Power-ups | Spring Boots, skates | **The Expedition Scanner** and the Field Journal |

Inspiration is limited to general principles: expedition exploration and tool-gated discovery from
The Legend of Zelda; mine-cart rhythm and barrel-cannon timing from Donkey Kong Country; vine,
lava-river and underground secrets from Pitfall; crate-smashing momentum from Crash Bandicoot;
course-based vertical climbs from Super Mario 64 and Odyssey; build-to-progress from the LEGO
games. Nothing is copied: no characters, names, art, music, layouts or branding.

## 3. Core loop

```mermaid
flowchart LR
    B[Explore Basecamp] --> C[Join an expedition]
    C --> M[Cross, climb, scan and interact]
    M --> L[Investigate through play]
    L --> W[A safe route opens, a mechanism wakes]
    W --> R[Log a discovery and celebrate]
    R --> U[New route on the expedition map]
    U --> B
    M -. optional .-> S[Lava tubes, crystal pockets, specimens]
    S --> R
```

## 4. Story: *The Firepeak Expedition*

### 4.1 Premise

Firepeak has started to **hum**. Its glow pulses, steam vents puff in strange rhythms, new crystal
formations sparkle in the caves, and the old stone mechanisms on the mountain twitch in their
sleep. The island's expedition team sets up **Basecamp** at Explorer's Landing to find out why,
and invites the child to join as a **Junior Explorer**, with a Field Journal and an Expedition
Scanner of their own.

The mystery unfolds through play: the humming comes from the **Heart of Firepeak**, the ancient
crystal that keeps the mountain calm (the shipped story). Its old **resonator mechanisms** (in the
forest, the river, the caverns, the forge and on the summit) have drifted out of tune, so the Heart
pulses unevenly and the paths between them have become unsafe. Each expedition re-tunes one
mechanism, opens one safe route, and recovers one **elemental crystal**. At the summit, Ignis the
guardian helps the child set the crystals in journey order, the Heart glows steadily, and the
mountain settles.

### 4.2 Tone rules

- **Fictional, friendly hazards.** Lava is bright, bubbly and cartoonish ("glow-flow"); it never
  burns, injures or scares. Touching it means "Too toasty! Back to the rocks." and a puff of
  sparkles. No smoke-filled darkness, no collapsing-on-you imagery.
- **Science is real, magic is magic.** Professor Basalt and Dr. Mira Sol say "Real volcanoes..."
  and "Real geckos..."; the Heart and Ignis are island magic.
- **A mystery, not a disaster.** The mountain is never about to erupt; the team is curious, not
  frightened. No countdown.

### 4.3 Story arc

| # | Beat | Adventure | Discovery and result |
|---|---|---|---|
| 1 | Join the expedition; the hum begins | Basecamp (hub) | The Scanner and Field Journal |
| 2 | Tracks and specimens in Emberwood | Expedition Trail | The forest resonator; the Leaf Crystal |
| 3 | The river route is unsafe | **Lava River Crossing (vertical slice)** | The river resonator; the Fire Crystal |
| 4 | New crystals in the caves | Crystal Cavern Expedition | The cavern resonator; the Earth Crystal |
| 5 | Strange readings | Volcano Research Station | The pattern in the hum (data) |
| 6 | The forge is cold | Ancient Forge | The forge resonator; a tuning key |
| 7 | Equipment stranded up the mountain | Mountain Rescue | The summit route; the Sky Crystal |
| 8 | The Heart pulses | Heart of Firepeak (finale) | The Heart glows steadily |

### 4.4 Relationship to the shipped Heart of Firepeak

2.0 retells the shipped story as a full expedition: the same Heart, the same crystals, the same
five characters, the same seven places, each now a real course. The shipped `firepeak-heart` Area
and *The Volcano Awakens* stay playable and unchanged. A child who already finished the shipped
Heart (`FIREPEAK_HEART_COMPLETE`) is welcomed in Basecamp as an experienced explorer ("You've been
here before!") and sees their crystals on the Basecamp display; nothing in 2.0 requires the shipped
adventures. Whether the shipped Heart is later retired or kept is owner decision FP2-O8.

## 5. Characters

New characters need owner approval (FP2-O3, through the Realm Stars epic, Trello #250).
Characters guide at story points; none follows the child (P10).

### 5.1 Stars

| Character | Who | Personality and voice | Role in play |
|---|---|---|---|
| **Professor Basalt** (existing, `professor-basalt`) | The expedition leader, a human volcanologist | Calm, delighted by rocks, explains with real facts; "Real volcanoes...", "Now that is a fascinating rock!" | Leads the expedition; gives each course's science; hosts the Research Station |
| **Tam Okafor** (new) | A young expedition engineer, about 12, with a backpack of gadgets; built the Expedition Scanner | Inventive, upbeat, a little clumsy; "Gadget time!" | Introduces each mechanism, demonstrates once, offers hints on request; stands at each section's machine |
| **Kindle** (existing, `kindle`) | A small friendly fire spirit | Playful, warm, brave; speaks in crackles and short words | The heart of the story: senses the Heart's hum, points to secrets, cheers; appears at set points only in 2.0 courses (the shipped follow behaviour is unchanged) |

### 5.2 Supporting cast

| Character | 2.0 role |
|---|---|
| Flint (existing, `flint`) | Mountain guide and map-keeper at Basecamp; leads Mountain Rescue |
| Cinder (existing, `cinder`) | The old forge keeper; Ancient Forge |
| Ignis (existing, `ignis`) | The original mythical guardian of the Heart; the finale |
| Dr. Mira Sol (new) | A wildlife researcher studying Emberwood's creatures; Expedition Trail |
| Professor Ember (existing, *The Volcano Awakens*) | Appears at the Research Station as Basalt's colleague (cameo; owner decision FP2-O3) |

A separate crystal specialist is not added: Professor Basalt covers geology, which keeps the cast
memorable.

## 6. World: Basecamp hub and expeditions

### 6.1 Evaluation of the shipped zones

| Zone | Shipped | 2.0 |
|---|---|---|
| Explorer's Landing | Start of the corridor | **Basecamp hub**: tents, the Research Station, the expedition map, routes up the mountain |
| Emberwood Forest | A walled band with two panels | **Expedition Trail**: tracks, specimens, canopy walkways |
| Lava Crossing | A signal bridge and two panels | **Lava River Crossing** (slice): rafts, stepping stones, steam lifts, a slab crane |
| Crystal Caverns | Shapes and ordering panels | **Crystal Cavern Expedition**: light beams, crystal switches, a lava-tube secret |
| Ancient Forge | Circuit and switch panels | **Ancient Forge**: gears, bellows, moulds, a lift |
| Firepeak Summit | Small hops, falling rocks, a shuttle | **Mountain Rescue**: a vertical climb with lifts and ledges |
| Heart Chamber | Order the crystals | **Heart of Firepeak** finale: a multi-phase chamber |
| (new) | none | **Volcano Research Station**: the data-and-patterns course at Basecamp |

### 6.2 Basecamp (target hub)

A terraced camp on the mountain's lower slopes, about 90 x 90 m, with four levels (shore `[0]`,
camp `[3]`, cliff path `[8]`, lookout `[14]`). Map:
[FIREPEAK_2_LEVEL_SCHEMATICS.md](FIREPEAK_2_LEVEL_SCHEMATICS.md) section 1.

- **Interconnected routes:** the forest trail (west), the river route (north-west), the cavern
  mouth (north), the forge road (east), the mountain lift to the summit (north-east). Each
  finished expedition opens a **shortcut** back to Basecamp (a zip-lift, a rail car, a cave tunnel).
- **Hidden discoveries:** specimens to scan around camp, a lava-tube cave under the lookout,
  crystal pockets behind breakable rock.
- **Environmental storytelling:** the hum pulses in the steam vents; tents fill with gear and
  journals as the expedition grows; the Heart's glow on the peak steadies after each expedition.
- **Accessible routes:** ramps and a lift connect every level; every portal is reachable on foot.
- **Free play:** Basecamp asks no questions; scanning in the hub is for fun and journal entries.

### 6.3 Hub options

| Option | Verdict |
|---|---|
| A. Keep the shipped Places; each expedition is a new Place reached from the realm's Place list | **Recommended first step** (no change to shipped Areas) |
| B. A new Basecamp hub Area with portals to every expedition | **Recommended target**, after the slice is accepted (FP2-O7) |
| C. One giant open mountain | Rejected: platform budget (ER-16), tablet performance, testing |

## 7. Adventure catalog (refined)

Each adventure is its own Place and Area (ADR-073 precedent), 5 to 10 minutes. Ratings: **E**
entertainment, **L** learning, **A** asset reuse, **R** engine readiness.

| # | Adventure | Core play | Learning (catalog codes) | E | L | A | R | Verdict |
|---|---|---|---|---|---|---|---|---|
| 1 | Expedition Trail | Follow tracks, scan specimens, canopy walkways, repair a broken weather mast | `observation`, `classification`, `position-and-direction`, `animal-science` | M | H | M | M | Phase 2; scanning (FP-N1) makes it shine, a fallback exists |
| 2 | **Lava River Crossing** | Stepping stones, rafts on a glow-flow river, steam lifts, a slab crane, rolling rocks on a slope | `comparing-lengths`, `measurement`, `cause-and-effect`, `earth-science`, `patterns`, `comparing-and-ordering-numbers` | H | H | H | **H** | **Vertical slice** |
| 3 | Crystal Cavern Expedition | Light beams between crystals, crystal switches, a lava-tube secret, crystal sorting | `classification`, `shapes-and-geometry`, `patterns`, `earth-science` | H | H | M | L | Phase 3; needs ER-11 rotation and FP-N3 beams for its best puzzle; fallback exists |
| 4 | Volcano Research Station | Repair instruments, collect readings on a course, read a simple chart, find the pattern in the hum | `patterns`, `measurement`, `comparing-and-ordering-numbers`; proposed `data-and-graphs` | M | H | M | M | Phase 3 |
| 5 | Ancient Forge | Gears, bellows, moulds and a lift; build a tuning key from materials | `measurement`, `sequencing`, `simple-circuits`, `equal-sharing`; proposed `materials-and-properties` | H | H | H | M | Phase 4; ER-10 carrying for moulds |
| 6 | Mountain Rescue | A vertical climb with lifts, ledges, crumbling stone and telegraphed rockfalls; find stranded equipment and Flint's lost pack | `position-and-direction`, `comparing-and-ordering-numbers`, `earth-science` | H | M | M | H | Phase 4 |
| 7 | Heart of Firepeak (finale) | A multi-phase chamber combining every mechanic; set the crystals in journey order | `sequencing`, `patterns`, `earth-science`, review of the realm's skills | H | M | H | L | Phase 5; ER-14 |

Mapping of the shipped "future adventures" ([FIREPEAK_FUTURE_ADVENTURES.md](firepeak/FIREPEAK_FUTURE_ADVENTURES.md)), so nothing is duplicated:

| Shipped spec | 2.0 home |
|---|---|
| The Great Lava Crossing | Lava River Crossing |
| Professor Basalt's Expedition | Expedition Trail and the Research Station |
| The Forgotten Forge | Ancient Forge |
| Journey to the Summit | Mountain Rescue |
| Secrets Beneath Firepeak | Crystal Cavern Expedition's lava-tube secret, then a bonus course |
| The Lost Ember Crystals | A Basecamp collectible hunt (bonus) |

Bonus content (later): **Lava Tube Run** (a mine-rail ride, ER-13), **Specimen Safari** (scan
every creature in Emberwood; Sprouts-friendly), **Secrets Beneath Firepeak** (the deep cave).

## 8. Gameplay mechanics

| Mechanic | Evaluation | Shared engine basis | Used in |
|---|---|---|---|
| Moving platforms | Rafts, shuttles, lifts | Existing; ER-06 speeds | Every course |
| Stepping-stone routes | Over glow-flow and water | Existing static platforms; ER-01 LAND | River, Trail |
| Crystal-activated mechanisms | Press or bump a crystal to power a door or bridge | Existing signals and doors; ER-01 BUMP | Caverns, Heart |
| Scripted environmental obstacles | Rolling rocks, rockfalls, steam pushes | ER-03; existing telegraphed falling rocks; existing WIND force | River, Summit, Forge |
| Rock and mineral collection | Specimens as pickups, logged in the Field Journal | ER-07 pickups; existing journal items | Everywhere |
| Environmental scanning | Hold the scanner to reveal hidden things and read signs | **New need FP-N1**; fallback: scan targets are tap-to-inspect props | Trail, Caverns, hub |
| Bridge construction | A crane drops slabs you choose; later, carry slabs | Existing signal platforms now; ER-10 carry later (the shipped PLACE_PLATFORMS kind) | River, Forge |
| Elevators and lifts | Steam lifts, cliff lifts | Existing lifts; UPDRAFT force | River, Summit, hub |
| Gentle hazard recovery | Sparkle puff, nearest safe rock | ER-09; existing lava hazard and recovery copy | Everywhere |
| Secret caverns | Breakable rock walls, lava tubes | ER-02 | Every course |
| Expedition journals | Pages for discoveries, specimens and readings | Existing journal items and inventory | Everywhere |
| Zone-scoped abilities | Pumice Boots (higher jump in a cliff zone), the Scanner's "deep scan" in caves | ER-04 | River, Caverns |
| Environmental transformations | Glow-flow cools into rock; crystals light; steam stops | Existing signal-gated platforms, world-state variants, `effects.openings` | Every course |
| Cycling geysers | Steam lifts that puff on a rhythm | **New need FP-N2** (a telegraphed cycle for force volumes); fallback: always-on lifts | River, Forge |

No separate physics or movement system (ADR-059); everything is the shared engine.

## 9. Collectibles and power-ups

| Item | Rule |
|---|---|
| Ember Samples (about 20 per course) | Exploration record "found 14 of 20"; never spent, compared or scored (TR2 O-5 rule) |
| Specimens (3 to 5 per course) | Scanned creatures, rocks and plants logged as Field Journal pages (keepsakes) |
| Elemental crystals (Leaf, Fire, Earth, Sky) | One per resonator course; the set completes the finale; new 2.0 ids alongside the shipped `fh-set-elemental-crystals` |
| Expedition badges | One per course chest |
| Pumice Boots | ER-04 zone ability; optional |
| Expedition Scanner | A tool given at Basecamp; scanning is never graded on its own (FP-N1) |

## 10. Educational interactions

Every learning interaction is an action with a visible result and states the eight items of
GAMEPLAY_DESIGN_PRINCIPLES.md section 6; the full list is in
[FIREPEAK_2_LEARNING_DESIGN.md](FIREPEAK_2_LEARNING_DESIGN.md).

| Commit method | Firepeak examples |
|---|---|
| PRESS | Choose the slab the crane drops; turn valves in order |
| BUMP | Strike resonator crystals; ring the forge bell |
| BOUNCE | Bounce on the right rock sample pad (pumice is springy) |
| LAND | Stand on the cooling stones in pattern order |
| CARRY | Carry a mould or slab (ER-10) |
| ACTION | The accessible commit for every target |
| Scan-then-choose | Scanning reveals clues; the deliberate choice is still a PRESS, BUMP or LAND |

## 11. Difficulty

| Dial | Firepeak examples |
|---|---|
| Learning band | Slab crane: shortest or longest slab (Sprouts) / slab equal to the gap in steps (Pathfinders) / the pair of slabs that adds up to the gap in metres, one plate per pair (Explorers) |
| Platforming setting | Raft speed 0.7 / 1.0 / 1.3 m/s; rolling-rock telegraph 2.5 / 1.8 / 1.5 s; stepping-stone gaps 1.0 / 1.4 / 1.8 m |

## 12. Accessibility and age bands

- **Sprouts.** The shipped Firepeak excludes Sprouts. 2.0 proposes **including Sprouts** in
  courses whose required route is hazard-free on the accessible path (owner decision FP2-O4):
  the guided tap-to-walk (B1) keeps Sprouts on walkways, and engine-bridge hazards are not on the
  guided grid yet, so each Sprout-enabled course keeps glow-flow and rockfalls off the accessible
  route entirely. The security test that refuses Sprouts applies to the shipped Heart and stays.
- Every required step reachable without jumping; every target has an ACTION commit.
- Colour is never the only cue (crystals carry shapes; samples carry textures and symbols).
- Captions for all speech; reduced motion removes shake, heavy steam and flicker.
- No timers, lives or lost rewards.

## 13. Progression

```mermaid
flowchart TD
    B[Basecamp] --> R[Lava River Crossing: slice]
    B --> T[Expedition Trail]
    R --> P{Either}
    T --> P
    P --> C[Crystal Cavern Expedition]
    P --> S[Volcano Research Station]
    C --> Q{Either}
    S --> Q
    Q --> F[Ancient Forge]
    Q --> M[Mountain Rescue]
    F --> H[Heart of Firepeak]
    M --> H
```

The slice and Expedition Trail open first. A later pair opens when either course of the previous
pair is done. The finale needs the four elemental crystals (Leaf, Fire, Earth, Sky), from the
Trail, the River, the Caverns and Mountain Rescue; the Forge's tuning key is the finale's
mechanism. World changes are `FP2_*` keys, server-recorded and protected.

## 14. Replayability

Practice replays with new variants and no repeat grants; specimens and Ember Samples invite
return; Challenge reveals cliff shortcuts; the Field Journal fills up over time. No streaks, no
daily pressure, no leaderboards.

## 15. Environmental feedback

| Event | Feedback |
|---|---|
| Correct | A mechanism hums in tune, glow-flow cools to rock, crystals light, the Heart's glow on the peak steadies a little |
| Wrong | A soft wobble and a puff of steam; Tam: "Hmm, not quite. Want a hint?" |
| Course done | The resonator sings, a shortcut opens to Basecamp, a crystal appears in the Basecamp display |
| Finale | The Heart glows steadily; the hum becomes music; the team celebrates |

## 16. Audio

Adventurous, warm orchestral music with hand drums, marimba and brass; each course a variation
(river: rolling percussion; caverns: glassy chimes; forge: anvil rhythm; summit: wind and horns).
Cues follow the shipped `music/ambient/sfx/voice.firepeak.*` pattern with an `fp2` segment
([FIREPEAK_2_ASSET_REQUIREMENTS.md](FIREPEAK_2_ASSET_REQUIREMENTS.md)). Nothing is sourced
without owner approval.

## 17. Failure and recovery

Falling into glow-flow, water or off a ledge returns the child to the nearest safe point (ER-09)
within about 2 seconds with a sparkle puff and a kind line. Rolling rocks and rockfalls always
telegraph and only ever send the child to the nearest point. Never graded, never counted.

## 18. Mobile and performance

Each course inside the per-Area platform budget (ER-16); instanced Ember Samples (ER-07); lava as
the existing shader plane; steam particles reduced on tablets and under reduced motion; 60 fps
target on a mid-range tablet, measured at the owner playtest (the shipped Heart's tablet check,
FPV-24 H2, has never been run).

## 19. Save compatibility

- `firepeak-volcano` and `firepeak-heart` unchanged; all their keys, rules and items stay valid.
- 2.0 uses new ids (`fp2-*`, `FP2_*`).
- A child who finished the shipped Heart is recognised in Basecamp; their shipped crystals and
  badges show in the display. If the owner later replaces the shipped Places, LAI 06's Phase 3
  rule applies and nothing earned is removed.

## 20. Development phases (summary)

| Phase | Scope | Gate |
|---|---|---|
| 0 | This design (this PR) | D1; owner approval D2 |
| 1 | Lava River Crossing slice | Crocodile Creek accepted; D2; owner playtest |
| 2 | Expedition Trail; Basecamp portals | Slice accepted; FP-N1 decision |
| 3 | Crystal Cavern Expedition; Volcano Research Station | ER-11; FP-N3 decision |
| 4 | Ancient Forge; Mountain Rescue; the Basecamp hub | ER-10; ER-16; FP2-O7 |
| 5 | Heart of Firepeak finale | ER-14 |
| 6 | Bonus content, polish, acceptance | Owner acceptance |

Details: [FIREPEAK_2_IMPLEMENTATION_PLAN.md](FIREPEAK_2_IMPLEMENTATION_PLAN.md).

## 21. Acceptance criteria (for the realm)

- Every course passes the level-designer checklist (GAMEPLAY_DESIGN_PRINCIPLES.md section 8).
- Fun with learning off; every learning interaction is a world action with a visible result; no
  two consecutive interactions share a mechanic.
- Main, alternative, accessible and secret routes; required progress on the accessible route.
- Hazards fictional and friendly; no injury, fear or punitive failure; falls never graded.
- The shipped Firepeak Places and every child's progress unchanged until the owner accepts a
  replacement.
- Owner playtest of each phase with [FIREPEAK_2_PLAYTEST_CHECKLIST.md](FIREPEAK_2_PLAYTEST_CHECKLIST.md).
