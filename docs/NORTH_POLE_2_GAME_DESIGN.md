# North Pole 2.0: The Aurora Engine (gameplay-first design)

- **Status:** Approved in part by the owner on 2026-12-01: the story, the slice, the new characters' names, the new objectives and stand-in playtests. Open decisions are in [NORTH_POLE_2_IMPLEMENTATION_PLAN.md](NORTH_POLE_2_IMPLEMENTATION_PLAN.md) section 6. The slice is authorized to start on capabilities already on `main`; later phases still need owner approval (`docs/REALM_REDESIGN_ROADMAP.md`, LAI 05's PR #165).
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01
- **Related ADRs:** ADR-020, ADR-033, ADR-059, ADR-073 (separate Place precedent), ADR-076 and ADR-077 (Proposed, gameplay submissions), ADR-078 (Proposed, rolling movers), ADR-080 (North Pole realm), ADR-081 (seasonal events). This design proposes no new ADR.
- **Related tickets:** Trello #60 (SEA-04, the shipped North Pole), #250 (Realm Stars epic), #281 (LAI-ENV-09), #285 (Treasure Rush 2.0); GitHub #98 (entry, owner playtest), #133 (Treasure Rush 2.0 epic). North Pole 2.0: GitHub #168 (epic), #169 (slice); Trello #313 (epic), #314 (NP2-00), #315 (NP2-02).
- **Canonical sources:** [GAMEPLAY_DESIGN_PRINCIPLES.md](GAMEPLAY_DESIGN_PRINCIPLES.md) (P1 to P14), [TREASURE_RUSH_2_GAME_DESIGN.md](TREASURE_RUSH_2_GAME_DESIGN.md), [north-pole/NORTH_POLE_DESIGN.md](north-pole/NORTH_POLE_DESIGN.md) (the shipped realm), the [adventure standards](adventures/README.md)

## Document set

| Document | What it holds |
|---|---|
| This document | Audit summary, story, characters, hub, adventure catalog, mechanics, difficulty, accessibility, progression |
| [NORTH_POLE_2_LEVEL_SCHEMATICS.md](NORTH_POLE_2_LEVEL_SCHEMATICS.md) | The hub map and a schematic for every adventure |
| [NORTH_POLE_2_LEARNING_DESIGN.md](NORTH_POLE_2_LEARNING_DESIGN.md) | Objectives by age band, the submission design for each interaction, evidence, rewards |
| [NORTH_POLE_2_VERTICAL_SLICE.md](NORTH_POLE_2_VERTICAL_SLICE.md) | The Great Toy Workshop: the 5 to 10 minute slice, in full |
| [NORTH_POLE_2_ENGINE_REQUIREMENTS.md](NORTH_POLE_2_ENGINE_REQUIREMENTS.md) | Shared engine dependency matrix against the ER register |
| [NORTH_POLE_2_ASSET_REQUIREMENTS.md](NORTH_POLE_2_ASSET_REQUIREMENTS.md) | Models, animation, VFX, music, sound, narration; reuse first |
| [NORTH_POLE_2_IMPLEMENTATION_PLAN.md](NORTH_POLE_2_IMPLEMENTATION_PLAN.md) | Phases, sprints, tickets, owner decisions, risks |
| [NORTH_POLE_2_PLAYTEST_CHECKLIST.md](NORTH_POLE_2_PLAYTEST_CHECKLIST.md) | The owner's playtest of the slice |

The shipped realm's documents in [docs/north-pole/](north-pole/) stay the record of what is on
`main`. This set does not replace them; where 2.0 reuses something, it links to them.

## 1. Why a 2.0

### 1.1 What exists on `main` (audit, 2026-11-30, `d17b530f`)

