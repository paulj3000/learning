# Treasure Rush 2.0: The Legend of the Sunstone (game design)

- **Status:** Design direction approved by the owner on 2026-11-28 (decisions O-1 to O-6 and O-8 to O-10, recorded in [the implementation plan](TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md), section 6; O-7, O-11 and O-12 are returned for review). Phase 1 authorized. Not yet implemented.
- **Owner:** Project owner
- **Last reviewed:** 2026-11-28
- **Related ADRs:** ADR-005, ADR-011, ADR-013, ADR-020, ADR-028, ADR-033, ADR-041, ADR-047, ADR-053, ADR-059, ADR-063, ADR-073
- **Related tickets:** Trello #285 and TR2-00 to TR2-09 (#286 to #295); GitHub #102, #112, #128; Trello #108, #113, #252, #258, #260, #279, #284
- **Canonical sources:** [GAMEPLAY_DESIGN_PRINCIPLES.md](GAMEPLAY_DESIGN_PRINCIPLES.md); [TREASURE_RUSH_GAME_DESIGN.md](TREASURE_RUSH_GAME_DESIGN.md) (the current, merged five-stage cove, which this document does not replace); [adventure standards](adventures/README.md)

## Document set

| Document | Content |
|---|---|
| This document | The whole game: philosophy, loop, island, courses, story, characters, mechanics, progression, phases, acceptance |
| [GAMEPLAY_DESIGN_PRINCIPLES.md](GAMEPLAY_DESIGN_PRINCIPLES.md) | The design rules, and the conflicts with current standards |
| [TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md](TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md) | The vertical slice in detail, with schematics |
| [TREASURE_RUSH_2_LEARNING_DESIGN.md](TREASURE_RUSH_2_LEARNING_DESIGN.md) | Gameplay-based evidence, motor versus learning difficulty, collectibles, rewards (LAI 06 handoff) |
| [TREASURE_RUSH_2_ENGINE_REQUIREMENTS.md](TREASURE_RUSH_2_ENGINE_REQUIREMENTS.md) | Shared engine capabilities, interfaces and events (LAI 04 handoff) |
| [TREASURE_RUSH_2_ASSET_REQUIREMENTS.md](TREASURE_RUSH_2_ASSET_REQUIREMENTS.md) | Models, animation, audio and VFX (LAI 07 handoff) |
| [TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md](TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md) | Capability matrix, ticket reconciliation, phases, owner decisions, risks, LAI 05 handoff |
| [TREASURE_RUSH_2_PLAYTEST_CHECKLIST.md](TREASURE_RUSH_2_PLAYTEST_CHECKLIST.md) | The owner's slice playtest |

## 1. Why 2.0

The 2026-11-26 owner playtest found the cove a repeated counting quiz. The #102 redesign (PR #109,
merged 2026-11-28) replaced the chest questions with five play-based stages. The owner's
2026-11-28 direction goes further: Treasure Rush should be **an entertaining 3D action-adventure
platformer**. Walking between learning stations, even play-based ones, is still too dull and too
linear. In 2.0 jumping, exploring and discovering are the game, and the learning is how the
course is played.

The current cove stays playable and accepted work is not reopened. 2.0 is built course by course
next to it, starting with one vertical slice, and replaces a cove stage only when the owner
accepts its course.

## 2. Gameplay philosophy

The principles are in [GAMEPLAY_DESIGN_PRINCIPLES.md](GAMEPLAY_DESIGN_PRINCIPLES.md). In brief:
movement is fun on its own; learn by doing, not answering; the world answers back; introduce,
practise, combine, reward; compact spaces; many routes; exploration rewarded, never required;
variety between consecutive challenges; little reading; characters guide and never follow; motor
skill is never graded as learning; kind failure; calm engagement; original identity.

## 3. Core gameplay loop

```mermaid
flowchart LR
    HUB[Pirate Landing hub] -->|walk to a landmark| ENTER[Enter a course]
    ENTER --> PLAY[Run, jump, bounce, ride, break, carry]
    PLAY --> SOLVE[Solve through play: land, bounce, carry, press, ring]
    SOLVE --> CHANGE[The world changes: bridge, gate, waterfall, lift]
    CHANGE --> REWARD[Chest, keepsake, doubloons, celebration]
    REWARD --> UNLOCK[A new route or course opens in the hub]
    UNLOCK --> HUB
    PLAY -. optional .-> SECRET[Secrets, trails, power-ups, gems]
    SECRET --> REWARD
```

