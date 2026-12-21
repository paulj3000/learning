# Owner QA backlog reconciliation, 2026-12-20

Manager: agent manager session. Audit: LAI-09 to LAI-14 (shards in docs/status/oqa-shards/, branches docs/oqa-lai-09..14). Independent verification: LAI-14 (rounds 1, 2a, 2b); LAI-13 verifies #273 and #275 (LAI-14's own cards). GitHub was checked against main 723bd0d1 (shards were written at 3ad87984; later main changes: #567, #569, #574, #577, #578, #579). No application source was changed. Nothing was deployed or merged by this work. Owner acceptance was not recorded for any card.

## 1. Counts (97 cards, none double-counted)

| Measure | Count |
|---|---|
| Original Owner QA count | 97 |
| Previously accepted, moved to Complete (A) | 1 |
| Technically verified, moved to Complete (B) | 11 |
| Duplicate or superseded, resolved (D; kept in place with canonical named until the canonical card passes) | 2 |
| Moved back to development (E: #213 Ready for Development, #295 Backlog) | 2 |
| Moved to Rework Required (F) | 0 |
| Moved to Blocked (#93, deployment) | 1 |
| Awaiting owner decisions (G; stay in Owner QA, minus #93 counted above) | 30 |
| Remaining manual Owner QA tickets (C) | 51 |
| Remaining QA packages (QA-01..QA-12, all retained) | 12 |
| Remaining manual steps (see OWNER_QA_CONSOLIDATED.md) | 28 |
| **Final Owner QA list count** (C + D + G, with #93 moved to Blocked) | **82** |
| Reduction (all moved out: 15 of 97) | **15.5%** |
| Of the remaining: manual QA tickets 51, awaiting owner decision 29, duplicates kept for traceability 2 | |

Note: #273 and #275 were verified as technically met by LAI-13 (independent of LAI-14, who audited them), but both cards forbid self-approval and LAI-13 advised that Complete is the owner's gate. They therefore stay in Owner QA as class C (owner acceptance only; no walk-through needed). Caveats: ENVIRONMENT_ASSETS.md header is stale ('not yet in effect'); #275 covers local signed delivery only (S3 delivery and KTX2 sit with the Asset Engine). LAI-13 disclosed its label appears on #275's orchestrator block (no work done by it). #91 and #93 were already flagged complete in Trello but have no recorded acceptance (decision / deployment gated); the flag is left unchanged. The 'reduction' is honest, not optimised: 30 of the remaining tickets need an owner decision, not testing; about 11 distinct decisions clear them (section 5).

## 2. Tickets moved to Complete

- [#23](https://trello.com/c/nz6LLF8g) [LAI-AQS-025/026/027] AI Question Studio acceptance and queue (A): AQS-025/026 owner accepted 2026-11-07 (TASK_TRACKER, docs/qa/aqs-2026-11-07); pricing + instance-role rerun moved to #67; 027 handled in #42.
- [#44](https://trello.com/c/N5lWZeq4) [LAI-LAMBDA-001] Shared processing library and job contracts (B): Docs + unit tests; no Django/boto3 imports enforced by test; 2,339 processing tests pass (LAI-14 run). No owner-approval clause.
- [#47](https://trello.com/c/tMJsWpFd) [LAI-LAMBDA-004] Django ProcessingJob models and API/Admin status (B): Models/services/admin settings unit-tested; one 'read-only Admin rows' check folds into S1.
- [#50](https://trello.com/c/WQAi4PAi) [LAI-LAMBDA-007] Django Asset Library validation results and release gates (B): Publication gate and admin validation behaviour test-pinned (test_publication_gate*, test_admin_validation).
- [#206](https://trello.com/c/YMdpSaz0) GE-103 | Scoring: append-only award ledger (B): Append-only ledger on main; tested; owner_approval_required false.
- [#207](https://trello.com/c/dCpdlX7b) GE-104 | Scoring: server validation, trust boundary and scoring API (B): Server validation/trust boundary/API on main; tested; owner_approval_required false.
- [#209](https://trello.com/c/HKg6VOaU) GE-106 | Scoring: achievements, trophies and adventure stars (B): Achievements/trophies/stars on main; tested. Whether children see stars is #201's decision.
- [#219](https://trello.com/c/bRZ66EWD) GE-050 to GE-056 | Realm and Adventure SDK, profiles, validator, scaffolding and service adapters (B): SDK tests pass; same Engine 1.0 wording caveat.
- [#220](https://trello.com/c/YsrUdWFC) GE-060 to GE-063 | React GameHost, Game Engine Playground (dev only), debug overlays, collision visu (B): Dev tooling; /dev/game-engine is DEV-only (AppRoutes.tsx:111); fix stale 'remaining' text.
- [#229](https://trello.com/c/u1lAWeAg) TR-21 | Treasure Rush: Game Engine Core migration preparation (audit, handoffs, independent fixes) (B): Migration preparation; verified on main.
- [#230](https://trello.com/c/xjfcyUma) GE-065 | Location engine bridge: engine components inside createLocationEngine (region-play Areas) (B): Internal bridge; bridged realms owner-accepted (GE-073/074); 9 engineBridge test files pass.
- [#234](https://trello.com/c/jUueOR1J) GE-067 | Shared host claims discoveries and NPC talks for every location (B): Claims tests pass; owner flag false. Do NOT cite Engine 1.0 as owner evidence (scope is GE-090 only).

## 3. Tickets moved elsewhere

- [#93](https://trello.com/c/NdqpprPr) [AMP-05] Remove Amplify functions and AI runtime dependencies -> Blocked: Co-op polling decision is the owner's. Live Bedrock/Guardrail/Polly checks wait on deploy.
- [#213](https://trello.com/c/6LfuAIwf) GE-110 | Scoring: regression and acceptance -> Ready for Development: Regression done (P0 2,450 Django + 651 Vitest). Missing: owner-QA acceptance checklist in docs/scoring (docs-only).
- [#295](https://trello.com/c/qavcPzwT) [LAI-CORE-T295] [TR2-09] P0 | Treasure Rush 2.0 — Integration, regression and owner acceptance -> Backlog: Rolling integration gate, not Owner QA. Creek wave gated by #288 residual.

## 4. Remaining tickets by package

### QA-01 Welcome Harbor, Navigation and Authentication
- [#266](https://trello.com/c/6d5Cb9xM) [C] LAI-2205 | Dragon's Sanctuary 3D gaps: egg interaction, exit, unlock guard: Dragon's Sanctuary lock, egg, exit.
- [#268](https://trello.com/c/VEDPdnpu) [C] LAI-2206 | Fossil Ridge Camp Three.js region: Fossil Ridge camp.
- [#375](https://trello.com/c/LfqK8nos) [G] [LAI-NAV-04] P0 | LAI 04 — Shared destination routing contract and Welcome Harbor hub repair: Pirate Builder Bay Sprouts in 3D (mirroring D-NAV-02d) and the 'See the bay from above' Phaser link; owner FAILs PB01/PB02/PB08 wait on it.
- [#379](https://trello.com/c/n656tt6o) [C] [LAI-NAV-08] P0 | LAI 08 — Child authentication, destination authorization and safe return navigatio: Two checks left: Sprout direct URL to Firepeak; mid-play expiry. Independent sign-in/device mgmt/G9 consent now on main (#577, #579): add new rows.

### QA-02 Treasure Rush (Crocodile Creek, Pirate's Leap, Cove)
- [#110](https://trello.com/c/ovCNSi03) [C] LAI-JMP-02 | Platforms, Checkpoints & Safe Respawn: LAI-14: criterion 'finish sample course' (Pirate's Leap) never owner-run; fold into the Pirate's Leap step.
- [#111](https://trello.com/c/6Ax6XouK) [C] LAI-JMP-03 | Treasure Cove: Pirate's Leap Vertical Slice: Pirate's Leap play (TREASURE_RUSH_ENGINE_MIGRATION_QA items 1-18).
- [#221](https://trello.com/c/3M8AAV14) [C] GE-070 | Migrate Treasure Rush to @lai/game-engine (reference implementation): Covered by the same Pirate's Leap run as #111.
- [#222](https://trello.com/c/MgQhAE0M) [C] GE-071 | Migrate Pirate's Leap to @lai/game-engine: Pirate's Leap migration; same run as #111.
- [#236](https://trello.com/c/xxgebW54) [C] GE-068 | Engine platform parity for region play: staff tuning, look (color/asset), safe ground, insp: Pirate's Leap play plus one Admin tuning edit.
- [#237](https://trello.com/c/C9uAhneQ) [C] GE-069 | Engine moving platforms emit PlatformActivated, PlatformMoving and PlatformStopped (platfor: Moving platform events; lift/ferry sounds in the Pirate's Leap run.
- [#284](https://trello.com/c/UhfEX894) [D] [LAI-CORE-T284] P2 | Treasure Rush: jump onto Crocodile Creek's stepping stones, with a gentle water: Duplicate of #288 (canonical). Copy its 5 outstanding rows into #288, then archive; close GH #128 with #136.
- [#288](https://trello.com/c/sevXuoYh) [C] [LAI-CORE-T288] [TR2-02] P0 | Treasure Rush 2.0 — Crocodile Creek vertical slice: Creek CC01-CC20 owner PASS 2026-12-18. Recheck camera rows (#574) and quiz-open rows (#569, CC21). Partially verified.
- [#292](https://trello.com/c/a42bvBdY) [C] [LAI-CORE-T292] [TR2-06] P0 | Treasure Rush 2.0 — Gameplay-based assessment, collectibles and access: CC01-CC20 owner PASS is partial. Replay, dashboard and accessibility evidence remain; ADR-076/077 (Proposed), D-1, D-3, D-4, CD-6 are owner decisions.

### QA-03 Firepeak
- [#198](https://trello.com/c/XjhPlMW9) [G] FPV-22 | Heart of Firepeak: Storykeeper's Castle integration: Firepeak Storybook page and a seventh Trophy pedestal.
- [#200](https://trello.com/c/yikiuVnE) [C] FPV-24 | Heart of Firepeak: owner QA and release acceptance: Heart of Firepeak walkthrough (section 0) with #337 #338 #339.
- [#329](https://trello.com/c/vqNFvhIS) [G] [FP2-00] P2 | Firepeak 2.0 design and repository audit (LAI 03): FP2-00 D2 design approval.
- [#337](https://trello.com/c/fq1zYsG1) [C] [LAI-CORE-T337] FP-P0-A | Heart of Firepeak map: places overlap, clicks do nothing, button names Pro: Heart map overlap/dead clicks/NPC name.
- [#338](https://trello.com/c/69CeLwDs) [C] [LAI-CORE-T338] FP-P0-B | 3D Area puzzle panels replay the opening press on every re-render (answer : 3D Area puzzle panels replay; missing VALVE_SEQUENCE re-render test (proposed dev ticket).
- [#339](https://trello.com/c/znAI9REg) [C] [LAI-CORE-T339] FP-P0-C | Firepeak guidance: Hint names the next activity (not "walk back to Flint"): Firepeak hint names the next activity.

### QA-04 Storykeeper's Castle
- [#146](https://trello.com/c/gqhAK3zt) [C] [SC-JMP-03] The Painted Words — educational jumping: Painted Words jumping; P-10 equals #162 Q-5.
- [#160](https://trello.com/c/KNWgTpDq) [G] [SC-JMP-18] Accessibility and age-band movement difficulty: SC-R11-F option A/B/C (castle movement difficulty).
- [#162](https://trello.com/c/CXw97vR3) [C] [SC-JMP-20] Storybook movement integration and acceptance: Storybook movement integration.
- [#263](https://trello.com/c/bf0kSLKP) [C] [LAI-CORE-T263] R7 | Rename IslandWorldView.module.css to a neutral stylesheet before Phaser removal: 'Visual output unchanged' is an owner QA criterion; #565 moved panels, so run with the 375x667 panel check.
- [#373](https://trello.com/c/VAihgsWo) [C] [LAI-NAV-02] P0 | LAI 02 — Storykeeper's Castle — direct entry and room navigation: Castle direct entry; D-NAV-02d supersedes the Sprout-first rule. One castle sitting with #146, #162, LAI-NAV-02d, SC-R11-04.

### QA-05 Shared Game Engine and Movement
- [#109](https://trello.com/c/0PNa2O8g) [C] LAI-JMP-01 | Shared 3D Jump Controller & Physics — Standard Adventure Movement: Input parity block (touch/gamepad).
- [#127](https://trello.com/c/4dIJJdDW) [D] LAI-JMP-01a | Third-person player avatar, follow camera & jump animations (follow-up to LAI-JMP-01): Canonical #217; #217's QA-05 step must add: camera never clips through walls in Storykeeper Castle; no raycast interaction regressions.
- [#135](https://trello.com/c/CLvik3L0) [C] [LAI-CORE-T135] Shared Player Running & Sprinting: Sprint momentum; input parity block.
- [#139](https://trello.com/c/HRdBoIGx) [C] [LAI-CORE-T139] P0 | Third-person avatar drifts away from the camera when blocked: Camera fix merged in #574 (254a84b0). Owner re-check: walk back/forward/side/diagonal into a wall.
- [#216](https://trello.com/c/xkAWBWWt) [C] GE-020 to GE-028 | Movement and physics: extraction, physics provider, surfaces, forces, swimming, c: Surfaces and forces (ice, wind) remaining items.
- [#217](https://trello.com/c/euOhHwqG) [C] GE-030 to GE-035 | Camera, character, animation and input profiles: Camera/character/animation/input; canonical for #127.
- [#218](https://trello.com/c/JLK2InCb) [C] GE-040 to GE-046 | Gameplay components: interactables, platforms, hazards, environment volumes, puzz: LAI-14: no owner acceptance on this card; ladders, ice/mud/sand, wind/updraft, weather not covered by Creek. Check gaps or owner 'accept by coverage'.
- [#226](https://trello.com/c/4vKfRLjv) [G] GE-075 | Migrate remaining 3D locations (Welcome Harbor, Pirate Builder Bay, Clockwork Harbor, Drago: Runtime swap goes to GE-076; owner confirms.
- [#232](https://trello.com/c/PiCJcRUZ) [C] GE-066 | Bridge Wave 2: forwarded presentation events, inverse signals, bridge presentation layer, l: Presentation block (crumble, telegraph, reduced motion).
- [#238](https://trello.com/c/VoJ79N8E) [C] GE-L14 | Bridge weather parity (follow the child, device render quality), mixed live and engine plat: Weather parity, mixed platforms.
- [#243](https://trello.com/c/VD4zv7WN) [G] [DEFECT P1] GE-090-D7 | Browser acceptance: 19 desktop/touch failures already on main (not from the : All 19 fixes in source; suite last green 109/0/2 on 7e60f0b4. Decision: keep the camera View button on the Treasure Rush HUD (recommend yes). Rerun folds into coordinated run.
- [#245](https://trello.com/c/3NHGO8VH) [C] GE-L16 | Raised Solid collision and walkable clearance (shared engine): Raised Solid collision/clearance.
- [#249](https://trello.com/c/IsLxipfg) [C] [DEFECT] GE-090-D8 | Full screen 375x667: Pip's panel covers "Exit full screen": Retest: #565 changed the full-screen dialogue layer after D8 (375x667).
- [#253](https://trello.com/c/f81TLw3C) [C] GE-L17 | Archway passages keep their opening under any collision box (shared engine): Archways keep their opening; 'do not merge' text is stale (#94 merged 42c0239b on 2026-11-26).

### QA-06 Scoring and Progression
- [#201](https://trello.com/c/ZOB6w4DK) [G] GE-100 | Game Engine Core — unified points, scoring and progression: Canonical economy-ADR card (would supersede ADR-011 part A). One decision unblocks #205 #208 #210 #211 #212.
- [#205](https://trello.com/c/ON3cW95P) [G] GE-102 | Scoring: versioned policies and Django Admin: Held under #201 economy decision.
- [#208](https://trello.com/c/Kw9AAouP) [G] GE-105 | Scoring: XP, levels, Learning Points and subject mastery: Held under #201.
- [#210](https://trello.com/c/f8Jv36XK) [G] GE-107 | Scoring: virtual currency (coins) and reward stacking: Held under #201 (coins; GH #119 closed unmerged).
- [#211](https://trello.com/c/VknuGxvx) [G] GE-108 | Scoring: React scoring HUD, results and parent dashboard: Becomes C (scoring HUD pass) once #201 economy approved.
- [#212](https://trello.com/c/yxKpjgWC) [G] GE-109 | Scoring: migrations, backfill and realm compatibility adapters: Held under #201.
- [#292](https://trello.com/c/a42bvBdY) [C] [LAI-CORE-T292] [TR2-06] P0 | Treasure Rush 2.0 — Gameplay-based assessment, collectibles and access: CC01-CC20 owner PASS is partial. Replay, dashboard and accessibility evidence remain; ADR-076/077 (Proposed), D-1, D-3, D-4, CD-6 are owner decisions.
- [#377](https://trello.com/c/lUS9JyjW) [C] [LAI-NAV-06] P0 | LAI 06 — Navigation progression, unlocks and reward integrity: Progression/unlock integrity; verified by ancestry only; manual rows remain.

### QA-07 North Pole
- [#60](https://trello.com/c/0FD4HLdu) [C] SEA-04 — North Pole Adventure — Seasonal Realm Development (The Missing Christmas Star): North Pole: The Missing Christmas Star.
- [#314](https://trello.com/c/V6H6NOLC) [G] [NP2-00] P2 | North Pole 2.0 design and repository audit (LAI 03): NP2-00 D2 design approval.

### QA-08 Asset Library and Environment Engine
- [#137](https://trello.com/c/WkboJVve) [C] [LAI-CORE-T137] Treasure Rush — Environment Assets: Tropical Scenery and Pirate Props: Treasure Rush environment assets: visual.
- [#138](https://trello.com/c/9MwiKO7q) [C] [LAI-CORE-T138] Asset Manager — Configurable Collision Profiles: Collision profiles: visual/browser.
- [#141](https://trello.com/c/n98jjoMe) [C] [LAI-CORE-T141] P1 | Campfire model integration (Kenney Survival Kit): Campfire model; fix stale branch name in MOVEMENT_CAMPFIRE_FEATHER_QA.md.
- [#142](https://trello.com/c/Yc6tlxqO) [C] [LAI-CORE-T142] P1 | Feather model incorrectly renders as a key: Feather renders as a key; same stale doc branch name.
- [#246](https://trello.com/c/u2QXpcEM) [C] [LAI-CORE-T246] LAI 07 – Asset Library W2: centralized dependency registry (NPCs, avatars, sound rel: Dependency registry; card carries owner_approval_required.
- [#247](https://trello.com/c/KdBDwiPC) [C] [LAI-CORE-T247] LAI 07 / Agent 4 – Bundled TypeScript asset references are invisible to Django depen: Bundled TS asset references; owner_approval_required.
- [#274](https://trello.com/c/5JkUrXbY) [C] [LAI-ENV-02] P1 | Image assets and materials in Asset Library: Django Admin staff walkthrough (same fixture as #276-#278).
- [#276](https://trello.com/c/1goy1atA) [G] [LAI-ENV-04] P1 | Shared Three.js terrain textures and materials: DEC-ENV (hand-off of authored terrain/blending/tablet perf to the Game Engine initiative) and DEC-ART.
- [#277](https://trello.com/c/E9tL87wR) [C] [LAI-ENV-05] P1 | Shared sprites and decals: Visual; meaningful only after DEC-ART (the #279 pilot).
- [#278](https://trello.com/c/IVPPaWiD) [G] [LAI-ENV-06] P1 | Skyboxes, particles and advanced terrain: DEC-ENV and DEC-ART.

### QA-09 Asset Processing and Sound Manager
- [#5](https://trello.com/c/QRPNnVGO) [C] [Subproject] Sound Manager: Sound Manager by ear; blocked on missing audio content (or a waiver).
- [#45](https://trello.com/c/PDHxtgBP) [C] [LAI-LAMBDA-002] GLB validator and metadata extractor: GLB validator: Admin upload of a good and a bad GLB.
- [#46](https://trello.com/c/ckPzB21a) [C] [LAI-LAMBDA-003] Local worker, storage adapters and Lambda runtime parity: Local parity via local-demo.sh; live Lambda parity goes with #173/QA-12.
- [#49](https://trello.com/c/SYUqyvWM) [C] [LAI-LAMBDA-006] S3 upload, queue dispatch and completion integration: Duplicate/failure/out-of-order tests pass; live S3/SQS and presigned PUT move to #54.
- [#51](https://trello.com/c/r7BVm0fV) [C] [LAI-LAMBDA-008] Sound Manager audio validation and transcoding worker: Audio validation: scope decision is the owner's.
- [#52](https://trello.com/c/ga6LzukZ) [C] [LAI-LAMBDA-009] NPC Manager animation inspection and mapping assistance: NPC animation inspection: manual NPC upload pass.
- [#143](https://trello.com/c/hj71jv81) [C] [LAI-LAMBDA-013] Asset thumbnail generation and image conversion worker: Roll-up; closes after #174 and #175.
- [#175](https://trello.com/c/JIXPGmN1) [C] [LAI-LAMBDA-013b] GLB thumbnails for staff asset previews: GLB thumbnails: three-browser visual check.
- [#176](https://trello.com/c/UIrEqtdP) [C] [LAI-LAMBDA-014] Shared derived artifact storage, review and promotion: Local part C; live part needs DEV deploy.

### QA-10 AI Question Studio
- [#42](https://trello.com/c/oQylx6yH) [G] [LAI-AQS-027] Durable background queue for AI Question Studio: Dev criteria met (413 tests). Owner Bedrock/browser acceptance needs dev deploy #26/#54. Decision: fold live acceptance into #54 and Complete, or Blocked on #26.

### QA-11 Engineering and Design Acceptance
- [#27](https://trello.com/c/yo1v8rL0) [G] [LAI-2001–2305] Three.js conversion audit: Accept the Three.js audit and fold the card into #18.
- [#215](https://trello.com/c/mZnH7YkO) [G] GE-002 to GE-007 | Engine foundation: package, core runtime, gameplay event contracts, shared contra: GE-006 O1/O2: ADR number decision.
- [#251](https://trello.com/c/whL8mONG) [G] LAI-ENG-003 | Faster unit tests: pytest-xdist and test-speed follow-ups: DEC-ENG3: ratify parallel py-test-db and the direct-to-main commits.
- [#261](https://trello.com/c/9QM0qkwx) [G] LAI-2301R | Phaser-table parity ratchet for every world: Card has an explicit owner item: confirm the Phaser parity bar (or defer to LAI-2303 gate).
- [#286](https://trello.com/c/vRLNbrk9) [G] [TR2-00] P0 | Treasure Rush 2.0 — Design contract and GitHub reconciliation: O-7, O-11, O-12 and swings/vines are owner rulings; then Complete.

### QA-12 Infrastructure and Migration
- [#48](https://trello.com/c/cgbkYzMc) [G] [LAI-LAMBDA-005] AWS infrastructure — S3, SQS and Lambda workers: Live AWS deploy authorization (not authorized).
- [#84](https://trello.com/c/Bly5qEcy) [G] [LAI-INFRA-001] Inventory current infrastructure definitions: DEC-INFRA: accept PRs #7, #9, #10, #11 as merged; live/AWS items move to #82.
- [#86](https://trello.com/c/gdwR5KXG) [G] [LAI-INFRA-003] Reconcile target domains, hosting and security design: DEC-INFRA.
- [#87](https://trello.com/c/ehsOJaqJ) [G] [LAI-INFRA-004] Reconcile deployment automation ownership: DEC-INFRA.
- [#88](https://trello.com/c/TiDQBFa0) [G] [LAI-INFRA-005] Validate reconciliation and open owner-review PR: DEC-INFRA plus confirm C9 test-parent password was rotated (removed by #271, still in git history).
- [#91](https://trello.com/c/1LpWgmvW) [G] [AMP-03] Complete AppSync/Amplify Data to Django REST migration: Owner decides the Amplify data import. Deployed-network check moves to QA-12. Recorded passes not independently verifiable.
- [#93](https://trello.com/c/NdqpprPr) [G] [AMP-05] Remove Amplify functions and AI runtime dependencies: Co-op polling decision is the owner's. Live Bedrock/Guardrail/Polly checks wait on deploy.
- [#173](https://trello.com/c/ymxSplYl) [G] [LAI-LAMBDA-008b] Audio transcoding and loudness normalization (FFmpeg, 008 phase 2): Not design-only: FFmpeg code is on main. arm64 layer build, DEV deploy, acceptance are live AWS work (owner decision). Correct the stale 'design only' text.
- [#174](https://trello.com/c/t4yKfOjM) [G] [LAI-LAMBDA-013a] Image conversion and image thumbnails (Pillow image function): Live part needs a DEV deploy (decision); code tests on main are B-eligible.

## 5. Outstanding owner decisions

- Economy ADR (#201): unblocks #205 #208 #210 #211 #212 (5 cards).
- Pirate Builder Bay (#375): Sprout 3D entry and the Phaser link.
- Firepeak Storybook page and seventh pedestal (#198); FP2-00 and NP2-00 design approvals (#329, #314).
- Terrain/sky hand-off DEC-ENV and DEC-ART (#276, #278, #277).
- DEC-INFRA (#84, #86, #87, #88) including the C9 password rotation; deployment gates (#48, #173, #174, #176 live, #91, #93).
- DEC-ENG3 (#251): ratify the parallel py-test-db.
- Phaser parity bar (#261) and the Three.js audit (#27); GE-006 ADR number (#215); runtime swap (#226).
- Castle movement difficulty option (#160); keep the camera View button (#243).
- #42 live AQS acceptance: fold into #54 or Blocked on #26. #286 owner rulings O-7, O-11, O-12.
- #110/#218: accept by coverage or check the gaps in QA-05.
- Child sign-in (G9): Privacy Policy page, wording mismatches M1-M8, COPPA/legal review (ticket #104).

## 6. Trello / GitHub discrepancies found

- #253 carried a stale 'do not merge' text; #94 merged 42c0239b on 2026-11-26.
- #173 is not design-only: the FFmpeg code is on main.
- #292 listed #186 as pending (merged) and #210/#119 (closed unmerged); #209 treated AP-07 as pending though #260 merged 2026-12-12.
- implementation-status.md still says 'Pending' for GE manual acceptance; Engine 1.0 (60ab15a4) accepted only GE-090 and D1/D2/D4/D6 and is not owner evidence for other GE cards.
- #379's 'independent sign-in out of scope, #119 closed' text is stale (#577, #579 are on main).
- #295 is a rolling gate, not an owner test. No Trello card named NAV01 exists (it is a step id).
- docs/MOVEMENT_CAMPFIRE_FEATHER_QA.md names the old branch feature/treasure-rush-palm-trees.
- The quiz-opens-with-an-answer-selected defect (CC21, card 568) was fixed by #569 and needs only an Owner QA recheck (QA-02).
- Main was briefly red on npc-2-treasure:214 after #569; fixed by #578. npc-3-castle:172 and npc-2-treasure:345 fail on clean main (pre-existing; LAI-10).

## 7. Risks to the mid-February 2027 target

- About 30 tickets wait on owner decisions; the sooner those are taken the sooner QA-06/QA-08/QA-12 can be scheduled.
- Child sign-in cannot be activated in production until the Privacy Policy, the legal/COPPA review and live Cognito testing are done.
- DEV deploy acceptance (#48, #173, #174, #176, #54) needs an explicit deploy authorization.
- Two NPC acceptance specs fail on clean main (owner: LAI-10); the Playwright acceptance suite is not part of PR CI.
- CAE is not integration complete; NGE is ready for owner QA but unmerged; both add Owner QA scope.
- Estimated manual Owner QA time is about 6 hours plus 1 hour of decisions, before NGE (about 90 min) and CAE.

## 8. Per-ticket register

| # | Class | Disposition | Package | Agent | Note |
|---|---|---|---|---|---|
| 5 | C | Owner QA (stays) | QA-09 | LAI-13 | Sound Manager by ear; blocked on missing audio content (or a waiver). |
| 23 | A | Complete | - | LAI-09 | AQS-025/026 owner accepted 2026-11-07 (TASK_TRACKER, docs/qa/aqs-2026-11-07); pricing + instance-role rerun moved to #67; 027 handled in #42. |
| 27 | G | Owner QA (stays) | QA-11 | LAI-12 | Accept the Three.js audit and fold the card into #18. |
| 42 | G | Owner QA (stays) | QA-10 | LAI-09 | Dev criteria met (413 tests). Owner Bedrock/browser acceptance needs dev deploy #26/#54. Decision: fold live acceptance into #54 and Complete, or Blocked on #26. |
| 44 | B | Complete | - | LAI-13 | Docs + unit tests; no Django/boto3 imports enforced by test; 2,339 processing tests pass (LAI-14 run). No owner-approval clause. |
| 45 | C | Owner QA (stays) | QA-09 | LAI-13 | GLB validator: Admin upload of a good and a bad GLB. |
| 46 | C | Owner QA (stays) | QA-09 | LAI-13 | Local parity via local-demo.sh; live Lambda parity goes with #173/QA-12. |
| 47 | B | Complete | - | LAI-13 | Models/services/admin settings unit-tested; one 'read-only Admin rows' check folds into S1. |
| 48 | G | Owner QA (stays) | QA-12 | LAI-13 | Live AWS deploy authorization (not authorized). |
| 49 | C | Owner QA (stays) | QA-09 | LAI-13 | Duplicate/failure/out-of-order tests pass; live S3/SQS and presigned PUT move to #54. |
| 50 | B | Complete | - | LAI-13 | Publication gate and admin validation behaviour test-pinned (test_publication_gate*, test_admin_validation). |
| 51 | C | Owner QA (stays) | QA-09 | LAI-13 | Audio validation: scope decision is the owner's. |
| 52 | C | Owner QA (stays) | QA-09 | LAI-13 | NPC animation inspection: manual NPC upload pass. |
| 60 | C | Owner QA (stays) | QA-07 | LAI-12 | North Pole: The Missing Christmas Star. |
| 84 | G | Owner QA (stays) | QA-12 | LAI-14 | DEC-INFRA: accept PRs #7, #9, #10, #11 as merged; live/AWS items move to #82. |
| 86 | G | Owner QA (stays) | QA-12 | LAI-14 | DEC-INFRA. |
| 87 | G | Owner QA (stays) | QA-12 | LAI-14 | DEC-INFRA. |
| 88 | G | Owner QA (stays) | QA-12 | LAI-14 | DEC-INFRA plus confirm C9 test-parent password was rotated (removed by #271, still in git history). |
| 91 | G | Owner QA (stays) | QA-12 | LAI-10 | Owner decides the Amplify data import. Deployed-network check moves to QA-12. Recorded passes not independently verifiable. |
| 93 | G | Blocked | QA-12 | LAI-10 | Co-op polling decision is the owner's. Live Bedrock/Guardrail/Polly checks wait on deploy. |
| 109 | C | Owner QA (stays) | QA-05 | LAI-11 | Input parity block (touch/gamepad). |
| 110 | C | Owner QA (stays) | QA-02 | LAI-11 | LAI-14: criterion 'finish sample course' (Pirate's Leap) never owner-run; fold into the Pirate's Leap step. |
| 111 | C | Owner QA (stays) | QA-02 | LAI-10 | Pirate's Leap play (TREASURE_RUSH_ENGINE_MIGRATION_QA items 1-18). |
| 127 | D | Owner QA (stays) | QA-05 | LAI-11 | Canonical #217; #217's QA-05 step must add: camera never clips through walls in Storykeeper Castle; no raycast interaction regressions. |
| 135 | C | Owner QA (stays) | QA-05 | LAI-11 | Sprint momentum; input parity block. |
| 137 | C | Owner QA (stays) | QA-08 | LAI-13 | Treasure Rush environment assets: visual. |
| 138 | C | Owner QA (stays) | QA-08 | LAI-13 | Collision profiles: visual/browser. |
| 139 | C | Owner QA (stays) | QA-05 | LAI-11 | Camera fix merged in #574 (254a84b0). Owner re-check: walk back/forward/side/diagonal into a wall. |
| 141 | C | Owner QA (stays) | QA-08 | LAI-13 | Campfire model; fix stale branch name in MOVEMENT_CAMPFIRE_FEATHER_QA.md. |
| 142 | C | Owner QA (stays) | QA-08 | LAI-13 | Feather renders as a key; same stale doc branch name. |
| 143 | C | Owner QA (stays) | QA-09 | LAI-13 | Roll-up; closes after #174 and #175. |
| 146 | C | Owner QA (stays) | QA-04 | LAI-12 | Painted Words jumping; P-10 equals #162 Q-5. |
| 160 | G | Owner QA (stays) | QA-04 | LAI-11 | SC-R11-F option A/B/C (castle movement difficulty). |
| 162 | C | Owner QA (stays) | QA-04 | LAI-12 | Storybook movement integration. |
| 173 | G | Owner QA (stays) | QA-12 | LAI-13 | Not design-only: FFmpeg code is on main. arm64 layer build, DEV deploy, acceptance are live AWS work (owner decision). Correct the stale 'design only' text. |
| 174 | G | Owner QA (stays) | QA-12 | LAI-13 | Live part needs a DEV deploy (decision); code tests on main are B-eligible. |
| 175 | C | Owner QA (stays) | QA-09 | LAI-13 | GLB thumbnails: three-browser visual check. |
| 176 | C | Owner QA (stays) | QA-09 | LAI-13 | Local part C; live part needs DEV deploy. |
| 198 | G | Owner QA (stays) | QA-03 | LAI-12 | Firepeak Storybook page and a seventh Trophy pedestal. |
| 200 | C | Owner QA (stays) | QA-03 | LAI-12 | Heart of Firepeak walkthrough (section 0) with #337 #338 #339. |
| 201 | G | Owner QA (stays) | QA-06 | LAI-09 | Canonical economy-ADR card (would supersede ADR-011 part A). One decision unblocks #205 #208 #210 #211 #212. |
| 205 | G | Owner QA (stays) | QA-06 | LAI-09 | Held under #201 economy decision. |
| 206 | B | Complete | - | LAI-09 | Append-only ledger on main; tested; owner_approval_required false. |
| 207 | B | Complete | - | LAI-09 | Server validation/trust boundary/API on main; tested; owner_approval_required false. |
| 208 | G | Owner QA (stays) | QA-06 | LAI-09 | Held under #201. |
| 209 | B | Complete | - | LAI-09 | Achievements/trophies/stars on main; tested. Whether children see stars is #201's decision. |
| 210 | G | Owner QA (stays) | QA-06 | LAI-09 | Held under #201 (coins; GH #119 closed unmerged). |
| 211 | G | Owner QA (stays) | QA-06 | LAI-09 | Becomes C (scoring HUD pass) once #201 economy approved. |
| 212 | G | Owner QA (stays) | QA-06 | LAI-09 | Held under #201. |
| 213 | E | Ready for Development | QA-06 | LAI-09 | Regression done (P0 2,450 Django + 651 Vitest). Missing: owner-QA acceptance checklist in docs/scoring (docs-only). |
| 215 | G | Owner QA (stays) | QA-11 | LAI-11 | GE-006 O1/O2: ADR number decision. |
| 216 | C | Owner QA (stays) | QA-05 | LAI-11 | Surfaces and forces (ice, wind) remaining items. |
| 217 | C | Owner QA (stays) | QA-05 | LAI-11 | Camera/character/animation/input; canonical for #127. |
| 218 | C | Owner QA (stays) | QA-05 | LAI-11 | LAI-14: no owner acceptance on this card; ladders, ice/mud/sand, wind/updraft, weather not covered by Creek. Check gaps or owner 'accept by coverage'. |
| 219 | B | Complete | - | LAI-12 | SDK tests pass; same Engine 1.0 wording caveat. |
| 220 | B | Complete | - | LAI-11 | Dev tooling; /dev/game-engine is DEV-only (AppRoutes.tsx:111); fix stale 'remaining' text. |
| 221 | C | Owner QA (stays) | QA-02 | LAI-10 | Covered by the same Pirate's Leap run as #111. |
| 222 | C | Owner QA (stays) | QA-02 | LAI-11 | Pirate's Leap migration; same run as #111. |
| 226 | G | Owner QA (stays) | QA-05 | LAI-11 | Runtime swap goes to GE-076; owner confirms. |
| 229 | B | Complete | - | LAI-10 | Migration preparation; verified on main. |
| 230 | B | Complete | - | LAI-11 | Internal bridge; bridged realms owner-accepted (GE-073/074); 9 engineBridge test files pass. |
| 232 | C | Owner QA (stays) | QA-05 | LAI-11 | Presentation block (crumble, telegraph, reduced motion). |
| 234 | B | Complete | - | LAI-12 | Claims tests pass; owner flag false. Do NOT cite Engine 1.0 as owner evidence (scope is GE-090 only). |
| 236 | C | Owner QA (stays) | QA-02 | LAI-12 | Pirate's Leap play plus one Admin tuning edit. |
| 237 | C | Owner QA (stays) | QA-02 | LAI-11 | Moving platform events; lift/ferry sounds in the Pirate's Leap run. |
| 238 | C | Owner QA (stays) | QA-05 | LAI-11 | Weather parity, mixed platforms. |
| 243 | G | Owner QA (stays) | QA-05 | LAI-11 | All 19 fixes in source; suite last green 109/0/2 on 7e60f0b4. Decision: keep the camera View button on the Treasure Rush HUD (recommend yes). Rerun folds into coordinated run. |
| 245 | C | Owner QA (stays) | QA-05 | LAI-11 | Raised Solid collision/clearance. |
| 246 | C | Owner QA (stays) | QA-08 | LAI-13 | Dependency registry; card carries owner_approval_required. |
| 247 | C | Owner QA (stays) | QA-08 | LAI-13 | Bundled TS asset references; owner_approval_required. |
| 249 | C | Owner QA (stays) | QA-05 | LAI-11 | Retest: #565 changed the full-screen dialogue layer after D8 (375x667). |
| 251 | G | Owner QA (stays) | QA-11 | LAI-14 | DEC-ENG3: ratify parallel py-test-db and the direct-to-main commits. |
| 253 | C | Owner QA (stays) | QA-05 | LAI-11 | Archways keep their opening; 'do not merge' text is stale (#94 merged 42c0239b on 2026-11-26). |
| 261 | G | Owner QA (stays) | QA-11 | LAI-12 | Card has an explicit owner item: confirm the Phaser parity bar (or defer to LAI-2303 gate). |
| 263 | C | Owner QA (stays) | QA-04 | LAI-12 | 'Visual output unchanged' is an owner QA criterion; #565 moved panels, so run with the 375x667 panel check. |
| 266 | C | Owner QA (stays) | QA-01 | LAI-12 | Dragon's Sanctuary lock, egg, exit. |
| 268 | C | Owner QA (stays) | QA-01 | LAI-12 | Fossil Ridge camp. |
| 273 | C | Owner QA (stays) | - | LAI-14 | Criteria met (LAI-13 independent verification on 723bd0d1: 90 and 41 tests pass) but card says do not self-approve; Complete is the owner gate. Fix stale docs/ENVIRONMENT_ASSETS.md header first. |
| 274 | C | Owner QA (stays) | QA-08 | LAI-14 | Django Admin staff walkthrough (same fixture as #276-#278). |
| 275 | C | Owner QA (stays) | - | LAI-14 | Criteria met (LAI-13 independent verification on 723bd0d1: 90 and 41 tests pass) but card says do not self-approve; Complete is the owner gate. Fix stale docs/ENVIRONMENT_ASSETS.md header first. |
| 276 | G | Owner QA (stays) | QA-08 | LAI-14 | DEC-ENV (hand-off of authored terrain/blending/tablet perf to the Game Engine initiative) and DEC-ART. |
| 277 | C | Owner QA (stays) | QA-08 | LAI-14 | Visual; meaningful only after DEC-ART (the #279 pilot). |
| 278 | G | Owner QA (stays) | QA-08 | LAI-14 | DEC-ENV and DEC-ART. |
| 284 | D | Owner QA (stays) | QA-02 | LAI-10 | Duplicate of #288 (canonical). Copy its 5 outstanding rows into #288, then archive; close GH #128 with #136. |
| 286 | G | Owner QA (stays) | QA-11 | LAI-10 | O-7, O-11, O-12 and swings/vines are owner rulings; then Complete. |
| 288 | C | Owner QA (stays) | QA-02 | LAI-10 | Creek CC01-CC20 owner PASS 2026-12-18. Recheck camera rows (#574) and quiz-open rows (#569, CC21). Partially verified. |
| 292 | C | Owner QA (stays) | QA-02 / QA-06 | LAI-09 | CC01-CC20 owner PASS is partial. Replay, dashboard and accessibility evidence remain; ADR-076/077 (Proposed), D-1, D-3, D-4, CD-6 are owner decisions. |
| 295 | E | Backlog | QA-02 | LAI-10 | Rolling integration gate, not Owner QA. Creek wave gated by #288 residual. |
| 314 | G | Owner QA (stays) | QA-07 | LAI-12 | NP2-00 D2 design approval. |
| 329 | G | Owner QA (stays) | QA-03 | LAI-12 | FP2-00 D2 design approval. |
| 337 | C | Owner QA (stays) | QA-03 | LAI-12 | Heart map overlap/dead clicks/NPC name. |
| 338 | C | Owner QA (stays) | QA-03 | LAI-12 | 3D Area puzzle panels replay; missing VALVE_SEQUENCE re-render test (proposed dev ticket). |
| 339 | C | Owner QA (stays) | QA-03 | LAI-12 | Firepeak hint names the next activity. |
| 373 | C | Owner QA (stays) | QA-04 | LAI-12 | Castle direct entry; D-NAV-02d supersedes the Sprout-first rule. One castle sitting with #146, #162, LAI-NAV-02d, SC-R11-04. |
| 375 | G | Owner QA (stays) | QA-01 | LAI-12 | Pirate Builder Bay Sprouts in 3D (mirroring D-NAV-02d) and the 'See the bay from above' Phaser link; owner FAILs PB01/PB02/PB08 wait on it. |
| 377 | C | Owner QA (stays) | QA-06 | LAI-10 | Progression/unlock integrity; verified by ancestry only; manual rows remain. |
| 379 | C | Owner QA (stays) | QA-01 | LAI-10 | Two checks left: Sprout direct URL to Firepeak; mid-play expiry. Independent sign-in/device mgmt/G9 consent now on main (#577, #579): add new rows. |