| Area | What is there | Source |
|---|---|---|
| Structure | Realm `north-pole`; one Place and one 3D Area, `north-pole-village`, 132 x 200 m, layout version 5; ten flat zones walled by snowbanks, opened in story order by nine snowdrift gates; 11 checkpoints | `lai/apps/regions/north_pole_layout.py`, ADR-080 |
| Story | *The Missing Christmas Star*: a storm scatters the Star into 7 fragments; 9 quests `np-q01-welcome` to `np-q09-christmas-eve` | [NORTH_POLE_DESIGN.md](north-pole/NORTH_POLE_DESIGN.md) |
| Cast | Santa, Mrs. Claus, Jingle, Tinker, Peppermint, Frosty (an elf skater), Noel, Ginger, Polaris, Snowball (reindeer calf) | `lai/apps/npcs/north_pole_content.py` |
| Learning | 27 puzzles (17 choose-answer, 6 order-sequence, 4 others), 3 math chests, 26 catalog objectives, all three age bands, real `SkillEvidence` (FPV-D10) | [NORTH_POLE_CURRICULUM.md](north-pole/NORTH_POLE_CURRICULUM.md) |
| Rewards | 8 badges, the Christmas Star trophy, 3 cosmetics, 4 journal pages, 7 star fragments, 10 snowflakes, candy canes, ornaments, cookies, golden bells, a collar; all one-time through `GrantedRule` | NORTH_POLE_DESIGN.md |
| Engine | Engine-bridge checkpoints, a lake WATER hazard, lake ice (friction 0.3), snow surface, SNOW weather, a trampoline, vanishing thin ice, two slow moving platforms, a one-time sleigh lift-off; 7 optional jump routes | `north_pole_layout.py` `engine_bridge()` |
| Seasons | Event `christmas`, YEAR_ROUND by default, featured 1 December to 6 January (ADR-081) | NORTH_POLE_DESIGN.md |
| State | Unit tested; never browser-tested, owner-accepted or deployed; every model is a stand-in and every sound file is missing; owner QA (R, W, S, P, T, E sections) and entry QA (N1 to N8) unticked; GitHub #98 open for the owner's playtest | [NORTH_POLE_OWNER_QA.md](north-pole/NORTH_POLE_OWNER_QA.md) |

No earlier North Pole redesign proposal exists on any branch (searched 2026-11-30).

### 1.2 What 2.0 fixes

Measured against the gameplay principles:

| Principle | Shipped realm | 2.0 |
|---|---|---|
| P1 Movement is fun | Jumping is optional everywhere; gaps at most 1.6 m; one hazard; a flat mountain | Every course is built around a movement verb: belts, springs, ice, slides, climbing, sleigh |
| P2 Learn by doing | 27 panel quizzes; objects only glow | Answers are actions: land on, bounce, bump, press, steer, light |
| P3 The world answers | Gates and two bridges | Every answer changes the world: machines start, rails switch, lights return |
| P5 Compact spaces | 132 x 200 m flat plane | Courses of about 40 x 40 m with three or more levels |
| P6 Many ways through | One line through drift gates | Main, alternative, accessible and secret routes in every course |
| P8 Variety | The same panel 27 times | No two consecutive interactions share a mechanic |

### 1.3 What 2.0 preserves

The shipped realm is the owner's MVP QA baseline. 2.0 adds new Places and Areas and changes
nothing in `north-pole-village` until the owner accepts a replacement (section 19):

- Every id, world-change key, quest, puzzle, reward rule and collectible of *The Missing Christmas
  Star*, so every child's progress stays valid.
- The safe-failure rules NP-D4 (no timers, no lives) and NP-D5 (a walking route for every required
  step), and NP-D3 (the world, not quest acceptance, gates progress).
- The cast, their personalities and voices, NP-D6 (Frosty is an elf skater, no snowman; no
  red-nosed reindeer) and NP-D7 (real science starts with "Real..."; the magic is island magic; no
  religious content).
- The 26-objective curriculum map and the 27 puzzles' content, which become 2.0's question banks.
- The seasonal event and its YEAR_ROUND default.
- The engine-bridge ice, snow, weather and checkpoint data, which 2.0 reuses as authored values.

## 2. Gameplay philosophy

North Pole 2.0 follows [GAMEPLAY_DESIGN_PRINCIPLES.md](GAMEPLAY_DESIGN_PRINCIPLES.md) P1 to P14
without exception. Whether those principles become Guidance for every realm is open owner
decision O-11; this design assumes they apply and asks the owner to confirm (NP2-O1).

North Pole's own identity, so it does not feel like Treasure Rush in snow:

| Treasure Rush 2.0 | North Pole 2.0 |
|---|---|
| Jungle, pirates, momentum and danger-flavoured obstacles | A cosy workshop world of machines, toys, snow and light |
| The main verbs are run, jump, bounce | The main verbs are **ride, slide, sort, build and light**; jumping supports them |
| Rival: Grumblebeard | No rival. The trouble is an accident; everyone fixes it together |
| Reward: doubloons and the Sunstone | Reward: gift bows, a working North Pole and the Northern Lights back in the sky |

