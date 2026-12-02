# North Pole 2.0 vertical slice: The Great Toy Workshop

- **Status:** Approved by the owner (2026-12-01) for implementation on capabilities already on `main`, with stand-in models. Commit methods that need open TR2 pull requests are staged ([NORTH_POLE_2_IMPLEMENTATION_PLAN.md](NORTH_POLE_2_IMPLEMENTATION_PLAN.md) section 10). Not built yet.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01
- **Related ADRs:** ADR-033, ADR-059, ADR-073 (separate Place precedent), ADR-076 and ADR-077 (Proposed, gameplay submissions), ADR-078 (Proposed, rolling movers)
- **Related tickets:** North Pole 2.0 epic and NP2-02 (see [NORTH_POLE_2_IMPLEMENTATION_PLAN.md](NORTH_POLE_2_IMPLEMENTATION_PLAN.md) section 4); Treasure Rush 2.0 #133, #134 (engine), #135 (assessment), #136 (Crocodile Creek)
- **Canonical sources:** [NORTH_POLE_2_GAME_DESIGN.md](NORTH_POLE_2_GAME_DESIGN.md), [GAMEPLAY_DESIGN_PRINCIPLES.md](GAMEPLAY_DESIGN_PRINCIPLES.md), [TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md](TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md) (the pattern this follows)

## 1. Goal and why this adventure

A 6 to 9 minute course that proves North Pole 2.0 is a real game: moving belts, springs and
machines first, learning through four different physical actions, and a workshop that visibly
comes back to life.

| Candidate | Education | Entertainment | Asset reuse | Engine readiness | Choice |
|---|---|---|---|---|---|
| **The Great Toy Workshop** | High: counting to multiplication, classification, patterns, sequencing; reuses four shipped question banks | High: belts, springs, stomping, a machine that builds a toy in front of you | High: shipped workshop props, gifts, Tinker; Creek props | **High: every mechanic exists on `main` or is a merged TR2 item** | **Chosen** |
| Reindeer Rescue | High | High | Medium | Medium: its best moment, the snow slide, needs NP-N2 | Second |
| Candy Cane Express | High | High | Medium | Low: the ride needs ER-13 rails | Later |

The workshop is also the story's first beat (the Great Sneeze jammed it), and it introduces Juno,
Kip and Tinker together.

## 2. Where it lives

- A new Place and 3D Area, `np2-toy-workshop` ("The Great Toy Workshop"), on the realm
  `north-pole` (the Crocodile Creek precedent, TR2 O-1, ADR-073). The shipped
  `north-pole-village` Area is unchanged.
- Entry for the slice: the realm's Place list ("Start Exploring" lists Places). A portal from the
  village's workshop door is a village layout change (version 6) and is owner decision NP2-O6; it
  is not needed to playtest the slice.
