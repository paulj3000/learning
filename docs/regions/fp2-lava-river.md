# Lava River Crossing: Firepeak 2.0 vertical slice (FP2-02)

- **Status:** Built on branch `feature/FP2-02-lava-river` (stacked on the design PR #182), for LAI 05's integration and the owner's playtest. Not merged, not owner-accepted. Every model is a stand-in and every audio cue is missing, as in the shipped Firepeak.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-01
- **Related ADRs:** ADR-033, ADR-047, ADR-059, ADR-073, ADR-076 and ADR-077 (Proposed), ADR-078 (Proposed)
- **Related tickets:** GitHub #180 (slice), #179 (epic); Trello #330 (FP2-02), #328 (epic)
- **Canonical sources:** [FIREPEAK_2_VERTICAL_SLICE.md](../FIREPEAK_2_VERTICAL_SLICE.md), [FIREPEAK_2_IMPLEMENTATION_PLAN.md](../FIREPEAK_2_IMPLEMENTATION_PLAN.md) section 10, [FIREPEAK_2_DEPENDENCY_MATRIX.md](../FIREPEAK_2_DEPENDENCY_MATRIX.md), [FIREPEAK_2_LEARNING_DESIGN.md](../FIREPEAK_2_LEARNING_DESIGN.md), [crocodile-creek.md](crocodile-creek.md) (the pattern)

Lava River Crossing is its own Place (`fp2-lava-river`) with its own 3D Area, on the home Island
beside the shipped Firepeak Places (ADR-073 precedent). `firepeak-volcano` and `firepeak-heart`, their
ids, saves and tests are not read or changed. Only capabilities already on `main` are used.

## Bands and entry

- The Area lists **Pathfinders and Explorers** (`region.age_bands`). Sprout variants are authored for
  every puzzle and the accessible route is hazard-free, but the Area is **not offered to Sprouts**
  until the owner decides FP2-O4.
- Entry is the island's Place list in Realms, the same path as the Heart (`GET islands/`, then the
  region session). No routing was added or hard-coded; `realmCatalog`, `WorldHubPage` and
  `discovery.py` are unchanged. The Place theme falls back to a hashed scene until a one-line entry
  is added to `realmThemes.ts` (not done: shared file).
- A Basecamp portal comes with the hub (FP2-O7, later).

## What is built