Original intellectual property only. Inspiration is limited to general principles: the toy-box
worlds and machinery of Super Mario Odyssey and Wonder; collectible lines from Sonic; mine-cart
and barrel rhythm from Donkey Kong Country; build-to-progress from the LEGO games; checkpoint-dense
obstacle courses from Roblox; item-gated exploration from The Legend of Zelda. No characters,
names, art, music, layouts or branding are taken from any of them, or from existing Christmas
media (no Rudolph, no Frosty the Snowman, no named film characters).

## 3. Core loop

```mermaid
flowchart LR
    H[Explore the village hub] --> C[Enter an adventure]
    C --> M[Ride, slide, jump and interact]
    M --> L[Solve through play]
    L --> W[A machine starts, a rail switches, a light returns]
    W --> R[Collect gift bows and celebrate]
    R --> U[A new part of the hub opens]
    U --> H
    M -. optional .-> S[Secret caves, bow trails, power-ups]
    S --> R
```

## 4. Story: *The Aurora Engine*

### 4.1 Premise

High above the village, in the Northern Lights Observatory, sits the **Aurora Engine**: an old,
humming island-magic machine that weaves the Northern Lights, powers the Toy Workshop and lights
the sleigh's delivery route. On the first snowy night of December a small, fluffy snow creature
named **Kip** curls up inside the warm engine for a nap, and sneezes. The **Great Sneeze** sends a
glittering whirl of snow through the whole North Pole:

- The workshop's toy machines jam with ice, and their parts scatter.
- The reindeer, startled, wander off along the snowy trails.
- The Candy Cane Express's switches freeze, and its cargo is stranded.
- Presents tumble everywhere, their labels mixed up.
- The Northern Lights flicker out.

Nobody is to blame and nothing is ruined. Kip is sorry and helps. The child, newly arrived,
becomes the North Pole's **Helper**: one machine, one route and one friend at a time, they get
the North Pole working again, then ride the sleigh on a celebration delivery under a sky full of
light.

### 4.2 Tone rules

- **No countdown, no "Christmas is ruined".** Christmas Eve waits for the child: Santa says "The
  sleigh leaves when our friends are ready." No adventure has a timer.
- **No blame.** Kip's sneeze is an accident; the cast is kind to Kip; the finale includes Kip.
- **Science stays real, magic stays magic** (NP-D7): Polaris and Captain Vega say "Real auroras..."
  and "Real reindeer..."; the Aurora Engine is island magic.
- **No religious content** (NP-D7); a celebration of giving, helping and light.

### 4.3 Story arc (adventure order)

| # | Beat | Adventure | What the child restores |
|---|---|---|---|
| 1 | The Helper arrives; the workshop is jammed | The Great Toy Workshop (vertical slice) | The toy line runs again |
| 2 | The reindeer have wandered | Reindeer Rescue | The team is home and fed |
| 3 | Cargo is stranded across the forest | Candy Cane Express | The railway runs; supplies reach the village |
| 4 | Presents are scattered and mislabelled | Present Delivery (Gift Sorting Center) | Every gift is sorted and addressed |
| 5 | The frozen lake hides fallen engine parts | Frozen Lake Expedition | Three engine crystals recovered |
| 6 | The bridge to the summit has gone | Gingerbread Builder | A gingerbread bridge to the mountain |
| 7 | The observatory sits on top of the mountain | Snowball Summit | The way up to the observatory |
| 8 | The Aurora Engine is dark | Northern Lights Mystery | The Northern Lights return |
| 9 | Everything is ready | The Great Sleigh Adventure (finale) | The celebration delivery |

Adventures 2 to 7 open in pairs (section 13), so the child chooses an order; only the slice opens
first and the finale opens last.

### 4.4 Relationship to *The Missing Christmas Star*

The shipped adventure stays exactly as it is, and stays playable. 2.0 is told as **the next
winter**: the Star is back on the tree (a child who finished it sees it lit, from
`NORTH_POLE_STAR_RESTORED`), and the Aurora Engine is a new part of the island. Nothing in 2.0
requires the shipped adventure, so a new child can start with 2.0. Whether the shipped adventure is
later retired or kept as an "earlier story" is owner decision NP2-O8.

