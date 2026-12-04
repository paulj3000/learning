# North Pole 2.0 level schematics

- **Status:** Proposed (design only; not implemented or approved)
- **Owner:** Project owner
- **Last reviewed:** 2026-11-30
- **Related ADRs:** ADR-073 (separate Place precedent), ADR-080 (North Pole realm)
- **Related tickets:** North Pole 2.0 epic (see [NORTH_POLE_2_IMPLEMENTATION_PLAN.md](NORTH_POLE_2_IMPLEMENTATION_PLAN.md) section 4)
- **Canonical sources:** [NORTH_POLE_2_GAME_DESIGN.md](NORTH_POLE_2_GAME_DESIGN.md), [NORTH_POLE_2_VERTICAL_SLICE.md](NORTH_POLE_2_VERTICAL_SLICE.md) (the slice in full)

Conventions in every map: north up; `[n]` a level's height in metres; `CP` checkpoint flag; `*` gift
bow; `L1..L4` learning interactions (defined in
[NORTH_POLE_2_LEARNING_DESIGN.md](NORTH_POLE_2_LEARNING_DESIGN.md)); `=>` a conveyor or scripted
ride; `^ v` a level change that always has both a ramp or lift (accessible) and a spring or jump
(main). Sizes are targets; each course stays inside the per-Area platform budget (ER-16, 64
platforms today).

Every course has the same skeleton: four sections (introduce, practise, combine, reward), four
learning interactions with four different commit methods, a main route, an accessible route, an
alternative route, a secret, three to five checkpoints, about 20 gift bows and one Toy Token.

## 1. The hub (target, Option B): North Pole Village

About 96 x 96 m, three levels: village floor `[0]`, rooftops and walkways `[4]`, mountain shelf
`[10]`. Crossing it takes about 40 seconds.

```text
 N                 Snowy Mountains [10]  -- trail -->  OBSERVATORY [10] (Northern Lights)
 +----------------------------------------------------------------------------+
 |  Candy Cane      |   TOY WORKSHOP [0/4]     |  Captain Vega's camp  /\  /\   |
 |  Forest          |   (portal: Toy Workshop) |  (portal: Snowball    /  \/  \ |
 |  STATION [0]     |   Gift Sorting Center[4] |   Summit)                      |
 |  (portal:        |   (portal: Present       |                                |
 |  Candy Cane      |    Delivery)             |  REINDEER STABLES [0]          |
 |  Express)        +-----------+--------------+  (portal: Reindeer Rescue)     |
 |                  |  VILLAGE SQUARE [0]      |                                |
 |  * rooftop route |  great tree, Santa's     |  snowdrift tunnel (secret) ->  |
 |  [4] * * * *     |  house, Jingle           |                                |
 |                  |  SLEIGH LAUNCH [4] lift  |                                |
 |  FROZEN LAKE [0] +--------------------------+  GINGERBREAD VILLAGE [0]       |
 |  (skating; portal: Frozen Lake Expedition)  |  (portal: Gingerbread Builder) |
 |   frozen waterfall ledge * (secret)         |                                |
 |   HIDDEN ICE CAVERNS (under the lake bank)  |                                |
 +----------------------------------------------------------------------------+
 S                       entry from the island map (south gate)
```

| Hub feature | Purpose |
|---|---|
| Portals at each location | One per adventure; locked portals show a friendly sign ("Juno is still fixing this one") |
| Rooftop route `[4]` | A loop of walkways and toy springs over the square, with bow trails; reached by stairs (accessible) |
| Sleigh Launch Station `[4]` | A deck above the square; opens for the finale; reached by a lift |
| Frozen Lake | Free skating (existing surface friction); WATER edges with nearest recovery |
| Hidden Ice Caverns | Breakable snow (ER-02) at the lake bank opens a short cave with a bow trail and a keepsake |
| Aurora Shards | Appear on a plinth by the great tree as adventures finish ("4 of 9") |

