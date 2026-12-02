# North Pole 2.0 dependency matrix

- **Status:** Current (2026-12-01). This is the realm's own matrix; the cross-realm view is LAI 05's `docs/REALM_REDESIGN_ROADMAP.md` in PR #165, and the learning view is LAI 06's `docs/scoring/REALM_2_LEARNING_DEPENDENCY_MATRIX.md` in PR #199. Firepeak keeps a separate matrix (`docs/FIREPEAK_2_DEPENDENCY_MATRIX.md`, PR #182).
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01
- **Related ADRs:** ADR-033, ADR-059, ADR-076 and ADR-077 (Proposed), ADR-078 (Proposed), ADR-081
- **Related tickets:** GitHub #168 (epic), #169 (NP2-02 slice); Trello #313, #314, #315
- **Canonical sources:** [NORTH_POLE_2_IMPLEMENTATION_PLAN.md](NORTH_POLE_2_IMPLEMENTATION_PLAN.md), [NORTH_POLE_2_ENGINE_REQUIREMENTS.md](NORTH_POLE_2_ENGINE_REQUIREMENTS.md), [NORTH_POLE_2_LEARNING_DESIGN.md](NORTH_POLE_2_LEARNING_DESIGN.md), [NORTH_POLE_2_ASSET_REQUIREMENTS.md](NORTH_POLE_2_ASSET_REQUIREMENTS.md)

## 1. How to read it

Each row is something North Pole 2.0 needs from another workstream, or from the shared code.
"On `main`" is checked against `main` at `d17b530f`. A row that is not on `main` never blocks
the slice outright: the slice uses the fallback in the last column and upgrades when the item
lands. LAI 03 does not build any of these items itself (no realm-private engine or scoring code).

## 2. Engine (LAI 04)

| Item | Needed by | On `main` | Slice fallback until it lands |
|---|---|---|---|
| CONVEYOR force, moving and spinning platforms, bounce pads, lifts, signal bridges, triggers | Slice S1 to S4 | Yes (GE-040 to GE-046, GE-065, GE-066) | None needed |
| ER-01 land, bounce and bump events | Slice L1, L3, L4 | Yes (#144) | None needed |
| Puzzle commit by LAND | Slice L1 (and L3 for now) | Yes (#161, `gameplayCommits.ts`) | None needed |
| Puzzle commit by BOUNCE | Slice L3 | No: #166 (open) | LAND on the same pads |
| Puzzle commit by BUMP on the engine bridge | Slice L4 | No: #164, #166 (open) | ACTION buttons under the blocks (the designed accessible route) |
| Puzzle commit by PRESS (floor plates) | Slice L2 | No: a candidate with no ER id; LAI 04 scopes it only if the owner asks, through LAI 05 (2026-12-01) | ACTION at the Run lever |
| ER-02 breakables | Slice S1 crates | Yes (#140); bridge views in #185 (open) | Crates as plain decor until #185; bows placed in the open |
| ER-04 zone abilities (Spring Boots) | Slice S4 (optional) | Yes (#152); bridge override in #167 (open) | Boots omitted until #167; the rafter route has a lift |
| ER-06 settings data | Slice settings table | Yes (#157) | None needed |
| ER-06 setting reaching the engine at runtime | Slice settings table | No: #183, #201, #208 (open); authored `platformingBySetting` picks up the child's control when they merge | Every child plays Standard until #183 |
| ER-07 instanced pickups (gift bows) | Slice bow trails | Yes (#154) | None needed |
| ER-08 camera recentre | Slice | Yes (#158) | None needed |
| ER-09 nearest recovery | Slice S2 toy pit | Yes (#153); bridge splash in #188 (open) | Recovery without the splash effect |
| ER-10 carry | Phase 4 (Gingerbread) | No (Proposed) | Phase not started |
| ER-11 rotation and beams, NP-N5 lane steering | Phase 5 | No (Proposed, candidate) | Phase not started |
| ER-13 rails, NP-N2 slides | Phases 2, 3, 5 | No (Proposed, candidate) | CONVEYOR chutes on flat ground (Phase 2) |
| ER-14 phases, ER-16 budget | Phases 4, 5 | No (Proposed) | Courses sized under the 64-platform budget |
| NP-N1 skating feel, NP-N3 harmless path movers | Phase 3 | No (candidate) | Existing ice friction only |

## 3. Learning and progression (LAI 06)

| Item | Needed by | State | Slice fallback |
|---|---|---|---|
| Server grading of CHOOSE_ANSWER, ORDER_SEQUENCE, SORT_ITEMS | Slice L1 to L4 | On `main` | None needed |
| `commitMethod` in the solve route (analytics only) | Slice | On `main` (#145) | None needed |
| Skill evidence for Area puzzles | Slice | On `main` (FPV-D10, #73) | None needed |
| Gift bows as `PickupCategory.DOUBLOON` | Slice bow trails | Answered 2026-12-01 (PR #199); no migration | None needed |
| `NP2_` prefix in `protected_changes.py` | Slice world change `NP2_WORKSHOP_RUNNING` | LAI 06 adds it with the slice | The slice's test asserts the key is server-written only |
| Objectives `states-of-matter`, `light-and-colour` | Phases 3 and 5 only | Owner approved 2026-12-01; LAI 06 adds them to the catalog | The slice does not use them |
| Per-adventure parent line (NP2-L3) | Later | Optional presentation, owner's call | Not in the slice |

## 4. Assets and audio (LAI 07)

| Item | Needed by | State | Slice fallback |
|---|---|---|---|
| The 49 shipped `north-pole-*` models and cues | Slice dressing | On `main` | None needed |
| New `np2-*` ids (Juno, Kip, Captain Vega, bow, belts, presses) | Slice | Declared in the asset requirements; not commissioned | Stand-in shapes (owner approved stand-in playtests, NP2-O9) |
| Character looks and voices | Slice NPCs | Names approved 2026-12-01; looks at asset time | Stand-in figures, captions only |
| Workshop sound pack | Slice | Not started; owner approval needed | Silent cues with captions (the shipped fallback) |

## 5. Integration (LAI 05) and lessons (LAI 01)

| Item | State |
|---|---|
| Cross-realm rows | In PR #165 |
| Integration branch and full gates | At slice merge readiness, on LAI 05's integration branch |
| Crocodile Creek lessons | Followed: one Area per course, a layout version, a walkability test (`manifestWalkability`), answers in the scene's `gameplay.targets`, choice and order puzzles answered by landing, no new puzzle kinds |