One course takes 3 to 10 minutes. A session (5 to 18 minutes by age band) fits one or two courses
plus free exploration of the hub. No session is ever cut short (ADR-053).

## 4. Island layout: hub and courses

Treasure Cove keeps its pirate identity and its four zones (TR-13). **Pirate Landing** becomes the
hub. Each course is a compact, separately loaded Place reached from a landmark in the hub, the way
the Heart of Firepeak is reached from Firepeak (ADR-073). The hub itself gains vertical interest
(TR2-03).

```text
                         N (z = +44)
              Dock and the lighthouse boat (Shipwreck Run portal later)
                              |
   PALM GROVE  ---- creek ford ----  PIRATE LANDING (hub)  ---- path ----  SHIPWRECK BEACH
   (west)          [Crocodile Creek      rooftops, barrels,               [Shipwreck Run
                    trailhead portal]    springs, doubloon trails          portal at the wreck]
        \                                     |                                 /
   PIRATE'S LEAP (south-west,                 |                                /
   existing training course)           ANCIENT RUINS (south)  --------------- 
                                       [Temple Trials portal at the gate]
                                              |
                                     LOOKOUT POINT -> restored LIGHTHOUSE
                                       [Sunstone Cavern portal beneath it]
                         S (z = -44)
```

### Continuous world or discrete courses

