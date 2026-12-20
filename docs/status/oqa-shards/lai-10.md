# Owner QA reconciliation: LAI-10 shard

Date: 2026-12-20. Agent: LAI-10. Brief: `docs/status/oqa-shards/BRIEF.md` (e40ba2de).
Read-only audit. No application source changed, no Trello written, no tests run (this shard
needed none: every finding below comes from GitHub ancestry, source reading on `origin/main`
and the cards' own records).

Focus: world state, persistence, reward integrity, recovery, Crocodile Creek and Treasure Rush
acceptance.

## Baseline

- `origin/main` = `3ad87984` (2026-12-19, #566).
- The Owner QA pin `f0b9f4a5` is an ancestor of main; 22 commits since. Of those, the only
  changes under `region-play`, `regionPlay`, `lai/apps/regions`, `lai/apps/game_sessions` and
  `game/src` are G19 Start Over eligibility (#537: `lifecycle.py`, `lifecycle_views.py`, their
  test) and a one-line docstring in `regions/models.py`. **Corrected 2026-12-20 after LAI-14's
  review, against main `254a84b0`:** two later merges touch what the Creek run exercised. #569
  (`897426af`, CC21: quiz no longer preselects, `AreaPuzzleLayer.tsx`) and #574 (`254a84b0`,
  T139 camera wall-rise, `game/src/camera/playerCamera.ts`, which the Creek camera uses). So the
  gameplay is NOT unchanged: CC01 to CC20 pass as recorded on 2026-12-18, but the camera rows
  (and the quiz opening rows) need a short recheck on current main. The rest of this shard was
  written at `3ad87984` and is unchanged.**
- Every merge commit cited on these cards is an ancestor of main (checked with
  `git merge-base --is-ancestor`): 8510a60d, 155f0743, 0f54ae49, d17b530f, b3e178f9, 28cdb49a,
  8325d52b, 62d2ac00, c4b574a4, e04e5c02, 09bf988e, 03f2b589, 41ee7320, 5b9cf019, fae774bd.
- GitHub: issue #128 is OPEN (reopened), #136 OPEN; PR #119 (independent child sign-in) is
  CLOSED, not merged.

## Summary

| # | Card | Class | Proposed list | Package |
|---|---|---|---|---|
| 91 | AMP-03 AppSync to Django | G | Owner decision, then Complete | QA-12 |
| 93 | AMP-05 Amplify functions and AI | G (+ deploy dependency) | Blocked (deployment) | QA-12 |
| 284 | Creek stepping stones (GH #128) | D, canonical #288 | Archive after rows copied | QA-02 |
| 286 | TR2-00 design contract | G | Owner decision, then Complete | QA-11 |
| 288 | TR2-02 Creek vertical slice | C (partially verified) | Owner QA | QA-02 |
| 295 | TR2-09 integration gate | E (rolling gate) | Backlog | QA-02 (Creek wave only) |
| 377 | LAI-NAV-06 progression integrity | C (partially verified) | Owner QA | QA-06 |
| 379 | LAI-NAV-08 child auth and exits | C (two checks left) | Owner QA | QA-01 |
| 111 | LAI-JMP-03 Pirate's Leap | C | Owner QA | QA-02 |
| 221 | GE-070 Treasure Rush on engine | C (covered by #111's run) | Owner QA | QA-02 |
| 229 | TR-21 migration preparation | B | Complete | none |

Counts: A 0, B 1, C 5, D 1, E 1, F 0, G 3. Plus one tracked defect (CC21), already on its own
card in Rework Required.

**Overlap.** One Treasure Cove session (QA-02) satisfies #111, #221 and the Treasure Rush
half of #229's old release playthrough: enter the cove, play Pirate's Leap with its walking
routes, open the chests, talk to Pip, exit, re-enter. One Creek session (QA-02) closes #288 and
the leftover #284 rows together. #377 and #379 each need only a short residual, which fits in
the same sitting as QA-01/QA-06.

## Investigate first: the quiz opens with an answer already selected (CC21)

Card: https://trello.com/c/HsqNggYw (Rework Required). **Update 2026-12-20: fixed on main by #569
(`897426af`, no preselect on open); the card is pending Owner QA, not a design call. The analysis
below describes the behaviour at `3ad87984`, before that fix.** Original note: cause identified
in code, not fixed.

What the code does on `origin/main`:
- A fresh quiz starts with nothing selected: `blank()` in
  `react/src/features/region-play/areaPuzzleUi.ts` sets `selected: null`, and "Check my answer"
  is disabled while `selected === null` (`ui/AreaPuzzlePanels.tsx`, `ChooseAnswerPanel`).
- But a quiz is opened by touching an object in the scene, and
  `AreaPuzzleLayer.tsx` `openChoice(...)` then applies that object as a move: if the touched
  entity is one of the puzzle's `optionEntities` (CHOOSE_ANSWER), it calls
  `selectOption(state, id)`; if it is an `itemEntities` entry (ORDER_SEQUENCE), it calls
  `addToOrder`. The panel therefore opens with the touched object's answer already chosen.
- This is deliberate and pinned by tests: `AreaPuzzleLayerChoice.test.tsx` asserts
  "Touching the stone in the scene preselected its option" (`aria-pressed="true"` on open).
  It is the action-button route that makes the no-jump path equal to landing (#128/#136).
- In the Creek, L2 "pattern pads" is CHOOSE_ANSWER and its pads are both the thing a child walks
  up to and the answer options (`lai/apps/regions/crocodile_creek_content.py`, lines 9 to 11).
  Pressing the action button at the nearest pad opens L2 with that pad selected. L1 (number
  posts) and L3 (bells) are ORDER_SEQUENCE: the first touch is recorded as the first item.
- A second, smaller path: reopening the same puzzle without a fresh open keeps the earlier pick
  (`known` state, by design for resume).

So the owner most likely saw the touched-object preselection, not a random default. Whether
that is a defect is a design call: to the child it looks like the game chose for them.

Proposed fix direction for the existing card (LAI 01 lead, LAI 04 for the shared layer):
- the touch that opens a panel opens it neutral, and only a touch while the panel is open, or
  a landing, bounce or bump, counts as a choice; or keep the move but show it as the child's
  own ("You picked the blue pad") with an obvious change control;
- keep landing, bounce and bump commits as they are (they are deliberate);
- regression tests for first open, next question, replay, explicit choice and resume, across
  Firepeak and the cove stages too, since the same layer serves them (the existing test pins
  the current behaviour and must change with the decision).

Owner decision at the time: whether touching a puzzle object to open its panel should also
choose it. Superseded: #569 chose no preselect. The card needs only an Owner QA recheck of the
quiz opening neutral (Creek L1 to L3, Firepeak, the cove stages).

## Per card

### #91 AMP-03: Complete AppSync/Amplify Data to Django REST migration (https://trello.com/c/1LpWgmvW)

- **Classification:** G, Owner Decision Required. The card is already marked complete in
  Trello (`complete: true`) but sits in Owner QA.
- **Merge/PRs:** #15 (8510a60d) and #35 (155f0743), both on main. No `amplify/` tree or
  `amplify_outputs` on main.
- **Automated evidence (recorded, not re-run):** pytest 3411, Vitest 4908, acceptance 105/107 at
  merge; main CI green.
- **Owner QA evidence:** 2026-12-13/14 at fae774bd: B01 to B08, D01 to D06 (no AppSync, GraphQL
  or Cognito traffic in Network), F01 to F06, U01 to U08, all passed.
- **Outstanding:** (1) owner decision on importing the retained Amplify data (play history
  already ruled out by D4); (2) the "no AppSync on a deployed environment" check, which needs a
  deployment.
- **Proposal:** the owner decides on the import. If "no import", the card's local criteria are
  met; move the deployed-environment network check to the release gate (QA-12) and mark
  Complete. If "import", it becomes an Infra task (Blocked on approval).
- **Related:** #93, #26 (dev deployment).

Trello comment:
> Owner QA reconciliation 2026-12-20 (LAI-10). Scope: AppSync/Amplify Data to Django REST. Verified on main 3ad87984: #15 (8510a60d) and #35 (155f0743) are ancestors; no amplify runtime on main. Tests: pytest 3411, Vitest 4908 at merge, main CI green (recorded). Owner QA: B01-B08, D01-D06 (no AppSync/GraphQL in Network), F01-F06, U01-U08 passed at fae774bd. Outstanding: owner decision on importing retained Amplify data; deployed-environment network check (needs a deployment). Classification: G, Owner Decision Required. Disposition: if no import, move the deployed check to the QA-12 release gate and mark Complete. Package: QA-12.

### #93 AMP-05: Remove Amplify functions and AI runtime dependencies (https://trello.com/c/NdqpprPr)

- **Classification:** G, with a deployment dependency. Marked complete in Trello; in Owner QA.
- **Merge/PRs:** #15 (8510a60d), #35 (155f0743). `amplify/` absent; prompts in
  `lai/apps/ai/prompts` with `test_prompts.py`; no `@aws-sdk` in browser code.
- **Automated evidence (recorded):** Director 16, co-op 18 (with a two-thread race), infra stack
  tests, pytest 3411.
- **Owner QA evidence:** none.
- **Outstanding:** (1) confirm co-op by Django polling rather than the room server (decision);
  (2) live Bedrock, Guardrail and Polly turns, metric filters, alarms and the budget, after
  LaiDjangoEc2 and LaiAiGuardrail are deployed (`provision.sh` does not deploy the Guardrail).
- **Proposal:** record the co-op decision; move the live checks to Blocked on the deployment
  card (#26) or fold them into the QA-12 release gate. Nothing for the owner to play.

Trello comment:
> Owner QA reconciliation 2026-12-20 (LAI-10). Scope: remove Amplify functions and AI runtime dependencies. Verified on main 3ad87984: #15 and #35 ancestors; amplify/ absent; Django AI prompts and fake providers on main. Tests (recorded): Director 16, co-op 18, infra stack tests, pytest 3411. Owner QA: none. Outstanding: owner confirms co-op by Django polling; live Bedrock/Guardrail/Polly and monitoring checks after LaiDjangoEc2 and LaiAiGuardrail deploy. Classification: G (+ deployment dependency). Disposition: record the co-op decision, then Blocked on the deployment (#26) or fold the live checks into the QA-12 release gate. Package: QA-12.

### #284 Creek stepping stones and water recovery, GH #128 (https://trello.com/c/UhfEX894)

- **Classification:** D, Duplicate/Superseded. Canonical: #288 (TR2-02, GH #136), by owner
  decision O-9 (2026-11-28). GitHub #128 is still OPEN (reopened) and should close with #136.
- **Merge/PRs:** #161 (d17b530f), later layouts #223 (b3e178f9). Stone behaviour unchanged since.
- **Automated evidence (recorded):** Django `-k crocodile` 40; Vitest 925; Creek Django 277 on
  bc37052f; LAI 05 candidate browser Creek spec 33 passed, 4 fixme.
- **Owner QA evidence:** 2026-12-18 CC01 to CC20 PASS, including CC04 to CC07 (landing,
  crossing, safe recovery with progress kept).
- **Recovery evidence (asked for in the brief):** owner-passed. Water recovery that keeps the
  sequence is in CC04 to CC07; code unchanged since.
- **Outstanding rows (move to #288):** the no-jump reed-walk route with the action button; the
  per-band sequence (Sprout A to C, Standard A to E); dwell, so no accidental commit; a wrong
  order clears kindly; decoys do nothing.
- **Proposal:** copy those five rows into #288's checklist, then archive #284 and close GitHub
  #128 as superseded by #136.

Trello comment:
> Owner QA reconciliation 2026-12-20 (LAI-10). Scope: Creek number stones answered by landing, with gentle water recovery (GH #128). Verified on main 3ad87984: #161 (d17b530f) and #223 (b3e178f9) ancestors; Creek code unchanged since the f0b9f4a5 QA pin. Tests (recorded): Django -k crocodile 40, Vitest 925, browser Creek 33 + 4 fixme on the candidate. Owner QA: CC01-CC20 PASS 2026-12-18, including CC04-CC07 landing, crossing and recovery. Outstanding (moved to #288): no-jump reed route, per-band sequence, dwell/no accidental commit, wrong order reset, decoys. Classification: D, superseded by #288 (O-9). Disposition: archive after the rows are copied; close GH #128 with #136. Package: QA-02.

### #286 TR2-00: design contract and GitHub reconciliation (https://trello.com/c/vRLNbrk9)

- **Classification:** G, Owner Decision Required.
- **Merge/PRs:** #138 (8325d52b), docs only. Issues #133 to #137 exist; the Creek slice is built
  on them.
- **Automated evidence:** docs-check and adr:check at #138.
- **Owner QA evidence:** O-1 to O-6, O-8 and O-9 recorded as approved (relayed through LAI 01 on
  #138). O-7 (scripted camera moves), O-11 (principles as cross-realm guidance), O-12 (platform
  budget) and swings/vines are open.
- **Note:** the 2026-12-16 owner decision that jumping is a standard shared engine capability
  (CLAUDE.md) may already answer O-11 in part; the owner should say so explicitly.
- **Proposal:** the owner rules on O-7, O-11, O-12 and swings/vines (or defers them to the NGE
  roadmap); then Complete. Nothing to play.

Trello comment:
> Owner QA reconciliation 2026-12-20 (LAI-10). Scope: TR2 design contract and GitHub reconciliation. Verified on main 3ad87984: #138 (8325d52b) ancestor; design docs and issues #133-#137 present. Tests: docs-check and adr:check at #138. Owner evidence: O-1-O-6, O-8, O-9 approved; O-7, O-11, O-12 and swings/vines open. Outstanding: those four decisions (the 2026-12-16 jumping-standard decision may partly answer O-11). Classification: G, Owner Decision Required. Disposition: rule or defer the four items, then Complete. Package: QA-11.

### #288 TR2-02: Crocodile Creek vertical slice (https://trello.com/c/sevXuoYh)

- **Classification:** C, Manual Owner QA Required, **partially verified**.
- **Merge/PRs:** #147 (0f54ae49), #161 (d17b530f), #223 (b3e178f9, containing #166, #184, #190,
  #191, #193, #195, #196, #203, #205, #213), #217 (0845d60c), #244/#245/#247 (to 28cdb49a).
- **Automated evidence (recorded):** candidate 4f374f7e: engine 911, Vitest 6885, Django 3915 on
  PG18, browser Creek 33 + 4 fixme; developer re-checks 309 Django and 939 Vitest on ef353c78.
  No CI or browser run since then is recorded.
- **Owner QA evidence:** 2026-12-18 CC01 to CC20 PASS (direct entry, instructions, movement,
  landing, recovery and progress, doubloons and their persistence, camera, learning selections
  and hints, completion and replay, exits, performance).
- **Implementation changed since?** Yes, two merges (see Baseline): #569 quiz no preselect, #574 camera wall-rise. Recheck the camera and quiz-opening rows of CC01 to CC20 on current main.
- **Outstanding (owner):** the #284 rows above; the action-button routes for pads and bells;
  touch and gamepad; reduced motion; CC21 recheck of the no-preselect fix (#569).
- **Outstanding (not owner QA):** sound needs TR2-07 publication; the cove v11 portal, the
  Snappy model, Pip at the trailhead and the in-app setting choice (#187) are owner decisions or
  separate cards. Propose they stop gating this card.
- **Manual step (one short session, local main, fresh seed):**
  1. Enter the Creek as a Sprout. Walk the reed posts and use the action button on each, without
     jumping: the posts light A to C and the answer is accepted. Expect the same result as
     landing.
  2. As a Pathfinder or Explorer, land on stones A to E in order; then a wrong order. Expect a
     kind clear and no loss.
  3. Stand briefly on a stone and step off before it lights. Expect no commit.
  4. Land on both decoys. Expect nothing.
  5. Answer the pattern pads and the bells with the action button only.
  6. Repeat steps 1 and 5 on a touch tablet, and once with a gamepad.
  Evidence: pass/fail per row on the playtest checklist.
- **Related:** #284 (duplicate), #295 (gate), CC21 card.

Trello comment:
> Owner QA reconciliation 2026-12-20 (LAI-10). Scope: Crocodile Creek vertical slice. Verified on main 3ad87984: #147, #161, #223, #217 and the 28cdb49a fixes are ancestors; Creek code unchanged since f0b9f4a5. Tests (recorded): candidate 4f374f7e engine 911, Vitest 6885, Django 3915, browser Creek 33 + 4 fixme. Owner QA: CC01-CC20 PASS 2026-12-18 (no retest needed). Outstanding: no-jump reed route, per-band sequence, dwell, wrong order reset, decoys (from #284), action-button pads and bells, touch/gamepad, CC21 triage. Sound waits on TR2-07; portal v11, Snappy model, Pip at the trailhead and #187 are decisions/separate cards. Classification: C, partially verified. Disposition: stays in Owner QA for one short residual session. Package: QA-02.

### #295 TR2-09: integration, regression and owner acceptance (https://trello.com/c/qavcPzwT)

- **Classification:** E, Development Incomplete. This is a rolling release-gate card for every
  TR2 wave; only the Creek wave exists. Its own description still says "Backlog; proposed
  development scope".
- **Merge/PRs:** #223 (b3e178f9), #217, #214, #224 (919360d8), #225/#237 (059d0fe2).
- **Automated evidence (recorded):** candidate 4f374f7e as in #288; Firepeak P0 trial 1f646775.
- **Owner QA evidence:** the Creek playthrough, CC01 to CC20, 2026-12-18.
- **Outstanding:** later waves (not built); touch, gamepad and audio for the Creek wave (on #288).
- **Proposal:** record that the Creek wave's gate is passed except #288's residual, and move this
  card to Backlog as the gate for later waves. It should not sit in Owner QA.

Trello comment:
> Owner QA reconciliation 2026-12-20 (LAI-10). Scope: TR2 rolling integration, regression and owner-acceptance gate. Verified on main 3ad87984: the Creek wave (#223 b3e178f9 and follow-ups) is on main. Tests (recorded): candidate 4f374f7e full regression and browser Creek 33 + 4 fixme. Owner QA: Creek playthrough CC01-CC20 PASS 2026-12-18. Outstanding: later TR2 waves are not built; the Creek wave's touch/gamepad/audio residual is tracked on #288. Classification: E, Development Incomplete (rolling gate). Disposition: move to Backlog as the gate for later waves. Package: QA-02 (Creek wave only).

### #377 LAI-NAV-06: navigation progression, unlocks and reward integrity (https://trello.com/c/lUS9JyjW)

- **Classification:** C, Manual Owner QA Required, **partially verified**.
- **Merge/PRs:** #290 (62d2ac00). The D-NAV-06-A follow-up is done: `BRIDGE_REPAIRED` and
  `TIDE_GATE_SET` are protected keys in `lai/apps/progression/protected_changes.py` (LAI-NAV-09,
  owner D13).
- **Automated evidence (recorded):** 323 passed; `test_navigation_unlock_gates.py` and related
  105 passed; post-merge 73 passed.
- **Owner QA evidence:** WH01 to WH08 PASS (bridge crossing both ways, persistence after
  refresh, no duplicate completion reward), TC12, PB03 to PB07 and PB09 to PB10 PASS, BR01 to
  BR10 and BR17 to BR18 PASS, E07 direct-entry protection PASS. The earlier BR19/BR20 failures
  at fae774bd are superseded by WH01 to WH08 at the later pin. PB01, PB02 and PB08 failed and
  are tracked on LAI-NAV-01 (Rework Required), not here.
- **Outstanding:** a deep link to a locked Place or Island, or to a Creature Care Cove adventure
  before the bridge, shows a calm locked state and starts no session; the Heart of Firepeak opens
  after Firepeak's quest (post-unlock); start, refresh, leave and re-enter an adventure other
  than the bridge, with no duplicate reward.
- **Manual step:** (1) as a new child, paste the Creature Care Cove adventure URL: expect a calm
  "not yet" and no session; (2) finish Firepeak Volcano, then open the Heart: expect it open;
  (3) start any chest or puzzle adventure, refresh mid-way, leave and come back: expect the same
  progress and one reward. Evidence: pass/fail plus a screenshot of the locked state.
- **Related:** LAI-NAV-01 (PB failures), #379, the Heart visibility card 9AxxeyUm.

Trello comment:
> Owner QA reconciliation 2026-12-20 (LAI-10). Scope: navigation cannot bypass locks; rewards once; progress kept across routes, refresh and re-entry. Verified on main 3ad87984: #290 (62d2ac00) ancestor; BRIDGE_REPAIRED and TIDE_GATE_SET protected (LAI-NAV-09). Tests (recorded): 323 + 105 targeted, 73 post-merge. Owner QA: WH01-WH08, TC12, PB03-PB07, PB09-PB10, BR01-BR10, BR17-BR18, E07 PASS; BR19/BR20 superseded by WH01-WH08; PB01/PB02/PB08 tracked on LAI-NAV-01. Outstanding: locked deep link (Creature Care Cove before the bridge), Heart after unlock, refresh/re-entry on a non-bridge adventure. Classification: C, partially verified. Disposition: stays for three short checks. Package: QA-06.

### #379 LAI-NAV-08: child authentication, destination authorization and safe return (https://trello.com/c/n656tt6o)

- **Classification:** C, Manual Owner QA Required, two checks left.
- **Merge/PRs:** #285 (c4b574a4); #310 exits reviewed (D-NAV-16). PR #119 (independent child
  sign-in) is CLOSED, not merged.
- **Automated evidence (recorded):** Vitest 461 post-merge (auth, api, routes); pytest tenant
  isolation 96.
- **Owner QA evidence:** A09 to A10, B01 to B08, F01 to F06, U01 to U08, L01 to L13 (sign-out,
  Back/refresh, protected links, destination restored, other family's link refused), R01 to R06
  (token renewal), P01 to P08, S01 to S10. All PASS.
- **Outstanding:** (1) Sprout direct URL to a Firepeak destination (S tests covered the menu
  only); (2) the mid-play session-expiry message and return (D-NAV-08-A). Independent child
  sign-in is out of scope with #119 closed; it needs its own card if still wanted (decision).
- **Manual step:** (1) as a Sprout, paste a Firepeak Area URL: expect it refused calmly;
  (2) mid-adventure, sign out in another tab (or let the session lapse), then act: expect the
  sign-in page with "You were signed out..." and a return to the same adventure.
- **Related:** #377, #91 (overlapping U and F tests).

Trello comment:
> Owner QA reconciliation 2026-12-20 (LAI-10). Scope: child-scoped URLs, sign-in redirects, renewal, cross-family denial, safe exits. Verified on main 3ad87984: #285 (c4b574a4) ancestor; #119 closed unmerged. Tests (recorded): Vitest 461, pytest isolation 96. Owner QA: A09-A10, B01-B08, F01-F06, U01-U08, L01-L13, R01-R06, P01-P08, S01-S10 PASS. Outstanding: Sprout direct URL to Firepeak; mid-play expiry round trip. Independent child sign-in left the scope with #119 (owner decides whether to re-card it). Classification: C, two checks left. Package: QA-01.

### #111 LAI-JMP-03: Treasure Cove Pirate's Leap vertical slice (https://trello.com/c/6Ax6XouK)

- **Classification:** C, Manual Owner QA Required. The card's acceptance is a desktop and
  mobile walkthrough, and no result is recorded on this card or found by search.
- **Merge/PRs:** #39 (e04e5c02), #44 (09bf988e); TR-21 bridge fix 5b9cf019; the engine
  migration (GE-071, separate card MgQhAE0M) is on main through #44.
- **Automated evidence (recorded):** Pirate's Leap engine, claims and walking-route tests on main;
  pytest 1924 and Vitest 4653 at the time; main CI green.
- **Outstanding:** the walkthrough.
- **Manual step:** in Treasure Cove, accept Pip's quest; play all six sections on desktop and a
  tablet; take each walking alternative once; answer the riddle drum and see the plank bridge
  appear at once (TR-21); open the treasure; leave the cove with no arithmetic gate; replay and
  confirm no reward twice. Evidence: pass/fail per section.
- **Overlap:** the same run closes #221 and GE-071 (MgQhAE0M); the feather pickup's look belongs
  to Yc6tlxqO (licence decision).

Trello comment:
> Owner QA reconciliation 2026-12-20 (LAI-10). Scope: Pirate's Leap inside Treasure Cove. Verified on main 3ad87984: #39 (e04e5c02), #44 (09bf988e) and 5b9cf019 ancestors. Tests (recorded): Pirate's Leap engine, claims and walking-route tests; main CI green. Owner QA: none recorded. Outstanding: desktop + tablet walkthrough (six sections, walking routes, riddle bridge, treasure, exit, replay). Classification: C. Disposition: stays; one run also covers #221 and GE-071. Package: QA-02.

### #221 GE-070: migrate Treasure Rush to @lai/game-engine (https://trello.com/c/3M8AAV14)

- **Classification:** C. The acceptance is "no behaviour change", which is observable only by
  playing Treasure Cove.
- **Merge/PRs:** #44 (09bf988e), #36 (03f2b589); cd0cbf01 and 928453c0 on main.
- **Automated evidence (recorded):** Vitest 3058, game 578, pytest 1094 at implementation;
  drift and wall-penetration regressions in place; main CI green.
- **Owner QA evidence:** none for the migration checklist. Partial cove evidence exists elsewhere
  (TC12 on #377; WH tests return through the cove).
- **Outstanding:** `docs/qa/TREASURE_RUSH_ENGINE_MIGRATION_QA.md` (15 steps).
- **Proposal:** run it in the same session as #111 (most steps are shared: enter, pickups,
  chests, Pip, quest, exit, re-enter); then Complete.

Trello comment:
> Owner QA reconciliation 2026-12-20 (LAI-10). Scope: Treasure Cove on the shared game engine, no behaviour change. Verified on main 3ad87984: #44 (09bf988e) and #36 (03f2b589) ancestors; cd0cbf01 and 928453c0 present. Tests (recorded): Vitest 3058, game 578, pytest 1094; main CI green. Owner QA: none for the migration checklist; partial cove evidence (TC12 on #377). Outstanding: the 15-step docs/qa/TREASURE_RUSH_ENGINE_MIGRATION_QA.md run. Classification: C. Disposition: run with #111 in one session. Package: QA-02.

### #229 TR-21: Treasure Rush engine migration preparation (https://trello.com/c/u1lAWeAg)

- **Classification:** B, Technical Verification Only.
- **Why:** its scope is preparation (audit, handoffs, independent fixes), and its YAML says
  `owner_approval_required: false`. Every deliverable is on main: handoff and scoring
  inventory docs, the TR-21 riddle-bridge fix 5b9cf019 with its regression test, play-API
  isolation tests, the playtest checklist (#36 03f2b589, #64 02535980, #74 3132b151, #97
  41ee7320). LAI 18 recorded its acceptance criteria as met.
- **What is not this card's:** the Treasure Rush release playthrough (now #111 and #221), the
  16 missing audio cues (dXwiNvVq), the feather licence (Yc6tlxqO), and retiring the legacy
  quest `treasure-rush-cove` (owner decision; scoring already ignores it).
- **Proposal:** move the legacy-quest decision to #221 or a decision card, then Complete.

Trello comment:
> Owner QA reconciliation 2026-12-20 (LAI-10). Scope: preparation for Treasure Rush's engine migration (audit, handoffs, independent fixes). Verified on main 3ad87984: #36 (03f2b589), #64, #74 (3132b151), #97 (41ee7320) and fix 5b9cf019 ancestors; handoff docs and tests present. Tests (recorded): Vitest 2895, pytest 1060 baseline; later re-verifications. No owner approval required by the card. Outstanding elsewhere: release playthrough (#111, #221), audio (dXwiNvVq), feather licence (Yc6tlxqO), legacy quest retirement (owner decision). Classification: B, Technical Verification Only. Disposition: Complete once the legacy-quest decision is carried to #221. Package: none.

## Decisions for the owner (this shard)

1. #91: import the retained Amplify data, or not.
2. #93: confirm co-op by Django polling.
3. #286: O-7, O-11, O-12, swings and vines (rule or defer).
4. CC21: no decision left (fixed by #569); Owner QA recheck only.
5. #379: re-card independent child sign-in now that #119 is closed, or drop it.
6. #229/#221: retire the legacy quest `treasure-rush-cove`.
