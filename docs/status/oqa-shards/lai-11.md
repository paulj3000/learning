# Owner QA reconciliation: LAI-11 shard (shared engine, movement, physics, collisions, camera, accessibility)

- **Date:** 2026-12-20. **Agent:** LAI-11. **Brief:** `docs/status/oqa-shards/BRIEF.md` (e40ba2de).
- **Verified against:** `main` `3ad87984`. Owner QA baseline `f0b9f4a5` (NGE-00 owner decision 2026-12-16) is an ancestor.
- **Method:** read-only. Every card was read in full (description, checklists, all comments). PRs were checked with `gh api` REST. Merge SHAs were checked with `git merge-base --is-ancestor` against `origin/main`, and the named files with `git ls-tree`/`git grep`.
- **Tests:** no tests were run for this audit. The test evidence below is what agents recorded on the cards and in PR CI, and it is labelled that way. Nothing was written to Trello or GitHub.
- **Trello authorship caveat:** every comment on these cards is posted from the owner's Trello account, including agent comments. Only comments written as owner observations ("Owner QA …") count as owner evidence here.

## Key facts used across cards

1. **Engine unchanged since the owner QA baseline.** `git log f0b9f4a5..origin/main` touches nothing under:
   - `game/src`;
   - `react/src/features/game-engine`;
   - `derivedColliders.ts`, `WorldStage.tsx`, `WorldHud.tsx`.

   So owner passes recorded on `f0b9f4a5` still hold for engine behaviour. Exception: #565 (SC-R11-04, merged via #566 at `3ad87984`) moved `WorldActionPanel` to a fixed layer over the stage in all realms. That affects full-screen layout (#249).
2. **Owner gameplay evidence that covers shared-engine behaviour:**
   - **Crocodile Creek CC01–CC20, all PASS** (Owner QA 2026-12-18, baseline `f0b9f4a5`). Recorded on card #568 (CC21) and on TR2-02 #288.
     - Creek exercises: third-person movement, jumping (stepping stones, LAND targets), logs, moving platforms, bounce pads, an accessible reed-walk route, water hazard recovery, a checkpoint, collectibles, the camera View button, and server grading.
   - **Welcome Harbor H01–H15, PASS** (Owner QA 02.02, 2026-12-14, `fae774bd`, Explorer, desktop Chrome), recorded on #216.
     - Covered: spawn, camera, WASD, Space jump, scenery, interaction prompts, exits and re-entry.
     - 02.03: 60 FPS. Guest-browser follow-up: no console errors.
   - **Realm migrations GE-072 (Storykeeper), GE-073 (Firepeak) and GE-074 (North Pole):** owner-accepted, cards Complete (`docs/engineering/game-engine/implementation-status.md` §3.1).
   - **Engine 1.0** (GE-090 + D1/D2/D4/D6): owner-accepted 2026-11-22 on `60ab15a4` (`engine-1.0-acceptance.md` §0). That record says explicitly that it **is not** acceptance of the individual foundation, bridge or realm-migration cards. `implementation-status.md` §3.1 lists those as "Pending", so I do not count Engine 1.0 as A for them.
3. **Device coverage gap.** Neither owner session records touch or gamepad input, and neither records a desktop/tablet split. I treat touch and gamepad as untested by the owner.
4. **Stale text to correct on reconciliation:**
   - "not merged" / "do not merge" in the descriptions of #222, #237, #238, #249 and #253;
   - #245 YAML "docs PR #78 (open)";
   - #217's "B2 open on #262" (#262 is a merged Wave 2 docs PR);
   - #160's SC-R11-F reference to "#334" (that is the EML-01 issue);
   - #215's `tests/golden/` path (now `tests/contracts/gameplay-events-v1.json`).
5. **Unresolved defect (tracked by the brief): "quiz answer already selected when the quiz opens".**
   - It is card #568 CC21 (`HsqNggYw`), in 🔧 Rework Required, suggested lead LAI 01. It is not in this shard and I did not verify it in code.
   - None of my 21 cards depends on it.
   - It must stay open until it is fixed and verified. The Creek pass above does not close it.

## Summary by class (21 cards)

| Class | Count | Cards |
|---|---|---|
| A Already accepted (by owner gameplay coverage) | 2 | #110, #218 |
| B Technical verification only | 2 | #220, #230 |
| C Manual owner QA required | 12 | #109, #135, #139, #216, #217, #222, #232, #237, #238, #245, #249, #253 |
| D Duplicate / superseded | 1 | #127 → canonical #217 |
| E Development incomplete | 0 | none |
| F Rework required | 0 | none |
| G Owner decision required | 4 | #160, #215, #226, #243 |

The 12 C cards fit into **one QA-05 session of 6 blocks (about 45–60 min)** plus one QA-02 step set. The steps are below.

## QA-05 Shared Engine & Movement: proposed package (one session)

