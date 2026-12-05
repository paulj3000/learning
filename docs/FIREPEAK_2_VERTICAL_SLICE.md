# Firepeak 2.0 vertical slice: Lava River Crossing

- **Status:** Approved by the owner (2026-12-01) for implementation on capabilities already on `main`, with stand-in models. Commit methods that need open TR2 pull requests are staged ([FIREPEAK_2_IMPLEMENTATION_PLAN.md](FIREPEAK_2_IMPLEMENTATION_PLAN.md) section 10). Not built yet.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01
- **Related ADRs:** ADR-033, ADR-059, ADR-073, ADR-076 and ADR-077 (Proposed), ADR-078 (Proposed, rolling movers)
- **Related tickets:** Firepeak 2.0 epic and FP2-02 (see [FIREPEAK_2_IMPLEMENTATION_PLAN.md](FIREPEAK_2_IMPLEMENTATION_PLAN.md) section 4); Treasure Rush 2.0 #133 to #137
- **Canonical sources:** [FIREPEAK_2_GAME_DESIGN.md](FIREPEAK_2_GAME_DESIGN.md), [GAMEPLAY_DESIGN_PRINCIPLES.md](GAMEPLAY_DESIGN_PRINCIPLES.md), [TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md](TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md)

## 1. Goal and choice

A 6 to 9 minute expedition across a glowing river that proves Firepeak 2.0: real traversal, four
different learning actions, friendly hazards, and a route that visibly becomes safe.

| Candidate | Education | Entertainment | Asset reuse | Engine readiness | Choice |
|---|---|---|---|---|---|
| **Lava River Crossing** | High: measuring and comparing lengths, cause and effect, rock science, number patterns | High: rafts, stepping stones, steam lifts, rolling rocks, a bridge that forms | **High**: the shipped lava shader, stones, steam, valves; the Volcano Awakens crossing; Creek crates | **High**: lava hazard, telegraphed rocks, rolling movers (ER-03), steam force, signal platforms, recovery are all on `main` | **Chosen** |
| Crystal Cavern Expedition | High | High | Medium | Low: its signature light-beam puzzle needs ER-11 and FP-N3 | Phase 3 |

The crossing also differs from North Pole's slice (indoor machines and sorting) and from Crocodile
Creek (number stones): its learning centres on **measurement and science**.

## 2. Where it lives

- A new Place and 3D Area, `fp2-lava-river` ("Lava River Crossing"), on the home island beside the
  shipped Firepeak Places (ADR-073 precedent). `firepeak-volcano` and `firepeak-heart` are
  unchanged.