- Exit: a door portal back to the village (the same as any Place's back link today).
- Age bands: Sprouts, Pathfinders, Explorers (the realm's bands).
- Size: about 44 x 36 m (half extents 22 x 18), three levels: workshop floor (0 m), gallery
  (3 m), rafters (6 m). An indoor space: no weather, warm lighting, snow only outside the windows.

## 3. Story beat

Juno meets the child at the workshop doors. Inside, everything is frozen mid-clunk: belts stopped,
crates iced shut, a half-built toy train stuck on the line. Kip peeks out from behind a crate,
very sorry. Juno: "No harm done, Kip! Let's get it humming!" Section by section the workshop
restarts: the toy counter, the sorting floor, the pattern press, and finally the assembly loft,
where the child builds the first toy of the season. Tinker arrives, the whole workshop hums, and
the first Aurora Shard glows on the workbench.

## 4. Schematic

Top view, north up. Levels: `[0]` floor, `[3]` gallery, `[6]` rafters.

```text
 z=-18 +------------------------------------------------------------------+
       | S4 ASSEMBLY LOFT [6]                       | Rafters route [6]   |
       |  BB1 BB2 BB3 BB4 (bump blocks, overhead)   |  ~~ beams ~~ * * *  |
       |  [Toy line] ===> (Test drive! lever)  CHEST|  Spring Boots (ER-04)|
       |  CP4        LIFT-B (accessible) ^          |  * Toy Token ledge  |
       |-------------------------------- | ---------+---------------------|
       | S3 PATTERN PRESS [3]            |                                 |
       |   (turntable with 4 spring pads)  PRESS DISPLAY  (Stamp! lever)   |
       |   reset bell (bump)    CP3      paper-roll bridge -> LIFT-B       |
       |   ramp-2 (accessible) v         vent crawl -> TOY VAULT (secret)  |
       |-----------------------------------------------------------------|
       | S2 SORTING FLOOR [0]                                              |
       |  belt A ====>====>====>  chute 1 [bin]                            |
       |  belt B <====<====<====  chute 2 [bin]   P1 P2 P3 plates (press)  |
       |  moving belt platforms between A and B    chute 3 [bin]  (Run!)   |
       |  soft toy pit (recovery)   CP2           crane lift -> ramp-2     |
       |-----------------------------------------------------------------|
       | S1 WORKSHOP DOORS [0]                                             |
       |  spawn CP1   intro belt =====>  iced crates x4 (stomp)  * * * *   |
       |  Juno, Kip    toy spring (low shelf)   TOY COUNTER: pads [3][5][7]|
       |  <- door to village                     batch window   shutter ^  |
 z=+18 +------------------------------------------------------------------+
      x=-22                                                            x=+22
```

`*` gift bows. `CP` checkpoint flags. Every `^`/`v` link between levels has a ramp or a lift
(the accessible route) and a spring or jump (the main route).

## 5. Sections (introduce, practise, combine, reward)

| Section | Beat | Mechanics introduced or used | Learning interaction | Time |
|---|---|---|---|---|
| S1 Workshop Doors | Introduce | Conveyor ride (a CONVEYOR force on a gentle belt), stomping iced crates (ER-02), one low toy spring (bounce pad) | L1 Toy Counter: LAND on the right counter pad | 1.5 to 2 min |
| S2 Sorting Floor | Practise | Belts both ways, moving belt platforms between them, soft toy pit recovery (ER-09) | L2 Sort the Toys: PRESS plates, then pull Run | 2 min |
| S3 Pattern Press | Combine | Springs on a slow turntable (spinning platform plus bounce), a ramp to the gallery | L3 Pattern Press: BOUNCE pads in order, pull Stamp | 2 min |
| S4 Assembly Loft | Combine and reward | Lift or rafters route, Spring Boots (ER-04, optional), head-bump blocks (ER-01 BUMP) | L4 Build the Toy: BUMP blocks in build order, pull Test drive | 2 min, then the reward |

No two consecutive interactions share a mechanic: LAND, PRESS, BOUNCE, BUMP (P8).

### 5.1 S1 Workshop Doors

- Spawn at CP1 by the door. Juno and Kip stand by the first belt.
- Juno demonstrates once (a short authored animation): she steps on the belt and rides it.
- The intro belt (CONVEYOR force, 1.0 to 1.8 m/s by setting) carries the child past a line of
  gift bows to four iced crates. Stomp or press the action button to break each (ER-02): two hold
  bows, one a gear (decor), one shows the route to a low toy spring (bounce height 1.5 m) and a
  shelf with three bows.
- **L1 Toy Counter.** A batch of toys rides past a window on a little belt (moving props, NP-N3;
  fallback: a static shelf of toys that lights up). Three counter pads on the floor show numbers.
  The child lands on the pad that matches. Correct: the counter stamps "OK", the shutter to S2
  lifts.

### 5.2 S2 Sorting Floor

- Two belts run in opposite directions; moving platforms shuttle between them. Falling off sends
  the child into the soft toy pit, which returns them to the nearest point (ER-09; "Boing! The
  toys caught you.").
- **L2 Sort the Toys.** Three toys wait at the head of the line. Three floor plates each set one
  chute's sign (a picture card cycles on each press). When ready, the child pulls the big Run
  lever. The toys ride down; each drops into the chute its sign matches. Correct: the bins glow
  and the crane lowers a ramp to the gallery. Wrong: the toys bounce back to the start, nothing
  else changes.

### 5.3 S3 Pattern Press

- Ramp 2 (accessible) or a spring (main route) to the gallery at 3 m. CP3.
- A slow turntable carries four coloured spring pads, each also marked with a shape (colour is
  never the only cue). The press display shows a pattern with gaps.
- **L3 Pattern Press.** Bounce on pads in the order that completes the pattern; each bounce
  stamps the next tile onto the display. A reset bell (head bump, or press) clears the tiles.
  Pull the Stamp lever to submit. Correct: the press stamps a roll of wrapping paper, which
  unrolls into a paper bridge to the lift.
- **Secret:** a vent behind the ribbon racks (a breakable grille, ER-02) leads to the Toy Vault:
  four bows and the course's Toy Token.

### 5.4 S4 Assembly Loft

- Two ways up: the lift (accessible) or the rafters route. On the rafters, Spring Boots (ER-04
  zone ability, jump height raised inside the rafters zone only, no timer) reach a high ledge with
  bows. Neither is required for the other.
- **L4 Build the Toy.** The half-built toy train sits on the line. Four overhead blocks show
  parts. Head-bump them (jump under them, or press the action button beneath) in build order;
  each part drops onto the toy. A reset bell undoes. Pull the Test drive lever to submit.
  Correct: the train rolls off the line, toots, and the whole workshop starts humming.

### 5.5 Reward

- Tinker arrives: "Click, clack, fixed! You're a real Workshop Helper."
- The chest on the loft opens: the keepsake **Tinker's Toolbelt** (badge) and **Aurora Shard 1**.
- World change `NP2_WORKSHOP_RUNNING` (server-recorded): belts run, lights warm up, the hub
  workshop windows glow (when the hub portal exists).
- The course stays open for practice.

## 6. Collectibles, secrets and routes

| Item | Count | Where |
|---|---|---|
| Gift bows | 20 | 6 in S1 (belt line, crates, shelf), 4 in S2 (belt platforms), 4 in the Toy Vault, 6 on the rafters |
| Toy Token | 1 | The Toy Vault |
| Spring Boots | 1 | Rafters entry |
| Aurora Shard | 1 | The reward chest |

| Route | Path | Required? |
|---|---|---|
| Main | Belts and springs through S1 to S4, lift or spring to the loft | Yes (one of main or accessible) |
| Accessible | Floor walkways, ramp 2, lift B; ACTION commits on every target | Reaches every required target |
| Alternative | Belt B the "wrong way" for a bow line; rafters to the loft | No |
| Secret | Vent grille to the Toy Vault | No |

## 7. Learning interactions

The full eight-point statement for each interaction is in
[NORTH_POLE_2_LEARNING_DESIGN.md](NORTH_POLE_2_LEARNING_DESIGN.md) section 4.1. Summary:

| Id | Kind (existing) | Commit | Sprouts | Pathfinders | Explorers | World change |
|---|---|---|---|---|---|---|
| `np2-ws-counter` | CHOOSE_ANSWER | LAND (ACTION) | `counting-sets`: count 2 to 5 toys, 3 pads | `addition-within-ten`: two batches, sum to 10 | `multiplication-facts`: equal boxes (for example 3 boxes of 4) | Shutter to S2 lifts |
| `np2-ws-sort` | SORT_ITEMS | PRESS plates, then ACTION on the Run lever | `classification`: 2 chutes by colour-and-shape picture | `classification`: 3 chutes by kind (vehicles, animals, music) | `classification`: 3 chutes by a two-part rule (has wheels and is red) | Ramp to the gallery |
| `np2-ws-pattern` | ORDER_SEQUENCE | BOUNCE (or ACTION) per tile, PRESS Stamp | `patterns`: AB, 2 gaps | `patterns`: ABC or AAB, 3 gaps | `patterns`: a growing pattern or skip counting, 3 gaps | Paper bridge to the lift |
| `np2-ws-build` | ORDER_SEQUENCE | BUMP (or ACTION) per part, PRESS Test drive | `sequencing`: 3 parts, picture card | `following-instructions`: 4 parts, numbered picture card | `following-instructions` and `reading-comprehension`: 4 parts, a short written card | The train rolls, the workshop hums |

Only the deliberate submission (a dwell landing on a counter pad, or a lever pull) is sent. A
partial pattern, a fall, a bounce on the wrong spring before Stamp, or a reset is never sent and
never graded (P11, TR2 LEARNING_DESIGN section 3).

## 8. Power-up

**Spring Boots**: an ER-04 zone ability. Picked up at the rafters entry, it raises jump height
(Standard 1.6 m to 2.2 m; Relaxed 2.5 m) inside the rafters zone only, with no timer, and ends on
leaving the zone. It opens the high bow ledge; nothing required depends on it.

## 9. Platforming settings (ER-06)

| Parameter | Relaxed | Standard (default) | Challenge |
|---|---|---|---|
| Belt (CONVEYOR) speed | 1.0 m/s | 1.4 m/s | 1.8 m/s |
| Moving belt platform speed | 0.8 m/s | 1.1 m/s | 1.4 m/s |
| Turntable period | 16 s | 12 s | 9 s |
| LAND dwell | 0.8 s | 0.5 s | 0.4 s |
| Coyote / buffer | 180 / 200 ms | 120 / 150 ms | 100 / 120 ms |
| Rafter gap widths | 1.2 m | 1.6 m | 2.0 m |
| Soft toy pit | Shallow, ramps out | Recovery | Recovery |

## 10. Recovery

No hazard can harm the child. Falling from a belt, a platform or the rafters returns them to the
nearest recovery point (ER-09 `NEAREST_POINT`, never on a moving platform) with a toy-bounce
effect. Four checkpoints (CP1 to CP4). A returning child resumes at the furthest checkpoint
whose section is solved.

## 11. Save compatibility

New ids only (`np2-ws-*`, `np2-toy-workshop`, pickup keys `np2-ws-bow-01..20`,
`np2-ws-token`, reward rules `np2-rule-ws-*`, world change `NP2_WORKSHOP_RUNNING`). Nothing in
`north-pole-village` changes. Practice replays grant nothing twice (`GrantedRule`).

## 12. Assets

Reuse first: the shipped North Pole workshop props, gift and toy stand-ins, the Creek's breakable
crate and spring models (TR2-07, PR #163), and Tinker. New models and sounds are listed in
[NORTH_POLE_2_ASSET_REQUIREMENTS.md](NORTH_POLE_2_ASSET_REQUIREMENTS.md) section 3.1 (marked
"slice"). Stand-in shapes are acceptable for the first playtest; a missing asset never blocks
play.

## 13. What exists and what is needed

| Need | On `main` | Needed from |
|---|---|---|
| Conveyor push | CONVEYOR external force volume (`game/src/contracts/physics.ts`) | Content only |
| Visibly moving belts and riding toys | Not as harmless moving props | **NP-N3** (an ER-03 contact mode with no recovery, or a texture-scroll plus path props); fallback: static props that light |
| Breakable crates and grille | ER-02 (PR #140) | Content only |
| Toy spring | Bounce pads | Content only |
| Spinning turntable | Spinning platforms | Content only |
| LAND, BOUNCE, BUMP commits | ER-01 (PR #144; bridge head bump #164 open) | #164 merge |
| Plates, levers, signal bridges, lift | `triggers.ts`, signal platforms | Content only |
| Spring Boots | ER-04 (PR #152) | Content only |
| Instanced bow trails | ER-07 (PR #154) | Content only |
| Nearest recovery | ER-09 (PR #153) | Content only |
| Platforming setting at runtime | ER-06 engine side (PR #157); host wiring open | LAI 04 / LAI 06 (shared with the creek) |
| Submissions with `commitMethod` | TR2-06 (PR #145) | Content only |
| Guided Sprouts movement | LAI-2104S B1 (PR #129) | A walkability test for this Area |

Only NP-N3 (proposed as an ER-03 contact mode) goes beyond merged items, and the slice works
without it.

## 14. Acceptance criteria

1. A child can enter the workshop from the North Pole realm's Place list and return.
2. Fun with learning off: a tester enjoys riding, bouncing and stomping through S1 to S4 (P1).
3. Four interactions, four different commit methods, each with a visible world change.
4. Every required target reachable without jumping; every target has an ACTION commit; the
   Sprouts guided movement reaches all four (`unreachableTargets` is empty).
5. Falls, bounces on wrong springs, resets and partial sequences are never sent to the server.
6. Wrong submissions give kind feedback and change nothing else; hints are free and on request.
7. 20 gift bows, the Toy Token and Spring Boots are optional; the course completes without them.
8. Relaxed, Standard and Challenge change only motor parameters, never the learning content.
9. Practice replay grants nothing twice.
10. 6 to 9 minutes for a first Pathfinder play on Standard (owner playtest).
11. The shipped North Pole and every child's progress are unchanged.
12. 60 fps target on a mid-range tablet, measured at the owner playtest.
13. The owner's playtest with [NORTH_POLE_2_PLAYTEST_CHECKLIST.md](NORTH_POLE_2_PLAYTEST_CHECKLIST.md) passes.
