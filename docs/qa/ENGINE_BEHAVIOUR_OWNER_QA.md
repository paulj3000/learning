# Engine behaviours: owner QA steps per realm (LAI-14, task 4)

**Package role:** this is the **realm-walkthrough section** of the single Owner QA package that
LAI-15 assembles for the four-engine release candidate (Engine Completion Directive,
2026-12-13). LAI-15 links or includes it as is; the realm owners keep their own checklists, linked
per section. Findings found by the headless checks are in the consolidated gameplay defect
register, `docs/qa/CROSS_REALM_VALIDATION.md` (LAI-14-XRV-02).

Status: **prepared, not executed.** Docs only. No development session has run these steps in a
browser, and nothing here is an owner acceptance. Pass marks are for the owner.

This list covers the **shared engine behaviours** every server-built realm relies on: spawn,
checkpoints and resume, hazard recovery, signal-switched and moving platforms, quest unlocks,
server-authoritative completion and walkable routes. It does not repeat story, NPC, learning or
reward checks; those stay in each realm's own checklist, linked per section. Where a realm
checklist already has the same check, the step points to it instead of restating it.

## 1. Baseline, setup and recording

- **Code baseline:** `main` `fae774bd` (the 11 navigation PRs, #314 among them, merged), or the
  release-candidate branch LAI-15 names. Before you start, note the SHA you actually run
  (`git rev-parse --short HEAD`). PR #384 (island-map platform motion on the engine `pathMotion`)
  is parked until after the release (manager ruling 2026-12-13, GE-MIG-04), so the candidate does
  not carry it; G1 checks the platforms as main has them.
- **Setup:** `docs/status/2026-12-01-owner-qa-main-setup.md` (a QA checkout of your own, never an
  agent worktree). Seed and publish every realm used below: `seed_treasure_rush` and
  `publish_treasure_rush`, `seed_firepeak` and `publish_firepeak`, `seed_firepeak_heart` and
  `publish_firepeak_heart`, `seed_north_pole` and `publish_north_pole`, `seed_crocodile_creek`
  and `publish_crocodile_creek`. Then `make runserver` and `make web`.
- **Accounts:** one test parent with child profiles in the Sprout, Pathfinder and Explorer bands.
  Use synthetic names; no real child data. Routes use `<childId>`.
- **Devices:** **D** desktop (keyboard and mouse) and **T** touch tablet. Run each step on both
  unless it says otherwise.
- **Recording:** per step, `D: PASS | FAIL | N/A` and `T: PASS | FAIL | N/A`, with a note on any
  FAIL (realm, band, step, what you did, what happened). A FAIL is a defect for the realm's owner.
  Do not loosen a threshold without an owner decision.
- **Automated backing:** each step names the test that checks the same rule headlessly
  (all under `react/src/`). A browser FAIL where the test passes points at rendering, input or
  wiring, which is useful to put in the defect note.

| Fixture | What it checks |
|---|---|
| `test/crossRealm/checkpointRespawn.test.ts` | Saved checkpoint restores itself; resume at each checkpoint; furthest earned checkpoint on return; one recovery per hazard, to the last checkpoint reached |
| `test/crossRealm/serverCompletion.test.tsx` | An attempt goes to Django and the region is re-read; nothing is awarded locally; restored state comes only from the server |
| `test/crossRealm/crossRealmNavigation.test.ts` | Spawn and checkpoints on the ground; required targets reachable on foot, in the start and progressed states; known findings allowlisted with a card each |
| `features/island-map/three/platforms/platformMotion.test.ts`, `platformSystem.test.ts` | The live platform system's motion and carrying, on synthetic platforms (#384's switch to the engine `pathMotion`, with realm trajectory goldens, is parked post-release) |

## 2. The common checks (what each id means)

Each realm section below applies these to its own places and ids.