- Entry: the island's Place list. A Basecamp portal comes with the hub (FP2-O7).
- Bands: Pathfinders and Explorers; **Sprouts if the owner approves FP2-O4** (the accessible route
  below is hazard-free, as Sprouts' guided movement requires).
- Size about 48 x 40 m (half extents 24 x 20); levels: riverbed glow-flow `[-0.5]`, banks `[0]`,
  basalt terraces `[3]`, vent ledges `[6]`.
- As built (PR #216, accepted 2026-12-01): 48 x 64 m, terrace `[1.2]` and vent ledge `[2.4]`. The
  64-platform limit per Area and 0.2 m accessible stairs forced the change; the schematic's order of
  sections and routes is unchanged.

## 3. Story beat

Professor Basalt and Tam meet the child at the south bank. The river resonator, on an island in
the glow-flow, is out of tune: the river bubbles too high and the old stone route is gone. "Real
lava cools into rock," says Basalt, "but this is island glow-flow, so we'll need the old
machines." The child crosses section by section, rebuilding a safe route, and re-tunes the
resonator. The glow-flow calms, a cooled-stone bridge forms to the north bank, Kindle sparkles,
and the Fire Crystal rises from the resonator.

## 4. Schematic

North up. Levels `[n]`. Glow-flow `~~~`.

```text
 z=-20 +------------------------------------------------------------------+
       |  NORTH BANK [0]   research hut   CHEST   exit portal   CP4        |
       |  ^ COOLING-STONE BRIDGE: L4 LAND stones in pattern order, "Cool!"  |
       | ~~~~~~~~~~~~~~~ o o o o o o (stones) ~~~~~~~~~~~~~~~~~~~~~~~~~~~~ |
       |  S4 RESONATOR ISLAND [0]  resonator (L4)   Kindle                  |
       |------------------------------------------------------------------|
       |  S3 ROCK SLOPE [3->0]  rolling rocks lane (ER-03), shelters       |
       |     sample pads: pumice / obsidian / basalt (L3 BOUNCE)  CP3       |
       |     RAFTS ~~[raft]~~>~~[raft]~~> (moving)   lava tube (secret) *   |
       |------------------------------------------------------------------|
       |  S2 STEAM TERRACES [3/6]  steam lifts (UPDRAFT), valve wheels     |
       |     overhead V1 V2 V3 (L2 BUMP), "Open!" lever   ramp + lift  CP2  |
       |     Pumice Boots on the vent ledge [6]  * * *                      |
       |------------------------------------------------------------------|
       |  S1 SOUTH BANK [0]  spawn CP1  Basalt, Tam                         |
       |     stepping stones ~ o ~ o ~ (intro)   breakable rocks * *        |
       |     SLAB CRANE: slabs A B C on plates (L1 PRESS); the gap        |
 z=+20 +------------------------------------------------------------------+
      x=-24                                                            x=+24
```

`*` Ember Samples; `o` stepping stones. Every level link has a ramp or lift and a spring or jump.

## 5. Sections

| Section | Beat | Mechanics | Learning | Time |
|---|---|---|---|---|
| S1 South Bank | Introduce | Stepping stones over a shallow glow-flow channel (recovery to the bank), breakable rocks (ER-02) | L1 Slab Crane: PRESS the plate of the slab that fits the gap; the crane lowers it | 1.5 to 2 min |
| S2 Steam Terraces | Practise | Steam lifts (UPDRAFT force), terraces, a lift and ramp | L2 Steam Valves: BUMP valve wheels in cause-and-effect order, pull Open | 2 min |
| S3 Rock Slope and Rafts | Combine | Telegraphed rolling rocks (ER-03) with shelters, moving rafts, sample pads | L3 Rock Samples: BOUNCE on the rock that matches the clue | 2 min |
| S4 Resonator Island | Combine and reward | Stepping stones that cool when stood on in order | L4 Cooling Stones: LAND on stones in number-pattern order, pull Cool! | 2 min, then the reward |

Commit methods in order: PRESS, BUMP, BOUNCE, LAND (P8).

### 5.1 S1 South Bank

- Tam demonstrates hopping stones once. A shallow channel teaches recovery safely: "Too toasty!
  Back to the bank."
- **L1 Slab Crane.** A gap in the old stone road. Three basalt slabs rest on plates, each a
  different length. The child presses the plate of the slab that fits; the crane swings it over
  and lowers it. A wrong slab is lowered, doesn't fit, and is lifted back. This is the shipped
  Volcano Awakens PLACE_PLATFORMS idea without carrying (carrying comes with ER-10).

### 5.2 S2 Steam Terraces

- Steam lifts carry the child up to the terraces (UPDRAFT force; always on in the slice, cycling
  later with FP-N2). Ramp and lift for the accessible route.
- **L2 Steam Valves.** Three overhead valve wheels route steam through pipes to raise a stone
  platform. The pipe diagram shows which valve feeds which pipe. Head-bump (or ACTION under) the
  wheels in the order that sends steam along the path, then pull Open. Shipped VALVE_SEQUENCE kind.
- **Optional:** Pumice Boots (ER-04) on the vent ledge raise the jump in the terraces zone, opening
  a high Ember Sample line.

### 5.3 S3 Rock Slope and Rafts

- A slope where rocks roll down a lane on a rhythm (ER-03: rest, telegraph at least 1.5 s with a
  rumble and a dust puff, roll). Shelter alcoves every few metres; a walled walkway bypass for the
  accessible route.
- Two rafts drift across the glow-flow (moving platforms; never part of a guided path; a footbridge
  alternative opens once L3 is solved).
- **L3 Rock Samples.** Three sample pads: pumice, obsidian, basalt, each with a texture and a
  symbol. Basalt gives a clue; the child bounces on the matching pad. "Real pumice is full of
  bubbles, so it's light!"
- **Secret:** a lava tube behind breakable rock (ER-02): Ember Samples and a specimen (a crystal
  geode) for the Field Journal.

### 5.4 S4 Resonator Island and reward

- **L4 Cooling Stones.** A row of stones across the last channel, each showing a number. Stand on
  them in the number pattern's order (each stone glows as it is chosen); pull the Cool! lever to
  submit. Correct: the stones cool into a solid bridge to the north bank and the resonator rings
  in tune.
- **Reward.** The glow-flow calms; the Fire Crystal rises; the chest at the research hut grants the
  **River Explorer** badge and a Field Journal page; world change `FP2_RIVER_ROUTE_SAFE`.

## 6. Collectibles, secrets and routes

| Item | Count | Where |
|---|---|---|
| Ember Samples | 20 | 5 on the stepping-stone line, 4 on the terraces, 3 on the vent ledge (Pumice Boots), 4 in the lava tube, 4 on the rafts' line |
| Specimen | 1 | Geode in the lava tube |
| Pumice Boots | 1 | Vent ledge |
| Fire Crystal | 1 | The resonator (required, granted on L4) |

| Route | Path | Required? |
|---|---|---|
| Main | Stones, steam lifts, rafts, slope, stones | One of main or accessible |
| Accessible | Bank walkway, ramp and lift to the terraces, walled walkway past the slope, footbridge, the bridge from L4; ACTION commits everywhere; **no hazard on this route** | Reaches every required target |
| Alternative | Vent ledge with Pumice Boots | No |
| Secret | The lava tube | No |

## 7. Learning interactions

Full eight-point statements: [FIREPEAK_2_LEARNING_DESIGN.md](FIREPEAK_2_LEARNING_DESIGN.md)
section 4.1.

| Id | Kind (existing) | Commit | Sprouts (if FP2-O4) | Pathfinders | Explorers | World change |
|---|---|---|---|---|---|---|
| `fp2-river-slab` | CHOOSE_ANSWER | PRESS | `comparing-lengths`: the long one | `comparing-lengths`: the slab as long as the gap (in steps) | `measurement`: the pair of slabs (one option per pair) that adds up to the gap in metres | The road gap is bridged |
| `fp2-river-valves` | VALVE_SEQUENCE | BUMP per valve, PRESS Open | `cause-and-effect`: one valve, follow the pipe | `cause-and-effect`: two valves in order | `cause-and-effect`, `sequencing`: three valves, a branching pipe | A stone platform rises |
| `fp2-river-samples` | CHOOSE_ANSWER | BOUNCE | `observation`: the rock with holes | `earth-science`: which rock floats (pumice) | `earth-science`: which rock cooled fastest (obsidian, glassy) | The footbridge opens |
| `fp2-river-stones` | ORDER_SEQUENCE | LAND per stone, PRESS Cool! | `number-recognition`: 1, 2, 3 | `comparing-and-ordering-numbers`: smallest to largest | `patterns`: skip counting (by 2, 5 or 10) | The cooling-stone bridge forms; `FP2_RIVER_ROUTE_SAFE` after the chest |

Graded: the crane plate press, the Open and Cool! lever pulls, the bounce on a sample pad (or
ACTION on it). Never graded: falls into glow-flow, rolling-rock knockbacks, stones stood on before
Cool!, resets.

## 8. Power-up

**Pumice Boots** (ER-04): higher jump (Standard 1.6 m to 2.2 m) inside the terraces zone only, no
timer; opens the vent-ledge sample line; never needed for required progress.

## 9. Platforming settings (ER-06)

| Parameter | Relaxed | Standard (default) | Challenge |
|---|---|---|---|
| Stepping-stone gaps | 1.0 m | 1.4 m | 1.8 m |
| Raft speed | 0.7 m/s | 1.0 m/s | 1.3 m/s |
| Rolling-rock telegraph | 2.5 s | 1.8 s | 1.5 s |
| Rolling rocks enabled | Fewer lanes | All lanes | All lanes |
| LAND dwell | 0.8 s | 0.5 s | 0.4 s |
| Steam lift height | Gentle | Standard | Standard |

## 10. Recovery

Glow-flow, water and falls use ER-09 `NEAREST_POINT` (never on a raft) with a sparkle puff and the
shipped tone ("Whoa, too toasty! Back to the rocks."). Four checkpoints (CP1 to CP4).

## 11. Save compatibility

New ids only (`fp2-river-*`, `fp2-lava-river`, pickups `fp2-river-sample-01..20`,
`fp2-river-geode`, rule `fp2-rule-river-*`, item `fp2-fire-crystal`, `FP2_RIVER_ROUTE_SAFE`). The
shipped Places are unchanged.

## 12. Assets

Reuse: the shipped lava shader and glow, `firepeak-stone-*` and `firepeak-lava-stone`,
`firepeak-steam`, `firepeak-steam-valve` and the coloured valves, `firepeak-rock-sample`,
`firepeak-professor-basalt`, `firepeak-kindle`, the Creek's breakable crate (as rock) and
checkpoint flags. New: see [FIREPEAK_2_ASSET_REQUIREMENTS.md](FIREPEAK_2_ASSET_REQUIREMENTS.md)
("slice"). Stand-ins acceptable for the first playtest.

## 13. What exists and what is needed

| Need | On `main` | Needed from |
|---|---|---|
| Glow-flow hazard and recovery | Lava `gameplay.hazards`, ER-09 | Content |
| Rolling rocks | ER-03 (PR #156) | Content |
| Steam lifts | UPDRAFT force volume | Content (FP-N2 cycling is optional) |
| Breakable rock | ER-02 | Content |
| Rafts, lifts, signal platforms, crane drop | Moving and signal platforms | Content |
| PRESS, BUMP, BOUNCE, LAND commits | ER-01 (#164 for bridge head bump) | #164 merge |
| Pumice Boots | ER-04 | Content |
| Settings at runtime | ER-06 host wiring open | Shared with the creek |
| Sprouts' guided path (if FP2-O4) | B1 | A hazard-free accessible route plus a walkability test |

No new engine capability is required for the slice.

## 14. Acceptance criteria

1. Enter `fp2-lava-river` from the Place list and return.
2. Fun with learning off (P1): stones, steam lifts, rafts and the rock slope are enjoyable.
3. Four interactions, four commit methods, each with a visible change.
4. Every required target reachable without jumping and without crossing a hazard on the accessible
   route; every target has an ACTION commit.
5. Glow-flow and rocks are friendly and fictional; no injury imagery; recovery within about 2 s.
6. Falls, knockbacks and partial sequences never sent to the server.
7. Ember Samples, the geode, the lava tube and Pumice Boots are optional.
8. Settings change motor parameters only.
9. Replay grants nothing twice.
10. 6 to 9 minutes for a first Pathfinder play on Standard.
11. The shipped Firepeak Places and progress unchanged; the Heart security tests still pass.
12. 60 fps target on a mid-range tablet.
13. Owner playtest with [FIREPEAK_2_PLAYTEST_CHECKLIST.md](FIREPEAK_2_PLAYTEST_CHECKLIST.md) passes.