| | Continuous (everything in the cove's one 3D Area) | Discrete (hub plus one Place per course) |
|---|---|---|
| Platform budget | 64 platforms per Area; Pirate's Leap already uses 30 | 64 per course |
| Size and performance | One ever-larger scene on tablets | Each course has its own budget |
| Owner QA and rollback | Any change touches the accepted cove | A course can be staff-only, then published, then rolled back alone |
| Feel | No transitions | A short trail or portal transition |
| Fit with the data model | One Place, one Area (`regions_one_area_per_place`) | A Place per course: the Heart of Firepeak precedent |

**Recommendation:** a hybrid. The hub (Pirate Landing and the cove's paths) stays one continuous
Area and gains vertical routes and doubloon trails in place. The five main courses are discrete
Places with their own Areas, entered through portals at hub landmarks.

**Owner decision O-1 (approved 2026-11-28):**

- Treasure Cove stays the hub.
- Courses use separate Places and Areas (ADR-073).
- The platform limit is not raised to fit the whole adventure into one Area.
- Course transitions must be intuitive and keep the child's progress.

## 5. Story (approved by the owner, O-2, 2026-11-28)

**Treasure Rush 2.0: The Legend of the Sunstone.** The Sunstone keeps Treasure Cove's lighthouse
glowing and its tides gentle. **Captain Grumblebeard**, a grumpy but silly pirate, builds a
rattling treasure-stealing machine and steals it. Without the Sunstone the cove goes a little
topsy-turvy: tides tangle the creek, the shipwreck's cargo spills, the temple's doors slam shut.

| # | Chapter | Course | What happens | Existing keepsake it keeps |
|---|---|---|---|---|
| 1 | The Stolen Map | Pirate Landing (hub) | Grumblebeard's crew scatters Pip's map; the child chases the pieces across rooftops and barrels and assembles the map | Golden Doubloon |
| 2 | Into the Jungle | Crocodile Creek | Cross the creek, help Snappy, find the jungle's treasure | Palm Grove Pearl |
| 3 | Shipwreck Run | Shipwreck Beach | Climb the wreck, load and repair Pip's boat | Shipwreck Compass |
| 4 | Temple Trials | Ancient Ruins | Wake the temple's mechanisms; raise bridges and stairs | (the pedestal's world change) |
| 5 | Sunstone Cavern | Beneath the lookout | Outwit the machine and free the Sunstone | Sunstone |
| 6 | The Lighthouse | Lookout Point | Restore the lighthouse; the island celebrates | Treasure Cove Explorer Badge; the TR-17 bridge |

The chapter keepsakes are the cove's existing items, so a child's backpack means the same thing
before and after 2.0.

## 6. Characters

| Character | Role | Behaviour | Status |
|---|---|---|---|
| The child's avatar | Player | Third-person by default (ADR-056), first-person option | Exists; production avatar models missing (LAI-JMP-01e) |
| **Pip** (pirate) | Story guide and quest giver | **Stationary at designated story points** (hub, each course trailhead, the finale). Introduces, demonstrates a mechanic once, gives a hint when asked, celebrates. **Never follows, runs alongside or teleports with the child.** Uses the NPC Manager's `STATIONARY` behaviour with `facePlayer`, and `spawn_conditions` to appear at the next story point | Exists (`pip_content.py`); story-point placements are new content |
| **Snappy** (crocodile) | Creek-keeper, comic and friendly | Sleeps, watches, splashes, becomes a bridge; never chases or bites | New character, model missing |
| **Captain Grumblebeard** | Original comic rival | Appears at story points only (a balcony, the wreck, the machine); grumbles, slips, sneezes; never fights, threatens or frightens. The finale is a puzzle-platforming encounter with his machine, not combat | Approved (O-2); model and lines not yet designed |
| Grumblebeard's crew (proposed): the Clatter Crabs | Running gag | Scuttle across paths, drop map pieces; never touch the child | Proposed |
| Chatty the Parrot | The island's companion (CLAUDE.md section 6) | Unchanged by 2.0. Treasure Rush adds no follower | Exists elsewhere |

No companion-following system is built for Treasure Rush. Firepeak's Kindle uses the NPC
Manager's `FOLLOW` behaviour; that stays a Firepeak decision and is not reused here.

## 7. Movement mechanics

| Mechanic | Use | Status |
|---|---|---|
| Run, sprint, accelerate, brake | Everywhere | Exists (walk 4, run 5.5, sprint 6.5 m/s). Platformer tuning profile: new (LAI 04) |
| Jump with coyote time and buffering | Everywhere | Exists (1.2 m default, coyote 120 ms, buffer 150 ms) |
| Variable-height jump (release early for a short hop) | Precise landings | New (LAI 04) |
| Bounce pads and springs | Every course | Exists |
| Moving, rotating, vanishing and lift platforms | Every course | Exists (engine bridge) |
| Rope bridges | Creek, temple | Static platforms; sway is visual only |
| Ladders and climbing | Wreck masts, treehouse | Ladder volumes exist; no ladder authored yet |
| Vine swing | Creek (later), Jungle Dash | New, scripted (no physics library); Phase 3 at the earliest |
| Breakable crates and blocks | Every course | New (LAI 04) |
| Carry and deposit | Shipwreck Run | New on the avatar (LAI 04); today carrying is a tap or panel action |
| Pressure plates, switches, rotating mechanisms | Temple Trials | Plates and switches exist; rotating mechanisms new |
| Rolling logs and slow boulders | Creek, temple | New, scripted telegraphed movers (LAI 04) |
| Guided vehicles (minecart, raft) | Bonus courses | New; Phase 5 |

## 8. Collectibles

| Collectible | Purpose | Persistence | Rules |
|---|---|---|---|
| Doubloons (about 20 per course) | Show the fun line and reward exploration | One pickup and world change key each, recorded once (the North Pole pattern) | "14 of 20" for the course; never spent, never a score, never compared; do not pay COINS or enlarge the star denominator (LAI 06) |
| Rare gems (1 to 3 per course) | Reward secrets and power-up use | Pickup, recorded once | Optional; shown in the backpack as keepsakes |
| Legendary treasures | One per course chest | Existing keepsakes (section 5) | Granted once by existing reward rules |
| Secret discoveries | Hidden places | `exploration.discovery.found`, recorded once | Grant nothing by themselves (ADR-051) |
| Badges | Chapter and story completion | Existing badge items | Explorer Badge kept |

No loot boxes, random drops, streaks, daily rewards, purchases or leaderboards (scoring standard).

## 9. Power-ups (abilities)

Original, pirate-themed, temporary and **zone-scoped, never on a countdown**. Abilities make
exploration and movement more fun; none is required for required progress. One is built for the
slice.

| Ability | Effect | Phase | Note |
|---|---|---|---|
| **Bouncing Coconut** | Higher jumps (about 2.2 m) in its zone | Slice (Phase 2) | Chosen for the slice |
| Buccaneer Boots | A speed boost on marked paths | 3 | Uses the existing sprint gait |
| Magnetic Compass | Draws nearby doubloons in | 3 | Needs a pickup radius modifier |
| Moonstone | Reveals hidden platforms | 4 | Uses existing `hiddenUntilActive` platforms |
| Golden Anchor | Activates heavy mechanisms | 4 | A plate weight flag |
| Pirate Lantern | Reveals secret entrances | 4 | A zone flag |
| Windstone | Double jump | 5 | The controller already supports one air jump when enabled |
| Turtle Shell | Rolling logs bounce off harmlessly | 5 | Hazard immunity in its zone |
| Bubble Pearl | Underwater exploration | 5 | Needs swim volumes extended |
| **Windwing Feather** | Glide | 5 | Renamed by the owner (O-10, 2026-11-28). The **Parrot Feather** stays a Pirate's Leap keepsake, unchanged. Collectible identities and ability identities are kept distinct: no ability shares an item id, name or model with a keepsake |

## 10. Educational interactions

Every learning interaction is a play action with a world consequence. Full rules, per-band
variants and the evidence contract are in
[TREASURE_RUSH_2_LEARNING_DESIGN.md](TREASURE_RUSH_2_LEARNING_DESIGN.md).

| Course | Play action | Existing puzzle kind | Objectives |
|---|---|---|---|
| Pirate Landing: The Stolen Map | Chase and collect map pieces; drop them into the map frame in order; then follow the compass by walking the route | `COLLECT_OBJECT`, `ORDER_SEQUENCE` (`MAP_PIECES`), `NAVIGATE_ROUTE` (`TRAIL`) | `shapes-and-geometry`, `sequencing`, `position-and-direction`, `observation` |
| Crocodile Creek | Land on number stones in order; bounce on the pattern pad; ring bells in order | `ORDER_SEQUENCE` (`PATH`), `CHOOSE_ANSWER` (`CARDS`), `ORDER_SEQUENCE` (`SWITCHES`) | `counting-sets`, `comparing-and-ordering-numbers`, `patterns`, `multiplication-facts` |
| Shipwreck Run | Carry cargo to the boat's holds; balance the boat; sort food from tools | `SHARE_ITEMS` (`BARRELS`), `SORT_ITEMS` (`BINS`), `CHOOSE_ANSWER` | `addition-within-ten`, `subtraction-within-ten`, `multiplication-facts`, `equal-sharing`, `halves-and-fractions`, `classification`, `measurement` |
| Temple Trials | Step on plates in a remembered order; rotate shape blocks to complete a picture; ride the right lift | `ORDER_SEQUENCE` (`SWITCHES`), `CHOOSE_ANSWER` (`SHAPES`), new rotate presentation | `shapes-and-geometry`, `symmetry`, `patterns`, `sequencing`, `observation` |
| Sunstone Cavern | Redirect the machine's energy by pressing control platforms in a pattern; complete a light pattern | `ORDER_SEQUENCE`, `CHOOSE_ANSWER` | `patterns`, `sequencing`, `cause-and-effect` |

The kinds and presentations named above exist on `main` (#111). Only the way the client produces a
submission is new (landing, bouncing, carrying, head bumps), plus a rotate presentation for the
temple.

## 11. Courses

### 11.1 Pirate Landing: The Stolen Map (hub, TR2-03)

- **Introduces:** movement, jumping, exploration.
- **Play:** jump across barrels and crates; rooftop paths over the tents and the lookout hut;
  spring-loaded platforms on the crates; doubloon trails; three map pieces that Clatter Crabs drop
  on rooftops and behind barrels; the map frame where pieces are dropped in order; then the compass
  route to the jungle.
- **Changes the world:** the jungle trail's gate swings open, and the creek ford portal glows.
- **Built from:** the cove's existing landing plus up to 34 more platforms (its remaining budget),
  reusing GH #112 / Trello #260's map and route scenes.

### 11.2 Crocodile Creek: Into the Jungle (vertical slice, TR2-02)

See [TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md](TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md).

### 11.3 Shipwreck Run (TR2-04)

```text
  beach (start) -> moving rafts -> wreck hull (beams, ladders) -> main mast (climb, crow's nest)
       |                                  |
   cargo pile  ---- carry crates ---->  Pip's boat (holds A, B, C)  -> boat repaired -> ride (guided, later)
       |                                  |
   tide pools (optional gems)        balance beam (weight)
```

- **Play:** cross moving rafts, climb masts and ladders, jump between hull beams, swing the cargo
  crane, **physically carry** supply crates to the boat's holds.
- **Learning:** share the barrels equally between holds; load "3 more"; find what is missing; sort
  food from tools; Explorers balance the boat (weight). A child carries supplies; nothing is chosen
  from a list.
- **Changes the world:** the boat is repaired and floats up; the Shipwreck Compass appears.
- **Needs:** carry-and-deposit on the avatar (LAI 04); `SHARE_ITEMS` and `SORT_ITEMS` scenes (GH #112).

### 11.4 Temple Trials (TR2-05)

```text
  gate -> plate hall (pressure plates) -> elevator shaft (stone lifts) -> boulder ramp (slow, telegraphed)
                                                    |
                                    shape chamber (rotate blocks) -> hidden stairs appear -> pedestal
```

- **Play:** pressure plates, rotating mechanisms, stone elevators, slow boulders with safe nooks,
  hidden chambers and stairs that appear.
- **Learning:** remember and repeat a pattern on plates; rotate shapes to complete a picture;
  geometry, symmetry, logic and memory. Every success visibly moves stone.
- **Changes the world:** bridges rise, stairs appear, the pedestal glows.

### 11.5 Sunstone Cavern (TR2-05)

```text
  Phase 1: the machine's arena  -> control platforms A, B, C (press in the pattern)  [CP]
  Phase 2: the energy pipes     -> redirect the flow by jumping on valve pads        [CP]
  Phase 3: the Sunstone cage    -> complete the light pattern; the cage opens        [CP]
  Celebration: the Sunstone flies to the lighthouse
```

- **Play:** a multi-stage, non-violent encounter: obstacles move slowly, the machine sputters and
  wobbles, Grumblebeard grumbles from a balcony. Each phase has a checkpoint; a fall returns the
  child to the start of that phase only.
- **Changes the world:** the lighthouse lights; the island's colours return; the existing Sunstone
  keepsake is granted.

### 11.6 Bonus adventures (long term, not in the initial phases)

| Bonus | Idea | Earliest |
|---|---|---|
| Expanded Pirate's Leap | Intermediate and advanced routes on the existing course | Phase 5 |
| Coconut Cannon | Launch from cannons to islands (bounce and launch) | Phase 5 |
| Minecart Madness | A guided cart on tracks; the child picks branches by solving track signs as they come | Phase 5 (needs guided vehicles) |
| Jungle Dash | A speed route with vines and logs, collectible trails | Phase 5 |
| Raft Rapids | A guided raft down the creek with lanes | Phase 5 |
| Pirate Regatta | A sailing course against the wind (never against other children) | Phase 5 |
| Treasure Diver | Underwater collection (Bubble Pearl) | Phase 5 |
| Barrel Balance | A balance course of rolling barrels (scripted) | Phase 5 |
| Parrot Rescue | Find parrots in the canopy | Phase 5 |
| Buried Treasure Hunts | Map-reading hunts across the hub | Phase 5 |
| Secret Treasure Island | An unlockable island course | Phase 5 |
| Grumblebeard's Revenge | A remixed finale | Phase 5 |

Optional magical transformations (inspired by the general idea of a world that changes when you
touch something special): a "tide flower" that, when found, turns a course's water to stepping
lily pads for a while, or a "starfall" that makes stars into platforms. Original mechanics, always
optional, never timed.

## 12. Difficulty

- **Learning difficulty:** the existing bands (Sprouts, Pathfinders, Explorers) set numbers,
  symbols, reading load and steps.
- **Platforming difficulty (approved, O-3):** Relaxed, Standard and Challenge set gaps, speeds,
  timing windows and which optional routes show. **Default: Standard.** It is independent of the
  band and of mastery, and the parent controls the persistent setting. An easier setting never
  reduces educational achievement. Parameters for the slice are in
  the Creek design, section 9.
- A missed jump is never recorded as a wrong answer (learning design).

## 13. Accessibility

- Every required step has a non-jump route and a non-precise way to submit (an action button on
  every learning target).
- Keyboard, touch and gamepad; reduced motion (no camera dips or shakes, slower platforms, still
  confetti); mute and per-channel volume (existing); no colour-only meaning (symbols on every
  option); narration and captions; no time limits; large touch targets (44 px).
- Sprouts: guided tap-to-move (PR #129, LAI-2104S) once merged; Relaxed platforming by default;
  picture-led prompts.

## 14. Progression

```mermaid
flowchart LR
    A[Stolen Map] --> B[Crocodile Creek]
    B --> C[Shipwreck Run]
    B --> D[Temple Trials]
    C --> E[Sunstone Cavern]
    D --> E
    E --> F[Lighthouse restored, quest complete]
```

Courses unlock by world changes, as the cove's stages do today. Shipwreck Run and Temple Trials may
be played in either order. A course can be replayed at any time.

## 15. Replayability

- Variants per band rotate between visits (existing: 2 to 4 per band).
- Solved interactions can be practised again for feedback, granting nothing twice (existing FPV-D6).
- Doubloons, gems and secrets invite a second run; the course map shows which sections still hold
  something.
- Challenge platforming offers harder optional routes.

## 16. Environmental feedback

Every success changes the world visibly and audibly: Snappy's bridge, the waterfall parting, a gate
swinging, stairs rising, the boat floating, the lighthouse lighting. Smaller feedback: stones light,
pads glow, crates burst into doubloons, checkpoint flags unfurl, dust before a log rolls. Under
reduced motion the change still happens, with a gentle fade instead of motion.

## 17. Audio

Reuses the Sound Manager and its cue table. The existing 16 required cove cues (#252) remain
required; 2.0 adds platforming and course cues (jump, land, bounce, splash, recover, crate break,
doubloon, power-up, checkpoint, Snappy, bells, waterfall). Missing audio stays silent and safe.
Details in the asset requirements.

## 18. Failure and recovery

No lives, no game over, no timer, no lost treasure. A fall into water, a rolling log or an edge
returns the child to the nearest recovery point with a short kind message; nothing earned or solved
is undone. A wrong learning submission costs nothing and opens the hint ladder after two tries.

## 19. Save compatibility

- Existing children's world changes, items, quest progress, skill evidence and scores are never
  deleted or rewritten.
- Each course keeps its chapter's existing keepsake. When a course replaces a cove stage (an owner
  decision per course), a compatibility rule shows it as completed for a child who solved the old
  stage, and grants nothing twice (`GrantedRule`).
- New world change keys (course completion, doubloons) are new rows; old keys keep their meaning.

## 20. Mobile considerations

- Tablet-first. Touch: drag to move, drag to look, a large Jump button and an action button that
  never cover the backpack, hint or exits (gameplay UI contract).
- Performance: each course within the provisional targets (30 FPS on tablets and phones, at most
  about 150 draw calls, at most 4 s to the first walkable frame), with instanced doubloons and
  low-poly props.
- Sprouts on phones: tap-to-move once PR #129 lands.

## 21. Development phases

| Phase | Scope | Gate |
|---|---|---|
| 0 | Audit, reconciliation, design, schematics, handoffs, design PR | Owner approves the design (this PR) |
| 1 | Shared engine gaps (LAI 04), gameplay evidence contract (LAI 06), slice assets and audio (LAI 07), platforming settings | Owner approval to start; each PR reviewed |
| 2 | Crocodile Creek vertical slice; automated tests; owner playtest | **Owner acceptance of the slice** |
| 3 | Pirate Landing hub upgrade and Shipwreck Run | Owner playtest per course |
| 4 | Temple Trials and Sunstone Cavern; the lighthouse | Owner playtest |
| 5 | Secrets, more abilities, bonus courses | Scoped one at a time |
| 6 | Integration, regression, release acceptance (LAI 05) | Owner acceptance |

Milestones (owner, 2026-11-28): **Alpha** is the owner-approved Crocodile Creek slice (end of
Phases 1 and 2); **Beta** is the complete five-chapter main story (Phases 3 and 4); **Release** is
selected bonus adventures, secrets, polish and final acceptance (Phases 5 and 6). The revised
estimate is 8 to 9 two-week sprints (preliminary target 9 to 12). The sprint plan, dependency
matrix and assignments are in the implementation plan, sections 10 to 12.

## 22. Acceptance criteria for Treasure Rush 2.0

1. Each main course is fun with its learning interactions switched off (owner playtest).
2. Every main course uses jumping, and every required step has a non-jump route.
3. No mandatory quiz modal interrupts play; every learning interaction is a play action with a
   world change.
4. A missed jump, fall or hazard touch is never graded (unit-tested on the client and the server).
5. Learning bands and platforming settings are independent and both respected.
6. Pip and every other character stay at story points; nothing follows the child.
7. No timer on required play, no lost treasure, no game over, no combat, no paid or random rewards,
   no leaderboards, no streaks, no multiplayer.
8. Existing children's progress, keepsakes, quest and dashboard data are unchanged.
9. Keyboard, touch and gamepad; reduced motion; mute.
10. Original or ADR-028-licensed assets only, delivered through the Asset Library and Sound Manager.
11. The parent dashboard shows skills practised through gameplay, by skill, without transcripts.
12. The owner records, after playing, that it feels like a game first.
