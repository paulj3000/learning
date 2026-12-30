# Owner QA consolidated checklist (outstanding manual steps only)

Date: 2026-12-20. Source: docs/status/2026-12-20-owner-qa-reconciliation.md and the shard files docs/status/oqa-shards/. Nothing here is an acceptance: only the owner can pass a step. **Status** defaults to `Not run` for every step; record Pass / Fail / Blocked.

Estimated owner time (manual, excluding decisions): QA-01 40 min, QA-02 75 min, QA-03 30 min, QA-04 40 min, QA-05 50-60 min, QA-06 15 min, QA-07 20 min, QA-08 40 min, QA-09 40 min (+ audio when available): about **6 hours**. Decisions: about 1 hour (section 5 of the report). NGE and CAE checklists are separate (docs/status/2026-12-17-nge-integrated-owner-qa-readiness.md; PR #576).

## QA-01 Welcome Harbor, Navigation and Authentication

### Q01-01 Parent area: Sign-in and devices (NAV01 re-test)
- **Realm / interface:** Parent dashboard > child > Sign-in and devices
- **Prerequisites:** Local QA build (the consent version defaults to local-development locally); a parent account with one existing child
- **Owner actions:** Set up username + password; read and tick the consent (unchecked by default); sign in as the child in a second browser; check same profile and progress; reset password; change username; pause/resume; open Signed-in devices; sign out one session; sign out all; confirm the child must sign in again and the parent stays signed in
- **Expected result:** Each action succeeds with confirmation; the child lands on the SAME profile; revoked sessions are refused on the next request
- **Trello tickets:** #379, #104 (#577, #579)
- **Evidence required:** Screenshots of status, consent and the device list; note the SHA tested
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified (automated: 791+9037 backend tests; no Playwright, no live Cognito)

### Q01-02 Child session edge cases
- **Realm / interface:** Child session: direct URL to Firepeak; leave a session idle until it expires mid-play
- **Prerequisites:** Q01-01 done; a Sprout child
- **Owner actions:** Open the Firepeak URL directly as a Sprout; let the session expire during play
- **Expected result:** Sprout is routed by band rules; expiry returns the child to sign-in safely
- **Trello tickets:** #379
- **Evidence required:** Notes + screenshot
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified

### Q01-03 Dragon's Sanctuary and Fossil Ridge
- **Realm / interface:** Island map > Dragon's Sanctuary; Fossil Ridge camp
- **Prerequisites:** Realms published
- **Owner actions:** Check the lock, the egg interaction and the exit; visit the camp
- **Expected result:** Lock/egg/exit work; camp renders and is usable
- **Trello tickets:** #266, #268
- **Evidence required:** Notes
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified (tests)

### Q01-04 Pirate Builder Bay entry (BLOCKED on decision #375)
- **Realm / interface:** Welcome Harbor > Pirate Builder Bay
- **Prerequisites:** Owner decision on Sprout 3D entry and the Phaser link
- **Owner actions:** After the decision, re-run PB01, PB02, PB08
- **Expected result:** As decided
- **Trello tickets:** #375
- **Evidence required:** Notes
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Blocked: owner decision

## QA-02 Treasure Rush (Crocodile Creek, Pirate's Leap, Cove)

### Q02-01 Crocodile Creek recheck on current main
- **Realm / interface:** Island map > Treasure Rush > Crocodile Creek
- **Prerequisites:** Explorer child; main 723bd0d1 or later
- **Owner actions:** Open each quiz via the action button at a post (nothing chosen), choose, check; walk backward/sideways into a wall (camera keeps its angle); repeat the 5 outstanding rows copied from #284
- **Expected result:** Quizzes open neutral; camera only moves closer; stepping stones and water recovery as in the owner CC01-CC20 pass
- **Trello tickets:** #288, #284, #295, #139
- **Evidence required:** Notes per row
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified (CC01-CC20 owner PASS 2026-12-18 on f0b9f4a5)

### Q02-02 Pirate's Leap full play
- **Realm / interface:** Treasure Cove > Pirate's Leap
- **Prerequisites:** Cove tuned as in docs/qa/TREASURE_RUSH_ENGINE_MIGRATION_QA.md
- **Owner actions:** Items 1-18; lift and ferry sounds; one Admin tuning edit visible in play; finish the sample course
- **Expected result:** All 18 items pass
- **Trello tickets:** #111, #221, #222, #237, #236, #110
- **Evidence required:** Item-by-item PASS/FAIL
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified (tests)

### Q02-03 Cove TC11 spyglass
- **Realm / interface:** Treasure Cove > Lookout Point
- **Prerequisites:** Cove quest status known
- **Owner actions:** State whether the quest was completed and the bridge appeared; then try the spyglass
- **Expected result:** Reachable only after the quest (by design); optional calm hint line is an owner choice
- **Trello tickets:** #567
- **Evidence required:** Answer + screenshot
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Awaiting owner answer

### Q02-04 Assessment, replay and accessibility evidence
- **Realm / interface:** Creek/Cove with the parent dashboard
- **Prerequisites:** Economy decision #201
- **Owner actions:** Replay a challenge; view the dashboard; run an accessibility pass
- **Expected result:** Evidence per #292 criteria
- **Trello tickets:** #292
- **Evidence required:** Notes
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Blocked: owner decisions ADR-076/077, D-1, D-3, D-4, CD-6

## QA-03 Firepeak

### Q03-01 Heart of Firepeak walkthrough (section 0)
- **Realm / interface:** Island map > Firepeak > Heart
- **Prerequisites:** Firepeak published; Explorer child
- **Owner actions:** Walk the Heart: map labels and clicks, 3D area puzzle panels (no replayed opening press), Hint names the next activity; take the #198 decisions
- **Expected result:** Places do not overlap; clicks work; hints correct
- **Trello tickets:** #337, #338, #339, #200 (+#256)
- **Evidence required:** Notes
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified (tests); missing VALVE_SEQUENCE re-render test is a proposed dev ticket

## QA-04 Storykeeper's Castle

### Q04-01 Castle sitting (three bands)
- **Realm / interface:** Welcome Harbor > Visit Storykeeper Castle
- **Prerequisites:** Castle published; Sprout, Pathfinder, Explorer children
- **Owner actions:** Enter directly for every band; fullscreen; walk all 9 archways; camera at walls; the Painted Words jump; phone 375x667 portrait and landscape: talk to Pip, check Exit full screen and Ways back
- **Expected result:** Direct 3D entry for every band; no panel covers adult exits; renaming CSS unchanged visually
- **Trello tickets:** #373, #146, #162, #263, #249, LAI-NAV-02d, SC-R11-04
- **Evidence required:** Notes per band
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified (#566 CI + tests); Owner QA NOT passed

## QA-05 Shared Game Engine and Movement

### Q05-01 Input parity (touch and gamepad)
- **Realm / interface:** Crocodile Creek
- **Prerequisites:** Own QA checkout, Explorer child
- **Owner actions:** On touch: stick, jump, sprint; on desktop gamepad: stick, A, L3
- **Expected result:** Same results as the owner's CC pass; jump on press, no double jump, forgiving coyote/buffer, sprint momentum carries
- **Trello tickets:** #109, #135
- **Evidence required:** D/T PASS/FAIL
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified

### Q05-02 Camera
- **Realm / interface:** Crocodile Creek, Castle, Cove (View button)
- **Prerequisites:** Castle, Cove
- **Owner actions:** Press V/tap View; reload; walk into wall and corner; reduced motion
- **Expected result:** View toggles and persists; camera never shows through walls (add: no clip in the castle, no raycast interaction regressions); avatar never drifts when blocked
- **Trello tickets:** #217, #139, #127
- **Evidence required:** D/T PASS/FAIL
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified

### Q05-03 Collision
- **Realm / interface:** Castle and Cove
- **Prerequisites:** Castle archways, Cove ruins gate
- **Owner actions:** Walk all 9 castle archways; push into ruins jambs; walk under a raised part; try hopping a raised Solid fence
- **Expected result:** Archways passable; jambs block; fence cannot be stood on
- **Trello tickets:** #253, #245
- **Evidence required:** D/T PASS/FAIL
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified

### Q05-04 Surfaces and forces + gameplay components
- **Realm / interface:** North Pole and Firepeak
- **Prerequisites:** North Pole, Firepeak
- **Owner actions:** Run on ice and release; stand in wind/current and walk out; ladders, mud/sand, weather
- **Expected result:** Ice stops within ~1 m; wind/currents can be walked out of; components work
- **Trello tickets:** #216, #218
- **Evidence required:** D/T PASS/FAIL
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified

### Q05-05 Presentation
- **Realm / interface:** Firepeak and North Pole
- **Prerequisites:** Firepeak, Heart, North Pole
- **Owner actions:** Crumble platform; hazard telegraph; fh-stone-vanish engine stone; LOW render quality; reduced motion
- **Expected result:** Crumble blinks then falls; telegraph ring; snow follows; LOW shows no weather; steady warnings; stone carries the child
- **Trello tickets:** #232, #238
- **Evidence required:** D/T PASS/FAIL
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified

### Q05-06 Full screen on phone
- **Realm / interface:** Cove and Castle on a phone
- **Prerequisites:** Cove with Pip; Castle; 375x667 and 667x375; tablet
- **Owner actions:** Enter full screen; talk to Pip
- **Expected result:** No dialogue covers Exit full screen or Ways back
- **Trello tickets:** #249, #263
- **Evidence required:** Notes
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Retest required (#565 changed the layer)

## QA-06 Scoring and Progression

### Q06-01 Navigation progression and unlock integrity
- **Realm / interface:** Island map unlocks
- **Prerequisites:** Child with partial progress
- **Owner actions:** Complete a gate; verify unlock and reward integrity
- **Expected result:** Unlocks/rewards consistent
- **Trello tickets:** #377
- **Evidence required:** Notes
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified (ancestry)

### Q06-02 Scoring HUD and parent dashboard (after economy decision)
- **Realm / interface:** Any realm; parent dashboard
- **Prerequisites:** #201 approved
- **Owner actions:** Earn points; view HUD, results, parent dashboard
- **Expected result:** As decided
- **Trello tickets:** #211 (+#201 family)
- **Evidence required:** Notes
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Blocked: owner decision

## QA-07 North Pole

### Q07-01 The Missing Christmas Star
- **Realm / interface:** Island map > North Pole
- **Prerequisites:** North Pole published
- **Owner actions:** Play the adventure end to end
- **Expected result:** Completes with the star restored
- **Trello tickets:** #60
- **Evidence required:** Notes
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified

## QA-08 Asset Library and Environment Engine

### Q08-01 Environment fixture walkthrough (Admin + scene)
- **Realm / interface:** Django Admin > Assets; the #279 pilot scene
- **Prerequisites:** seed_environment_fixture; DEC-ART/DEC-ENV decisions
- **Owner actions:** Staff walkthrough of image assets/materials; sprites/decals; terrain/sky if approved
- **Expected result:** Assets render as authored
- **Trello tickets:** #274, #277, #276, #278
- **Evidence required:** Notes
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified (tests)

### Q08-02 Dependency registry
- **Realm / interface:** Django Admin > dependencies
- **Prerequisites:** Local QA build
- **Owner actions:** Checks 1-9 of #246; bundled TS references visible (#247)
- **Expected result:** All checks pass
- **Trello tickets:** #246, #247
- **Evidence required:** Notes
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified

### Q08-03 Treasure Cove assets walk
- **Realm / interface:** Treasure Cove
- **Prerequisites:** Cove published
- **Owner actions:** Look at tropical scenery/props, collision profiles, campfire, feather (not a key)
- **Expected result:** As specified
- **Trello tickets:** #137, #138, #141, #142
- **Evidence required:** Notes
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified

## QA-09 Asset Processing and Sound Manager

### Q09-01 Processing Admin (local)
- **Realm / interface:** Admin > Jobs > Processing jobs
- **Prerequisites:** scripts/processing/local-demo.sh; LAI_ASSET_ASYNC_VALIDATION=on, LAI_JOBS_BACKEND=inline
- **Owner actions:** Upload a good and a bad GLB; read-only job rows; NPC animation inspection; audio validation
- **Expected result:** Jobs, results and gates as specified
- **Trello tickets:** #45, #46, #49, #51, #52 (+ read-only rows of #47)
- **Evidence required:** Screenshots
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified (2,339 + 264 tests)

### Q09-02 Capture and artifacts
- **Realm / interface:** GLB thumbnails; derived artifact review
- **Prerequisites:** Admin + 3 browsers
- **Owner actions:** Check thumbnails in three browsers; review and promotion (local)
- **Expected result:** Thumbnails correct
- **Trello tickets:** #175, #176 (local), then #143
- **Evidence required:** Notes
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Partially verified

### Q09-03 Sound Manager by ear
- **Realm / interface:** Sound Manager
- **Prerequisites:** Audio content or waiver
- **Owner actions:** Listen to the audible checks
- **Expected result:** As specified
- **Trello tickets:** #5
- **Evidence required:** Notes
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Blocked: missing audio content

## QA-10 AI Question Studio

### Q10-01 Live Bedrock/browser acceptance
- **Realm / interface:** Question Studio
- **Prerequisites:** Dev deploy (#26/#54)
- **Owner actions:** Owner Bedrock + browser acceptance
- **Expected result:** Accepted or Blocked
- **Trello tickets:** #42
- **Evidence required:** Notes
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Blocked: owner decision/deploy

## QA-11 Engineering and Design Acceptance

### Q11-01 Decision sitting (documents)
- **Realm / interface:** docs/status/2026-12-20-owner-qa-reconciliation.md section 5
- **Prerequisites:** Read the decision list
- **Owner actions:** Decide #286, #215, #261, #27, #251
- **Expected result:** Recorded decisions
- **Trello tickets:** #286, #215, #261, #27, #251
- **Evidence required:** Decision log
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Owner decisions

## QA-12 Infrastructure and Migration

### Q12-01 DEV deploy acceptance and infra decisions
- **Realm / interface:** AWS DEV (needs authorization)
- **Prerequisites:** Deploy authorization; LAI-LAMBDA-011 (#54)
- **Owner actions:** Authorize/skip: #48, #173, #174, #176 live; DEC-INFRA #84 #86 #87 #88; Amplify import #91; co-op polling #93; C9 password rotation
- **Expected result:** Decisions recorded; live checks only after authorization
- **Trello tickets:** #48, #173, #174, #176, #84, #86, #87, #88, #91, #93
- **Evidence required:** Decision log
- **Status:** Not run (Pass / Fail / Blocked)
- **Partially verified:** Owner decisions; deploy not authorized