## 5. Characters: the stars of the North Pole

The owner's Realm Stars requirement (Trello #250) asks for recurring stars rather than generic
NPCs. North Pole 2.0 has three **stars** who appear in nearly every adventure, and a supporting
cast drawn mainly from the shipped realm. New characters, names and designs need owner approval
(NP2-O3). Characters guide; they never follow the child (P10).

### 5.1 Stars

| Character | Who | Personality and voice | Role in play |
|---|---|---|---|
| **Juno Sparkwright** (new) | A young elf engineer, Tinker's apprentice, with oversized goggles and a tool belt | Bright, quick, a little over-confident, loves "a good clunk"; catchphrase "Let's get it humming!" | Introduces each machine, demonstrates a mechanic once, offers a hint on request. Stands at the start of each course and at each section's machine |
| **Kip** (new) | A small, round snow creature (original species: a snowpuff) with long ears and a frosty tuft | Shy, curious, apologetic, very brave by the end; speaks in sounds with captions ("Pff-pff!") | The heart of the story. Appears at set points: hiding, pointing to a secret, cheering. In the finale Kip rides in the sleigh |
| **Captain Marisol Vega** (new, human) | A polar explorer and map-maker visiting the North Pole for the winter | Warm, calm, practical; teaches real science about snow, ice, auroras and animals; catchphrase "Let's read the land." | Gives route and map challenges; leads Reindeer Rescue, Frozen Lake and Snowball Summit; owns the Explorer's Map journal |

### 5.2 Supporting cast (existing characters, reused)

| Character (`npc id`) | 2.0 role |
|---|---|
| Tinker (`tinker`) | Workshop master inventor; Juno's teacher; hosts the workshop finale |
| Noel (`noel`) and Snowball (`snowball`) | Reindeer keeper and the reindeer calf; Reindeer Rescue. Snowball does not follow in 2.0 courses (the shipped escort is unchanged) |
| Peppermint (`peppermint`) | Delivery coordinator at the Gift Sorting Center |
| Ginger (`ginger`) | Gingerbread Village baker-builder; Gingerbread Builder |
| Frosty (`frosty`) | Elf skater; Frozen Lake guide and ice-route demonstrator |
| Polaris (`polaris`) | Observatory astronomer; Northern Lights Mystery |
| Jingle (`jingle`) | Village greeter in the hub; points to new adventures |
| Santa (`santa-claus`) and Mrs. Claus (`mrs-claus`) | Hub story bookends; the finale's sleigh |

A new conductor for the Candy Cane Express is not needed: Juno runs the engine room and Captain
Vega reads the route map. This keeps the cast small enough to remember.

## 6. The hub: an interconnected winter village

### 6.1 Evaluation

| Option | What it means | Verdict |
|---|---|---|
| A. Keep `north-pole-village` (v5) and add portals | Each adventure is a new Place and Area reached by a portal from the matching zone | **Recommended first step.** Cheap, safe for the MVP baseline; one layout change per portal (owner decision, like cove layout v11) |
| B. Redesign the village as a compact hub Area | A new Area `north-pole-hub`, about 96 x 96 m, with height and loops, replacing the 132 x 200 m corridor | **Recommended target**, after the slice is accepted. Follows LAI 06's Phase 3 rule for replacing shipped stages |
| C. One huge open North Pole | All adventures inside one Area | Rejected: exceeds the per-Area platform budget (64; ER-16), slow to load on tablets, hard to test |

### 6.2 Target hub (Option B)

A village in a bowl of snowy hills, small enough to cross in about 40 seconds, with three height
levels (village floor, rooftops and walkways at about 4 m, mountain shelf at about 10 m). Full map:
[NORTH_POLE_2_LEVEL_SCHEMATICS.md](NORTH_POLE_2_LEVEL_SCHEMATICS.md) section 1.

