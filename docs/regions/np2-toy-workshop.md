# The Great Toy Workshop: North Pole 2.0 vertical slice

- **Status:** Implemented on `feature/NP2-02-toy-workshop` (stacked on the design PR #170), for the owner's playtest with stand-in models. Development Complete is pending review; not merged, not owner-accepted.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01
- **Related ADRs:** ADR-033, ADR-041, ADR-047, ADR-059, ADR-073, ADR-076 and ADR-077 (Proposed)
- **Related tickets:** GitHub #169 (slice), #168 (epic); Trello #315 (NP2-02), #313 (epic)
- **Canonical sources:** [NORTH_POLE_2_VERTICAL_SLICE.md](../NORTH_POLE_2_VERTICAL_SLICE.md); [NORTH_POLE_2_IMPLEMENTATION_PLAN.md](../NORTH_POLE_2_IMPLEMENTATION_PLAN.md) (sections 3, 6 and 10); [NORTH_POLE_2_DEPENDENCY_MATRIX.md](../NORTH_POLE_2_DEPENDENCY_MATRIX.md); [NORTH_POLE_2_LEARNING_DESIGN.md](../NORTH_POLE_2_LEARNING_DESIGN.md); [crocodile-creek.md](crocodile-creek.md) (the pattern this follows)

The Great Toy Workshop is its own Place (`np2-toy-workshop`) with its own 3D Area, on the Realm
`north-pole`. This follows the Crocodile Creek precedent (ADR-073). The shipped `north-pole-village`
Area, its seed and its progress are not read for layout or changed.

## What it builds (engine components that exist on `main`)

| Piece | Where | Notes |
|---|---|---|
| The Place, three characters, three items, two reward rules | `react/src/features/content-export/np2ToyWorkshopContent.ts` (export) | The Place is the realm's second Place. Juno, Kip and Captain Vega have age-banded lines, captions only. Items: Tinker's Toolbelt, Aurora Shard 1, Toy Token |
| Layout, version 1 | `lai/apps/regions/np2_toy_workshop_layout.py` | 44 x 36 m Area, three levels (floor, gallery deck 3 m, loft deck 6 m), four sections with readable-aloud zone messages. 49 of the 64 platforms |
| Engine bridge | Same module, `engine_bridge()` | `environment.volumes` (three CONVEYOR belts), `gameplay.checkpoints` (four and the chest goal), `gameplay.hazards` (the toy pit, NEAREST_POINT recovery), `gameplay.jumpChallenges`, `gameplay.platforms`, `gameplay.targets` (LAND) |
| Platforms | Same module | Required and static: seven counter and press pads, 24 ramp steps, the two decks (each in two halves, the engine's 30 m limit) and the loft-level landing. Optional: a toy spring and a low shelf, three belt platforms over the pit, a crane spring (appears when the toys are sorted), a turntable, a lift, a rafter spring and four rafter beams |
| Four puzzles | `lai/apps/regions/np2_toy_workshop_content.py` | L1 to L4 below. Each band has three to five variants, hints and catalog skills; every option has a symbol |
| The chest | `TreasureChest` `np2-ws-chest` | Opens by itself when L4 is solved (lock reason `PUZZLE`). Its per-band challenge is only a fallback if L4 is unpublished |
| Gift bows and the Toy Token | Placements | 20 `DOUBLOON` pickups (found N of M, never scored) and one Toy Token (a standard pickup with its own rule) |
| Seed and publish | `np2_toy_workshop_seed.py`, `np2_toy_workshop_publish.py`, commands `seed_np2_toy_workshop` and `publish_np2_toy_workshop` | Create-only, DRAFT, upgraded by layout version. Publishing is development-only |
| Snapshot | `lai/apps/regions/np2_toy_workshop_scene.json` | Loaded by the Vitest region tests; kept equal to the seed by a Django test |

## The four interactions

| Id | Kind | Played now | Designed | Objective (existing code) | World change |
|---|---|---|---|---|---|
| `np2-ws-counter` | CHOOSE_ANSWER | LAND on a counter pad (or the action button on its marker); the child counts the toy shelf | LAND (final) | `counting-sets`, `addition-within-ten`, `multiplication-facts` | `NP2_WORKSHOP_COUNTED`: the shutter lifts |
| `np2-ws-sort` | CHOOSE_ANSWER (staged) | The action button on a chute | SORT_ITEMS with PRESS plates and a Run lever | `classification` | `NP2_WORKSHOP_SORTED`: the crane gate opens |
| `np2-ws-pattern` | ORDER_SEQUENCE | LAND on the press pads in order | BOUNCE on the pads, Stamp lever | `patterns` | `NP2_WORKSHOP_PATTERN_STAMPED`: the loft gate opens |
| `np2-ws-build` | ORDER_SEQUENCE | The action button under each part block | BUMP on the blocks, Test drive lever | `sequencing`, `following-instructions`, `reading-comprehension` | `NP2_WORKSHOP_RUNNING`: the workshop hums, and the chest's reward |

The server keeps the order (each puzzle requires the previous key). Only a complete answer is sent:
a fall, a bounce on a toy spring, a ride, a partial order and a wrong landing on a non-target are
never sent and never graded (the engine reports a commit only for a `gameplay.targets` platform;
the layer sends when the last item is chosen).

### The toy shelf (counted, never told)

Toys riding the belts are staged on NP-N3, so the counter reads a static toy shelf in front of the
shutter, seen from the pads: 2 drums, 3 trains, 4 bears and 5 balls, each group a different shape
and colour, 0.8 m apart within a group and 2.2 m between groups. Sprouts are asked about one group
("How many trains can you count?") and the prompt never states a number; each pad shows a numeral
and a dot picture. Pathfinders add two groups from the shelf (4 to 9), and Explorers use equal
boxes. Content tests fail if a Sprout counter prompt contains any number word or numeral from one to
ten, if any counter prompt states its answer, or if an answer differs from what the shelf holds. The
Sprout build prompts do not list the parts (the Sprout works out the order); Pathfinder and Explorer
build prompts are the card itself, which is what following instructions and reading mean. Explorer
sort options now always share the toy's colour with a second option, so the wheels part of the rule
decides.

### Reward

Solving L4 records `NP2_WORKSHOP_RUNNING` and grants `np2-rule-ws-chest`: Tinker's Toolbelt and
Aurora Shard 1, through `GrantedRule`, once per child. A replay is practice and grants nothing.
The key is written only by region play (an Area puzzle and the chest), and the generic
world-change route refuses it (`client_changes.is_region_play_key`). LAI 06 adds the `NP2_` prefix to
`protected_changes.py` on `feature/TR2-06-realm2-objectives`; the tests here pass before and after.

## Entry

"Start Exploring" on a Realm with no client hub opens its first published Area (PR #107), which is
the village. The workshop is the realm's second Place, listed by `GET /children/<id>/islands/` with
its Area and opened from the Realm's Place list, exactly as the Heart of Firepeak is. No shared
routing, `realmCatalog`, `WorldHubPage` or `discovery.py` code changed. The Place list test is in
`test_np2_toy_workshop_play.py`; `test_realm_entry.py` is unchanged and still passes. A portal from the
village's workshop door is NP2-O6 (a village layout change) and is not part of the slice.

## Accessibility and the walking route

- The required route needs no jump and no ride: floor, two ramps of 12 quarter-metre steps (a 0.6 m
  visible tread; each 0.8 m box reaches into the next step), and the two decks. The crane ramp climbs
  north on the east side; the loft ramp climbs east along the gallery to a loft-level landing that
  touches the loft deck. A gate seals each ramp foot and rails seal the sides. Moving, spinning,
  bouncing and appearing platforms are optional fun.
- Every learning target has an action-button commit. Pads are flush with the floor or deck (0.2 m),
  so they can be walked onto.
- Walkability tests:
  - Python (`test_np2_toy_workshop_layout.py`): a height-aware, no-jump walk in story order reaches
    every target and the chest; closing a gate really shuts the next level; the Sprouts route (the
    pit avoided by half a metre) reaches every target and checkpoint.
  - Vitest (`np2ToyWorkshopRegion.test.ts`): the engine's own `unreachableTargets` over the real
    manifest for the ground floor (flat ground: it cannot model a ramp), crossing no hazard.
- The Sprouts guided movement uses the same grid, so it reaches the ground-floor targets; the decks
  need the height-aware walk above. Guided movement across a ramp is the engine helper's flat-ground
  limit (GE-L14, B2), not a workshop limit.

## Checkpoints and recovery

Checkpoints are on open floor (a respawn puts the child at x, z on the ground), never under a moving
platform: the workshop doors, past the toy pit, the crane ramp and under the pattern press. The toy pit
is the one hazard (`PIT`, NEAREST_POINT): before the far checkpoint a fall returns the child to the
near lip; after it, every candidate is on the far side, so a recovery never puts the child back before
the pit. The rafters are above the loft deck, so a fall lands on the deck. The decks are thin, with
open floor below, so every checkpoint is valid.

## Settings (ER-06 data, `scene["platformingBySetting"]`)

Present from version 1, with all three keys. Until the host wires the setting (#183), every child plays
Standard.

| Parameter | Relaxed | Standard | Challenge | State |
|---|---|---|---|---|
| Landing dwell | 0.8 s | 0.5 s | 0.4 s | Data (`commitDwellSeconds`) |
| Coyote and buffer | 180 / 200 ms | 120 / 150 ms | 100 / 120 ms | Data (`jump`) |
| Moving platform speed | 0.8 m/s | 1.1 m/s | 1.4 m/s | Data (`platformSpeedScale` 0.727, 1, 1.273) |
| Soft toy pit | Off (nothing harmful in Relaxed) | Recovery | Recovery | Data (`hazards`) |
| Belt speed | 1.0 m/s | 1.4 m/s | 1.8 m/s | Staged: one authored force (2.5 m/s squared) |
| Turntable period | 16 s | 12 s | 9 s | Staged: one authored 12 s turn |
| Rafter gap widths | 1.2 m | 1.6 m | 2.0 m | Staged: one authored 1.6 m |

The settings change only motor parameters, never learning content or grading.

## What waits, and on what

| Design element | Waiting on |
|---|---|
| L2 as SORT_ITEMS with plates and a Run lever | A client sort panel (the layer does not render SORT_ITEMS: `parsePuzzleParams` returns nothing for it) and a PRESS commit (LAI 04 and LAI 01). A new puzzle id is needed to change a puzzle's kind |
| L3 answered by bouncing, L4 by a head bump, and the Stamp and Test drive levers | BOUNCE and BUMP wiring: #166 and #164 |
| Breakable iced crates and the vent grille | ER-02 bridge views (#185). The crates are plain decor; the vault is open under the gallery |
| Spring Boots on the rafters | ER-04 bridge override (#167). Omitted; the rafters are reached by a spring |
| Per-setting belt speed, turntable period, rafter gaps | The setting reaching the engine at runtime (#183) and a per-setting force and platform patch |
| Touch pickup for the bows and a HUD "found N of M" | #181 and #184. The bows work with what `main` has (the action button) |
| Moving toy props on the belts | NP-N3 (an engine candidate). The belts push the child; the toys are static |
| "Go back" opening the village instead of the realm map | `copy.altNavRegionId` (#194, #195). Not authored: the Django copy validator would reject Admin edits that carry it. The label says "Go back to the North Pole" |
| The Relaxed pit as "shallow, ramps out" | Data removes the hazard; a drawn shallow pit is art |
| Models and sounds | LAI 07: stand-ins now (GIFT bows, MARKER pads, SWITCH buttons, PIPE chutes, BOX walls, FIGURE characters) |

The shipped `north-pole-*` models are reused as they are for the toy train, toy blocks, present,
workshop machine and lantern (their `ContentAsset` rows come from the shipped seed's own defaults, so
either seed may run first).

## Commands (local development)

```bash
cd lai
../.venv/bin/python manage.py load_content
../.venv/bin/python manage.py seed_np2_toy_workshop
../.venv/bin/python manage.py publish_np2_toy_workshop
../.venv/bin/python -m apps.regions.np2_toy_workshop_seed   # rewrites the snapshot after a layout change
```

## Tests

- `lai/apps/regions/tests/test_np2_toy_workshop_layout.py` (no database): server and bridge checks; platform limits; the static required route; ramps and decks; the height-aware walk; checkpoints and recovery; the Relaxed pit; gates and rails drawn as boxes; targets, marks and aliases; the twenty bows and the token; the settings; copy; the snapshot equals the seed.
- `lai/apps/regions/tests/test_np2_toy_workshop_content.py` (no database): story order, keys, kinds and the reward; variants, hints and symbols; band sizes; catalog skills; no em dashes.
- `lai/apps/regions/tests/test_np2_toy_workshop_play.py` (PostgreSQL): seed and publish; create-only; all four puzzles for every band; wrong tries open nothing; the chest; one grant; replay; pickups; the generic route refuses every key; 401 and 404; the bootstrap; how a child reaches the Place.
- `react/src/features/content-export/np2ToyWorkshopContent.test.ts`: integrity, the Place, the characters, the rules, distinct keys, copy.
- `react/src/features/region-play/np2ToyWorkshopRegion.test.ts`: the manifest validates; the bridge capabilities; targets bound, drawn and marked; every collider drawn; the settings data; ground-floor reachability; the bridge mounts; the pit recovery; commits.
- `react/src/features/island-map/three/extensions/regionPlay/np2ToyWorkshopPanel.test.tsx`: the shared layer answers the counter once; two tests wait on #203 and #196.