Option A (the first step) keeps the shipped `north-pole-village` layout and adds only portals; it
needs one layout version per portal batch (owner decision NP2-O6).

## 2. The Great Toy Workshop (vertical slice)

Full schematic, sections and acceptance criteria:
[NORTH_POLE_2_VERTICAL_SLICE.md](NORTH_POLE_2_VERTICAL_SLICE.md) section 4. Summary: 44 x 36 m,
three levels; S1 Workshop Doors (belts, iced crates, L1 LAND), S2 Sorting Floor (belts both ways,
L2 PRESS), S3 Pattern Press (turntable springs, L3 BOUNCE), S4 Assembly Loft (lift or rafters,
Spring Boots, L4 BUMP).

## 3. Reindeer Rescue

About 48 x 40 m outdoors. Snowy woods with a creek, hoof-print trails and drifts. Leader: Captain
Vega; Noel and Snowball at the end.

```text
 +-------------------------------------------------------------+
 | S4 MEADOW [2]  reindeer pen  (L4 count and gate)  CHEST CP4 |
 |   ^ hay bale steps / ramp                                   |
 |-------------------------------------------------------------|
 | S3 CREEK [0]  stepping stones (L3 LAND: the reindeer's      |
 |   number) ~~~~ o o o ~~~~  footbridge (accessible)  CP3     |
 |   secret: frozen-log tunnel * * *                            |
 |-------------------------------------------------------------|
 | S2 SNOW SLIDE [6 -> 0]  slide chute (NP-N2) or switchback   |
 |   path (accessible); rolling snowballs telegraph (ER-03)    |
 |   CP2   L2 PRESS: signpost arrows                           |
 |-------------------------------------------------------------|
 | S1 TRAILHEAD [0]  hoof prints fork three ways                |
 |   L1 LAND on the trail marker the prints lead to  CP1 spawn  |
 +-------------------------------------------------------------+
```