| Location | Hub role | Leads to |
|---|---|---|
| Village Square (Santa's house, the great tree with the Star) | Arrival, Jingle, story bookends | Everything |
| Toy Workshop (north) | The first open door | The Great Toy Workshop |
| Gift Sorting Center (workshop annex, upper walkway) | Peppermint | Present Delivery |
| Reindeer Stables (east) | Noel and Snowball | Reindeer Rescue |
| Candy Cane Station (west edge of the forest) | The railway platform | Candy Cane Express |
| Frozen Lake (south-west) | Frosty; ice skating for fun | Frozen Lake Expedition |
| Gingerbread Village (south) | Ginger | Gingerbread Builder |
| Snowy Mountains trailhead (north-east) | Captain Vega's camp | Snowball Summit |
| Northern Lights Observatory (mountain top) | Polaris; the Aurora Engine | Northern Lights Mystery |
| Sleigh Launch Station (a rooftop deck above the square) | Opens for the finale | The Great Sleigh Adventure |
| Hidden Ice Caverns (under the lake bank) | Secret | Bonus bow trail, a keepsake |

### 6.3 Hub exploration

- **Secrets:** a chimney-top route across the rooftops, a snowdrift tunnel behind the stables, the
  Hidden Ice Caverns, a frozen waterfall ledge visible from the lake.
- **Collectibles:** gift-bow trails that lead the eye to every portal; one **Aurora Shard** per
  adventure placed in the hub after that adventure (a "found 7 of 9" set).
- **Vertical exploration:** rooftop walkways and toy-spring pads; a lift to the Sleigh Launch
  Station; the mountain shelf.
- **Environmental interaction:** snowmen-shaped snow piles to break (ER-02), bells to ring by head
  bump (ER-01), skating on the lake (existing surface friction), lights that come back on as
  adventures finish.
- **Accessible routes:** every portal is on the village floor or reached by ramps and a lift;
  Sprouts' guided tap-to-walk covers the floor level (section 12).
- **Free play:** the hub never asks a question. Learning happens inside adventures.

## 7. Adventure catalog (refined)

Each adventure is a compact course of 5 to 10 minutes, its own Place and 3D Area (the Crocodile
Creek precedent, TR2 O-1), entered by a portal from the hub. Ratings: **E** entertainment,
**L** learning value, **A** asset reuse, **R** engine readiness (High, Medium, Low).

| # | Adventure | Core play | Learning (catalog codes) | E | L | A | R | Verdict |
|---|---|---|---|---|---|---|---|---|
| 1 | **The Great Toy Workshop** | Ride conveyor belts, bounce on toy springs, stomp ice-jammed crates, land on counters, press sorting plates, bump assembly blocks | `counting-sets`, `addition-within-ten`, `multiplication-facts`, `classification`, `patterns`, `sequencing`, `following-instructions` | H | H | H | H | **Vertical slice** |
| 2 | Reindeer Rescue | Follow hoof-print trails through snowy woods, slide down drifts, cross a creek on stepping stones, count and match reindeer | `position-and-direction`, `counting-sets`, `observation`, `animal-science` | H | H | M | M | Second; needs snow slides (NP-N2) for its best moments, has a fallback without |
| 3 | Candy Cane Express | Set track switches on foot, then ride the train past what you planned; deliver cargo by weight and length | `sequencing`, `following-instructions`, `comparing-lengths`, `measurement` | H | H | M | L | Needs ER-13 rails; the switch-planning half works without it |
| 4 | Frozen Lake Expedition | Skate ice, hop floating floes, melt and freeze ice with lanterns, find shapes in the ice | `shapes-and-geometry`, `patterns`, `cause-and-effect`; proposed `states-of-matter` | H | H | M | M | Reuses existing ice friction and the WATER hazard |
| 5 | Gingerbread Builder | Carry gingerbread pieces, build a bridge to a length, decorate by fractions | `shapes-and-geometry`, `measurement`, `halves-and-fractions`, `counting-sets` | M | H | M | L | Needs ER-10 carrying |
| 6 | Snowball Summit | Climb a mountain of moving platforms and snowdrift bounces; dodge telegraphed rolling snowballs; compare numbers on summit markers | `comparing-and-ordering-numbers`, `number-recognition`, `patterns`, `earth-science` | H | M | M | H | Strong platforming course; ER-03 and ER-04 |
| 7 | Present Delivery (Gift Sorting Center) | Read labels, send gifts down chutes, deliver to houses on a village map | `reading-comprehension`, `sight-words`, `classification`, `position-and-direction` | M | H | H | M | Good literacy course; chutes are CONVEYOR forces |
| 8 | Northern Lights Mystery | Restore the Aurora Engine: light prisms in colour order, rotate mirrors, match constellations | `patterns`, `observation`, `earth-and-space`; proposed `light-and-colour` | H | H | M | L | Needs ER-11 rotating mirrors; a static fallback exists |
| 9 | The Great Sleigh Adventure (finale) | A guided sleigh ride along a rail through every location, steering lanes to deliver gifts, then a rooftop landing | Combines the realm's skills: `position-and-direction`, `sequencing`, `counting-sets`, `classification` | H | M | M | L | Needs ER-13 and ER-14; last |

Bonus content (later phases): **Snow Slide Speedway** (a replayable slide course, NP-N2), **Hidden
Ice Caverns** (a secret bow-trail cave), **Kip's Hide and Seek** (find Kip in the hub; observation,
Sprouts-friendly).

