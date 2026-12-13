# Cross-realm validation and consolidated gameplay defect register (LAI-14-XRV-02)

Status: **Validation record, 2026-12-13.** Owner: LAI-14 (cross-realm validation), under the
owner's Engine Completion Directive of 2026-12-13. Baseline `main` `66d91987`, brought up to `0dcc4d5b` (#417 merged) and then `fae774bd` (the 11 navigation PRs merged, #314 among them) on the same day. Headless checks
only. The browser steps are the owner's, in the realm-walkthrough section of the Owner QA package
(`docs/qa/ENGINE_BEHAVIOUR_OWNER_QA.md`, #386). Nothing here is an owner acceptance.

Rules this register follows:

- **No required-route defect is hidden in an allowlist.** Every allowlist entry is listed here
  with its kind. An entry that is a real defect says so and names its fix.
- **Real defects are separated from validator limitations.** A limitation is something the
  headless check cannot judge, such as a stair or a moving platform. A real defect is something a
  child meets in play.
- **Deferred work stays deferred.** No realm migration is proposed (OD-4). #384 is parked
  post-release (manager ruling 2026-12-13; P1 below).

## 1. What was checked, per realm

Dimensions:

| Id | Dimension | Headless backing |
|---|---|---|
| **RR** | Required routes are walkable (no jump), in the start and progressed world states | Server realms: `test/crossRealm/crossRealmNavigation.test.ts`. Source locations: `runtime/navigationGraphValidation.test.ts` |
| **OJ** | Optional jumps stay optional: a required step never needs a jump; jump-only places hold only optional pickups | The same validators. The walk grid never jumps, and a required step needs a non-jump route. Optional pickups are checked against the content: no reward rule, no quest step |
| **CR** | Checkpoints and respawn | Server realms: `test/crossRealm/checkpointRespawn.test.ts`. Source locations: **new** `test/crossRealm/sourceCheckpoints.engine.test.ts` |
| **SA** | Server-authoritative progression and reward claims | `test/crossRealm/serverCompletion.test.tsx` (client side) and the realm's Django play tests (server side, listed in section 3) |
| **LV** | Progress survives layout-version changes | Treasure Cove: `test_treasure_cove_layout_upgrade.py` (#417, versions 10 to 11, vegetation ids) and **new** `test_treasure_cove_boulder_upgrade.py` (#400, versions 10 and 11 to 12, grove boulders). No other realm has a layout-version change pending in this candidate (section 2, note 4) |

Results on `66d91987`, plus the named PRs where they change the result:

| Realm | RR | OJ | CR | SA | LV | Register |
|---|---|---|---|---|---|---|
| Welcome Harbor | Pass | Pass | Pass | n/a (hub) | n/a (TS manifest) | none |
| Treasure Rush / Treasure Cove | **Defect X1** on main; pass with #400 | Pass | Pass | Pass | Pass (#400, #417) | X1, X2 |
| Pirate Builder Bay | Pass | Pass | Pass | Not re-run (realm's own tests) | n/a (TS manifest) | none |
| Pirate's Leap (Cove course) | Pass | Pass | Pass | Pass | No version change pending | none |
| Crocodile Creek | Pass; 3 stair entries are a validator limit (L1), cleared by #399 | Pass: doubloons 07 to 10 are raft-only and optional (no reward rule, never a step) | Pass | Pass | No version change pending | L1, O2 |
| Storykeeper Castle | Pass on `fae774bd` (X3 to X5 fixed by #314) | Pass | Pass | Pass (castle Django tests) | n/a (TS manifest) | X3 to X5 |
| Writing Room | Pass | Pass | Pass | Not re-run (realm's own tests) | n/a | none |
| Wonderwild Forest | Pass | Pass | Pass | Not re-run (realm's own tests) | n/a | none |
| Firepeak Volcano | Pass | Pass | Pass | Pass | No version change pending | none |
| Heart of Firepeak | Pass; 9 raised targets are a validator limit (L1), cleared by #399 | Pass: `fh-shard-lava-jumper` is on the optional lava route ("lead only to optional shards") | Pass | Pass | No version change pending | L1, O1 |
| North Pole Village (3 bands) | Pass; 54 raised, model or snowflake targets are a validator limit (L1 to L3), cleared by #399 | Pass | Pass | Pass | No version change pending | L1 to L3 |
| Dragon's Sanctuary | Pass | Pass | Pass | Not re-run (realm's own tests) | n/a | none |
| Clockwork Harbor, Fossil Ridge Camp (other enabled source locations) | Pass | Pass | Pass | Not re-run (realm's own tests) | n/a | none |

"Pass" means the headless check named in the dimension table passes on `66d91987` with no entry
for that realm, except where the row names an entry. "Not re-run" means this record did not
re-run that realm's own server tests; their owners' tests stand. Neither means the owner has
walked it.

## 2. Consolidated gameplay defect register

### Real defects (a child meets these)

| Id | Realm | Finding | Severity | Card | Fix | State (main `fae774bd`) |
|---|---|---|---|---|---|---|
| X1 | Treasure Cove | The required hidden chest in Palm Tree Grove has no walking way in at least 1 m wide. Grove boulders 0 and 1 narrow the bush ring's 1.10 m opening to 0.83 m and 0.72 m | P1, required route | `KUKP3z3S` (LAI-14-XRV-01) | #400: boulders move 1 m south | Open; allowlisted in `crossRealmNavigation.test.ts` as `defect` with the card, removed by #400 |
| X2 | Treasure Cove | Boulder 1's collider cuts 0.38 m across the flower trail to the hidden chest. A child following the clue must steer round a rock | P0 by owner decision OD-14 | `KUKP3z3S` | #400: boulder 1 moves 0.81 m south-west; a new test keeps every solid 0.39 m from every path | Open. Not caught by the navigation validator (the chest stays reachable), so it was never allowlisted. Now caught by `test_a_child_can_walk_every_path_past_every_solid` (#400) |
| X3 | Storykeeper Castle (Pathfinder) | Illustration Studio: the 0.3 m red and blue pads seal the only walk to the painted wall (`castle-painted-words` and its replay) | Required route | LAI-NAV-02b (`Oi23uXF2`) | #314: those pads become 0.2 m | **Fixed on main** by #314 (merge `fff760b8`). Before that it was allowlisted under the validator card (NAV-ENGINE-01) rather than as a defect; reclassified here. On main `fae774bd` the validator allowlist is empty and `castleWalkReachability` passes |
| X4 | Storykeeper Castle (Explorer) | Great Library: the third clue (`library-clue-note`) is 3.3 m from walkable floor, past its 2.5 m reach | Required step | LAI-NAV-02b | #314: the note moves to the east shelves | As X3 |
| X5 | Storykeeper Castle (Pathfinder, Explorer) | The always-open Writing Room door is not reachable on foot from the castle entrance | Required route | LAI-NAV-02c (`9CByscz4`) | #314 clears it (checked on local merges with `66d91987` and `0dcc4d5b`: no finding remains) | **Fixed on main** by #314 (`fff760b8`); its allowlist entry is gone |

### Validator limitations (not defects)

| Id | Limit | Where | Entries | Resolution |
|---|---|---|---|---|
| L1 | The flat-ground walk grid cannot climb stairs or ramps to raised floors | North Pole (summit, observatory, levers, mountain), Heart (`fh-shard-caverns`, rock samples, island steps), Crocodile Creek (`cc-pad-a..c`) | Part of the 66 | #399 (GE-NAV-VAL-01). Checked on real scenes: the 66 entries no longer occur, there are no new findings, and no cell anywhere is one-way |
| L2 | It aims at the centre of a large solid target, not at the edge a child stands at | North Pole cottage look target, sockets, observatory console | Part of the 66 | #399 (edge reach) |
| L3 | Signal bridges count only once progressed | North Pole mountain | Part of the 66 | #399 |

### Optional by design (not defects, and stay allowlisted as `optional`)

| Id | Where | Why it is optional |
|---|---|---|
| O1 | Heart `pickup:fh-shard-lava-jumper` | On the advanced lava route (`OPTIONAL_ROUTES`); the layout says these routes "lead only to optional shards" |
| O2 | Crocodile Creek `pickup:cc-doubloon-07..10` | On the raft islet. Doubloons have no reward rule, give no coins and are never a step (layout v4) |

### Cross-PR coordination

| Id | PRs | What | Resolution |
|---|---|---|---|
| K1 | #400 and #399 | Both edit the header of `crossRealmNavigation.test.ts` | The second to merge keeps #399's `ENG_V1_00` comment and drops `LAI_14_XRV_01`. Checked: 36 passed with both |
| K2 | #400 and #417 | Both bumped Treasure Cove `LAYOUT_VERSION` from 10 to 11. #417's upgrade test asserted `== 11` | Resolved: #417 merged first (`7749f7c8`, version 11, vegetation ids). #400 merged main at `7ba736b7` and takes version 12; its upgrade test now starts from version 10 and from version 11, and #417's test asserts `>= 11` |
| K3 | #408 and #410 | Both register duplicated engine hosting (OD-4) | #410 is the integration-side input; the manager decides whether #408 absorbs it |
| K4 | #419 and #395 step A9 | #419 removes `npc-professor-ticktock.gltf`. A database seeded before #413 still names it for Orion's variant, so Storykeeper Castle would draw Orion as the NPC placeholder | Run A9 (owner, OD-23) before, or in the same window as, the first site build with #419. A9.4's rollback stops working after that build. Raised on #395 (LAI-14 review, `57b34c7d`). #395 and #419 are now merged (`5a5048ae`, `0dcc4d5b`), so A9 belongs in the deployment window that first ships `0dcc4d5b` or later |
| K5 | #439 (ASSET-QUAR-01) | A quarantined asset resolves `unavailable` | Checked on every realm: the client drops an undeliverable model and draws the primitive (the Pirate's Leap feather) or the placeholder. The follow-up (a quarantined *default* NPC variant would draw the placeholder rather than the classic NPC, recorded on #439) is closed by #445 (merged, `ee237ffe`): such a variant now refuses the release by name |
| K6 | #376 (destination negative paths) | Two `it.fails` tests pin defects in the engine's `canAccessDestination` (`game/src/navigation/worldGraph.ts`): a truthy non-boolean `open` (`"false"`, `1`) reads as open, and a v1 answer with no lists throws | Not reachable through the network today: the client reader (02c) refuses those bodies first. Deny-by-default in depth needs an engine fix (follow-up for LAI-11/LAI-12, raised on #376); the `it.fails` flip when it lands |
| K7 | #369 (GE-ZONE-01, engine zone events) | Not wired into any realm yet: live zone events still come only from the host's trigger tracker. On adoption: (a) the engine orders a same-frame leave and enter in authored order, while the host emits all enters, then all leaves; (b) a realm that declares `gameplay.zones` and keeps live trigger volumes with the same ids would get every zone event twice | Before any realm adopts it: a cross-check that refuses one zone id in both places (as for platforms), and a check of the castle pad dwell on the adopting scene. LAI-14 review of #369 at `834940e4` |

### Parked post-release (not in this release)

| Id | PR | What | Ruling |
|---|---|---|---|
| P1 | #384 (draft, `1ed94b29`, label `post-release`) | Island-map platform motion onto the engine `pathMotion`; deletes the duplicate `platformMotion.ts` (duplicated-hosting row D1). Fixes no defect: golden trajectories match exactly for 11 realm platforms and 8 synthetic specs | **Post-release (v1.1)**, manager ruling 2026-12-13 under OD-4 and D-GE-4. Linked to GE-MIG-04 (`Foez6RZE`). Stays open as a draft; its goldens guard GE-MIG-01 and GE-MIG-02 |

Notes:

1. Before this record, X3 and X4 were allowlisted against the validator card (NAV-ENGINE-01) in
   `navigationGraphValidation.test.ts`, which reads as a validator limit. They are real
   required-route defects. #314 fixed them and removed those entries (merged, `fff760b8`), so
   the source-location allowlist is empty on main.
2. GE-PHYS-01 (#388) was checked against all 16 real scenes. 128 controller walks end at
   identical positions on main and on #388, and 93 of them are stopped by a collider. The review
   is on #388.
3. A route check is only as good as the colliders. The Treasure Cove bush colliders are derived
   in the client from the model, which the cross-realm fixture builds exactly.
4. Only Treasure Cove has layout-version changes: version 11 (#417, merged) and version 12
   (#400, open). Both have play-through upgrade tests, and #400's covers a cove at version 10
   and at version 11. A future version bump in another realm should add one in the same
   shape (`test_treasure_cove_boulder_upgrade.py`).

## 3. Tests run for this record (by path, `66d91987` unless a PR is named)

| Suite | Result |
|---|---|
| Vitest `src/test/crossRealm`, `runtime/navigationGraphValidation.test.ts`, `runtime/manifests`, `island-map/three/extensions`, `region-play` (with the new `sourceCheckpoints.engine.test.ts`) | 134 files, 1789 passed |
| New `sourceCheckpoints.engine.test.ts` alone | 62 passed (64 on `fae774bd`, with the fallback pinned to each location's first checkpoint; expecting the last one instead fails). Mutation check: mounting without the saved checkpoint fails 22 |
| pytest (`POSTGRES_DB=lai_lai14`), 18 per-realm play and progression files: `test_chest_play`, `test_crocodile_creek_play`, `test_firepeak`, `test_firepeak_heart_play`, `test_heart_of_firepeak_security`, `test_north_pole_puzzles`, `test_north_pole_seed`, `test_play_api`, `test_protected_world_changes`, `test_world_changes`, `test_quest_progress`, `test_treasure_cove_stages`, `test_pirates_leap`, `test_castle_rooms`, `test_castle1_journey`, `test_castle_chamber_finds`, `test_castle_storybook`, `test_discoveries` | 466 passed |
| #400 at `29a933e4`: cove layout, stages, registry and adventure pytest; `crossRealm`; new upgrade test | 110 passed; 35 passed; 4 passed |
| #400 at `7ba736b7` (main `0dcc4d5b` merged, version 12): pytest `lai/apps/regions/tests`, cove layout, both upgrade tests (from version 10 and 11), stages; Vitest `crossRealm`, `treasureCoveLayout.engine`, `coveVegetation` | 1100 passed; 63 passed |
| #314 merged locally with `66d91987`: `navigationGraphValidation.test.ts`, `castleWalkReachability.test.ts` | 20 passed, no castle entry left |
| #399 merged locally with `66d91987`: `crossRealm`, `guidedStairs`, `runtime/manifests`, `features/navigation`; `game/src/navigation` | 634 passed; 54 passed. With #400 as well: crossRealm 36 passed. Round trip: 0 one-way cells in 32 scene states |
| This branch with `0dcc4d5b` merged (`#417`, `#419`, `#439`): `src/test/crossRealm`, `runtime/navigationGraphValidation.test.ts` | 5 files, 104 passed |
| #314 at `19d6f66f` merged locally with `0dcc4d5b`: `castleWalkReachability`, `navigationGraphValidation`, `castlePlatformAnswers`, `castleSproutNoAim`, `crossRealm`; then `runtime/manifests`, `castleTale`, `castle*`, `storykeeperCastle*` | 79 passed; 73 files, 1070 passed. With `castlePlatforms.ts` and `storykeeperCastleRegion.ts` reverted to main: 9 fail |
| This branch with `fae774bd` merged (#314 on main): `src/test/crossRealm`, `navigationGraphValidation`, `castleWalkReachability` | 6 files, 119 passed; allowlist empty |
| #388 merged locally with `66d91987`: `crossRealm`, `platforms`, `runtime`, `regionPlay`, `game-engine/bridge`; walk parity | 1805 passed; 128 of 128 walks identical |

The local merges and throwaway parity scripts were never pushed. Browser, Playwright, full suites
and builds are for merge readiness (T2 in LAI-15's plan, #409).