| Piece | Where | Notes |
|---|---|---|
| The Place, two NPCs, items, rules | `react/src/features/content-export/firepeak2LavaRiverContent.ts` (export) | Tam Okafor and Dr. Mira Sol (names approved 2026-12-01) with age-banded puzzle lines; Professor Basalt is placed with his shipped dialogue and is not edited. Items: Pumice Boots (keepsake), Fire Crystal, River Explorer badge, Crystal Geode |
| Layout, version 1 | `lai/apps/regions/fp2_lava_river_layout.py` | 48 x 64 m (the schematic's 48 x 40 grew: see "Deviations"). 38 platforms (limit 64), 3 gates, 3 walls, 6 checkpoints, 3 glow-flow channels, 2 steam vents |
| Puzzles | `fp2_lava_river_content.py` | L1 to L4 on existing kinds, every band |
| Seed and publish | `fp2_lava_river_seed.py`, `fp2_lava_river_publish.py`; commands `seed_fp2_lava_river`, `publish_fp2_lava_river` | Create-only, DRAFT, upgraded by `fp2LavaRiverVersion`. Publishing is development-only |
| Snapshot | `fp2_lava_river_scene.json` | Loaded by the Vitest region test; kept equal to the seed by a Django test |

### Sections (north is -z; the child starts at z +28)

| Section | z range | Mechanics | Interaction |
|---|---|---|---|
| S1 South Bank | 32 to 8 | A glow-flow channel with two intro stones (optional), the east walkway, a crane slab that drops across the channel after L1 | L1 slabs on three plates |
| S2 Steam Terraces | 8 to -12 | Stairs up to a terrace [1.2], two steam updrafts, a lift (optional ride), stairs west to a vent ledge [2.4] (optional), stairs down | L2 three valve wheels and the Open lever on the terrace |
| S3 Rock Slope and Rafts | -12 to -22.7 | The walled walkway and shelters on the rock slope, a second channel with two rafts (optional), a footbridge after L3, a lava tube nook (optional) | L3 three rock samples on pads |
| S4 Resonator Island | -22.7 to -32 | A third channel with five cooling stones, Resonator Island, a cooled bridge after L4, the research hut and the chest | L4 five stones, with a post on the north bank beside each |

Gates cross the whole width (the walkway included), so learning order holds on every route: gate 1
opens on L1, gate 2 on L2, gate 3 on L3. A gate and every other wall has a visible BOX stand-in (the
Creek's invisible-wall lessons, #190 and #191); a gate's stand-in hides when it opens.

### The four interactions

| Id | Kind | Committed by on `main` now | Designed | Bands |
|---|---|---|---|---|
| `fp2-river-slab` | CHOOSE_ANSWER | LAND on the slab's plate (or ACTION on the slab) | PRESS | Sprout two slabs of clearly different length, neutral labels "Red slab" and "Blue slab" (colour plus a symbol), asked long or short in turn so position never gives it away (`comparing-lengths`); Pathfinder three slabs of 3, 5 and 7 footprints with a footprint mark each, and a gap stated in footprints (`comparing-lengths`); Explorer three **pairs** of slabs, each pair one option, the pair that adds up to the gap (`measurement`) |
| `fp2-river-valves` | VALVE_SEQUENCE | The panel, opened by ACTION on a wheel or the Open lever | BUMP then PRESS | Sprout one wheel, follow the pipe; Pathfinder two wheels in order with a decoy; Explorer three wheels on a branching pipe (`cause-and-effect`) |
| `fp2-river-samples` | CHOOSE_ANSWER | LAND on the sample's pad | BOUNCE | Sprout the rock with holes, shiny, or dark with none (`observation`); Pathfinder pumice floats, obsidian is glassy, basalt is dark and heavy; Explorer how each rock formed (`earth-science`) |
| `fp2-river-stones` | ORDER_SEQUENCE | LAND on each stone; the order completes the answer | LAND | Sprout 1, 2, 3 (`number-recognition`); Pathfinder four numbers smallest to largest (`comparing-and-ordering-numbers`); Explorer skip counting by 2, 5, 10 (`patterns`) |

Every option has a symbol, three variants per band, hints and a catalog skill. Only existing
catalog objective codes are used; the four approved new codes are not in the catalog yet (LAI 06's
branch adds them), so the fallbacks stay until it merges. A landing on a pad and the action button on
its alias make the same choice, so the walking route and the jump route make one submission. Each
answer alias has its own mark (`answerMarks`), and no alias is reused across stages.

### No answer leaks (LAI 03 review, 2026-12-01)

- The slabs and the rock samples are **fixed objects**: an option keeps its label from one variant to the next (red slab, blue slab; pumice, obsidian, basalt), so the mark on a pad never contradicts the object on it. The question changes, and so does which pad is right. A test fails if a slab label contains "long", "short", "longer" or "shorter", or a Sprout prompt contains the answer's label.
- The slabs differ in length and colour (3, 5 and 7 footprints, 0.5 m each, with a footprint mark per footprint); the three samples differ in colour.
- **Limit on `main`:** the scene is static, so the gap a Pathfinder must match is stated only in the prompt ("The gap is 5 footprints wide"), not drawn, and an Explorer's slab pairs ("2 m and 3 m") are option labels, not the slabs standing on the plates. A per-variant gap and pair would need a scene capability that does not exist; they work as number matching and addition today.

### The reward

L4's world change is `FP2_RIVER_ROUTE_SAFE`, which is also the chest's key. This is the Creek pattern (Snappy's chest), confirmed as fine on 2026-12-01 (LAI 06 to confirm): the chest "opens by itself" (lock reason `PUZZLE`) and `GrantedRule` pays
`fp2-rule-river-chest` (Pumice Boots, the Fire Crystal, the River Explorer badge) once. A replay or a
second visit grants nothing. The bridge forms on that key. **Every `FP2_*` key is recorded by Django
only**, when it grades a puzzle, the chest or a pickup; the generic `POST world-changes/` refuses
each of them today (`docs/security/WORLD_CHANGE_INTEGRITY.md`, finding 9), and will also refuse the
`FP2_` prefix once LAI 06 adds it to `protected_changes.py` (not edited here). The client never posts
an `FP2_*` key; any cosmetic client change uses an unprefixed key.

### Ember Samples and the geode

Twenty `PickupCategory.DOUBLOON` pickups (`fp2-river-sample-01..20`, keys `FP2_RIVER_SAMPLE_nn`):
5 on the first channel's stones and banks, 4 on the terrace, 3 on the vent ledge, 4 in the lava tube
nook, 4 on the rafts' line. Copy says "Ember Samples", "found N of M"; they grant nothing and are
never scored (LAI 06's decision, PR #199). The geode is a standard pickup with a rule that grants
`fp2-geode`. Staged: pickups draw one holder each. **Open item for LAI 04:** the region manifest builder never sets the host's `instancedPickups` flag on `main` (shared engine code, not changed here); the touch pickup (#181) and the HUD "N of M" (#184) are not
on `main`, so a sample is picked up with the action button.

### Safety, recovery and settings

- Glow-flow is `gameplay.hazards` of kind LAVA, drawn bright and bubbly (`effects.lava`,
  `visualOnly`), with ER-09 `NEAREST_POINT` recovery to a bank post on either side. Copy: "Whoa, too
  toasty! Back to the bank." There is no damage, no timer and no lives; a fall is never graded.
- A checkpoint stands just past each channel, one before the optional vent ledge, one on the rock
  slope; they open in the order of the gates, so a recovery never sends the child back before a
  channel they have crossed.
- The accessible route is the east walkway (x 17 to 23), at least 2.5 m clear of every channel, with
  stairs at 0.2 m rises. Every target has an ACTION commit. Rafts, the lift and the signal bridges are
  never on it.
- **Rolling rocks (ER-03):** the lanes are empty (`ROLLER_LANES`) until the bridge views land
  (#185). The shelters and the walled walkway are in place, so nothing harmful runs under Relaxed.
- **Settings (ER-06):** `scene["platformingBySetting"]` carries Relaxed, Standard and Challenge as
  `commitDwellSeconds` (0.8, 0.5, 0.4) and `platformSpeedScale` (0.7, 1.0, 1.3), motor parameters
  only. Runtime wiring is in unmerged #183, so **every child plays Standard until it lands**. Stone
  gaps, rock telegraphs and steam height have no per-setting field on `main` yet.
- **Steam lifts** are UPDRAFT forces below gravity (the engine's maximum acceleration is 12): they
  lengthen a jump from the ground in front of the terrace and never lift a standing child. They are
  optional; the stairs and the lift are the way up.

## Deviations from the design, and why

| Design | Built | Why |
|---|---|---|
| 48 x 40 m | 48 x 64 m (accepted 2026-12-01; the slice design will be updated) | Four sections of walkable stairs and three channels with clear banks need the length; the 64-platform limit and 0.2 m stairs made the terraces lower |
| Terraces [3], vent ledges [6] | Terrace [1.2], vent ledge [2.4] | Stairs rise 0.2 m a step (the controller steps up 0.25 m); a 3 m climb would need 15 stairs each way |
| PRESS, BUMP, BOUNCE | LAND on the pad, the valve panel | #164 and #166 are unmerged and PRESS is not built; only `commitMethod` and the play action change on upgrade |
| Breakable rocks, the lava tube behind them | The tube is an open nook | ER-02 views are in #185 |
| Pumice Boots raise the jump in the terraces zone | A keepsake only | The ER-04 bridge override is #167 |
| The L4 Cool! lever | The last landing completes the order | LAND completion is the shipped Creek behaviour; the lever pull is a later upgrade |
| Journal page with the badge | Not granted (accepted for the slice) | A journal item needs a quest; the geode is a standard pickup with its own rule and no Journal page |
| `copy.altNavRegionId` | Not set (decided 2026-12-01) | There is no Firepeak hub yet, so the default back link is right. It becomes Basecamp's id when the hub exists (FP2-O7); #194 and #195 are not on `main` |

## Commands (local development)

```bash
cd lai
../.venv/bin/python manage.py load_content
../.venv/bin/python manage.py seed_fp2_lava_river
../.venv/bin/python manage.py publish_fp2_lava_river
../.venv/bin/python -m apps.regions.fp2_lava_river_seed   # rewrites the snapshot after a layout change
```

After a content change: `npm run content:export`, then `npm run golden:generate` (never hand-edit
the outputs).

## Tests

- `lai/apps/regions/tests/test_fp2_lava_river_layout.py` (no database): the server and bridge checks; platform limits; static required route; checkpoints on open ground and past each channel; recovery posts; no rollers or timers; steam; solid gates and visible BOX stand-ins; targets, aliases and marks; twenty doubloons; **walkability** (every target reachable on foot in gate order with no jump, and the accessible route enters no glow-flow); stairs; stone gaps; settings; copy; the snapshot equals the seed.
- `test_fp2_lava_river_content.py` (no database): story order and keys; server rules for every band including Sprouts; variants, hints, symbols; Explorer slab pairs; valve solvability and decoys; existing catalog skills only; copy.
- `test_fp2_lava_river_play.py` (PostgreSQL): seed and publish; NPCs and pickups; create-only seed and upgrade; the four puzzles in order for each offered band; locks and wrong tries; the reward once through `GrantedRule`; replay; Ember Samples and the geode; the Sprout refusal; 401 and cross-family 404; **only the server writes every `FP2_*` key**; the bootstrap.
- `test_fp2_lava_river_entry.py` (PostgreSQL): the Area is listed and available for Pathfinders and Explorers beside the shipped Places; a Sprout is not offered it; enter, leave and re-enter. `test_realm_entry.py` is unchanged.
- `react/src/features/content-export/firepeak2LavaRiverContent.test.ts`: integrity, the Place and cast, one speaker and every band per puzzle, the reward, distinct keys, copy.
- `react/src/features/region-play/fp2LavaRiverRegion.test.ts`: the manifest validates; the bridge capabilities; targets bound and drawn; gates and wall stand-ins; the bridge mounts; recovery; a landing chooses its alias. Two `it.todo` for the panel lessons (#196, #203).