Adventure details, per-section schematics and the order of mechanics are in
[NORTH_POLE_2_LEVEL_SCHEMATICS.md](NORTH_POLE_2_LEVEL_SCHEMATICS.md).

## 8. Movement and gameplay mechanics

| Mechanic | Evaluation | Shared engine basis | Used in |
|---|---|---|---|
| Snow slides | High fun, Sonic-like speed, low motor demand. Needs sloped ground or a scripted slide path | **NP-N2**, an ER-13 extension (an on-foot ride on an authored path); fallback: flat CONVEYOR force chutes | Reindeer Rescue, Snow Slide Speedway, hub shortcut |
| Ice movement | Already possible: `environment.volumes` friction (lake ice is 0.3 on `main`). A momentum-keeping "skate" feel may need tuning | Existing surface friction; tuning request **NP-N1** | Frozen Lake, hub lake |
| Moving platforms | Exists (moving, waypoint, spinning, lifts, falling, appearing) | Existing; ER-06 speed by setting | Every course |
| Snowball interactions | Telegraphed rolling snowballs as obstacles; throwing snowballs is not proposed (no projectiles) | ER-03 rolling movers | Snowball Summit, Reindeer Rescue |
| Collectible trails | Gift-bow trails | ER-07 instanced pickups and the trail helper | Everywhere |
| Winter bounce pads | Toy springs, springy snowdrifts | Existing bounce pads (`bounceHeight`); ER-01 BOUNCE commits | Workshop, Summit |
| Toy assembly | Order of parts as head-bump blocks or landing pads; true pick-up assembly later | ER-01 now; ER-10 later; proposed **NP-N4** assembly sockets on the avatar | Workshop, Gingerbread |
| Conveyor belts | Rides that push the child; visible moving belts and moving toys | Existing CONVEYOR force volume; **NP-N3** harmless path movers for toys (an ER-03 contact mode) | Workshop, Gift Sorting |
| Gift sorting | Diverter plates and chutes | Existing plates and signal-gated platforms; CONVEYOR | Workshop, Present Delivery |
| Environmental mechanisms | Levers, plates, signal bridges, doors | Existing `triggers.ts`, `doors.ts`, signal platforms | Everywhere |
| Bridge construction | Build by carrying pieces to a length | ER-10 carry; existing PLACE_PLATFORMS puzzle kind | Gingerbread Builder |
| Sleigh navigation | A guided ride on a rail, steering between lanes | ER-13 rails; ER-14 phases | Finale, Candy Cane Express ride |
| Checkpoints | Dense flags, about every 30 seconds of play | Existing checkpoints; ER-09 nearest recovery | Everywhere |
| Secret caves | Hidden tunnels behind breakable snow | ER-02 breakables | Hub and every course |
| Gentle recovery | Snow puff, "Whoops! Back you go." | ER-09 nearest recovery, existing recovery copy | Everywhere |

All precision play has an accessible alternative (section 12). The engine stays one engine: no
realm-specific movement, physics or vehicle code (section 8 of
[NORTH_POLE_2_ENGINE_REQUIREMENTS.md](NORTH_POLE_2_ENGINE_REQUIREMENTS.md)).

## 9. Collectibles and power-ups

