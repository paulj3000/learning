# LAI 18: Owner QA checklist (2026-12-05)

- **Audit baseline:** `origin/main` `215696473fc8471da7e0f5a7791899594bceb3ba` (merge of #261), fetched 2026-12-05T23:08:46Z. CI ("CI"
  workflow: typecheck, lint, format, unit, build, end-to-end, Django on PostgreSQL) green on it.
- **Auditor:** LAI 18, branch `feature/lai-18-project-audit`. Read-only on git and GitHub; Trello
  updates only on Development Complete cards, as authorized in the LAI 18 assignment.
- **Status:** audit report. Nothing here is owner acceptance. No PR was merged or closed, no
  GitHub issue changed, no AWS call made, no application source changed.

These are the 78 cards LAI 18 moved to 👀 Owner QA. Each has its implementation on `main`
`21569647`; what remains is the owner's check. Run them on a local `main` checkout (setup:
`docs/status/2026-12-01-owner-qa-main-setup.md`). Record the result on the card; the owner moves
it to Complete or to Rework Required with a defect card. LAI 18 does not record acceptance.

## Priority order

1. **Release-critical, child-facing:** Crocodile Creek and the Treasure Rush 2.0 slice (#295,
   #292, #361, #286, #284), Treasure Rush on the engine (#221, #222, #229), the avatar and camera
   fixes (#139, #109, #127).
2. **Decisions that unblock many cards at once:** the scoring economy decision (ADR-011 vs
   GE-100, #201 and its ten children); Engine 1.0 acceptance
   (`docs/engineering/game-engine/engine-1.0-acceptance.md`, still Proposed), which covers most
   GE cards; Lambda processing acceptance (#44 to #52, #143, #173 to #176) together with the dev
   deployment decision (#26, Blocked).
3. **Other realms:** Welcome Harbor (#264), Dragon's Sanctuary (#266), Storykeeper Castle
   movement (#146, #160, #162).
4. **Admin, staff and infrastructure reviews:** Asset Library (#246, #247, #138), scoring Admin
   (#205), infrastructure reports (#84, #86 to #88), Amplify exit (#90, #91, #93), LAI-ENG-003
   ratification (#251).

Some checks need things not yet available: live AWS checks need the dev environment (#26), and
the Treasure Rush listening checks are limited because 16 audio assets are missing (#252,
Blocked).

## Treasure Rush and Treasure Rush 2.0

### [#111](https://trello.com/c/6Ax6XouK/111-lai-jmp-03-treasure-cove-pirates-leap-vertical-slice) LAI-JMP-03 (P0)

- **Steps:** docs/P1_PLATFORMING_QA.md + docs/PIRATES_LEAP.md: accept Pip's quest, play all 6 sections on desktop and a tablet, use each walking alternative once, answer the riddle drum and confirm the plank bridge appears immediately (TR-21), open the treasure, exit the cove without any arithmetic gate, replay and confirm no duplicate rewards.
- [ ] Passed  - [ ] Defects found (link defect card)

### [#221](https://trello.com/c/3M8AAV14) GE-070 (P0)

- **Steps:** Run the 15-step checklist in docs/qa/TREASURE_RUSH_ENGINE_MIGRATION_QA.md (plus docs/TREASURE_RUSH_PLAYTEST_CHECKLIST.md) on DEV or local stack: enter Treasure Cove, collect pickups, open chests, talk to Pip, complete quest, check no drift/wall penetration, exit and re-enter (progress persists).
- **Owner decisions:** Owner QA of Treasure Rush on engine
- **Dependencies:** core/gameengine migration-ready SHA (met); PR #36 (merged)
- [ ] Passed  - [ ] Defects found (link defect card)

### [#222](https://trello.com/c/MgQhAE0M) GE-071 (P0)

- **Steps:** docs/qa/TREASURE_RUSH_ENGINE_MIGRATION_QA.md items 1-18: walk the stone stairs to the treasure ledge without jumping, ride lift/ferry (hear activated/moving/stopped sounds), fall into a pool and respawn at the latest checkpoint, check barrel models/colours, on a phone confirm hint bubble does not cover the Jump button.
- **Owner decisions:** Owner QA
- **Dependencies:** GE-070; GE-066; GE-068; GE-069
- [ ] Passed  - [ ] Defects found (link defect card)

### [#229](https://trello.com/c/u1lAWeAg) TR-21 (P0)

- **Steps:** Owner: run docs/TREASURE_RUSH_PLAYTEST_CHECKLIST.md 'Release playthrough' (22 items) on DEV; or decide the prep card is closable as A and track the playthrough on GE-070/Treasure Rush release card.
- **Owner decisions:** Owner playthrough; Feather licence (CC-BY-4.0); Retire legacy quest treasure-rush-cove; Two-Pip-quest clue rule (settled in code by TR-D9, owner can override)
- [ ] Passed  - [ ] Defects found (link defect card)

### [#286](https://trello.com/c/vRLNbrk9/286-tr2-00-p0-treasure-rush-20-design-contract-and-github-reconciliation) TR2-00 (P0)

- **Steps:** Owner: review TREASURE_RUSH_2_IMPLEMENTATION_PLAN.md s6 and rule on O-7, O-11, O-12 and swings/vines; record decisions in the plan (or on #133) so the card can be marked Complete.
- **Owner decisions:** O-7 (scripted camera moves), O-11 (principles as cross-realm guidance), O-12 (platform budget), swings/vines
- **Dependencies:** none for docs
- [ ] Passed  - [ ] Defects found (link defect card)

### [#292](https://trello.com/c/a42bvBdY/292-lai-core-t292-tr2-06-p0-treasure-rush-20-gameplay-based-assessment-collectibles-and-accessibility) LAI-CORE-T292 / TR2-06 (P0)

- **Steps:** Owner: (1) accept or amend ADR-076 and ADR-077; (2) decide D-1/D-3/D-4 and 'courses completed'; (3) in the TR2-09 Creek playthrough, check doubloon 'found N of M' appears, a wrong landing order costs nothing, and replay records no new progress in the parent dashboard.
- **Owner decisions:** 'courses completed' on dashboard; per-adventure parent line; D-1, D-3, D-4; CD-6; ADR-076/077 acceptance; #187 parent control
- **Dependencies:** LAI 01 Creek content, LAI 04 #183/#201 (merged), LAI 08 #119 FORBIDDEN_FRAGMENTS
- [ ] Passed  - [ ] Defects found (link defect card)

### [#295](https://trello.com/c/qavcPzwT/295-lai-core-t295-tr2-09-p0-treasure-rush-20-integration-regression-and-owner-acceptance) LAI-CORE-T295 / TR2-09 (P0)

- **Steps:** Owner, on a fresh local DB from main (setup, seed, publish Creek): work through docs/TREASURE_RUSH_2_PLAYTEST_CHECKLIST.md owner column on desktop 1280x720, a touch tablet, and a gamepad, including audio on/off and reduced motion; record pass/fail per row and any defects as GitHub issues.
- **Owner decisions:** Cove v11 portal; TR2-07 shared asset publication; owner playtest
- **Dependencies:** All TR2 waves
- [ ] Passed  - [ ] Defects found (link defect card)

### [#361](https://trello.com/c/l04lMfBT/361-tr2-02-p0-gh-197-creek-doubloon-count-covered-the-camera-view-button-at-1280-px) TR2-02 / GH-197 (P0)

- **Steps:** On main, desktop browser at exactly 1280x720: enter Crocodile Creek, confirm 'Doubloons: N of 20' sits beside the Backpack and does not overlap the camera View button; click View repeatedly and confirm it always toggles; tick row I1 in TREASURE_RUSH_2_PLAYTEST_CHECKLIST.md.
- **Owner decisions:** none
- **Dependencies:** none
- [ ] Passed  - [ ] Defects found (link defect card)

### [#137](https://trello.com/c/WkboJVve/137-lai-core-t137-treasure-rush-environment-assets-tropical-scenery-and-pirate-props) LAI-CORE-T137 (P1)

- **Steps:** Owner: seed/import per docs/GAMEPLAY_ENVIRONMENT_QA.md, open Treasure Cove on desktop and tablet; confirm palms (43), barrels/logs (37) and vegetation (138) render, block/jump/walk-through as designed (barrels jumpable, palm trunks block, vegetation never blocks), fallbacks look acceptable; record TR-PALM-08, TR-ENV-09, TR-NAT-14.
- **Owner decisions:** CC0 confirmed by owner 2026-11-14 for all packs.
- **Dependencies:** AM-16 shared storage (Blocked); LAI-ENV-10 tablet measurement
- [ ] Passed  - [ ] Defects found (link defect card)

### [#141](https://trello.com/c/n98jjoMe/141-lai-core-t141-p1-campfire-model-integration-kenney-survival-kit) LAI-CORE-T141 (P1)

- **Steps:** Owner: run the import per docs/MOVEMENT_CAMPFIRE_FEATHER_QA.md section 3, reseed, then section 6 'Campfire': campfire model at Pip's camp, flame flicker (static under reduced motion), solid not jumpable, primitive fallback when unpublished.
- **Owner decisions:** none open
- [ ] Passed  - [ ] Defects found (link defect card)

### [#142](https://trello.com/c/Yc6tlxqO/142-lai-core-t142-p1-feather-model-incorrectly-renders-as-a-key) LAI-CORE-T142 (P1)

- **Steps:** Owner: play Pirate's Leap / Treasure Cove; confirm Parrot Feather renders as a feather primitive and Sparkly Shell as a shell (not keys), the beach key still a key, collection/reward unchanged (docs/MOVEMENT_CAMPFIRE_FEATHER_QA.md section 6 'Feather').
- **Owner decisions:** 2026-11-25 owner decision (Trello comment by LAI 01): keep compliant stand-in; CC-BY dudecon model stays unpublished.
- **Dependencies:** ADR-028 attribution surface (for CC-BY feather)
- [ ] Passed  - [ ] Defects found (link defect card)

### [#284](https://trello.com/c/UhfEX894/284-lai-core-t284-p2-treasure-rush-jump-onto-crocodile-creeks-stepping-stones-with-a-gentle-water-recovery) LAI-CORE-T284 / GH-128 (P2 card; owner priority 1 (20…)

- **Steps:** On main local stack (fresh DB, seed and publish Crocodile Creek): (1) Sprout band: land on stones A-C in order; each lights, last sends answer, no quiz panel. (2) Standard: A-E. (3) Wrong order clears with kind line, no loss; hint appears once due. (4) Fall into water: returns to checkpoint, lit stones kept. (5) Use the reed-walk posts with action button, no jumping: same result. (6) Decoys do nothing. Record pass/fail on TR2-02 checklist and close #128.
- **Owner decisions:** O-9 approved consolidation into #136 but #128 is still OPEN; owner to close/archive
- **Dependencies:** PR #144 ER-01, PR #147 Creek increment 1 (merged)
- [ ] Passed  - [ ] Defects found (link defect card)

## Movement, camera and jumping (shared engine)

### [#109](https://trello.com/c/0PNa2O8g/109-lai-jmp-01-shared-3d-jump-controller-physics-standard-adventure-movement) LAI-JMP-01 (P0)

- **Steps:** Follow docs/PLAYER_MOVEMENT_AND_JUMPING.md owner checklist on main: in Treasure Cove and Pirate Builder Bay press Space to jump over barrels/crates; confirm no double jump, steering in air, no fall-through; repeat on a touch tablet with the on-screen Jump button and with a gamepad face button; confirm walking-only areas (Storykeeper Castle Sprouts) unchanged.
- [ ] Passed  - [ ] Defects found (link defect card)

### [#110](https://trello.com/c/ovCNSi03/110-lai-jmp-02-platforms-checkpoints-safe-respawn) LAI-JMP-02 (P0)

- **Steps:** Use docs/P1_PLATFORMING_QA.md on main: in Treasure Cove Pirate's Leap, deliberately fall into water at each section; confirm return to latest checkpoint with toast, no lives/game over, collected rewards and quest progress retained; finish the course.
- [ ] Passed  - [ ] Defects found (link defect card)

### [#139](https://trello.com/c/HRdBoIGx/139-lai-core-t139-p0-third-person-avatar-drifts-away-from-the-camera-when-blocked) LAI-CORE-T139 (P0)

- **Steps:** docs/MOVEMENT_CAMPFIRE_FEATHER_QA.md section 6: with a published Mixamo avatar, third-person view, face the camera and walk backwards into a wall; avatar and camera must stop together and the avatar idle (no walk/idle flicker); repeat forward/sideways/sprint into walls.
- [ ] Passed  - [ ] Defects found (link defect card)

### [#127](https://trello.com/c/4dIJJdDW/127-lai-jmp-01a-third-person-player-avatar-follow-camera-jump-animations-follow-up-to-lai-jmp-01) LAI-JMP-01a (P1)

- **Steps:** docs/PLAYER_AVATAR_AND_CAMERA.md checklist: press V to switch to third-person in Storykeeper Castle; walk into walls/corners and confirm the camera never shows through walls; jump and watch idle/walk/jump/land transitions; interact with an NPC in both views.
- [ ] Passed  - [ ] Defects found (link defect card)

### [#135](https://trello.com/c/CLvik3L0/135-lai-core-t135-shared-player-running-sprinting) LAI-CORE-T135 (P1)

- **Steps:** docs/PLAYER_RUNNING_AND_SPRINTING.md: hold/tap Shift in Treasure Cove, Castle and Pirate Builder Bay; confirm smooth speed change, longer running jumps, gates still block at sprint; on touch drag the joystick far for run; gamepad stick tilt and L3; check both camera modes and reduced motion.
- [ ] Passed  - [ ] Defects found (link defect card)

### [#216](https://trello.com/c/xkAWBWWt) GE-020..GE-028 (P1)

- **Steps:** In a browser on DEV/local, Treasure Cove: walk, run, jump (coyote/jump buffer), step up stairs, bump head under overhangs, fall and recover; check no wall penetration or avatar drift. Firepeak/North Pole: ice slide stops within ~1 m; wind/current can always be walked out of.
- **Owner decisions:** Engine 1.0 acceptance
- **Dependencies:** GE-005
- [ ] Passed  - [ ] Defects found (link defect card)

### [#217](https://trello.com/c/euOhHwqG) GE-030..GE-035 (P1)

- **Steps:** Browser: toggle View (third/first person), confirm preference remembered across reload, camera never clips into walls/tall walls, reduced-motion setting reduces camera motion, avatar does not drift from collider while walking/jumping.
- **Owner decisions:** Engine 1.0 acceptance
- **Dependencies:** GE-005
- [ ] Passed  - [ ] Defects found (link defect card)

### [#245](https://trello.com/c/3NHGO8VH) GE-L16 (P2)

- **Steps:** Owner: authorize and run manage.py collision_clearance_audit on DEV (read-only); in Treasure Cove and Storykeeper Castle walk under raised parts and confirm you cannot hop onto a raised Solid fence.
- **Owner decisions:** Authorize DEV collision_clearance_audit; Owner acceptance
- **Dependencies:** Asset Library #244 (merged)
- [ ] Passed  - [ ] Defects found (link defect card)

### [#253](https://trello.com/c/f81TLw3C) GE-L17 (P2)

- **Steps:** Storykeeper Castle: walk through all 9 archways; Treasure Cove: confirm ruins archway centre is passable but jambs block; Firepeak arch still passable.
- **Owner decisions:** Owner acceptance
- **Dependencies:** GE-L16
- [ ] Passed  - [ ] Defects found (link defect card)

## Game Engine Core and location bridge

### [#264](https://trello.com/c/66qzX8EF/264-lai-2201-welcome-harbor-3d-hub-parity-the-12-phaser-harbor-interactions-and-its-two-phaser-only-discoveries) LAI-2201 (P0)

- **Steps:** On main, open the 3D Welcome Harbor: find all 12 interactions (bridge adventure, crossing, 6 location links, Chatty, sign, palm, keepers door, tide pool); claim the tide pool and keepers door discoveries; complete the bridge repair and confirm the deck becomes walkable.
- [ ] Passed  - [ ] Defects found (link defect card)

### [#215](https://trello.com/c/mZnH7YkO) GE-002..GE-007 (P1)

- **Steps:** Owner: record O1 (LAI-2003) and O2 (reserve ADR number for the engine-core decision in docs/DECISIONS.md registry); review engine-1.0-acceptance.md and record acceptance of the foundation contracts.
- **Owner decisions:** O1 LAI-2003 approval or waiver; O2 reserve engine-core ADR number; Engine 1.0 acceptance
- **Dependencies:** LAI-2003 APPROVAL
- [ ] Passed  - [ ] Defects found (link defect card)

### [#218](https://trello.com/c/JLK2InCb) GE-040..GE-046 (P1)

- **Steps:** Covered by Pirate's Leap / Firepeak playthroughs: moving/falling/bounce platforms carry the child, telegraphed hazards warn >=1.5 s and recover to checkpoint with no loss, jump route and walking route both complete the challenge.
- **Owner decisions:** Engine 1.0 acceptance
- **Dependencies:** GE-004; GE-005
- [ ] Passed  - [ ] Defects found (link defect card)

### [#219](https://trello.com/c/bRZ66EWD) GE-050..GE-056 (P1)

- **Steps:** Owner: review SDK contracts in docs/engineering/game-engine and accept as part of Engine 1.0; optional sanity: run npm run engine:validate on main.
- **Owner decisions:** Engine 1.0 acceptance
- **Dependencies:** GE-003; GE-004
- [ ] Passed  - [ ] Defects found (link defect card)

### [#220](https://trello.com/c/YsrUdWFC) GE-060..GE-063 (P1)

- **Steps:** Owner/LAI 05: npm run build and confirm no GameEnginePlayground chunk; in dev, open /dev/game-engine and toggle overlays/collision view.
- **Owner decisions:** Engine 1.0 acceptance
- **Dependencies:** GE-003
- [ ] Passed  - [ ] Defects found (link defect card)

### [#226](https://trello.com/c/4vKfRLjv) GE-075 (P1)

- **Steps:** Owner: confirm in Trello/decisions.md that the per-location runtime swap is GE-076 scope, then accept GE-075 definition stage. No gameplay QA (no runtime change).
- **Owner decisions:** Confirm runtime swap belongs to GE-076 not GE-075; Owner acceptance
- **Dependencies:** GE-070; GE-076 (runtime swap)
- [ ] Passed  - [ ] Defects found (link defect card)

### [#230](https://trello.com/c/xjfcyUma) GE-065 (P1)

- **Steps:** Covered by Treasure Cove / Firepeak / North Pole playthroughs (engine volumes affect movement, hazards recover child).
- **Owner decisions:** Engine 1.0 acceptance
- **Dependencies:** GE-070 step 3 (met)
- [ ] Passed  - [ ] Defects found (link defect card)

### [#232](https://trello.com/c/PiCJcRUZ) GE-066 (P1)

- **Steps:** Firepeak: crumble platform blinks then falls; telegraphed rock shows warning ring before impact; North Pole snow visible; enable reduced motion and confirm steady (non-blinking) warnings.
- **Owner decisions:** Engine 1.0 acceptance
- **Dependencies:** GE-065; GE-070
- [ ] Passed  - [ ] Defects found (link defect card)

### [#234](https://trello.com/c/jUueOR1J) GE-067 (P1)

- **Steps:** Owner acceptance review; optional: with scoring enabled locally, talk to an NPC in the castle and confirm one claim/notification, none on failed talk.
- **Owner decisions:** Engine 1.0 acceptance
- [ ] Passed  - [ ] Defects found (link defect card)

### [#236](https://trello.com/c/xxgebW54) GE-068 (P1)

- **Steps:** Django Admin: change a Pirate's Leap platform speed in scene.platformTuning, publish, confirm in game; barrels render with model and colour; falling into water never respawns on a moving platform.
- **Owner decisions:** Engine 1.0 acceptance
- **Dependencies:** GE-066
- [ ] Passed  - [ ] Defects found (link defect card)

### [#237](https://trello.com/c/C9uAhneQ) GE-069 (P1)

- **Steps:** Pirate's Leap with sound on: step on gold plate, hear lift activate/move/stop; ride ferry and hear its cues.
- **Owner decisions:** Engine 1.0 acceptance
- **Dependencies:** GE-068
- [ ] Passed  - [ ] Defects found (link defect card)

### [#243](https://trello.com/c/VD4zv7WN) GE-090-D7 (P1)

- **Steps:** Owner: confirm camera View button stays on Treasure Rush HUD. LAI 05 (authorized): run npm run test:acceptance on current main (desktop+@tablet, PG18 local stack) and confirm the 19 historical tests pass.
- **Owner decisions:** Keep camera button on Treasure Rush HUD?; Is D7 required for Engine 1.0?; Assign owner (LAI 05 recommended)
- **Dependencies:** GE-090
- [ ] Passed  - [ ] Defects found (link defect card)

### [#266](https://trello.com/c/6d5Cb9xM/266-lai-2205-dragons-sanctuary-3d-gaps-egg-interaction-exit-unlock-guard) LAI-2205 (P1)

- **Steps:** With a child who has not completed Dragon of Ember Mountain, open /island/<child>/explore/dragons-sanctuary directly: expect calm locked message. After unlock, enter, tap the egg beside Ember, and leave via the south-wall harbor exit.
- **Owner decisions:** Resolved 2026-11-29: keep sanctuary locked (recorded in card and #125)
- [ ] Passed  - [ ] Defects found (link defect card)

### [#238](https://trello.com/c/VoJ79N8E) GE-L14 (P2)

- **Steps:** North Pole: walk across the Area and confirm snow follows the child; set device quality LOW and confirm no weather/particles; Firepeak Heart: stand on and ride fh-stone-vanish engine stone.
- **Owner decisions:** Engine 1.0 acceptance
- **Dependencies:** GE-066; GE-068
- [ ] Passed  - [ ] Defects found (link defect card)

### [#249](https://trello.com/c/IsLxipfg) GE-090-D8 (P2)

- **Steps:** On a phone (or devtools 375x667 and 667x375): open Treasure Cove, enter full screen, open Pip's panel; confirm 'Exit full screen' and 'Go back to the harbor' are visible and tappable in portrait and landscape.
- **Owner decisions:** Accept or ticket the 320 px cosmetic overflow
- **Dependencies:** GE-090-D7
- [ ] Passed  - [ ] Defects found (link defect card)

### [#27](https://trello.com/c/yo1v8rL0/27-lai-2001-2305-threejs-conversion-audit) LAI-2001-2305 audit (1)

- **Steps:** Owner reads docs/engineering/game-engine/phaser-retirement-audit.md sections 0 and 0.1 and engine-initiative-requirements.md on main; accept or request changes; decide whether to fold card into #18.
- **Owner decisions:** Review the audit; merge card into #18 per LAI 05 recommendation
- **Dependencies:** #18 Three.js subproject; LAI-2303, LAI-2304
- [ ] Passed  - [ ] Defects found (link defect card)

## Storykeeper Castle

### [#146](https://trello.com/c/gqhAK3zt/146-sc-jmp-03-the-painted-words-educational-jumping) SC-JMP-03 (P0)

- **Steps:** docs/regions/storykeeper_castle_acceptance.md §4.6 rows P-8 and P-10: as a Pathfinder, play The Painted Words by standing on painted pads (0.7 s) and again using only the HUD card; confirm same grading, no penalty for missed jumps, replay gives set B.
- [ ] Passed  - [ ] Defects found (link defect card)

### [#160](https://trello.com/c/KNWgTpDq/160-sc-jmp-18-accessibility-and-age-band-movement-difficulty) SC-JMP-18 (P1)

- **Steps:** Answer SC-R11-F memo; then §4.6 step 6/Q-12: play castle as Sprouts (no jump steps, no reticle, flat markers) and as Explorer (low pads optional); confirm no learning step, door or exit requires a jump.
- **Owner decisions:** SC-R11-F Sprouts playtest option A/B/C
- **Dependencies:** LAI-2303 Sprouts gate; SC-R11-F memo
- [ ] Passed  - [ ] Defects found (link defect card)

### [#162](https://trello.com/c/CXw97vR3/162-sc-jmp-20-storybook-movement-integration-and-acceptance) SC-JMP-20 (P1)

- **Steps:** Acceptance guide §4.4 rows Q-2, Q-5, Q-11, Q-12, Q-14: walk every castle room with keyboard, touch and gamepad; check collisions, room transitions, indoor camera, save/replay after reload.
- [ ] Passed  - [ ] Defects found (link defect card)

## Scoring and progression (owner decision first)

### [#201](https://trello.com/c/ZOB6w4DK/201-ge-100-game-engine-core-unified-points-scoring-and-progression) GE-100 (P0 (orchestrator priority 1))

- **Steps:** Owner: (1) decide the scoring economy ADR (reserve number on main; supersede ADR-011 part A or not). (2) If yes, approve a non-fixture policy in Django Admin and decide legacy treasure-rush-cove quest. (3) Decide production backfill. Until then accept as 'built but off'.
- **Owner decisions:** Owner: scoring economy ADR (number not reserved; would supersede ADR-011 part A, which is Accepted and forbids XP/coins/levels); approve a non-fixture policy; legacy treasure-rush-cove quest; authoritative jumps (TRUST_BOUNDARY.md s7); any production backfill
- **Dependencies:** GE-004 engine event contract, GE-070 claim sink (both merged)
- [ ] Passed  - [ ] Defects found (link defect card)

### [#204](https://trello.com/c/daXbyyeL/204-ge-101-scoring-audit-and-shared-contracts) GE-101 (P0 (orchestrator priority 1))

- **Steps:** Owner review of docs/scoring/SCORING_AUDIT.md and SCORING_CONTRACTS.md and lai/apps/scoring/contracts.py. Scoring is merged with the economy turned off. Owner: (1) decide the ADR-011 part A conflict (XP, coins and levels are forbidden while the scoring app is on main) and reserve or number the economy ADR; (2) accept or reject GE-100's scoring contracts as the frozen realm-adapter contract. No gameplay test is needed for this card.
- **Owner decisions:** none for this card (GE-100-level economy decisions do not affect the audit/contract deliverable)
- **Dependencies:** none
- [ ] Passed  - [ ] Defects found (link defect card)

### [#205](https://trello.com/c/ON3cW95P/205-ge-102-scoring-versioned-policies-and-django-admin) GE-102 (P0 (orchestrator priority 1))

- **Steps:** Owner (or delegate) on a local dev stack: open Django Admin > Scoring policies; confirm a DRAFT can be edited, cloned, activated (previous version retires), and that ACTIVE/RETIRED policies and their rules are read-only; confirm the economy-approval stamp is superuser-only and the dev fixture policy cannot be approved. Then record the economy decision.
- **Owner decisions:** Owner: scoring economy ADR (number not reserved; would supersede ADR-011 part A, which is Accepted and forbids XP/coins/levels); approve a non-fixture policy; legacy treasure-rush-cove quest; authoritative jumps (TRUST_BOUNDARY.md s7); any production backfill
- **Dependencies:** GE-101
- [ ] Passed  - [ ] Defects found (link defect card)

### [#206](https://trello.com/c/YMdpSaz0/206-ge-103-scoring-append-only-award-ledger) GE-103 (P0 (orchestrator priority 1))

- **Steps:** Owner acknowledgement of the append-only award ledger (lai/apps/scoring, append-only and concurrency tests pass in CI). Scoring is merged with the economy turned off. Owner: (1) decide the ADR-011 part A conflict (XP, coins and levels are forbidden while the scoring app is on main) and reserve or number the economy ADR; (2) accept or reject GE-100's scoring contracts as the frozen realm-adapter contract. No gameplay test is needed for this card.
- **Owner decisions:** none for this card
- **Dependencies:** GE-101, GE-102
- [ ] Passed  - [ ] Defects found (link defect card)

### [#207](https://trello.com/c/dCpdlX7b/207-ge-104-scoring-server-validation-trust-boundary-and-scoring-api) GE-104 (P0 (orchestrator priority 1))

- **Steps:** Owner acknowledgement of the server-side validation and read-only scoring API (401, cross-family 404 and replay tests pass in CI; tenant fix ba4acdf0 on main). Scoring is merged with the economy turned off. Owner: (1) decide the ADR-011 part A conflict (XP, coins and levels are forbidden while the scoring app is on main) and reserve or number the economy ADR; (2) accept or reject GE-100's scoring contracts as the frozen realm-adapter contract. No gameplay test is needed for this card.
- **Owner decisions:** authoritative jumps remain DEFERRED (TRUST_BOUNDARY.md s7) - owner option, not a card gate
- **Dependencies:** GE-103; GE-004 engine contract (merged)
- [ ] Passed  - [ ] Defects found (link defect card)

### [#208](https://trello.com/c/Kw9AAouP/208-ge-105-scoring-xp-levels-learning-points-and-subject-mastery) GE-105 (P0 (orchestrator priority 1))

- **Steps:** Owner decision only: approve or reject XP/level/Learning Points values and thresholds via the economy ADR (docs/scoring/ADR_DRAFT_SCORING_ECONOMY.md). No child-facing surface to QA while LAI_SCORING_ENABLED=false.
- **Owner decisions:** Owner: scoring economy ADR (number not reserved; would supersede ADR-011 part A, which is Accepted and forbids XP/coins/levels); approve a non-fixture policy; legacy treasure-rush-cove quest; authoritative jumps (TRUST_BOUNDARY.md s7); any production backfill
- **Dependencies:** GE-104
- [ ] Passed  - [ ] Defects found (link defect card)

### [#209](https://trello.com/c/HKg6VOaU/209-ge-106-scoring-achievements-trophies-and-adventure-stars) GE-106 (P0 (orchestrator priority 1))

- **Steps:** Owner decision: whether stars/achievements may be shown to children (economy ADR or AP-07 option A on card #76/PR #260). If enabled in dev, verify stars 0-3 per Area persist after adding content.
- **Owner decisions:** Owner: scoring economy ADR (number not reserved; would supersede ADR-011 part A, which is Accepted and forbids XP/coins/levels); approve a non-fixture policy; legacy treasure-rush-cove quest; authoritative jumps (TRUST_BOUNDARY.md s7); any production backfill
- **Dependencies:** GE-104
- [ ] Passed  - [ ] Defects found (link defect card)

### [#210](https://trello.com/c/f8Jv36XK/210-ge-107-scoring-virtual-currency-coins-and-reward-stacking) GE-107 (P0 (orchestrator priority 1))

- **Steps:** Owner decision only: approve or reject coins in the economy ADR. Nothing child-facing while scoring is off.
- **Owner decisions:** Owner: scoring economy ADR (number not reserved; would supersede ADR-011 part A, which is Accepted and forbids XP/coins/levels); approve a non-fixture policy; legacy treasure-rush-cove quest; authoritative jumps (TRUST_BOUNDARY.md s7); any production backfill
- **Dependencies:** GE-104
- [ ] Passed  - [ ] Defects found (link defect card)

### [#211](https://trello.com/c/VknuGxvx/211-ge-108-scoring-react-scoring-hud-results-and-parent-dashboard) GE-108 (P0 (orchestrator priority 1))

- **Steps:** On a local dev stack set LAI_SCORING_ENABLED=true and LAI_SCORING_ALLOW_UNAPPROVED=true, run manage.py scoring_load_dev_policy, play Treasure Cove as a test child: confirm pending vs confirmed award notifications, aria-live announcement with a screen reader, no animation with OS reduced-motion on, parent panel on the child dashboard; then turn flags back off and confirm HUD and parent panel disappear.
- **Owner decisions:** Owner: scoring economy ADR (number not reserved; would supersede ADR-011 part A, which is Accepted and forbids XP/coins/levels); approve a non-fixture policy; legacy treasure-rush-cove quest; authoritative jumps (TRUST_BOUNDARY.md s7); any production backfill
- **Dependencies:** GE-104; GE-004, GE-070 (merged)
- [ ] Passed  - [ ] Defects found (link defect card)

### [#212](https://trello.com/c/yxKpjgWC/212-ge-109-scoring-migrations-backfill-and-realm-compatibility-adapters) GE-109 (P0 (orchestrator priority 1))

- **Steps:** Owner decision only: approve or decline a production backfill per MIGRATION_PLAN.md steps 1-8; decide legacy treasure-rush-cove quest.
- **Owner decisions:** Owner: scoring economy ADR (number not reserved; would supersede ADR-011 part A, which is Accepted and forbids XP/coins/levels); approve a non-fixture policy; legacy treasure-rush-cove quest; authoritative jumps (TRUST_BOUNDARY.md s7); any production backfill
- **Dependencies:** GE-103, GE-104
- [ ] Passed  - [ ] Defects found (link defect card)

### [#213](https://trello.com/c/6LfuAIwf/213-ge-110-scoring-regression-and-acceptance) GE-110 (P0 (orchestrator priority 1))

- **Steps:** Owner: review P0 verification on the card; if economy approved, run the GE-108 browser steps; otherwise accept as unit-level regression complete.
- **Owner decisions:** Owner: scoring economy ADR (number not reserved; would supersede ADR-011 part A, which is Accepted and forbids XP/coins/levels); approve a non-fixture policy; legacy treasure-rush-cove quest; authoritative jumps (TRUST_BOUNDARY.md s7); any production backfill
- **Dependencies:** GE-102..GE-109
- [ ] Passed  - [ ] Defects found (link defect card)

## Asset Library and processing (Admin and live infrastructure)

### [#44](https://trello.com/c/N5lWZeq4/44-lai-lambda-001-shared-processing-library-and-job-contracts) LAI-LAMBDA-001 (P0)

- **Steps:** Owner: review docs/processing/CONTRACTS.md and CANONICAL_PATH.md; optionally run `PYTHONPATH=processing python -m lai_processing processors list` and `pytest tests/processing` locally; record acceptance on the card. Live behaviour is accepted under LAI-LAMBDA-011, not here.
- **Owner decisions:** ADR-061/ADR-064 accepted; A1-A9 recorded; no live deployment authorized.
- **Dependencies:** none
- [ ] Passed  - [ ] Defects found (link defect card)

### [#45](https://trello.com/c/PDHxtgBP/45-lai-lambda-002-glb-validator-and-metadata-extractor) LAI-LAMBDA-002 (P0)

- **Steps:** Owner: in local Django Admin with LAI_ASSET_ASYNC_VALIDATION=on and LAI_JOBS_BACKEND=inline, upload a known-good GLB and a malformed GLB; confirm Background validation shows clip names/counts for the good file and a rejection for the bad one; or run scripts/processing/local-demo.sh. Record acceptance.
- **Owner decisions:** 50 MiB ceiling; Meshopt then KTX2 gated (2026-11-18).
- **Dependencies:** LAI-LAMBDA-001
- [ ] Passed  - [ ] Defects found (link defect card)

### [#46](https://trello.com/c/ckPzB21a/46-lai-lambda-003-local-worker-storage-adapters-and-lambda-runtime-parity) LAI-LAMBDA-003 (P0)

- **Steps:** Owner: run scripts/processing/local-demo.sh (zero AWS calls) to confirm local parity; live parity accepted only via LAI-LAMBDA-011 tier 1 after deployment authorization.
- **Owner decisions:** ADR-064: zip packaging supersedes A4 ECR; bounded retries approved.
- **Dependencies:** LAI-LAMBDA-001
- [ ] Passed  - [ ] Defects found (link defect card)

### [#47](https://trello.com/c/tMJsWpFd/47-lai-lambda-004-django-processingjob-models-and-api-admin-status) LAI-LAMBDA-004 (P0)

- **Steps:** Owner: in local Django Admin open Jobs > Processing jobs after running scripts/processing/local-demo.sh; confirm read-only status, attempts, error codes. Record acceptance.
- **Owner decisions:** ADR-062/064: extend apps.jobs; 90-day retention; Option C derived records.
- **Dependencies:** LAI-LAMBDA-001
- [ ] Passed  - [ ] Defects found (link defect card)

### [#48](https://trello.com/c/cgbkYzMc/48-lai-lambda-005-aws-infrastructure-s3-sqs-and-lambda-workers) LAI-LAMBDA-005 (P0)

- **Steps:** Owner: authorize LAI-LAMBDA-011 dev deployment; then verify per docs/processing/LAI-LAMBDA-011-dev-acceptance.md tier 1 (queues, DLQ alarms, IAM missing-key 404 behaviour). No action possible without deployment approval.
- **Owner decisions:** A1-A9, B4-B7, ADR-064 scoped ListBucket, ADR-071; A9 no live deploy.
- **Dependencies:** LAI-LAMBDA-001; LAI-INFRA
- [ ] Passed  - [ ] Defects found (link defect card)

### [#49](https://trello.com/c/SYUqyvWM/49-lai-lambda-006-s3-upload-queue-dispatch-and-completion-integration) LAI-LAMBDA-006 (P0)

- **Steps:** Owner: run scripts/processing/local-demo.sh; then, under LAI-LAMBDA-011, upload a GLB with the flag on in DEV and confirm DRAFT -> VALIDATED, duplicate result ignored, explicit publish only.
- **Owner decisions:** Option A baseline; presigned PUT requires separate owner decision; flag off by default.
- **Dependencies:** LAI-LAMBDA-002; LAI-LAMBDA-004; LAI-LAMBDA-005
- [ ] Passed  - [ ] Defects found (link defect card)

### [#50](https://trello.com/c/WQAi4PAi/50-lai-lambda-007-django-asset-library-validation-results-and-release-gates) LAI-LAMBDA-007 (P0)

- **Steps:** Owner (local Admin, flag on): open an AssetVersion with a background validation; check Background validation shows status, clip names, materials, mesh/triangle counts; try publishing with a newer pending/failed job and confirm refusal (processing_required); publish after a pass. Record acceptance.
- **Owner decisions:** Latest applicable validation must pass (2026-11-18); flag off by default.
- **Dependencies:** LAI-LAMBDA-002; LAI-LAMBDA-004; LAI-LAMBDA-006
- [ ] Passed  - [ ] Defects found (link defect card)

### [#176](https://trello.com/c/UIrEqtdP/176-lai-lambda-014-shared-derived-artifact-storage-review-and-promotion) LAI-LAMBDA-014 (P0)

- **Steps:** Owner: run asset_artifact_retention --dry-run locally; in Admin review a derived artifact and promote it, confirming a new unpublished AssetVersion and normal publish gate. Live create-only check under LAI-LAMBDA-011 §12.1.
- **Owner decisions:** Option C approved 2026-11-18; D5/D7/D8/O1-O7 open.
- **Dependencies:** LAI-LAMBDA-001..007
- [ ] Passed  - [ ] Defects found (link defect card)

### [#51](https://trello.com/c/r7BVm0fV/51-lai-lambda-008-sound-manager-audio-validation-and-transcoding-worker) LAI-LAMBDA-008 (P1)

- **Steps:** Owner: in local Django Admin Sound Manager, run 'Inspect audio in background' (inline backend) on a WAV, MP3 and Ogg; confirm codec/duration/channels shown and no publish side effect. Record acceptance.
- **Owner decisions:** Phase 1 approved; phase 2 split to 008b (ADR-067).
- **Dependencies:** LAI-LAMBDA-003; LAI-LAMBDA-005; LAI-LAMBDA-006
- [ ] Passed  - [ ] Defects found (link defect card)

### [#52](https://trello.com/c/ga6LzukZ/52-lai-lambda-009-npc-manager-animation-inspection-and-mapping-assistance) LAI-LAMBDA-009 (P1)

- **Steps:** Owner: in local Django Admin NPC Manager, upload an NPC model variant with Mixamo clips; run 'Inspect animations in background'; confirm exact clip names (Armature\|mixamo.com\|Layer0 flagged generic), durations, suggestion-only mapping, animation_map unchanged. Record acceptance.
- **Owner decisions:** Pure-Python inspection approved 2026-11-17.
- **Dependencies:** LAI-LAMBDA-002; LAI-LAMBDA-007; NPC Manager
- [ ] Passed  - [ ] Defects found (link defect card)

### [#138](https://trello.com/c/9MwiKO7q/138-lai-core-t138-asset-manager-configurable-collision-profiles) LAI-CORE-T138 (P1)

- **Steps:** Owner: in local Django Admin create a collision profile (e.g. BOX SOLID on a crate, CYLINDER on a palm, archway compound), toggle 'Show collision' preview, then walk into those assets in Treasure Cove; confirm spawn/paths stay clear and archways stay passable (docs/ASSET_COLLISION_PROFILES.md).
- **Owner decisions:** Archway warning/help (#96) and engine keep-clear GE-L17 (#94) merged per owner decision 2026-11-25.
- **Dependencies:** GE-L16 (merged)
- [ ] Passed  - [ ] Defects found (link defect card)

### [#173](https://trello.com/c/ymxSplYl/173-lai-lambda-008b-audio-transcoding-and-loudness-normalization-ffmpeg-008-phase-2) LAI-LAMBDA-008b (P1)

- **Steps:** Owner: (1) authorize producing the arm64 layer per native/ffmpeg/README.md 'ARM64 (the Lambda target) and CI'; (2) under LAI-LAMBDA-011 section 12.2, transcode a voice clip and check Opus/MP3 outputs, loudness, stripped tags, staff-only promotion.
- **Owner decisions:** LGPL FFmpeg, Opus primary/MP3 alternate approved 2026-11-18; open: sizing, FFmpeg major version, final loudness values.
- **Dependencies:** LAI-LAMBDA-008; LAI-LAMBDA-014
- [ ] Passed  - [ ] Defects found (link defect card)

### [#246](https://trello.com/c/u2QXpcEM/246-lai-core-t246-lai-07-asset-library-w2-centralized-dependency-registry-npcs-avatars-sound-releases-realm-placements) LAI-CORE-T246 (P1)

- **Steps:** Owner: perform ASSET_LIBRARY.md s25.5 checks 1-9 in local Django Admin (retire asset used by LIVE NPC release -> npc_release_dependency; Pip model -> one refusal naming both; audio pin refusals; ground-tile refusal; Used by grouping; inspect permission; asset_usage --json; stable delivery URL; check-class fault injection). Record results.
- **Owner decisions:** Derived-artifact usages informational (2026-11-25); catalog informational.
- **Dependencies:** #244 W1 (merged); #247 GE-247 (merged)
- [ ] Passed  - [ ] Defects found (link defect card)

### [#143](https://trello.com/c/hj71jv81/143-lai-lambda-013-asset-thumbnail-generation-and-image-conversion-worker) LAI-LAMBDA-013 (P2)

- **Steps:** See 013a and 013b QA instructions; close parent after both accepted.
- **Owner decisions:** Option C, Pillow function, browser capture first; server renderer deferred (2026-11-18).
- **Dependencies:** LAI-LAMBDA-013a; LAI-LAMBDA-013b; LAI-LAMBDA-014
- [ ] Passed  - [ ] Defects found (link defect card)

### [#174](https://trello.com/c/t4yKfOjM/174-lai-lambda-013a-image-conversion-and-image-thumbnails-pillow-image-function) LAI-LAMBDA-013a (P2)

- **Steps:** Owner: under LAI-LAMBDA-011 §12.3 convert a PNG with EXIF/GPS to WebP thumbnail; confirm 0 EXIF tags, sRGB, derived artifact staff-only, original untouched.
- **Owner decisions:** ADR-068 O-1 to O-10 open.
- **Dependencies:** LAI-LAMBDA-014
- [ ] Passed  - [ ] Defects found (link defect card)

### [#175](https://trello.com/c/JIXPGmN1/175-lai-lambda-013b-glb-thumbnails-for-staff-asset-previews) LAI-LAMBDA-013b (P2)

- **Steps:** Owner: set LAI_THUMBNAIL_CAPTURE=on locally, open an AssetVersion > Capture thumbnail in Django Admin, orbit/frame, save; confirm WebP (PNG fallback) stored as private derived artifact and a second capture supersedes the first; follow docs/processing/GLB_THUMBNAIL_CAPTURE.md checklist.
- **Owner decisions:** Browser capture first; server renderer deferred.
- **Dependencies:** LAI-LAMBDA-014
- [ ] Passed  - [ ] Defects found (link defect card)

### [#247](https://trello.com/c/KdBDwiPC/247-lai-core-t247-lai-07-agent-4-bundled-typescript-asset-references-are-invisible-to-django-dependency-tracking-defect-design) LAI-CORE-T247 (P2)

- **Steps:** Owner: after load_content on a local DB run `manage.py asset_usage rock` and `asset_usage archway` (shipped scenes listed, blocksRetirement false); retire `rock` with a BOX profile and confirm the note says collision keeps applying and the resolver still sends collision. Record acceptance.
- **Owner decisions:** 2026-11-23 list only; 2026-11-24 retired shipped asset keeps collision; Welcome Harbor stays in release report.
- **Dependencies:** #246 W2-1 (merged)
- [ ] Passed  - [ ] Defects found (link defect card)

## Platform, authentication and infrastructure

### [#84](https://trello.com/c/Bly5qEcy/84-lai-infra-001-inventory-current-infrastructure-definitions) LAI-INFRA-001 (P0)

- **Steps:** Owner: run the read-only commands in docs/infrastructure/inventory.md section 8 and record output; either attach lai-dev-complete.yaml or record that it is waived; confirm inventory still matches post-ADR-055/Amplify-retired state.
- **Owner decisions:** Supply or waive lai-dev-complete.yaml; run section 8 read-only checks
- **Dependencies:** none
- [ ] Passed  - [ ] Defects found (link defect card)

### [#86](https://trello.com/c/gdwR5KXG/86-lai-infra-003-reconcile-target-domains-hosting-and-security-design) LAI-INFRA-003 (P0)

- **Steps:** Owner: review domains-and-hosting.md; choose distinct dev/prod host names; confirm pauldimitriu.com hosted zone in Route 53; accept design and move live rollout to #82.
- **Owner decisions:** Per-env domains (D1 clash), Route 53 U10, rollout approval
- **Dependencies:** LAI-INFRA-002; #82 go-live
- [ ] Passed  - [ ] Defects found (link defect card)

### [#87](https://trello.com/c/ehsOJaqJ/87-lai-infra-004-reconcile-deployment-automation-ownership) LAI-INFRA-004 (P0)

- **Steps:** Owner: confirm deployment-design.md plus ADR-055 native workflows reflect the intended single release system; accept; move switch-on steps to #82.
- **Owner decisions:** Accept design; live switch-on (section 9) moved to #82
- **Dependencies:** LAI-INFRA-002/003; #82
- [ ] Passed  - [ ] Defects found (link defect card)

### [#88](https://trello.com/c/TiDQBFa0/88-lai-infra-005-validate-reconciliation-and-open-owner-review-pr) LAI-INFRA-005 (P0)

- **Steps:** Owner review of the INFRA-005 reconciliation report (on main via #11). Security note, tracked separately: report finding C9 (a test-account credential committed in .claude/settings.json) is still present on main. Removal is in open PR #271; the password must be rotated.
- **Owner decisions:** Approve C9 removal and password rotation; C10; C2/C3/C5; B1
- **Dependencies:** LAI-INFRA-001..004
- [ ] Passed  - [ ] Defects found (link defect card)

### [#90](https://trello.com/c/nAQAGfRN/90-amp-02-remove-amplify-auth-client-retain-cognito) AMP-02 (P0)

- **Steps:** 1) Local stack on main with VITE_COGNITO_* for the existing pool: sign up/confirm or use test parent; sign in; wait >1h or force expiry and confirm silent refresh; sign out (refresh token revoked); forgot/reset password; account settings. 2) Confirm Django API calls carry access tokens and succeed. 3) Owner: enable Cognito deletion protection or set retain on the sandbox stack before any AMP-08 decommission.
- **Owner decisions:** Enable deletion protection / retain the user pool
- **Dependencies:** AMP-01; AMP-08 decommission
- [ ] Passed  - [ ] Defects found (link defect card)

### [#91](https://trello.com/c/1LpWgmvW/91-amp-03-complete-appsync-amplify-data-to-django-rest-migration) AMP-03 (P0)

- **Steps:** Owner: decide whether to import retained legacy data (run import_amplify_profiles dry run against retained tables only with approval); on deployed dev (#26) verify network tab shows no AppSync calls during parent dashboard, child play, storybook, NPC dialogue, co-op.
- **Owner decisions:** Import of retained Amplify data (profiles, progress, co-op, NPC state)
- **Dependencies:** AMP-01; G8/D4 (play history not imported)
- [ ] Passed  - [ ] Defects found (link defect card)

### [#93](https://trello.com/c/NdqpprPr/93-amp-05-remove-amplify-functions-and-ai-runtime-dependencies) AMP-05 (P1)

- **Steps:** After #26 deploys dev: run live companion/tutor turns through Django (Bedrock + Guardrail), Polly speech, and aws logs test-metric-filter on the INVALID* pattern; confirm alarms and lai-bedrock-monthly budget exist; owner confirms Django-polling co-op.
- **Owner decisions:** Deploy approval; co-op approach confirmation (Django polling)
- **Dependencies:** #26 dev deployment, AI-FU-2 #68
- [ ] Passed  - [ ] Defects found (link defect card)

### [#251](https://trello.com/c/whL8mONG/251-lai-eng-003-faster-unit-tests-pytest-xdist-and-test-speed-follow-ups) LAI-ENG-003 (P2)

- **Steps:** Owner: review 4509c87b and ab1abce2; confirm the CI parallel change is approved; spin follow-ups (b) test-only PG durability, (c) --reuse-db local, (e) Vitest tuning into separate cards; then accept.
- **Owner decisions:** Review the two direct commits and ratify the CI change; decide follow-ups b/c/e
- **Dependencies:** none
- [ ] Passed  - [ ] Defects found (link defect card)

### [#23](https://trello.com/c/nz6LLF8g/23-lai-aqs-025-026-027-ai-question-studio-acceptance-and-queue) LAI-AQS-025/026/027 (1)

- **Steps:** 1) Review/merge draft PR #269 (docs §13 + test_cancel_retry killed-worker test). 2) Decide LAI 05 consolidation: move remaining 025 items to #67, 027 to #42. 3) Owner: confirm Bedrock Haiku 4.5 prices and set LAI_AI_PRICE_* settings; rerun one batch under the instance role once dev is deployed (#26/#54).
- **Owner decisions:** LAI 05 consolidation (fold 025/026 into #67, drop 027 to #42); price settings; instance-role rerun
- **Dependencies:** #42 (027), #67 (live Bedrock items), #54 LAI-LAMBDA-011, #26 dev deploy
- [ ] Passed  - [ ] Defects found (link defect card)

### [#42](https://trello.com/c/oQylx6yH/42-lai-aqs-027-durable-background-queue-for-ai-question-studio) LAI-AQS-027 (1)

- **Steps:** After dev is deployed (#26): run LAI-LAMBDA-011 checklist: enqueue a Studio batch in jobs mode, navigate away, confirm completion; kill/redrive a chunk and confirm sweep timeout + staff retry of failed slots only, no duplicate drafts; confirm cancel; check Admin progress. Then owner decides retirement of feature/ai-studio-queue.
- **Owner decisions:** Retire feature/ai-studio-queue; live acceptance
- **Dependencies:** #54 LAI-LAMBDA-011, #26 dev deployment
- [ ] Passed  - [ ] Defects found (link defect card)

