# Crocodile Creek: Treasure Rush 2.0 vertical slice, increment 1

- **Status:** Pending merge (branch `feature/tr2-crocodile-creek-slice`). Increment 1 of GitHub #136. Not owner-accepted; not playable as the full slice yet.
- **Owner:** Project owner
- **Last reviewed:** 2026-11-28
- **Related ADRs:** ADR-033, ADR-041, ADR-047, ADR-059, ADR-063, ADR-073
- **Related tickets:** GitHub #136 (slice), #133 (epic), #134 (engine), #135 (scoring), #137 (assets); Trello #288 (TR2-02)
- **Canonical sources:** `docs/TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md` (on the design branch, PR #138); [PIRATES_LEAP.md](../PIRATES_LEAP.md); [PLATFORMING.md](../PLATFORMING.md)

Crocodile Creek is its own Place (`crocodile-creek`) with its own 3D Area. This follows owner
decision O-1 and the Heart of Firepeak precedent (ADR-073). Treasure Cove is not read or changed.

## What increment 1 builds (existing engine components only)

| Piece | Where | Notes |
|---|---|---|
| The Place and the reward rule | `react/src/features/content-export/crocodileCreekContent.ts` (export) | The rule `reward-crocodile-creek-chest` grants the existing Palm Grove Pearl (O-8). No new keepsake |
| Layout, version 1 | `lai/apps/regions/crocodile_creek_layout.py` | 40 x 64 m Area with four sections, zones and readable-aloud messages. It has two gates that open on world changes, two ravine walls, two jumpable low logs, eight solid trees, and the drawn water |
| Engine bridge | Same module, `engine_bridge()` | Uses `gameplay.checkpoints` (5 checkpoints and the treasure goal), `gameplay.hazards` (creek and grotto pool water, each with a checkpoint), `gameplay.jumpChallenges` (3) and `gameplay.platforms` (33, of which 13 are REQUIRED stairs and ledge) |
| Platforms | Same module | Five number stones (optional jump route), two lily rafts and a raft islet, three bounce pads (B1 to B3) and the canopy (treehouse, rope-bridge planks, canopy ledge). Also Snappy's bridge (appears on the stones' key), the ravine stairs, the waterfall ledge, the grotto stairs, the geyser lift and the falls ledge |
| Learning targets | Placements | The number posts on the reed walk (L1), the pattern pads on the waterfall ledge (L2) and the grotto bells (L3). Each is answered with today's action button |
| Three puzzles | `lai/apps/regions/crocodile_creek_content.py` | L1 `ORDER_SEQUENCE` `PATH`, L2 `CHOOSE_ANSWER` `CARDS`, L3 `ORDER_SEQUENCE` `SWITCHES`. Every band has three or four variants, hints and catalog skills, and every option has a symbol |
| Snappy's chest | `TreasureChest` `cc-snappy-chest` | Opens by itself when L3 is solved (lock reason `PUZZLE`). Its per-band challenge is only a fallback if L3 is unpublished |
| Seed and publish | `crocodile_creek_seed.py`, `crocodile_creek_publish.py`, commands `seed_crocodile_creek` and `publish_crocodile_creek` | Create-only, DRAFT, upgraded by version. Publishing is development-only |
| Snapshot | `lai/apps/regions/crocodile_creek_scene.json` | Loaded by the Vitest region test; kept equal to the seed by a Django test |

The walking route needs no jump and no ride, so the jumping standard's rule 3 holds:
- the reed walk runs along the dry east bank;
- stairs climb to the waterfall ledge and descend into the grotto;
- the bells stand on the grotto floor.

Moving platforms, bounces and the canopy are optional fun, as the engine requires.

## What waits, and on what

| Design element | Waiting on |
|---|---|
| Answering by landing on a stone, bouncing on a pad, or a head bump under a bell | ER-01 (#134). The puzzle layer also needs one item to map to two entities, so a stone and its post both answer. That is LAI 01's change once ER-01 lands |
| Breakable crates and the secret tunnel and cavern | ER-02 (#134) |
| Rolling logs (the logs are static and low today) | ER-03 (#134) and the ADR-059 amendment (owner O-6) |
| The Bouncing Coconut and the high-nest gem | ER-04 (#134) |
| Doubloons (20 spots are data only: `DOUBLOON_SPOTS`) | #135: the P0 world-change protection check, then the COINS and star exclusion |
| Relaxed, Standard and Challenge tuning | ER-06 (#134) and the settings storage (#135) |
| The trail portal from Treasure Cove's creek ford | A Treasure Cove layout change (`treasure_cove_layout` version 11), flagged to LAI 05 first |
| Pip at the trailhead | A story-point placement in Pip's NPC release. Not added: Pip's current dialogue is the cove's |
| Models and sounds (stand-ins now: MARKER posts, SWITCH pads, LANTERN bells, ANIMAL Snappy) | #137 (LAI 07) |

## Commands (local development)

```bash
cd lai
../.venv/bin/python manage.py load_content
../.venv/bin/python manage.py seed_crocodile_creek
../.venv/bin/python manage.py publish_crocodile_creek
../.venv/bin/python -m apps.regions.crocodile_creek_seed   # rewrites the snapshot after a layout change
```

## Tests

- `lai/apps/regions/tests/test_crocodile_creek_layout.py` (no database):
  - the server and bridge checks;
  - platform limits;
  - static required route;
  - checkpoints on open ground;
  - a checkpoint for every hazard;
  - solid gates;
  - jumpable logs;
  - learning targets on the walking route;
  - stairs;
  - walking routes for required jumps;
  - doubloons as data only;
  - copy;
  - the snapshot equals the seed.
- `lai/apps/regions/tests/test_crocodile_creek_content.py` (no database): story order, keys and the reward; variants, hints and symbols; band sizes; catalog skills; no em dashes; no dialogue in parameters.
- `lai/apps/regions/tests/test_crocodile_creek_play.py` (PostgreSQL):
  - seed and publish;
  - the seed is create-only;
  - an upgrade keeps authored copy and staff tuning;
  - all three puzzles in order for every band;
  - wrong tries open nothing;
  - the chest opens by itself with the Pearl;
  - no second Pearl;
  - replay is practice;
  - 401 and cross-family 404;
  - the bootstrap.
- `react/src/features/content-export/crocodileCreekContent.test.ts`: integrity, the Place, the Pearl rule and no new keepsake, distinct keys, copy.
- `react/src/features/region-play/crocodileCreekRegion.test.ts`: the manifest validates; the engine-bridge capabilities; learning targets bound and drawn; the bridge mounts with nothing refused; a creek splash returns the child to the bank; a stone is safe.