| Item | What it is | Rules |
|---|---|---|
| Gift bows | About 20 per course, in trails and secrets | A per-course "found 14 of 20" exploration record (the TR2 doubloon rule, O-5): never spent, never compared, never a score |
| Aurora Shards | One per adventure, granted on completion, placed in the hub | "7 of 9" set; the set completes the Aurora keepsake |
| Toy Tokens | One hidden in each course's secret | A keepsake collection for the hub's Toy Shelf (display only) |
| Spring Boots (power-up) | Found in the Workshop rafters | ER-04 zone ability: higher jump inside the Workshop's upper zone; no timer; never needed for required progress |
| Ice Skates (power-up) | Frosty lends them on the lake | Proposed: an ER-04 ability that changes surface response (NP-N1); optional |
| Lantern (tool) | Captain Vega's warm lantern | Scripted melt/freeze toggles on marked ice (signals), not a free-form heat system |

Existing North Pole collectibles (snowflakes, candy canes, ornaments, cookies, golden bells,
star fragments) stay in the shipped village. 2.0 courses do not reuse their pickup keys, so no
child's count changes (section 19).

## 10. Educational interactions

Every learning interaction is an action in the world with a visible consequence (P2, P3), and
states the eight items of GAMEPLAY_DESIGN_PRINCIPLES.md section 6. The full list, per adventure and
per age band, with submission rules and hint ladders, is in
[NORTH_POLE_2_LEARNING_DESIGN.md](NORTH_POLE_2_LEARNING_DESIGN.md). In short:

| Commit method (TR2 contract) | North Pole examples |
|---|---|
| LAND (dwell) | Land on the number counter that matches the toy batch; stand on the floe with the right shape |
| BOUNCE | Bounce the toy springs in pattern order |
| BUMP | Head-bump the assembly blocks in build order; ring bells |
| PRESS | Press sorting plates; set a rail switch |
| CARRY | Carry a gingerbread piece of the right length (ER-10) |
| ACTION | The accessible commit for every target: walk up and press the action button |

## 11. Difficulty

Two independent dials (TR2 LEARNING_DESIGN section 4, owner decision O-3):

| Dial | Values | North Pole examples |
|---|---|---|
| Learning band | Sprouts, Pathfinders, Explorers | Toy Counter: count to 5 by picture / add two batches within 10 / groups of equal toys |
| Platforming setting | Relaxed, Standard (default), Challenge | Belt speed 1.0 / 1.4 / 1.8 m/s; snowball telegraph 2.5 / 1.8 / 1.5 s; rafters route only on Challenge's hint list |

A Sprout may play Challenge; an Explorer may play Relaxed. Neither dial reads the other, and the
setting is never part of evidence.

## 12. Accessibility