| Section | Mechanics | Learning |
|---|---|---|
| S1 Trailhead | Reading the ground, short hops over logs | L1 `position-and-direction`, `observation`: follow the prints (left, right, ahead; Explorers: compass words) and land on the right marker |
| S2 Snow Slide | A slide down the hill (NP-N2) or a switchback path; telegraphed snowballs | L2 `position-and-direction`: press signpost arrows to set the route the slide will take (NAVIGATE_ROUTE) |
| S3 Creek | Stepping stones over a creek (WATER, nearest recovery) | L3 `counting-sets` / `addition-within-ten`: land on the stone showing how many reindeer crossed |
| S4 Meadow | Hay-bale steps, a gate | L4 `animal-science` (with Captain Vega's "Real reindeer..." facts): bump the feed bells for what reindeer eat; the team comes home |

Fallback without NP-N2: S2 becomes a CONVEYOR-force ice chute on flat ground with drops.

## 4. Candy Cane Express

About 56 x 40 m. A forest railway loop with three switches and a station. Leader: Juno (engine
room), Captain Vega (route map).

```text
 +--------------------------------------------------------------+
 |  S4 STATION [0]  unload cargo (L4)   CHEST  CP4               |
 |   ^                                                           |
 |  S3 RIDE  ===== train (ER-13) =====  (or watch from the       |
 |    viewing bridge [4]: the accessible "ride")                 |
 |                                                               |
 |  S2 SWITCH YARD [0]  switches A B C (L2 PRESS in order)  CP2  |
 |    candy-cane posts to vault, peppermint springs              |
 |  S1 CARGO SHED [0/3]  stacked crates, shelves (L1 LAND by     |
 |    length)  CP1                                               |
 +--------------------------------------------------------------+
```

| Section | Mechanics | Learning |
|---|---|---|
| S1 Cargo Shed | Climbing crate stacks, breakable crates | L1 `comparing-lengths`: land on the crate long enough for the gap the cargo must bridge |
| S2 Switch Yard | Running between switch levers, peppermint springs | L2 `sequencing` / `following-instructions`: set three switches in the order the map shows, then pull Go (NAVIGATE_ROUTE) |
| S3 Ride | Ride the train on the route you set (ER-13); without ER-13, a viewing bridge shows the train run | L3 `observation`: bump the bell when you pass the matching landmark (BUMP) |
| S4 Station | Unloading by weight | L4 `measurement`: press the scale plates to balance the cargo (CHOOSE_ANSWER) |

The planning (S1, S2, S4) works without ER-13; only the ride needs it (NP2-O5).

## 5. Present Delivery (Gift Sorting Center)

About 40 x 36 m, indoors, two levels. Leader: Peppermint.

```text
 +----------------------------------------------------------+
 | S4 MAP ROOM [4]  village model; drop gifts at houses (L4) |
 |   CHEST  CP4                                             |
 | S3 LABEL LOFT [4]  read labels; bump name bells (L3)     |
 |   ^ chute ladder / lift                                  |
 | S2 CHUTES [0]  three chutes (CONVEYOR) to bins (L2 PRESS)|
 | S1 MAIL HALL [0]  parcel belts, springs; L1 LAND on the   |
 |   letter / word pad  CP1                                 |
 +----------------------------------------------------------+
```

| Section | Learning |
|---|---|
| S1 Mail Hall | L1 `phonemic-awareness` (Sprouts: first sound) / `sight-words` (Pathfinders) / `reading-comprehension` (Explorers): land on the pad that matches the label |
| S2 Chutes | L2 `classification`: press plates to route parcels by type (SORT_ITEMS) |
| S3 Label Loft | L3 `reading-comprehension`: bump the bell of the house the note describes |
| S4 Map Room | L4 `position-and-direction`: deliver along a map route (NAVIGATE_ROUTE) |

## 6. Frozen Lake Expedition

About 48 x 48 m. A lake of ice and floes around an island. Leaders: Frosty and Captain Vega.

```text
 +----------------------------------------------------+
 |    S4 ISLAND [2]  ice crystal shrine (L4)  CHEST    |
 |          o   o   floes (moving)  o                  |
 |  S3 FLOE FIELD: land on the shape floe (L3 LAND)    |
 |  ~~~~ water (WATER, nearest recovery) ~~~~          |
 |  S2 LANTERN BAY: melt / freeze ice bridges (L2)     |
 |  S1 SKATE RINK [0]: skate (surface friction), bows  |
 |     L1 BOUNCE on ice blocks in pattern order  CP1   |
 +----------------------------------------------------+
```

| Section | Learning |
|---|---|
| S1 Skate Rink | L1 `patterns`: bounce ice-block springs in pattern order |
| S2 Lantern Bay | L2 `cause-and-effect` (proposed `states-of-matter`): warm or cool marked ice with the lantern in the right order to make a bridge (VALVE_SEQUENCE; scripted signals, not a heat simulation) |
| S3 Floe Field | L3 `shapes-and-geometry`: land on the floe with the named shape (Explorers: by sides and corners) |
| S4 Island | L4 `observation` with "Real ice..." facts: bump the crystals that match the snowflake card (six-fold symmetry; `symmetry` for Explorers) |

Ice feel uses the shipped surface friction (lake ice 0.3); a tuned "skate" response is NP-N1.

## 7. Gingerbread Builder

About 44 x 36 m. A baker's yard and a gap to the mountain. Leader: Ginger. Needs ER-10 carrying
for its main mechanic.

| Section | Mechanics | Learning |
|---|---|---|
| S1 Bakery | Hopping oven-top platforms (warm, not dangerous), breakable flour sacks | L1 `counting-sets` / `addition-within-ten`: land on the tray with the right number of gumdrops |
| S2 Shape Yard | Carry gingerbread pieces (ER-10) | L2 `shapes-and-geometry`: carry the piece whose shape fits the outline |
| S3 Bridge Gap | Carry beams to span the gap; the bridge rises | L3 `measurement` / `comparing-lengths`: choose beams that add to the gap (PLACE_PLATFORMS, the shipped kind) |
| S4 Decorating | Bounce on icing springs | L4 `halves-and-fractions` / `equal-sharing`: share sweets equally across cookies (SHARE_ITEMS) |

Without ER-10, S2 and S3 fall back to landing on the right piece, which a crane then places.

## 8. Snowball Summit

About 40 x 40 m footprint, 24 m tall: the realm's vertical course. Leader: Captain Vega.

```text
 SUMMIT [24]  marker posts (L4)  -> observatory gate   CHEST
   ^ lift / moving platforms
 [16] ICE LEDGES: rolling snowballs (ER-03) telegraph; shelters
   ^ snowdrift bounces (bounce pads) / switchback ramp
 [8]  CAMP 2: number cairns (L2 LAND), crumbling snow (falling platforms)
   ^ ladder lift
 [0]  BASE CAMP: L1 PRESS; Spring Boots (ER-04) for the shortcut
```

| Section | Learning |
|---|---|
| Base Camp | L1 `number-recognition` / `comparing-and-ordering-numbers`: press the plates in number order to start the lift |
| Camp 2 | L2 `comparing-and-ordering-numbers`: land on the bigger (or smaller) number cairn |
| Ice Ledges | L3 `patterns`: bump marker flags in pattern order while snowballs roll on a rhythm |
| Summit | L4 `earth-science` ("Real mountains..."): bump the marker that shows the highest point on the map |

Every snowball lane has a shelter alcove and a ramp bypass; Relaxed slows the rhythm (ER-06).

## 9. Northern Lights Mystery

About 36 x 36 m, the observatory and its dome roof. Leader: Polaris; Kip appears inside the
engine.

| Section | Mechanics | Learning |
|---|---|---|
| S1 Telescope Hall | Lifts, rotating platforms | L1 `observation` / `earth-and-space`: land on the pad of the constellation in the telescope |
| S2 Prism Room | Rotate mirrors (ER-11) to send light | L2 `patterns` (proposed `light-and-colour`): set prisms in colour order (colours always carry a symbol) |
| S3 Engine Core | Bounce on drum pads | L3 `sequencing`: restart the engine in order |
| S4 Dome Roof | Climb to the roof | L4 `earth-and-space` ("Real auroras..."): press the lights in the order the sky shows |

Without ER-11, S2's mirrors snap between fixed positions on PRESS (signal-gated platforms).

## 10. The Great Sleigh Adventure (finale)

A guided sleigh ride on a rail (ER-13) through a scripted multi-phase sequence (ER-14) over the
whole hub, then a rooftop landing course on foot.

| Phase | Play | Learning (review) |
|---|---|---|
| 1 Launch | The sleigh lifts off; steer between three lanes | None (pure play) |
| 2 Delivery run | Steer into the lane of the house that matches the gift label | `reading-comprehension` / `classification` |
| 3 Aurora gates | Fly through gates in pattern order | `patterns` |
| 4 Rooftops | On foot: hop rooftops to the last chimney | `position-and-direction` (a map) |
| 5 Celebration | Everyone in the square; the Northern Lights fill the sky | None |

Steering is lane-based and forgiving: missing a lane circles back; nothing is graded but the
deliberate lane choice at a delivery marker. An accessible "auto-steer" option lets the child
pick each lane from a picture menu.

## 11. Bonus courses (later)

| Course | Idea |
|---|---|
| Snow Slide Speedway | A replayable slide course with bow lines (needs NP-N2); no timer, a "found 18 of 25 bows" record only |
| Hidden Ice Caverns | The hub secret, expanded: crystal echoes, a frozen waterfall climb |
| Kip's Hide and Seek | Find Kip in five hub spots from picture clues (`observation`; Sprouts-friendly) |
