# Firepeak 2.0 level schematics

- **Status:** Proposed (design only; not implemented or approved)
- **Owner:** Project owner
- **Last reviewed:** 2026-11-30
- **Related ADRs:** ADR-073
- **Related tickets:** Firepeak 2.0 epic (see [FIREPEAK_2_IMPLEMENTATION_PLAN.md](FIREPEAK_2_IMPLEMENTATION_PLAN.md) section 4)
- **Canonical sources:** [FIREPEAK_2_GAME_DESIGN.md](FIREPEAK_2_GAME_DESIGN.md), [FIREPEAK_2_VERTICAL_SLICE.md](FIREPEAK_2_VERTICAL_SLICE.md), [firepeak/HEART_OF_FIREPEAK_DESIGN.md](firepeak/HEART_OF_FIREPEAK_DESIGN.md) (shipped layout)

Conventions: north up; `[n]` height in metres; `CP` checkpoint; `*` Ember Sample; `~~~`
glow-flow; `L1..L4` learning interactions; `^ v` level changes with both an accessible ramp or
lift and a main-route jump, spring or steam lift. Every course: four sections (introduce,
practise, combine, reward), four commit methods, main, accessible, alternative and secret routes,
three to five checkpoints, about 20 Ember Samples, specimens for the Field Journal. **On every
course the accessible route crosses no hazard** (needed for Sprouts if FP2-O4 is approved).

## 1. Basecamp (target hub)

About 90 x 90 m, terraced: shore `[0]`, camp `[3]`, cliff path `[8]`, lookout `[14]`. The peak and
the Heart's glow are visible from everywhere.

```text
 N        FIREPEAK (the Heart's glow on the peak; steadies as expeditions finish)
 +---------------------------------------------------------------------------+
 |  Emberwood edge [3]      | CAVERN MOUTH [8]       | MOUNTAIN LIFT [3->14]   |
 |  (portal: Expedition     | (portal: Crystal       | (portal: Mountain       |
 |   Trail)                 |  Cavern Expedition)    |  Rescue)                |
 |  RIVER LANDING [0]       |   cliff path [8] * * * |   LOOKOUT [14]          |
 |  (portal: Lava River     +------------------------+   (secret lava tube     |
 |   Crossing)              |  BASECAMP [3]          |    below it)            |
 |                          |  tents, expedition map,|                         |
 |  glow-flow channel ~~~   |  RESEARCH STATION      |  FORGE ROAD [3]         |
 |  (friendly, recovery)    |  (portal: Volcano      |  (portal: Ancient       |
 |                          |   Research Station)    |   Forge)                |
 |                          |  crystal display       |                         |
 +---------------------------------------------------------------------------+
 S              SHORE [0]  arrival from the island map; Flint
```

| Feature | Purpose |
|---|---|
| Expedition map table | Shows open and locked expeditions; Flint explains routes |
| Crystal display | Elemental crystals appear as expeditions finish ("2 of 4"); shipped Heart crystals show for children who earned them |
| Shortcuts | Each finished course opens a shortcut (zip-lift from the cliff path, rail car to the forge, cave tunnel from the cavern mouth) |
| Scannable specimens | Creatures, plants and rocks around camp for the Field Journal (never graded) |
| Lava tube (secret) | Breakable rock under the lookout; Ember Samples and a specimen |

## 2. Lava River Crossing (vertical slice)

Full schematic: [FIREPEAK_2_VERTICAL_SLICE.md](FIREPEAK_2_VERTICAL_SLICE.md) section 4. 48 x 40 m;
S1 South Bank (stones, slab crane, L1 PRESS), S2 Steam Terraces (steam lifts, valves, L2 BUMP),
S3 Rock Slope and Rafts (rolling rocks, rafts, sample pads, L3 BOUNCE), S4 Resonator Island
(cooling stones, L4 LAND).

## 3. Expedition Trail (Emberwood Forest)

About 48 x 44 m, forest floor `[0]`, roots `[2]`, canopy walkways `[6]`. Leaders: Dr. Mira Sol,
Tam.

```text
 +------------------------------------------------------------+
 | S4 WEATHER MAST CLEARING [0/6]  repair the mast (L4)  CHEST |
 |   canopy walkway [6] ===== rope-free plank bridges          |
 | S3 SPECIMEN GROVE [2]  scan creatures; L3 PRESS             |
 |   habitat plates  CP3   hollow-log tunnel (secret) * *       |
 | S2 TRACK FORK [0]  tracks fork; L2 LAND on the right trail   |
 |   ember-fern bounce pads, fallen logs  CP2                   |
 | S1 TRAILHEAD [0]  scanner intro; L1 BUMP leaf-sorting bells  |
 |   CP1 spawn                                                  |
 +------------------------------------------------------------+
```

| Section | Mechanics | Learning |
|---|---|---|
| S1 Trailhead | Scanner introduction (FP-N1 or tap-to-inspect), hopping logs | L1 `classification`: bump the bell of the group a scanned leaf belongs to (CHOOSE_ANSWER) |
| S2 Track Fork | Bounce pads, branching paths | L2 `position-and-direction`, `animal-science`: land on the trail the tracks lead to |
| S3 Specimen Grove | Root climbing, canopy access | L3 `animal-science`: press habitat plates to match creatures to homes (SORT_ITEMS) |
| S4 Weather Mast | Canopy walkway, a lift | L4 `sequencing`: repair the mast in order (ORDER_SEQUENCE, BOUNCE) |

Reward: the Leaf Crystal; world change `FP2_TRAIL_MAPPED`. Bridges are fixed planks (no swinging
rope bridges: ER-12 is not decided).