- Every required step reachable without jumping; every learning target has an ACTION commit.
- Sprouts use the shipped guided tap-to-walk (LAI-2104S B1, PR #129): every course keeps its
  required route on flat floors with 1 m doorways, and each course's design includes a
  `manifestWalkability` / `unreachableTargets` test (no unreachable required target).
- Picture-and-narration prompts for Sprouts; captions for every voice line; audio never the only
  carrier of meaning.
- Reduced motion: no camera shake, slower snowfall, no flashing aurora (the aurora fades in).
- Touch targets at least 44 px; colour is never the only cue (shapes and symbols on every colour
  puzzle, which matters for the colour-order puzzles in the observatory).
- No timers, no lives, no lost rewards.

## 13. Progression

```mermaid
flowchart TD
    S[Toy Workshop: slice] --> P1{Pair 1}
    P1 --> RR[Reindeer Rescue]
    P1 --> PD[Present Delivery]
    RR --> P2{Pair 2}
    PD --> P2
    P2 --> CE[Candy Cane Express]
    P2 --> FL[Frozen Lake Expedition]
    CE --> P3{Pair 3}
    FL --> P3
    P3 --> GB[Gingerbread Builder]
    P3 --> SS[Snowball Summit]
    GB --> NL[Northern Lights Mystery]
    SS --> NL
    NL --> F[The Great Sleigh Adventure]
```

- A pair opens when either adventure of the previous pair is finished (not both), so a child who
  dislikes one course is never stuck.
- The world changes are server-recorded `WorldChange` keys (`NP2_*`, the full list in the learning
  design). Route unlocks follow world changes, never quest acceptance (NP-D3).
- No arithmetic gate on entering or leaving any course.

## 14. Replayability

- Finished courses replay as practice: new variants of each interaction, no rewards granted twice.
- Gift-bow trails and Toy Tokens invite a second visit.
- Platforming setting changes the feel on replay; Challenge shows the rafters and summit
  shortcut routes in the course hint list.
- No streaks, no daily pressure, no leaderboards.

## 15. Environmental feedback

| Event | Feedback |
|---|---|
| Correct answer | The machine starts with a clunk-whirr, lights come on, Juno cheers, Kip bounces |
| Wrong answer | A soft "boop", the machine shakes snow off and resets; Juno: "Hmm, not that one. Try again?" |
| Adventure done | Lights return along the hub route; an Aurora Shard appears; music swells |
| Finale | The Northern Lights fill the sky; snow turns to sparkles; everyone waves |

## 16. Audio

Cosy, bright orchestral-folk winter music: sleigh bells, celesta, pizzicato strings; each course
has a theme variation (workshop: clockwork percussion; lake: glassy pads; summit: brass). Sound
Manager cue ids follow the shipped `music/ambient/sfx/voice.north_pole.*` pattern with a `np2`
segment. The matrix is in [NORTH_POLE_2_ASSET_REQUIREMENTS.md](NORTH_POLE_2_ASSET_REQUIREMENTS.md).
No audio is purchased, commissioned or generated without owner approval.

## 17. Failure and recovery

- Falling off a belt, a floe or a ledge returns the child to the nearest recovery point (ER-09)
  within about 2 seconds, with a snow-puff effect and a kind line. Nothing is lost.
- Icy water is a WATER surface (the shipped lake already is): "Brr! Back on the ice."
- Rolling snowballs knock the child to the nearest recovery point; they always telegraph first.
- Never graded, never counted, never shown as a failure.

## 18. Mobile and performance

Each course stays inside the per-Area platform budget (64 platforms today; ER-16, O-12 open),
uses instanced pickups (ER-07) and the tablet render-quality path. Weather follows the child
(existing GE-L14 behaviour). Target: 60 fps on a mid-range tablet, measured at the slice's owner
playtest (the shipped realm's tablet performance check has never been measured).

## 19. Save compatibility

- The shipped Area `north-pole-village` and *The Missing Christmas Star* are unchanged; all their
  keys, rules and pickups stay valid.
- 2.0 uses new Place, Area, puzzle, pickup, reward-rule and world-change ids, prefixed `np2-` and
  `NP2_`.
- If the owner later replaces the village with the 2.0 hub (Option B), LAI 06's Phase 3 rule
  applies: a child's completed shipped quests and grants are honoured (for example, a child who
  restored the Star sees it lit in the new hub), and no earned item is removed.

## 20. Development phases (summary)

| Phase | Scope | Gate |
|---|---|---|
| 0 | This design, audit, tickets (this PR) | D1 design complete; D2 owner approval |
| 1 | The Great Toy Workshop slice | Crocodile Creek accepted; D2; owner playtest |
| 2 | Hub portals; Reindeer Rescue and Present Delivery | Slice accepted |
| 3 | Candy Cane Express, Frozen Lake | ER-13 and NP-N1 decisions |
| 4 | Gingerbread Builder, Snowball Summit, the 2.0 hub | ER-10; hub decision NP2-O7 |
| 5 | Northern Lights Mystery, the finale | ER-11, ER-13, ER-14 |
| 6 | Bonus content, polish, integration and acceptance | Owner acceptance |

Details and sprint estimates: [NORTH_POLE_2_IMPLEMENTATION_PLAN.md](NORTH_POLE_2_IMPLEMENTATION_PLAN.md).

## 21. Acceptance criteria (for the realm)

- Every adventure passes the level-designer checklist in GAMEPLAY_DESIGN_PRINCIPLES.md section 8.
- Fun with learning switched off; every learning interaction is a world action with a visible
  result; no two consecutive interactions share a mechanic.
- Main, alternative, accessible and secret routes in every course; required progress on the
  accessible route; Sprouts' guided movement reaches every required target.
- No timers, lives, leaderboards or lost rewards; falls are never graded.
- The shipped North Pole and every child's progress unchanged until the owner accepts a
  replacement.
- Owner playtest of each phase with [NORTH_POLE_2_PLAYTEST_CHECKLIST.md](NORTH_POLE_2_PLAYTEST_CHECKLIST.md).