- **Setup:**
  - the owner's own QA checkout, recording the SHA (`git rev-parse --short HEAD`), per `docs/status/2026-12-01-owner-qa-main-setup.md`;
  - an Explorer child, plus a Sprout child for block 6;
  - D = desktop with keyboard, mouse and a gamepad if available; T = touch tablet;
  - realms seeded and published as in `docs/qa/ENGINE_BEHAVIOUR_OWNER_QA.md` §1.
- **Recording:** `D: PASS|FAIL|N/A`, `T: PASS|FAIL|N/A` per step, with a short note on any FAIL.

| Block | Where | Do | Expected | Cards |
|---|---|---|---|---|
| 1 Input parity | Crocodile Creek (already passed on desktop keyboard) | On **T**: walk with the on-screen stick, tap Jump across the stepping stones, sprint. On **D** with a gamepad: stick, A to jump, L3 to sprint | Same results as the owner's CC pass. Jump on press, no double jump, coyote and buffer feel forgiving, sprint momentum carries into a running jump | #109, #135 |
| 2 Camera | Storykeeper Castle, then Treasure Cove | Press V (or tap View) to toggle first/third person; reload the page; walk the avatar into a castle wall and a corridor corner; turn on reduced motion | The view toggles and the choice survives the reload. The camera never shows through a wall. The avatar never drifts from the player when blocked (the owner's own P0, #139; use the owner's published Mixamo avatar per `docs/MOVEMENT_CAMPFIRE_FEATHER_QA.md` §6). Reduced motion makes camera moves calm | #217, #139 (#127 via #217) |
| 3 Collision | Storykeeper Castle (archways), Treasure Cove (ruins gate) | Walk through all 9 castle archways. In the Cove, walk the ruins archway centre and push into its side jambs. Walk under a raised part; try to hop onto a raised Solid fence | Every archway is passable. The jambs block. Walking under raised parts works; the fence cannot be stood on | #253, #245 |
| 4 Surfaces & forces | North Pole, Firepeak | Run on ice and release; stand in wind or a current and walk out of it | Ice stops within about 1 m. Wind and currents can always be walked out of | #216 (remaining items only) |
| 5 Presentation | Firepeak, Firepeak Heart, North Pole | Step on a crumble platform; wait for a hazard; ride the `fh-stone-vanish` engine stone; set render quality LOW; enable reduced motion | The crumble blinks, then falls. A telegraph ring shows before impact. Snow follows the child, and LOW shows no weather. Reduced motion gives steady (non-flashing) warnings. The stone carries the child | #232, #238 |
| 6 Full screen | Treasure Cove with Pip, and Storykeeper Castle; phone 375×667 portrait **and** 667×375 landscape, plus tablet | Enter full screen; talk to Pip; check "Exit full screen" and the "Ways back" list | No dialogue panel covers the adult exits; exit and Escape work. Retest needed because #565 changed the full-screen dialogue layer after D8 | #249 |

**QA-02 Treasure Rush (another package, listed for overlap):** Pirate's Leap, items 1–18 of `docs/qa/TREASURE_RUSH_ENGINE_MIGRATION_QA.md`, also covers #222 and #237. Item 18 is the finale; the lift and ferry sounds are #237. Cove TC-W1 (`ENGINE_BEHAVIOUR_OWNER_QA.md` §3) overlaps block 3's ruins gate.

**Proposed merge:** blocks 2 and 3 can run inside the QA-04 Storykeeper Castle walkthrough that SC-R11-04 already requires, so the owner enters the castle once.

## Per-card records

Format: classification · proposed list · merge/PRs · automated evidence · owner QA evidence · outstanding · package · related. Then the reconciliation comment, ready to paste once LAI-14 has verified.

### #109 LAI-JMP-01 Shared 3D jump controller & physics (`0PNa2O8g`)
- **C**, stays in 👀 Owner QA. Partially verified.
- **Merge/PRs:** #26 merged `383f4f5d`; engine core #44 `09bf988e`. Both on main.
- **Automated evidence:**
  - recorded by LAI 04: `game` Vitest 912 passed on `9c5d0a92`;
  - CI green on main `21569647`;
  - test files on main: `game/src/movement/jumpConfiguration.test.ts` and `firstPersonController.jump{,Cut,Override}.test.ts`.
