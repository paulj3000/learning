# Firepeak 2.0 dependency matrix

- **Status:** Current (2026-12-01). This is the realm's own matrix. LAI 05 keeps the cross-realm view in `docs/REALM_REDESIGN_ROADMAP.md` (PR #165), and LAI 06 keeps the learning view in `docs/scoring/REALM_2_LEARNING_DEPENDENCY_MATRIX.md` (PR #199). North Pole has a separate matrix: `docs/NORTH_POLE_2_DEPENDENCY_MATRIX.md`, in PR #170.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01
- **Related ADRs:** ADR-033, ADR-059, ADR-070 (Heart of Firepeak), ADR-076 and ADR-077 (Proposed), ADR-078 (Proposed)
- **Related tickets:** GitHub #179 (epic), #180 (FP2-02 slice), #100 (shipped entry, owner playtest); Trello #328, #329, #330
- **Canonical sources:** [FIREPEAK_2_IMPLEMENTATION_PLAN.md](FIREPEAK_2_IMPLEMENTATION_PLAN.md), [FIREPEAK_2_ENGINE_REQUIREMENTS.md](FIREPEAK_2_ENGINE_REQUIREMENTS.md), [FIREPEAK_2_LEARNING_DESIGN.md](FIREPEAK_2_LEARNING_DESIGN.md), [FIREPEAK_2_ASSET_REQUIREMENTS.md](FIREPEAK_2_ASSET_REQUIREMENTS.md)

## 1. How to read it

Each row lists something Firepeak 2.0 needs from another workstream or from the shared code. The
"On `main`" column was checked against `main` at `d17b530f`.

An item that is not on `main` does not block the slice. The slice uses the fallback in the last
column until the item lands. LAI 03 builds none of these items itself: there is no realm-only
engine, physics or scoring code.

## 2. Engine (LAI 04)

| Item | Needed by | On `main` | Slice fallback until it lands |
|---|---|---|---|
| Lava hazard with recovery, UPDRAFT (steam) force, crumbling stone, signal bridge and lift, moving rafts | Slice S1 to S4 | Yes (shipped Heart, GE-073F) | None needed |
| ER-01 land, bounce and bump events | Slice L1, L3, L4 | Yes (#144) | None needed |
| Puzzle commit by LAND | Slice L4 (and L1, L3 for now) | Yes (#161) | None needed |
| Puzzle commit by BOUNCE | Slice L3 | No: #166 (open) | LAND on the sample pad |
| Puzzle commit by BUMP on the engine bridge | Slice L2 | No: #164, #166 (open) | The VALVE_SEQUENCE panel at the Open lever (ACTION) |
| Puzzle commit by PRESS (floor plates) | Slice L1 | No: a candidate with no ER id; LAI 04 scopes it only if the owner asks, through LAI 05 (2026-12-01) | Stepping onto the plate (LAND) |
| ER-02 breakables | Slice S1 rocks | Yes (#140); the bridge views are in #185 (open) | Rocks are decor until #185, and the samples sit in the open |
| ER-03 telegraphed rolling movers | Slice S3 rock lanes | Yes (#156); the bridge views are in #185, the setting switch-off in #192 (open) | Lanes stay empty until #185. The shelters and the walkway route are unchanged |
| ER-04 zone abilities (Pumice Boots) | Slice reward | Yes (#152); the bridge override is in #167 (open) | Boots are a keepsake only until #167 |
| ER-06 settings data and runtime setting | Slice settings table | Data yes (#157); runtime no (#183, #201, #208, open); authored `platformingBySetting` picks up the child's control when they merge | Every child plays Standard until #183 |
| ER-07 instanced pickups (Ember Samples) | Slice trails | Yes (#154) | None needed |
| ER-09 nearest recovery | Slice channel and lava | Yes (#153) | None needed |
| FP-N1 scanning | Phase 2 onward | No (candidate; FP2-O6 open) | Tap-to-inspect with the action button |
| FP-N2 cycling force volumes (ER-03 cycle) | Phase 3 | No (candidate) | Steady steam |
| FP-N3 light beams (ER-11) | Phase 3 (Crystal Cavern) | No (candidate) | Phase not started |
| ER-10, ER-13, ER-14, ER-16 | Phases 3 to 5 | No (Proposed) | Phases not started |

## 3. Learning and progression (LAI 06)

| Item | Needed by | State | Slice fallback |
|---|---|---|---|
| Server grading of CHOOSE_ANSWER, ORDER_SEQUENCE, VALVE_SEQUENCE | Slice L1 to L4 | On `main` | None needed |
| The Slab Crane's Explorers variant | Slice L1 | Answered on 2026-12-01: each pair of slabs is one CHOOSE_ANSWER option | None needed |
| Ember Samples as `PickupCategory.DOUBLOON` | Slice trails | Answered on 2026-12-01 (PR #199); no migration | None needed |
| The `FP2_` prefix in `protected_changes.py` | The slice's world change `FP2_RIVER_ROUTE_SAFE` | LAI 06 adds it with the slice | The slice's test asserts that only the server writes the key |
| Sprouts in 2.0 courses (FP2-O4) | The slice's band list | Open owner decision; LAI 06 agrees with per-Area band lists | The slice ships for Pathfinders and Explorers. Sprout variants are authored but not offered until the owner approves |
| Objectives `data-and-graphs` and `materials-and-properties` | Phases 2 and 4 | The owner approved them on 2026-12-01; LAI 06 adds them to the catalog | The slice does not use them |
| Reading a shipped Heart completion in Basecamp | Phase 4 hub | Agreed: display only | Not in the slice |

## 4. Assets and audio (LAI 07)

| Item | Needed by | State | Slice fallback |
|---|---|---|---|
| Shipped `firepeak-*` models and `sfx.firepeak.*` cues | Slice dressing | On `main` | None needed |
| New `fp2-*` ids (Tam, Dr. Mira Sol, slab crane, valves, sample pads) | Slice | Declared in the asset requirements; not commissioned | Stand-in shapes (the owner approved stand-in playtests on 2026-12-01) |
| Character looks and voices | Slice NPCs | Names approved on 2026-12-01; looks are chosen at asset time | Stand-in figures, captions only |
| The stale Firepeak audio inventory | Docs | Trello #331 (LAI 07) | Not needed by the slice |

## 5. Integration (LAI 05) and lessons (LAI 01)

| Item | State |
|---|---|
| Cross-realm rows | In PR #165 |
| Integration branch and full gates | At slice merge readiness, on LAI 05's integration branch |
| Heart of Firepeak regression | The Heart's and Volcano's tests stay green; the 2.0 Area is a new Place, and no shipped id changes |
| Crocodile Creek lessons | Followed: one Area per course, a layout version and a walkability test. The accessible route crosses no hazard. Answers are in the scene's `gameplay.targets`, and there are no new puzzle kinds |