| Id | Behaviour | Pass |
|---|---|---|
| **S** | First visit spawn | A child with no progress starts on the ground at the realm's first checkpoint, facing into the realm, not inside a wall or prop |
| **C** | Checkpoint reached | Walking into a checkpoint gives its gentle cue (where the realm has one); nothing is awarded for it |
| **R** | Resume | Leave mid-adventure (back to the map, or close the tab) and come back: the child starts at the furthest checkpoint their progress has earned, and built or opened things stay built or open. A child with no progress starts at the spawn |
| **H** | Hazard recovery | Fall or step into the hazard: one short fade, the child is back at the last checkpoint reached (or the hazard's own checkpoint if none was reached yet), nothing earned is lost, and it happens once per fall (no repeat loop) |
| **P** | Switched platform or unlock | Before the step that earns it, the bridge, gate or lift is absent or closed; after it, it appears or opens at once, stays after a reload, and can be walked on |
| **A** | Server-authoritative completion | Solve one puzzle: it shows solved only after Django answers. Then stop `make runserver` and try the next puzzle: it must not show solved and no world change appears. Restart Django and reload: the earlier solve is still there and the failed one can be tried again |
| **W** | Walkable required route | Every required place can be reached on foot (no jump needed). Tap-to-walk on **T** routes to it. Known exceptions are listed in the realm section |

## 3. Treasure Cove (Treasure Rush, Pip's Missing Treasure)

Route `/island/<childId>/explore/treasure-rush-cove`. Bands: all. Realm checklist:
`docs/qa/TREASURE_RUSH_ENGINE_MIGRATION_QA.md`.

| Step | Do | Pass |
|---|---|---|
| TC-S | First visit | **S** at the Cove landing (`cove-landing`) |
| TC-A | Open the first chest and answer its challenge; then repeat with Django stopped | **A**: the chest opens only after Django accepts the answer; with Django stopped it stays shut |
| TC-P | Finish the quest (`TREASURE_COVE_QUEST_COMPLETE`) | **P**: the ruins gate lifts, the channel bridge replaces the broken one and the lookout lanterns show; the gate gap and the channel are walkable; still open after a reload |
| TC-W1 | Walk to the lookout spyglass after the quest | **W**: reachable on foot through the opened gate |
| TC-W2 | Follow the flower trail from the end of the grove path to the hidden chest in Palm Tree Grove (stage 2), on foot and by tap-to-walk | **W**, once PR #400 is in the candidate (LAI-14-XRV-01 and OD-14): the way in is the bush ring's own 1.1 m opening, the child walks the whole flower trail without steering round a rock, and the two boulders still look natural beside the hiding place. **Without #400**, this is the known defect LAI-14-XRV-01 (Trello `KUKP3z3S`, P1): the gaps are 0.82 m and 0.70 m and tap-to-walk on **T** fails to route; record it as a FAIL against that card |
| TC-R2 | A child who played the first stages before the layout upgrade comes back after it | **R**: opened chests, items and quest progress are unchanged and the adventure finishes. Backed by `test_treasure_cove_boulder_upgrade.py` (#400) and, for the vegetation ids, `test_treasure_cove_layout_upgrade.py` (#417) |

Automated: `crossRealmNavigation` (spawn, spyglass unlock control; the grove chest allowlist entry
is removed by #400), `serverCompletion` (chest attempt), `test_treasure_cove_layout.py`
(`test_a_child_can_walk_every_path_past_every_solid`, #400).

## 4. Pirate's Leap (Treasure Cove course)

Route `/island/<childId>/explore/treasure-rush-cove`, then the course yard. Bands: all (Sprouts
get the easiest variant). Course steps are in
`docs/engineering/integration/owner-walkthrough-movement-platforming.md`; run these on top.

| Step | Do | Pass |
|---|---|---|
| PL-C | Walk through the four checkpoints in order: yard, barrels, logs, dock (`leap-cp-yard`, `leap-cp-barrels`, `leap-cp-logs`, `leap-cp-dock`) | **C** at each |
| PL-H1 | Before reaching the barrels checkpoint, drop into the barrels pool (`leap-pool-barrels`) | **H**: back at the yard |
| PL-H2 | Reach the barrels checkpoint, then drop into the logs pool (`leap-pool-logs`) | **H**: back at the barrels checkpoint |
| PL-H3 | Reach the logs checkpoint, then drop into the dock pool (`leap-pool-dock`) | **H**: back at the logs checkpoint |
| PL-H4 | Reach the dock checkpoint, then go back and drop into the barrels pool | **H**: back at the dock (the last one reached, not the pool's own) |
| PL-R | Leave after the logs checkpoint and come back | Starts at the Cove landing. The course checkpoints are not gated by progress keys, so a return never resumes mid-course |

Automated: `checkpointRespawn` (three pools, four checkpoints).

## 5. Firepeak Volcano

Route `/island/<childId>/explore/firepeak-volcano`. Bands: Pathfinder, Explorer. Realm
checklist: `docs/firepeak/FIREPEAK_OWNER_QA.md` (Firepeak Volcano step by step).

| Step | Do | Pass |
|---|---|---|
| FV-S | First visit | **S** at Base Camp, beside Professor Ember |
| FV-H1 | Before repairing the crossing, walk from the near bank into the lava river | **H**: "too hot" cue and back at the near bank (the lava river checkpoint) |
| FV-A | Solve the telescope, then repeat the next puzzle with Django stopped | **A** |
| FV-P | Repair the lava crossing (`FIREPEAK_CROSSING_REPAIRED`) | **P**: the stone path across the lava is safe to walk; the lava either side still sends the child back |
| FV-H2 | After the repair, walk off the side of the stone path into the lava | **H**: back at the far bank or near bank, whichever was reached last |
| FV-R | Leave after the repair and come back | **R**: starts at the far bank, crossing still repaired |
| FV-P2 | Redirect the steam (`FIREPEAK_STEAM_REDIRECTED`) | The passage steam is gone and stays gone after a reload |

Automated: `serverCompletion` (first puzzle), `crossRealmNavigation` (spawn and checkpoints on
the ground, lava as a hazard). Firepeak Volcano's lava and checkpoints are still region-play
effects, not engine-bridge ones (audit migration item (b)), so `checkpointRespawn` does not cover
them yet.

## 6. Heart of Firepeak

Route `/island/<childId>/explore/firepeak-heart`. Bands: Pathfinder, Explorer. Realm checklist:
`docs/firepeak/FIREPEAK_OWNER_QA.md`, section C (C1 lava, C3 crumbling stone, C4 steam, C6
reduced motion, C7 resume) and the step-by-step walkthrough. Run those, plus:

| Step | Do | Pass |
|---|---|---|
| FH-S | First visit | **S** at Explorer's Landing (`fh-cp-landing`) |
| FH-R | C7 in the realm checklist, twice: once after reading the map only, once after the forge | **R**: the first resumes at Emberwood (`fh-cp-emberwood`), the second at the foot of the summit (`fh-cp-summit`) |
| FH-H | C1 in the realm checklist, from the near bank | **H**: back at the last checkpoint reached, normally the near bank (`fh-cp-lava-near`); the hazard's own checkpoint is used only when none was reached |
| FH-P1 | Build the lava bridge (`FIREPEAK_HEART_LAVA_BRIDGE`) | **P**: the bridge (`fh-lava-bridge`) appears and is walkable |
| FH-P2 | Power the forge (`FIREPEAK_HEART_FORGE_POWERED`) | **P**: the forge lift (`fh-forge-lift`) starts moving and carries the child |
| FH-G | Ride the summit shuttle (`fh-summit-shuttle`) | **G1** below |
| FH-A | Solve the landing map, then the next puzzle with Django stopped | **A** |
| FH-W | Walk every required route | **W**. The caverns and summit ledges are reached by stairs; the lava-jumper shard is an optional route. The headless check cannot follow stairs, so these are allowlisted there, not defects |

Automated: `checkpointRespawn` (eight gated checkpoints, `fh-lava-hazard`), `serverCompletion`,
`crossRealmNavigation`, `platformMotion` and `platformSystem` (the live platform system's own tests, with synthetic
platforms; the forge lift and summit shuttle are checked in the browser, G1).

## 7. North Pole Village (three bands)

Route `/island/<childId>/explore/north-pole-village`. Run with a Sprout, a Pathfinder and an
Explorer child: the platforms differ by band. Realm checklist:
`docs/north-pole/NORTH_POLE_OWNER_QA.md`.

| Step | Do | Pass |
|---|---|---|
| NP-S | First visit, each band | **S** at Santa's Landing (`np-cp-landing`) |
| NP-R | Leave and come back at three points: after looking round the village, after the forest, after the gingerbread repair | **R**: resumes at the workshop (`np-cp-workshop`), the lake (`np-cp-lake`), and the mountain (`np-cp-mountain`) |
| NP-H | After the forest, step off the lake course into the water (`np-hazard-lake-water`) | **H**: back at the last lake checkpoint reached (the east shore if none) |
| NP-P1 | Earn the lake bridge (`NORTH_POLE_LAKE_BRIDGE`) | **P**: `np-lake-bridge` appears; the island checkpoint opens |
| NP-P2 | Earn mountain bridges one and two | **P**: `np-mt-bridge-1` and `np-mt-bridge-2` appear in turn |
| NP-P3 | Christmas Eve finale (`NORTH_POLE_CHRISTMAS_EVE`) | **P**: the sleigh (`np-sleigh`) starts and carries the child |
| NP-G | Ride the conveyor and the floe ride (`np-conveyor`, `np-plat-lake-floe-ride`); stand on the thin ice (`np-plat-lake-thin-ice`) and the trampoline | **G1** for the two rides; thin ice gives way after standing (STAND vanish) and returns; the trampoline bounces |
| NP-A | Solve "Look around the village", then the next puzzle with Django stopped | **A** |
| NP-W | Walk every required route, each band | **W**. The shelf, roof, mountain tiers and observatory sockets are reached by stairs or ramps; the snowflakes past 07 are optional. These are allowlisted in the headless check, not defects. Santa's cottage is interacted with at its wall |

Automated: `checkpointRespawn` (eleven checkpoints and the lake hazard, per band),
`serverCompletion`, `crossRealmNavigation` (per band), `platformMotion` and `platformSystem` (the
live platform system's own tests, with synthetic platforms; the sleigh, conveyor and floe ride
are checked in the browser, G1).

## 8. Crocodile Creek

Route `/island/<childId>/explore/crocodile-creek`. Bands: all. The movement walkthrough above
covers the stones, pads, bells and log roller.

| Step | Do | Pass |
|---|---|---|
| CC-S | First visit | **S** at the trailhead (`cc-cp-trailhead`) |
| CC-H1 | Step into the creek before crossing the stones (`cc-creek-water`) | **H**: back at the bank (`cc-cp-bank`) or the trailhead, whichever was reached last |
| CC-R1 | Cross the number stones, leave and come back | **R**: resumes at Snappy's checkpoint (`cc-cp-snappy`, the later of the two the stones open) |
| CC-R2 | Open the waterfall, leave and come back | **R**: resumes at the grotto (`cc-cp-grotto`, the later of the two the waterfall opens) |
| CC-H2 | In the grotto, step into the pool (`cc-grotto-pool`) | **H**: back at the grotto checkpoint |
| CC-A | Solve the number stones, then the pattern pads with Django stopped | **A** |
| CC-W | Walk every required route | **W**. The waterfall pads are reached by stairs; doubloons 07 to 10 are optional. These are allowlisted in the headless check, not defects |

Automated: `checkpointRespawn` (six checkpoints, two hazards), `serverCompletion`,
`crossRealmNavigation`.

## 9. Engine checks that span realms

| Step | Do | Pass |
|---|---|---|
| G1 | Moving platforms (Heart forge lift and summit shuttle; North Pole sleigh, conveyor and floe ride) | Each moves smoothly along its path, waits at each stop, carries a child standing on it, and stops or turns back if the child blocks it. With reduced motion (OS setting) it moves at a slower, steady pace. (#384 is parked post-release, so the candidate runs the live platform system) |
| G2 | Reduced motion (OS setting) across realms | Respawn fades clear, and moving platforms keep moving at the slower pace |
| G3 | Resume after a browser refresh mid-hazard (fall, then refresh during the fade) | The child starts at a checkpoint, never in the hazard |

## 10. Client-authored locations (source manifests)

Welcome Harbor, Pirate Builder Bay, Wonderwild Forest, Clockwork Harbor, Dragon's Sanctuary,
Storykeeper Castle, the Writing Room and Fossil Ridge Camp. Their stories and learning steps are in
their own checklists; these are the engine checks only.

| Step | Do | Pass |
|---|---|---|
| SL-S | First visit to each location | **S** at its first checkpoint |
| SL-R | In each location, walk to a later checkpoint, leave, and come back | **R**: back at that checkpoint, in that location. A checkpoint from another location never moves the child here |
| SL-W1 | Storykeeper Castle, Pathfinder: walk from the archway to the painted wall in the Illustration Studio | **W**, without jumping (#314 on main, `fff760b8`: the red and blue pads are now 0.2 m, a step). Also check that walking over a pad without stopping gives no answer, and that standing on one for about a second does |
| SL-W2 | Storykeeper Castle, Explorer: find the third clue (the folded note) in the Great Library on foot | **W**. The note is now on the east shelves beside the open floor (#314) |
| SL-W3 | Storykeeper Castle, Pathfinder and Explorer: walk from the castle entrance to the Writing Room door | **W**, over the page stones (now 0.2 m) without jumping (#314, LAI-NAV-02c) |

Automated: `test/crossRealm/sourceCheckpoints.engine.test.ts` (XRV-02, arrives with #432, so merge
#432 first or together: every checkpoint resumes
itself in the real runtime), `runtime/navigationGraphValidation.test.ts` (routes; its allowlist
is empty on main since #314) and `runtime/manifests/castleWalkReachability.test.ts`.

## 11. Known headless-check limits (not defects)

The navigation check on `main` models flat ground only: it cannot climb stairs or ramps to raised
ledges, ride moving platforms, or aim at the edge of a large solid object. PR #399 (GE-NAV-VAL-01)
adds stairs, ramps and edge reach; with it, 66 of the allowlisted entries no longer occur. The
remaining ones are the grove chest (fixed by #400) and optional jump or raft routes. The owner's browser steps confirm those
routes either way.