## 4. Crystal Cavern Expedition

About 40 x 40 m, three cave levels `[0]`, `[4]`, `[8]`; dark, lit by crystals.

| Section | Mechanics | Learning |
|---|---|---|
| S1 Glow Gallery | Crystal-lit paths, breakable rock (ER-02) | L1 `shapes-and-geometry`: land on the crystal face with the named shape |
| S2 Beam Hall | Rotate crystal mirrors (ER-11) to carry a beam (FP-N3) to a door | L2 `patterns`: set crystals so colours repeat in the pattern (colours always carry symbols); fallback: crystals snap between fixed positions on PRESS |
| S3 Echo Chamber | Bounce on crystal drums | L3 `patterns`, `sequencing`: repeat the echo's pattern (ORDER_SEQUENCE, BOUNCE) |
| S4 Geode Vault | Lift, deep scan (ER-04 zone ability) | L4 `classification`, `earth-science`: sort crystals by property (SORT_ITEMS, PRESS) |

Reward: the Earth Crystal; `FP2_CAVERN_TUNED`. Secret: the lava tube toward "Secrets Beneath
Firepeak".

## 5. Volcano Research Station

About 36 x 32 m, indoors and on a rooftop instrument deck `[4]`. Leader: Professor Basalt
(Professor Ember cameo).

| Section | Mechanics | Learning |
|---|---|---|
| S1 Instrument Room | Repair instruments: bump loose panels (ER-01 BUMP) | L1 `following-instructions`: fix in order from a picture card |
| S2 Reading Course | A short obstacle course with three sensor posts; touch each to log a reading | L2 `measurement`: land on the post with the highest reading |
| S3 Chart Wall | Press bars to build a bar chart of the readings | L3 `comparing-and-ordering-numbers`, proposed `data-and-graphs`: press the bar for the most |
| S4 Hum Detector | Bounce on drum pads to match the hum's rhythm | L4 `patterns`: complete the rhythm pattern |

Reward: the pattern in the hum is found (story); `FP2_HUM_DECODED`; a journal page.

## 6. Ancient Forge

About 40 x 36 m, forge floor `[0]`, gear galleries `[4]`, bellows tower `[8]`. Leader: Cinder.

| Section | Mechanics | Learning |
|---|---|---|
| S1 Gear Gate | Turning gears as platforms (spinning platforms), steam push (existing WIND force) | L1 `simple-circuits` / `cause-and-effect`: press switches to complete the circuit that turns the gate |
| S2 Bellows | Bounce on bellows to blow the fire (BOUNCE) | L2 `counting-sets` / `addition-within-ten` / `multiplication-facts`: bounce the right number of times, then pull |
| S3 Mould Room | Carry ore into moulds (ER-10) | L3 `equal-sharing`, proposed `materials-and-properties`: share ore equally among moulds (SHARE_ITEMS) |
| S4 Tuning Key | A lift to the anvil, hammer strikes (BUMP) | L4 `sequencing`: forge the key in order |

Reward: the tuning key (the finale's mechanism); `FP2_FORGE_LIT`. Without ER-10, S3 uses a chute
you aim by PRESS.

## 7. Mountain Rescue (Firepeak Summit)

About 36 x 36 m footprint, about 20 m tall. Leader: Flint.

```text
 SUMMIT [20]  Flint's pack (L4)  sky resonator   CHEST
   ^ lift / ledges with crumbling stone (falling platforms)
 [14] WIND LEDGES  gentle WIND push away from edges; rockfalls telegraph
   ^ switchback ramp / steam lift
 [7]  EQUIPMENT CACHE  L2 LAND; L3 PRESS map route
   ^ ladder lift
 [0]  BASE  L1 BUMP signal flags; Pumice Boots shortcut (Challenge hint)
```

| Section | Learning |
|---|---|
| Base | L1 `position-and-direction`: bump the flags in the direction the signal shows |
| Equipment Cache | L2 `comparing-and-ordering-numbers`: land on the crate with the larger number |
| Route Map | L3 `position-and-direction`: press arrows to plan the route to Flint's pack (NAVIGATE_ROUTE) |
| Summit | L4 `earth-science` ("Real mountains..."): bounce the marker for the highest point (CHOOSE_ANSWER, BOUNCE) |

Reward: the Sky Crystal; `FP2_SUMMIT_RESCUED`. Rockfalls telegraph (existing, 4 s calm, 2 s
warn); shelters and a walled ramp form the accessible route.

## 8. Heart of Firepeak (finale)

About 36 x 36 m chamber around the Heart, multi-phase (ER-14). Leaders: Ignis, with every star.

| Phase | Play | Learning (review) |
|---|---|---|
| 1 The four resonators | Visit four alcoves, each a mini-course using one earlier mechanic (stones, steam, beams, bellows) | One quick review interaction each, a different commit per alcove |
| 2 The tuning key | Carry or ride the key to the Heart (ER-10, or a lift) | None (play) |
| 3 Journey order | Set the four crystals in the order of the journey (the shipped finale idea), by landing on pedestals | `sequencing` |
| 4 The Heart glows | Celebration: the hum becomes music | None |

## 9. Bonus (later)

| Course | Idea |
|---|---|
| Lava Tube Run | A mine-rail ride through lava tubes (ER-13), Ember Sample lines, no timer |
| Specimen Safari | Scan every creature in Emberwood (`observation`; Sprouts-friendly) |
| Secrets Beneath Firepeak | The deep cave from the shipped future-adventure spec |