- **Owner evidence:** keyboard Space jump PASS in Harbor H01–H15 and Creek CC01–CC20 (jumping in 2+ adventures, no fall-through). Owner scope decision 2026-12-16: jumping is a standard capability (#529 `739e508a`).
- **Outstanding:** touch Jump button and gamepad jump. Original AC "Space, touch, gamepad".
- **Package:** QA-05 block 1. **Related:** #127, #135, #110, #222.
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: shared jump controller (keyboard/touch/gamepad, coyote, buffer, no double jump). Verified on main 3ad87984: #26 383f4f5d and #44 09bf988e are ancestors; engine unchanged since QA baseline f0b9f4a5. Tests: agent-recorded engine Vitest 912 passed (9c5d0a92); CI green. Owner QA: keyboard jump PASS in Welcome Harbor H01–H15 (2026-12-14) and Crocodile Creek CC01–CC20 (2026-12-18). Outstanding: touch and gamepad jump only. Classification C (partially verified). Disposition: stays in Owner QA. Package QA-05 block 1."

### #110 LAI-JMP-02 Platforms, checkpoints & safe respawn (`ovCNSi03`)
- **A** (by owner gameplay coverage). Propose ✅ Complete.
- **Merge/PRs:**
  - #37 was closed, but its head `6be653ac` is on main through #44 `09bf988e`;
  - #39 merged `e04e5c02`.
- **Automated evidence:**
  - recorded: engine 912 (`9c5d0a92`);
  - on main: `platformsHazards.test.ts`, the water recovery tests and `stabilization/checkpointState.test.ts`.
- **Owner evidence:** Crocodile Creek CC01–CC20 PASS (2026-12-18, `f0b9f4a5`). That run exercises the same shared platforms, checkpoints and gentle water recovery with no lives and no progress lost. The engine is unchanged since then.
- **Outstanding:** none on this card. The "sample course" (Pirate's Leap) completion is retested on #222 (QA-02), so nothing is lost by closing this card.
- **Package:** none. **Related:** #222, #218, LAI-JMP-04.
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: authorable platforms, hazards, checkpoints, safe respawn, no lives. Verified on main 3ad87984: #44 09bf988e (carries #37 head 6be653ac), #39 e04e5c02. Tests: agent-recorded engine 912 passed; checkpoint/respawn unit tests on main. Owner QA: Crocodile Creek CC01–CC20 PASS 2026-12-18 on f0b9f4a5 exercises these shared platforms, checkpoint and water recovery; engine unchanged since. Outstanding: none here (Pirate's Leap course completion stays on #222). Classification A. Disposition: propose Complete (after LAI-14 verification)."

### #127 LAI-JMP-01a Third-person avatar, follow camera & jump animations (`4dIJJdDW`)
- **D**, superseded by **#217 GE-030–035** (canonical). Propose ✅ Complete as superseded, or archive per the board rule.
- **Merge/PRs:** #27 was closed, but its head `66bac5bd` is on main through #44 `09bf988e`.
- **Why it is superseded:**
  - GE-030–035 extracted this camera, avatar and animation code into `game/src/camera` and `game/src/animation`;
  - #217's manual checks (toggle, no clipping, transitions, no drift) are a superset of this card's acceptance criteria;
  - this card is not closed merely because a newer engine exists: its own behaviour is tested inside #217's step.
- **Automated evidence (on main):** `thirdPerson.engine.test.ts`, `playerAnimation*.test.ts` and `stabilization/cameraAvatarSync.test.ts`.
- **Owner evidence:** the third-person camera is the default in the passed Harbor and Creek runs.
- **Outstanding:** none beyond #217.
- **Package:** QA-05 block 2 (via #217). **Related:** LAI-JMP-01c (`PAnjOfl3`), LAI-JMP-01d (`ylq3lEkU`).
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: third-person avatar, follow camera, jump animations. Verified on main 3ad87984: #27 head 66bac5bd on main via #44 09bf988e. Tests: thirdPerson.engine, playerAnimation and cameraAvatarSync tests on main. Owner QA: third-person default exercised in Harbor H01–H15 and Creek CC01–CC20 PASS. Outstanding: its manual checks are a subset of GE-030–035 #217 (camera block). Classification D, canonical #217. Disposition: close as superseded by #217. Package QA-05 block 2 via #217."

### #135 LAI-CORE-T135 Shared running & sprinting (`CLvik3L0`)
- **C**, stays in 👀 Owner QA.
- **Merge/PRs:** #29 was closed, but its head `044f26c9` is on main through #44.
- **Automated evidence:** recorded engine 912. On main: `locomotionConfiguration.test.ts` and `firstPersonController.running.test.ts`.
- **Owner evidence:** none specific to sprint. The AC itself requires "owner QA documented".
- **Outstanding:**
  - Shift, touch and L3 sprint;
  - running-jump momentum;
  - both cameras;
  - reduced motion.
- **Package:** QA-05 block 1 (+ block 2 for the cameras). **Related:** #109.
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: walk/run/sprint with momentum across inputs and cameras. Verified on main 3ad87984: #29 head 044f26c9 on main via #44 09bf988e; engine unchanged since f0b9f4a5. Tests: agent-recorded engine 912; running tests on main. Owner QA: none specific to sprint; the AC requires documented owner QA. Outstanding: sprint on keyboard/touch/gamepad, running-jump momentum, both cameras, reduced motion. Classification C. Disposition: stays in Owner QA. Package QA-05 block 1."

### #139 LAI-CORE-T139 P0 avatar drifts from camera when blocked (`HRdBoIGx`)
- **C**, stays. The owner found this defect, so the owner re-tests it.
- **Merge/PRs:** commits `bc18a08` and `ea51809` (ADR-060), on main via #44. There is no dedicated PR.
- **Automated evidence (on main):** `avatarSync.engine.test.ts` (1.50 m drift before the fix, under 1 cm after) and `cameraAvatarSync.test.ts`.
- **Owner evidence:** none for this defect.
- **Outstanding:** `docs/MOVEMENT_CAMPFIRE_FEATHER_QA.md` §6 with the owner's own Mixamo avatar.
- **Package:** QA-05 block 2. **Related:** #217.
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: P0 fix for root-motion avatar drift and camera boom over walls. Verified on main 3ad87984: bc18a08 and ea51809 on main via #44 09bf988e. Tests: avatarSync.engine and cameraAvatarSync tests on main. Owner QA: none since the fix; owner-found defect, so the owner retests it. Outstanding: MOVEMENT_CAMPFIRE_FEATHER_QA §6 with the owner's Mixamo avatar. Classification C. Disposition: stays in Owner QA. Package QA-05 block 2."

### #160 SC-JMP-18 Accessibility and age-band movement difficulty (castle) (`KNWgTpDq`)
- **G**, owner decision required. Stays in 👀 Owner QA.
- **Merge/PRs:** `426bcde7` and `aa8adb33`, on main via #44.
- **Automated evidence (on main):** `castleEngineProfile.test.ts` (16), `castleSproutNoAim.test.ts` and `castleExitsNoArithmetic.test.ts`.
- **Decision needed:** SC-R11-F Sprouts playtest option A, B or C (memo of 2026-12-04). Then the D-2 Sprouts playtest and owner row Q-12 run in **QA-04**.
- **Not built:** the per-child jump assist (Proposed only). It is not in this card's scope.
- **Related:** LAI-2303 Sprouts gate; parent `RCATL6Sh`.
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: age-band movement difficulty in Storykeeper Castle (forgiving platforms, ground route, no motor gate). Verified on main 3ad87984: 426bcde7 and aa8adb33 on main via #44. Tests: castleEngineProfile (16), castleSproutNoAim and castleExitsNoArithmetic on main. Owner QA: none. Outstanding: owner chooses SC-R11-F option A/B/C, then the Sprouts playtest (Q-12) in QA-04. Note: the card's '#334' reference is wrong (#334 is EML-01). Classification G. Disposition: stays pending the decision. Package QA-04."

### #215 GE-002 to GE-007 Engine foundation (`mZnH7YkO`)
- **G**, then Complete. No gameplay QA is needed.
- **Merge/PRs:** #44 `09bf988e` (commits `f10e3a1e`, `0b4c68c3`, `8e5bcb9b`).
- **Automated evidence:**
  - on main: `game/src/boundary.test.ts`, `game/src/core` and `game/src/contracts`, and the golden vectors at `tests/contracts/gameplay-events-v1.json`;
  - recorded: engine 912.
- **Owner evidence:** Engine 1.0 was accepted 2026-11-22, but that acceptance excludes the individual cards.
- **Decision needed (GE-006, `decisions.md` §3):**
  - O1: record LAI-2003 approval;
  - O2: assign the engine-core ADR number (still "draft ADR-NNN").
- **After those decisions:** GE-002–005 and GE-007 are objectively met (contracts and boundary tests), so B → Complete.
- **Related:** GE-001 (`ty0bjwmu`), which stays open until GE-076 closes.
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: engine package, core runtime, gameplay-event v1 contracts, shared contracts, presentation parity, owner decisions (GE-006). Verified on main 3ad87984: #44 09bf988e; boundary and contract tests and golden vectors (tests/contracts/gameplay-events-v1.json) on main. Tests: agent-recorded engine 912; CI green. Owner QA: Engine 1.0 accepted 2026-11-22 (does not cover individual cards); no gameplay surface. Outstanding: GE-006 O1 (LAI-2003 approval) and O2 (engine ADR number). Classification G. Disposition: Complete once the decisions are recorded; no manual QA."

### #216 GE-020 to GE-028 Movement and physics (`xkAWBWWt`)
- **C**, narrowed. Stays. Partially verified.
- **Merge/PRs:** #44 `09bf988e`, #57 `976c1f01` and #235 `9dbbc6e2`, all on main.
- **Automated evidence (on main):**
  - movement, physics, input and fixed-timestep tests;
  - recorded engine 912;
  - CI was red on #44 and #57 at merge and is green on main `21569647`.
- **Owner evidence:**
  - Harbor H01–H15 PASS (02.02/02.03, `fae774bd`): walk, jump, camera, 60 FPS, no console errors in Guest;
  - Creek CC01–CC20 PASS: collisions, recovery, platforms.
- **Outstanding:** only the ice stop distance and wind/current walk-out (Firepeak and North Pole). Treasure Cove stairs and head bump are covered by #222's Pirate's Leap items.
- **Package:** QA-05 block 4. **Related:** GE-001; #222.
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: movement/input extraction, AABB physics, ice, forces, swim, ladders, slopes, checkpoints, capabilities. Verified on main 3ad87984: #44 09bf988e, #57 976c1f01, #235 9dbbc6e2; engine unchanged since f0b9f4a5. Tests: agent-recorded engine 912; CI green on main. Owner QA: Welcome Harbor H01–H15 PASS 2026-12-14 (fae774bd, 60 FPS) and Crocodile Creek CC01–CC20 PASS 2026-12-18. Outstanding (narrowed): ice stops within ~1 m, wind/currents can be walked out of (Firepeak, North Pole). Classification C (partial). Disposition: stays in Owner QA. Package QA-05 block 4."

### #217 GE-030 to GE-035 Camera, character, animation, input profiles (`euOhHwqG`)
- **C**, stays. This is the canonical camera card; it absorbs #127.
- **Merge/PRs:** #44. #129 merged `55175e2b` (Sprouts guided move). The GE-035 Sprouts profile belongs to LAI-2104S, not this card.
- **Automated evidence (on main):** `game/src/camera/*.test.ts`, `animation.test.ts`, `character.test.ts`, `thirdPerson.engine.test.ts` and `avatarSync.engine.test.ts`.
- **Owner evidence:** the default camera passed in Harbor and Creek. The toggle, the remembered preference, reduced motion and clipping are not recorded.
- **Package:** QA-05 block 2. **Related:** #127 (superseded into this card), #139.
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: camera rig (third-person default, remembered preference, collision), animation, avatar sockets, input profiles. Verified on main 3ad87984: #44 09bf988e, #129 55175e2b; '#262 B2' reference is stale (#262 is a merged docs PR). Tests: camera, animation and character suites and the thirdPerson/avatarSync engine tests on main. Owner QA: default camera PASS in Harbor H01–H15 and Creek CC01–CC20. Outstanding: V toggle, preference across reload, no clipping in the castle, reduced motion, no drift. Canonical for #127. Classification C. Disposition: stays in Owner QA. Package QA-05 block 2."

### #218 GE-040 to GE-046 Gameplay components (`JLK2InCb`)
- **A** (by owner gameplay coverage). Propose ✅ Complete.
- **Merge/PRs:** #44 and #239 `cc2cf76c` (merged 2026-12-05; LAI 04's comment calls it open, which is stale).
- **Automated evidence (on main):** `components/*.test.ts`, `environment.test.ts` and `weatherArea.test.ts`. #239's CI passed 3/3.
- **Owner evidence:**
  - Creek CC01–CC20 PASS covers interactables, moving platforms, hazards with gentle recovery, puzzles, and a jump challenge with an equal-value no-jump route (reed walk);
  - Firepeak hazards are covered by the owner-accepted GE-073.
- **Outstanding:** none on this card. Pirate's Leap playthrough → #222.
- **Related:** #222, #232.
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: interactables, platforms, hazards (telegraph, no damage), environment volumes, puzzles, atmosphere, jump challenges with an accessible route. Verified on main 3ad87984: #44 09bf988e, #239 cc2cf76c (merged 2026-12-05). Tests: component and environment suites on main; #239 CI 3/3. Owner QA: Crocodile Creek CC01–CC20 PASS 2026-12-18 exercises these components incl. the no-jump route; Firepeak hazards via owner-accepted GE-073. Outstanding: none here (Pirate's Leap stays on #222). Classification A. Disposition: propose Complete (after LAI-14 verification)."

### #220 GE-060 to GE-063 GameHost, dev Playground, debug overlays, diagnostics (`YsrUdWFC`)
- **B**. Propose ✅ Complete. These are developer tools with no child-facing surface.
- **Merge/PRs:** #44 and #200 `ad3f4873` (merged 2026-12-05).
- **Automated evidence (on main):** `GameHost.test.tsx`, `debug.test.tsx`, `GameEnginePlayground.test.tsx`, `hostLifecycle`/`importBoundaries` and `game/src/debug/debug.test.ts`.
- **The "no Playground chunk in production" criterion:** verified in source. `react/src/app/AppRoutes.tsx:111` defines the route only under `import.meta.env.DEV`, which Vite removes from production builds. CI's build job is green on main.
- **Residual:** GE-T2 GameHost retry flake (Low, environmental, tracked as GE-D1/D9).
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: GameHost, dev Playground, debug overlays, diagnostics. Verified on main 3ad87984: #44 09bf988e, #200 ad3f4873. Tests: GameHost, debug, playground and host lifecycle tests on main; CI build green. Playground route is DEV-only (AppRoutes.tsx:111, import.meta.env.DEV), so no production chunk. Owner QA: not needed (developer tooling, no child surface). Outstanding: none (GE-T2 flake tracked as Low). Classification B. Disposition: propose Complete."

### #222 GE-071 Migrate Pirate's Leap to the engine (`MgQhAE0M`)
- **C**, stays.
- **Owner decisions (2026-11-19):** stairs to the treasure ledge; the lift, ferry, barrel, drum and riddle bridge become optional; "Add walking routes".
- **Merge/PRs:** via #44 (`97c69672`, `9e680012`, `e632f09b`, `a22b2681`).
- **Automated evidence:**
  - on main: `piratesLeap.{engine,claims.engine,walkingRoutes.engine}.test.ts` and `lai/apps/game_sessions/tests/test_pirates_leap.py` (the YAML path naming regions is stale);
  - recorded: 11/11, React 158, pytest 192.
- **Owner evidence:** none.
- **Outstanding:** `docs/qa/TREASURE_RUSH_ENGINE_MIGRATION_QA.md` items 1–18.
- **Package:** **QA-02** Treasure Rush. That step set also satisfies #237 and the stairs/head-bump part of #216.
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: Pirate's Leap course v4 on the engine (checkpoints, respawn, goal, jump challenges, stairs/walking routes per owner 2026-11-19). Verified on main 3ad87984: via #44 09bf988e (97c69672, 9e680012, e632f09b, a22b2681). Tests: piratesLeap engine/claims/walkingRoutes tests and game_sessions test_pirates_leap.py on main. Owner QA: none. Outstanding: TREASURE_RUSH_ENGINE_MIGRATION_QA items 1–18. Overlaps #237 (platform sounds), #110, #216. Classification C. Disposition: stays in Owner QA. Package QA-02."

### #226 GE-075 Migrate remaining 3D locations (`4vKfRLjv`)
- **G**.
- **Merge/PRs:** via #44 (`7a549f0a` … `cbe43a8e`).
- **Delivered:** definitions plus a parity test per location (26), `noLocationBranching.test.ts`.
- **Decision needed** (pending since 2026-11-19): does the runtime swap belong here or in GE-076?
- **Recommendation:** GE-076 (items 3–7 are already open there). Then this card is B: definitions are delivered and tested, with no owner gameplay delta because the runtime is unchanged.
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: migrate remaining 3D locations; delivered definitions + parity tests only. Verified on main 3ad87984: via #44 09bf988e; 26 location parity tests and noLocationBranching on main. Owner QA: none needed for definitions (runtime unchanged). Outstanding: owner decision (open since 2026-11-19) whether the runtime swap belongs here or in GE-076; recommend GE-076. Classification G. Disposition: Complete once the swap is assigned to GE-076."

### #230 GE-065 Location engine bridge (`xjfcyUma`)
- **B**. Propose ✅ Complete.
- **Merge/PRs:** via #44 (`abd19792`, `8cd84bfe`, `77c6bf00`).
- **Automated evidence:** nine `engineBridge*.test.ts` files on main.
- **Owner coverage:** the bridge is internal, and every bridged realm has passed owner QA: Firepeak and North Pole (GE-073 and GE-074 accepted) and Creek CC01–CC20.
- **Residual:** live platforms stay until GE-076.
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: location engine bridge. Verified on main 3ad87984: via #44 09bf988e (abd19792, 8cd84bfe, 77c6bf00); 9 engineBridge test files on main. Owner QA: no direct surface; exercised by owner-accepted GE-073/GE-074 and Crocodile Creek CC01–CC20 PASS. Outstanding: none (live platforms tracked on GE-076). Classification B. Disposition: propose Complete."

### #232 GE-066 Bridge Wave 2: presentation events, inverse signals, carry/launch (`PiCJcRUZ`)
- **C**, stays.
- **Merge/PRs:** #44 (`b1478a85` … `96e87446`).
- **Automated evidence (on main):** `engineBridgePresentation.test.ts` and `engineEventParity.test.ts`.
- **Owner evidence:** none for visuals.
- **Outstanding:**
  - the Firepeak crumble blink and telegraph ring;
  - North Pole snow;
  - steady warnings under reduced motion.
- **Package:** QA-05 block 5 (with #238). **Related:** GE-L15 (closed), GE-L14 (#238).
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: forwarded presentation events, inverse signals, presentation layer, carry/launch, latestCheckpoint. Verified on main 3ad87984: #44 09bf988e; presentation and parity tests on main. Owner QA: none for these visuals. Outstanding: Firepeak crumble blink + telegraph ring, North Pole snow, reduced-motion steady warnings. Classification C. Disposition: stays in Owner QA. Package QA-05 block 5 (with #238)."

### #237 GE-069 Engine moving platforms emit activated/moving/stopped (`C9uAhneQ`)
- **C**, stays.
- **Merge/PRs:** #44 (`16ed7e4e`).
- **Automated evidence (on main):** `platformsMotionSounds.test.ts` and `engineEventParity.test.ts`.
- **Outstanding:** an audible check of the lift and ferry in Pirate's Leap.
- **Dependency:** TR-21. The 16 Treasure Rush cues are missing from the library, so the audible check may be N/A until TR-21 lands.
- **Package:** QA-02, inside #222's items. **Related:** #222.
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: moving platforms emit PlatformActivated/Moving/Stopped for sound parity. Verified on main 3ad87984: #44 09bf988e (16ed7e4e); platformsMotionSounds and parity tests on main. Owner QA: none. Outstanding: audible lift/ferry check in Pirate's Leap; depends on TR-21 cues being in the library. Classification C. Disposition: stays in Owner QA. Package QA-02 (with #222)."

### #238 GE-L14 Bridge weather parity, mixed platforms, GE-T1 follow-up (`VoJ79N8E`)
- **C**, stays.
- **Merge/PRs:** #44 (`574a9c4b` … `83658a8a`).
- **Automated evidence (on main):** `weatherArea.test.ts`, `lai/apps/regions/tests/test_engine_bridge.py` and `hostLifecycle.test.tsx`.
- **Outstanding:**
  - North Pole: snow follows the child; LOW quality shows no weather;
  - Firepeak Heart: ride the `fh-stone-vanish` stone.
- **Residual:** the uneven-ground telegraph needs `groundHeightAt`, which is GE-076 item 9.
- **Package:** QA-05 block 5.
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: weather follows the child, render quality tiers, mixed live/engine platform guard, remount test trim. Verified on main 3ad87984: #44 09bf988e (574a9c4b..83658a8a); weatherArea, test_engine_bridge and hostLifecycle tests on main. Owner QA: none. Outstanding: North Pole snow follows / LOW shows none; ride fh-stone-vanish in Firepeak Heart. Uneven-ground telegraph is GE-076 item 9. Classification C. Disposition: stays in Owner QA. Package QA-05 block 5 (with #232)."

### #243 [DEFECT P1] GE-090-D7 Browser acceptance: 19 failures (`VD4zv7WN`), investigate-first
- **G**, one yes/no. Then Complete.
- **Merge/PRs:** #63 merged `1b0a50a3` (2026-11-23), on main. All four cluster fixes are still in source on `3ad87984`:
  - `WorldHud.tsx:141` `data-hud="action-prompt"`;
  - the NPC reach uses `playerPosition()`;
  - `useCastleAudio.tsx:42` `CASTLE_AUDIO_SCOPE` (Place);
  - the Realm Explorer spec rewritten (#212).
- **Automated evidence (recorded by LAI 05, not by me):**
  - full `test:acceptance` on `bf622901`: 108 passed, 1 failed (D8, since fixed by #67), 2 skipped;
  - a later run on `7e60f0b4`: 109 passed, 0 failed.
  - The acceptance suite is not in CI and has not been rerun on current main.
- **Assessment of the historical failures:** all 19 were test or adventure-host defects, not engine defects, and none is a child-facing gap today.
- **Owner time needed:** none for gameplay. The fresh acceptance rerun is an LAI-05 merge-readiness gate; fold it into the manager's coordinated broader run.
- **Decision needed:** keep the camera View button on the Treasure Rush HUD? Recommend **yes**: the owner passed CC01–CC20 with the button present, and #361 (Creek counter covering the View button) was fixed to keep it and is ✅ Complete.
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: 19 historical browser acceptance failures (4 clusters). Verified on main 3ad87984: #63 1b0a50a3 ancestor; all four fixes present in source (WorldHud action-prompt marker, NPC reach from playerPosition, castle Place audio scope, Realm Explorer spec). Tests: LAI 05 recorded full acceptance 108/1/2 on bf622901 (the 1 = D8, fixed by #67) and 109/0/2 on 7e60f0b4; suite not in CI; no rerun on current main. Owner QA: none needed for gameplay. Outstanding: owner yes/no on keeping the camera View button on the Treasure Rush HUD (recommend yes; Creek passed with it, #361 Complete); acceptance rerun goes into the coordinated broader run. Classification G. Disposition: Complete after the decision and the rerun."

### #245 GE-L16 Raised Solid collision and walkable clearance (`3NHGO8VH`)
- **C**, stays. Scope approved by the owner 2026-11-22.
- **Merge/PRs (all on main):**
  - #59 `4b949994`;
  - #78 `2d638a80` (the YAML's "open" is stale);
  - #92 `1c1c34e1`;
  - #94 `42c0239b`;
  - #96 `20719772`.
- **Automated evidence (on main):** `movement/clearance.test.ts`, `firstPersonController.clearance.test.ts`, `stabilization/raisedSolid.test.ts` and `collisionProfiles.engine.test.ts`.
- **Outstanding:**
  - walk under raised parts (Cove, castle);
  - the raised Solid fence cannot be stood on.
- **Dependency:** the DEV `manage.py collision_clearance_audit` needs owner-authorized AWS. That is a separate owner authorization, not a QA step.
- **Package:** QA-05 block 3 (with #253).
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: raised Solid is walk-under only with ≥1.7 m clearance, otherwise blocks; Automatic parts over 1.2 m are Solid. Verified on main 3ad87984: #59 4b949994, #78 2d638a80 (merged; YAML 'open' stale), #92 1c1c34e1, #94 42c0239b, #96 20719772. Tests: clearance, raisedSolid and collisionProfiles tests on main. Owner QA: none. Outstanding: walk under raised parts (Cove, castle), cannot stand on a raised Solid fence; DEV collision_clearance_audit needs owner AWS authorization. Classification C. Disposition: stays in Owner QA. Package QA-05 block 3 (with #253)."

### #249 [DEFECT] GE-090-D8 Full screen 375×667: Pip's panel covers "Exit full screen" (`IsLxipfg`)
- **C**, stays. A retest is justified.
- **Merge/PRs:** #67 merged `2319af54` (2026-11-24).
- **Automated evidence (recorded):**
  - `childNavInsets` 14/14;
  - `portal-adult-exit` 7/7;
  - full acceptance 109/0/2 on `7e60f0b4`.
- **Owner evidence:** none.
- **Why retest:**
  - #565 (SC-R11-04, merged 2026-12-19 via #566) changed the full-screen dialogue layer, so `WorldActionPanel` and the castle story layer are now fixed over the stage in all realms. That is a regression risk;
  - landscape 667×375 was never verified.
- **Decision bundled in:** accept the cosmetic 9 px overflow at 320 px, or ticket it.
- **Package:** QA-05 block 6. **Related:** #243 (found this defect), SC-R11-04 (`rb5VvYVs`).
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: adult exits stay clear of dialogue panels in full screen at 375x667. Verified on main 3ad87984: #67 2319af54 ancestor. Tests: recorded childNavInsets 14/14, portal-adult-exit 7/7, full acceptance 109/0/2 on 7e60f0b4. Owner QA: none. Outstanding: phone portrait + landscape and tablet full-screen check; retest justified because #565 (SC-R11-04) changed the full-screen dialogue layer after this fix; owner accept-or-ticket for the 9 px overflow at 320 px. Classification C. Disposition: stays in Owner QA. Package QA-05 block 6."

### #253 GE-L17 Archway passages keep their opening (`f81TLw3C`), investigate-first
- **C**, stays. The old merge authorization is resolved.
- **Merge history:** the card's "do not merge" and #94's title predate the merge. GitHub shows #94 merged 2026-11-26 as `42c0239b`, and LAI 04 recorded it as the owner's merge. #96 `20719772` merged too. So no unauthorized merge is outstanding; only the stale text needs correcting.
- **Automated evidence (on main):**
  - `PASSAGE_OPENINGS` in `derivedColliders.ts:96`;
  - `derivedColliders.passage.test.ts`;
  - `storykeeperCastleArchways.engine.test.ts` (LAI 02's probe);
  - #94 CI run 45723401232 green.
- **Outstanding:**
  - walk all 9 castle archways;
  - Treasure Cove ruins archway: the centre passes and the jambs block (behaviour changed);
  - the Firepeak arch passes.
- **Package:** QA-05 block 3, or inside the QA-04 castle walkthrough. **Related:** #245, GE-247, Asset Library #244.
- **Trello comment:** "OQA reconciliation 2026-12-20 (LAI-11). Scope: archway openings carved out of every collision box; jambs block. Verified on main 3ad87984: #94 42c0239b (merged 2026-11-26 by the owner; 'do not merge' text is stale) and #96 20719772. Tests: derivedColliders.passage and storykeeperCastleArchways.engine on main; #94 CI green. Owner QA: none. Outstanding: walk the 9 castle archways; Cove ruins arch centre passes and jambs block; Firepeak arch passes. Classification C. Disposition: stays in Owner QA. Package QA-05 block 3 / QA-04 castle walk."

## Cards owned by other shards (relationship only)

- **#288 TR2-02 Crocodile Creek, and #284 stepping stones:** the source of the CC01–CC20 owner pass used above.
- **#568 CC21 quiz preselection:** the unresolved defect (Rework Required).
- **SC-R11-04 `rb5VvYVs`:** Storykeeper Castle full screen (QA-04). Its owner walk can also carry QA-05 blocks 2 and 3.
