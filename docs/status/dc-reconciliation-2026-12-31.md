# Development Complete reconciliation, 2026-12-31

- **Status:** Working record (read-only reconciliation; no card was moved by this document)
- **Owner:** project owner
- **Last reviewed:** 2026-12-31
- **Canonical sources:** [trello-workflow.md](../engineering/trello-workflow.md),
  [definition-of-done.md](../engineering/definition-of-done.md),
  [Owner QA release checklist](../qa/OWNER_QA_RELEASE_CONSOLIDATED_2027-01.md)

Facts as read on **2026-12-31 against main `722e48f1`**. Every PR number and merge commit was read with
`gh api`. A claim not verified is written UNVERIFIED. Class names follow the reconciliation brief. **No
class here is an owner decision:** Complete candidates are for the owner to approve, and no card was
closed. Where the evidence is an agent's proposal that I (LAI-14) read a second time, the second look
checked the PR states and merge commits and the spots named in the evidence column; it did not re-run the
test suites unless the column says so.

**Numbering.** In the Card column, `#n` is a Trello card number. In the Evidence column, `#n` is a
GitHub pull request number unless it is written "card #n". The two number spaces overlap.

**List changes after this table was built.** A fresh read of the Trello Development Complete list at
about 16:30 UTC on 2026-12-31 found 122 cards: the 117 below, minus #317 and #583 (moved by the manager),
plus seven cards moved in from Backlog at 16:06 to 16:07 UTC by an actor not identified to me: #386, #387,
#388, #413, #419, #421 and #422. Those seven are **not reconciled in this table**; their rewritten
descriptions say they await verification by LAI-14, which has not happened. Card #500's description
still reads "Reported implementation delivered; independent review and Owner QA pending" although its
engine slice merged as PR #643 (6ef64020); it is listed for correction by its owner, not edited here.

## Totals (original Development Complete count: 117)

| Class | Cards |
|---|---|
| COMPLETE CANDIDATE | 14 |
| DEVELOPMENT COMPLETE (candidate once evidence added) | 2 |
| DEVELOPMENT COMPLETE | 99 |
| AGENT REVIEW (moved by manager 2026-12-31) | 1 |
| BLOCKED (moved by manager 2026-12-31) | 1 |
| **Total** | **117** |

Generated from the rows of the table below (a count of the Proposed class column); IN DEVELOPMENT and REWORK REQUIRED have no rows. #583 and #317 are the two cards the manager already moved out of Development Complete; they are counted in the 117 as originally in the list. If the owner approves every COMPLETE CANDIDATE and nothing else changes, 101 cards remain in Development Complete (99 staying plus the 2 awaiting evidence).

Not moved to Owner QA: none. The brief's aim is less owner testing, so every merged card that a session in
the consolidated checklist already covers stays here with a "covered by" note, and cards with no test step
are listed as a proposal (section 2e of the checklist, draft PR #671) and stay here until the owner approves.
Cards proposed IN DEVELOPMENT or REWORK REQUIRED: none; #105 and #270 stay here with pointers because their
failures are recorded on #104 and on #270 itself.

## Duplicates and superseded

| Card | Finding | Evidence |
|---|---|---|
| PR #299 (not a card) | Closed unmerged; its own comment says it was superseded by #497 for card #74 | gh api: #299 closed, merged=false; #497 merged 584c9e61 |
| #370 | Continuation of #346 (one acceptance) | both merged in #293 5c53ef9a |
| #74 and #126 | Same id AP-05; the owner was asked to renumber one and no decision is recorded | cards #74 and #126 |
| #417 (REV-08) | Superseded by #420 (REV-08b); in Backlog, no review document exists | LAI-13 read |

## Cards

| Card | Name | Proposed class | Evidence (PR, merge SHA, test) | Owner QA state or covered by | Duplicate or superseded |
|---|---|---|---|---|---|
| #2 | [Subproject] Django Backbone / APIs / PostgreSQL | DEVELOPMENT COMPLETE | epic; children not accepted | none recorded |  |
| #67 | [LAI-CORE-T67] [AI-FU-1] AI / Bedrock: local runbook items (drills, St | DEVELOPMENT COMPLETE | #265 f46697dd; owner-only live drill | owner-run; overlaps #23; 2e proposal |  |
| #74 | [LAI-CORE-T74] AP-05 Learning Journey progression | DEVELOPMENT COMPLETE | #497 584c9e61; API route + getLearningJourney, no UI caller outside features/mastery | none recorded | AP-05 id clash with #126; PR #299 (the first attempt) closed unmerged, superseded by #497 (PR comment on #299, owner-authorized 2026-12-16) |
| #76 | AP-07 Rewards and achievement collection | DEVELOPMENT COMPLETE | #260 0a80f852; no XP/coins by owner decision | none recorded; 2e proposal |  |
| #78 | [LAI-CORE-T78] AP-09 Parent dashboard learning insights | DEVELOPMENT COMPLETE | #305 8c888709; ParentProgressionPanel mounted ChildDashboard.tsx:443 | covered by Session F 'Learning progress' panel; no owner result |  |
| #98 | LAI-AUTH-01 — Family/child identity architecture & migration | DEVELOPMENT COMPLETE | #119 closed unmerged; replacement #506 04b20084; off by default | none |  |
| #100 | LAI-AUTH-03 — Secure child-scoped gameplay sessions | DEVELOPMENT COMPLETE | #506, #508 f0b9f4a5, #494 5d847f6a | none; child sign-in off |  |
| #103 | LAI-AUTH-06 — Remembered devices and shared-device switching (no PIN) | DEVELOPMENT COMPLETE | #506 | none |  |
| #105 | LAI-AUTH-08 — Authentication landing page and child sign-in UX | DEVELOPMENT COMPLETE | UI on main; AU08 failure owner-reported 2026-12-25 recorded on #104 (pointer comment posted by manager) | Session A AU08 retest (FAILED 2026-12-25) |  |
| #112 | LAI-JMP-04 / Bounce, Moving & Sinking Platform Library | DEVELOPMENT COMPLETE | #44 09bf988e; platformSystem.ts live; sinking barrel waived D-GE-3 | covered by Session C TR20/TR23, B-S2-3; no owner result |  |
| #126 | [AP-05] Featured Realm / Adventure on child Home dashboard | DEVELOPMENT COMPLETE | #498 b7215aa9 (AP-05 v2); featured.ts, ChildHomeDashboard on main | none recorded; no session row (2e proposal) | AP-05 id clash with #74 |
| #213 | GE-110 / Scoring: regression and acceptance | DEVELOPMENT COMPLETE | merged via #44 09bf988e, #199, #186, #617 73aed4b6; scoring off by design | Session F; acceptance tracked on #201 |  |
| #256 | [LAI-CORE-T256] P0 / Firepeak / Volcano — child cannot enter | DEVELOPMENT COMPLETE | #107,#224,#234,#493 dc9d2a62,#495 bff50984 merged. Kept here, not REWORK REQUIRED: the open defect E07 is fixed by merged #493 and #495, and the card waits for the owner's retest | owner QA 2026-12-14 S07-S08 PASS, E07 open; retest requested; 2e proposal |  |
| #270 | [P0 RELEASE BLOCKER] LAI-2202 / Pirate Builder Bay — direct correct pl | DEVELOPMENT COMPLETE | #132,#286,#604 df883319,#605 dcfd3519,#627 a0e311e4; #638 open draft. Kept here, not REWORK REQUIRED, because the defect has a merged fix (#604, #605, #627) and the card waits for the owner's retest, not for more development; unit tests only prove the fix | owner QA 2026-12-17 PB01/PB02/PB08 FAIL (comment 2026-12-18); retest = Session D HBR-04..06 |  |
| #317 | [SC-R13-00] P1 / Storykeeper Castle 2.0 — Phase 0 audit, design and ha | BLOCKED (moved by manager 2026-12-31) | PR #177 closed unmerged d6ad2d47; design not on main; owner decision D2 | none |  |
| #340 | [LAI-CORE-T340] FP-P0-D / Proposal (LAI 04): point the way to the next | DEVELOPMENT COMPLETE | #234 7bb72bde, #272 e711d25d, #208 2c8a5788; issue #221 open | none recorded; 2e proposal | possibly superseded: UNVERIFIED |
| #345 | [LAI-AI-04] P1 / Adaptive educational challenges | DEVELOPMENT COMPLETE | #298 179a6898; ChestChallengePanel caller | browser QA not recorded; 2e proposal |  |
| #346 | [LAI-AI-05] P1 / Context-aware intelligent NPCs | DEVELOPMENT COMPLETE | #293 5c53ef9a; npcHintApi.ts caller; no voice | browser QA not recorded; 2e proposal | #370 continues #346 |
| #357 | [LAI-AI-16] P1 / Multiple AI provider support | DEVELOPMENT COMPLETE | #281 bd4645f4; Bedrock only provider | none recorded |  |
| #358 | [LAI-AI-17] P1 / AI cost management and caching | DEVELOPMENT COMPLETE | #287 e15fce8d; cache off by default | none recorded |  |
| #362 | [TR2-02] P1 / Treasure Rush child-facing copy audit and fixes (Cove, C | DEVELOPMENT COMPLETE | #250 dbc62b5d, #251 0a602e5f; existing environments keep old seeded wording | none recorded; 2e proposal |  |
| #364 | [LAI-ENV-02b] P2 / Legacy image licence back-fill runbook and status ( | DEVELOPMENT COMPLETE | #268 eb72127e, #277 f756d97e | D-5 open; 2e proposal |  |
| #370 | [LAI-AI-05b] P1 / Context-aware NPCs: wire the asks into the NPC host  | DEVELOPMENT COMPLETE | #293 5c53ef9a (combined) | as #346 | folded into #346 (one acceptance) |
| #374 | [LAI-NAV-03] P0 / LAI 03 — Firepeak and North Pole — direct entry and  | DEVELOPMENT COMPLETE | #289 91217db6, #331 2db57c58 | 2e proposal |  |
| #378 | [LAI-NAV-07] P1 / LAI 07 — Destination identity, bridge visual guidanc | DEVELOPMENT COMPLETE | #291 34620d45, #292 e5c79128 | 2e proposal |  |
| #381 | [NAV-ENGINE-01] P0 / LAI 12 — Navigation graph validator over every sh | COMPLETE CANDIDATE | #302 b2393b96, #314 fff760b8; game 9/9 + react 7/7; main CI c9d95ca4 shows them; caveats: kinds 3,4 synthetic only, allowlist empty | none needed |  |
| #382 | [ASSET-NAV-01] P1 / LAI 14 — Asset navigation metadata contract (ancho | DEVELOPMENT COMPLETE | #300 daa40cd3; navigation-metadata.md, navigation_metadata.py (385 lines) and test_navigation_metadata.py on main. LAI-13 (not the author) checked all 3 written criteria MET: 57 tests, whole assets suite 1841 passed (LAI-13's own DB, not main CI). Gap: decision 1 (an import step that writes metadata.navigation from GLB nodes) is approved but no card is known to implement it: NAV-ENGINE-04 (#388, Backlog) may own it, UNVERIFIED | Owner ACCEPTANCE requested (not a test): the owner's 2026-12-08 comment says NAV-ENGINE-04 needs this card owner-accepted; none recorded |  |
| #383 | [ENG-QA-01] P1 / LAI 16 — Cross-engine contract matrix and reference a | DEVELOPMENT COMPLETE (candidate once evidence added) | docs/engineering/integration/cross-engine-contracts.md (298 cited paths, 2 intentionally described as broken or branch-only) and reference-adventure.md (13 steps) on main, commit 4a240eb1 'ENG-QA-01 v2'; I read the structure against the card's criteria, not every line. Present only as a docs deliverable (Proposed design doc, read for structure, not every line). Held with #396, #453 and #456 until a criterion-to-document mapping exists | none needed |  |
| #384 | [LAI-AI-20] P1 / LAI 09 — Declare AI engine settings in base.py (AI-02 | COMPLETE CANDIDATE | #304 eddd99f2; base.py:459/479; test_ai_engine_settings, test_ai_settings pass (my run); file-level mapping | none needed |  |
| #385 | [GE-STAB-01] P2 / LAI 11 — Game Engine status docs reconciliation and  | COMPLETE CANDIDATE | PR #303 af0a73a4; 63 cited commits ancestors of main; treasureCoveExitsNoArithmetic.test.ts in main CI c9d95ca4 | none needed |  |
| #389 | [GE-ER-10] P1 / LAI 11 — Shared carry and deposit (pick up, hold, depo | DEVELOPMENT COMPLETE | #306 eec07fbd; no realm adopts carry | not applicable until adopted |  |
| #390 | [GE-ER-11] P1 / LAI 11 — Shared discrete-state mechanisms (switch-driv | DEVELOPMENT COMPLETE | #315 6ad10413; no realm adopts mechanisms | not applicable until adopted |  |
| #393 | [LAI-NAV-09] P0 / LAI 06 — Protect BRIDGE_REPAIRED and TIDE_GATE_SET:  | DEVELOPMENT COMPLETE | #320 21a25ba2, #482 bd992676 | D-NAV-5 decision; 2e proposal |  |
| #394 | [DEV-ENV-01] P1 / LAI 16 — Dev defaults to dev-lai / dev-api / dev-lad | DEVELOPMENT COMPLETE | #308 1776635c; nothing run against live AWS | none recorded |  |
| #395 | [ENG-QA-02] P1 / LAI 16 — Consolidated desktop and tablet walkthrough | DEVELOPMENT COMPLETE | owner-walkthrough-movement-platforming.md on main (PR #316 merged); sections A-H, ADR table s4, ADR-076 package s5, ADR-049 pending; 74 cited paths resolve; the walkthrough itself is an owner script not yet run | Owner walkthrough script prepared, not yet run by the owner; uncovered by Sessions A to F (it is its own script) |  |
| #396 | [LAI-AI-21] P2 / LAI 10 — Document the two adaptive variant selectors  | DEVELOPMENT COMPLETE (candidate once evidence added) | #309 3e261625; doc section 3 stale on main; fix in draft #672 e8ce1fd2 (my read: 24 citations resolve) | none needed |  |
| #400 | [ASSET-LIC-02] P1 / LAI 14 — Report-only licence gate for models and a | DEVELOPMENT COMPLETE | #350 48495717 | none recorded |  |
| #401 | [LAI-AI-23] P1 / LAI 09 — Make the AI rate-limit drill test determinis | DEVELOPMENT COMPLETE | #317 2ca8dabc; gap: apps/npcs/tests/test_ai_hint_api.py rate-limit test lacks frozen_limiter_clock; LAI-09 fixing | none needed |  |
| #405 | [NAV-ENGINE-REV-01] P0 / LAI 12 — Navigation Engine architecture and c | COMPLETE CANDIDATE | review docs on main via #319 7da07f8f (LAI-13 read; verdicts only; REV-05 lightly verified); PRs #313 c69fd483, #323 7fb0a05f, #318 329f6092, #310 d648ab73, #326 e4d2ce8a, #327 b2226879 | not Owner QA (review deliverables) |  |
| #407 | [NAV-ENGINE-REV-03] P0 / LAI 12 — Navigation Engine contract review, p | COMPLETE CANDIDATE | review docs on main via #319 7da07f8f (LAI-13 read; verdicts only; REV-05 lightly verified); PRs #313 c69fd483, #323 7fb0a05f, #318 329f6092, #310 d648ab73, #326 e4d2ce8a, #327 b2226879 | not Owner QA (review deliverables) |  |
| #409 | [NAV-ENGINE-REV-02] P0 / LAI 12 — Full review of corrected #313 and th | COMPLETE CANDIDATE | review docs on main via #319 7da07f8f (LAI-13 read; verdicts only; REV-05 lightly verified); PRs #313 c69fd483, #323 7fb0a05f, #318 329f6092, #310 d648ab73, #326 e4d2ce8a, #327 b2226879 | not Owner QA (review deliverables) |  |
| #410 | [NAV-ENGINE-REV-04] P0 / LAI 12 — Bolt's Workshop pass 2: #318 server  | COMPLETE CANDIDATE | review docs on main via #319 7da07f8f (LAI-13 read; verdicts only; REV-05 lightly verified); PRs #313 c69fd483, #323 7fb0a05f, #318 329f6092, #310 d648ab73, #326 e4d2ce8a, #327 b2226879 | not Owner QA (review deliverables) |  |
| #412 | [NAV-ENGINE-REV-05] P0 / LAI 12 — Bolt's Workshop delta: #318 B2 fix,  | COMPLETE CANDIDATE | review docs on main via #319 7da07f8f (LAI-13 read; verdicts only; REV-05 lightly verified); PRs #313 c69fd483, #323 7fb0a05f, #318 329f6092, #310 d648ab73, #326 e4d2ce8a, #327 b2226879 | not Owner QA (review deliverables) |  |
| #415 | [NAV-ENGINE-REV-06] P0 / LAI 12 — Re-check of #313 M3 fix (8d14a062) a | COMPLETE CANDIDATE | review docs on main via #319 7da07f8f (LAI-13 read; verdicts only; REV-05 lightly verified); PRs #313 c69fd483, #323 7fb0a05f, #318 329f6092, #310 d648ab73, #326 e4d2ce8a, #327 b2226879 | not Owner QA (review deliverables) |  |
| #416 | [NAV-ENGINE-REV-07] P1 / LAI 12 — Review of #326 (LAI-NAV-D1-F1 + REV- | COMPLETE CANDIDATE | review docs on main via #319 7da07f8f (LAI-13 read; verdicts only; REV-05 lightly verified); PRs #313 c69fd483, #323 7fb0a05f, #318 329f6092, #310 d648ab73, #326 e4d2ce8a, #327 b2226879 | not Owner QA (review deliverables) |  |
| #420 | [NAV-ENGINE-REV-08b] P0 / LAI 12 — Re-run: Bolt's Workshop client adap | COMPLETE CANDIDATE | review docs on main via #319 7da07f8f (LAI-13 read; verdicts only; REV-05 lightly verified); PRs #313 c69fd483, #323 7fb0a05f, #318 329f6092, #310 d648ab73, #326 e4d2ce8a, #327 b2226879 | not Owner QA (review deliverables) |  |
| #424 | [EML-01] P1 / LAI 01 — Existing mechanic inventory and gap analysis | DEVELOPMENT COMPLETE | PR #340 OPEN draft; EML-01 doc not on main | owner decision on #340 |  |
| #426 | [EML-13] P1 / Physical educational gameplay audit (LAI 03) | DEVELOPMENT COMPLETE | #338 1e2d2b25; 6 owner questions open | none recorded |  |
| #427 | [EML-19] P1 / LAI 04: Engine integration architecture and public contr | DEVELOPMENT COMPLETE | #339 cba94d16; 5 owner questions open | none recorded |  |
| #448 | [ENGINE P0] GE-ZONE-01 / Engine zones: emit PlayerEnteredZone / Player | DEVELOPMENT COMPLETE | #369 8a1f6a9c; zoneEvents registered only | not applicable until adopted |  |
| #450 | [ENGINE P0] GE-PHYS-01 / One collider truth: the location runtime's co | DEVELOPMENT COMPLETE | #388 e1afb1cf; adoptBox called in createLocationEngine.ts | covered by Session C / B-S2-3; no owner result |  |
| #453 | [LAI-AI-31] P0 / LAI-09 — Request-shaped contact-detail rule in bounda | COMPLETE CANDIDATE | card PR #387 b31ae0f4 (follow-ups #393 40146ce5, #402 66d91987); criterion-to-test names confirmed on main in test_adversarial_safety.py. TWO CAVEATS for the owner: (1) the card's '13,335 authored strings, 0 hits' result is a script run, not a test, and was not re-run; (2) a known gap is unfixed: requests_personal_information still flags a bare mention (contract decision), pinned visible by test_the_model_output_rule_still_refuses_a_mention. The owner decides whether a known unfixed gap blocks closing | none needed |  |
| #454 | [LAI-AI-28] P1 / LAI-09 — Total time budget per AI turn (audit item 5. | COMPLETE CANDIDATE | #375 3f71756b; base.py:488/551; test_turn_time_budget passes (my run); file-level mapping | none needed |  |
| #455 | [LAI-AI-29] P1 / LAI-09 — Explicit retry policy and per-target circuit | DEVELOPMENT COMPLETE | #379 9cd87048, #394 f2342005; open follow-up: Studio chunk back-off | none needed |  |
| #456 | [LAI-AI-30] P1 / LAI-09 — Malformed model output consolidated (audit i | COMPLETE CANDIDATE | PR #380 aada31b2; every defect on the card has a named test in test_malformed_output.py (LAI-09 table, test names confirmed on main by LAI-14; NaN, Infinity, duplicate keys, lone surrogate, NUL, deep nesting are parameters); file passes in LAI-14's run; main CI per-test log not read | none needed |  |
| #457 | [LAI-AI-32] P1 / LAI-09 — Outbound privacy review on unrouted Bedrock  | DEVELOPMENT COMPLETE | #382 1ddba534; open gap: Lambda Studio worker lacks privacy review hook | none needed |  |
| #468 | P0 / Owner QA blocked twice by PostgreSQL “sorry, too many clients alr | DEVELOPMENT COMPLETE | #562 fef94117; owner extended-run retest not done | none recorded |  |
| #471 | LAI-ADV-LIFECYCLE-01a / Backend: authoritative lifecycle state, restar | DEVELOPMENT COMPLETE | #490 c1865814; frontend caller UNVERIFIED | none recorded |  |
| #472 | LAI-ADV-LIFECYCLE-01b / Navigation: centralized adventure entry and th | DEVELOPMENT COMPLETE | #489 747a2f7d; callers on main | owner-QA card #475; 2e proposal |  |
| #473 | LAI-ADV-LIFECYCLE-01c / Game Engine: checkpoints, attempt scene state  | DEVELOPMENT COMPLETE | #488 eb256335; callers in ThreeLocationWorldView, createLocationEngine; open: checkpoint POST not called | owner-QA card #475 (Backlog); no row (2e proposal) |  |
| #474 | LAI-ADV-LIFECYCLE-01d / Integration, regression and architecture revie | DEVELOPMENT COMPLETE | #487,#488,#489,#490,#505,#507 merged; AdventureEntryGate production render UNVERIFIED | owner-QA card #475; 2e proposal |  |
| #476 | QA-STAB-01 / QA Stabilization Sprint: preproduction readiness (coordin | DEVELOPMENT COMPLETE | coordination; batches 6,7 merged (#498 b7215aa9, #506 04b20084, #508 f0b9f4a5) | n/a |  |
| #485 | [OIE-00] Object Interaction Engine — deep-space-nine | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #486 | [LAE-00] Learning Analytics Engine — deep-space-nine | DEVELOPMENT COMPLETE | #559 123eaf20, #596 200575d3; ADR-095 Proposed | none recorded |  |
| #487 | [CAPE-00] Content Authoring and Publishing Engine — deep-space-nine | DEVELOPMENT COMPLETE | #560 59fcf64f, #596; NO cape route on main; ADR-096 Proposed | none recorded |  |
| #488 | [QPE-01] Architecture audit | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #489 | [QPE-02] ADR-091 centralized engine boundary | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #490 | [QPE-03] Quest lifecycle and state management | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #491 | [QPE-04] Centralized objective registry and evaluation | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #492 | [QPE-05] Prerequisites, dependency graph, circular detection | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #497 | [QPE-10] Player data preservation | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #498 | [QPE-11] Django Admin | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #500 | [QPE-13] Cross-realm progression | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #502 | [QPE-15] Documentation | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #503 | [QPE-16] Owner QA acceptance checklist | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #504 | [NBDE-01] Architecture audit | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #505 | [NBDE-02] ADR-092 and public contracts | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #506 | [NBDE-03] Centralized NPC runtime | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #507 | [NBDE-04] Behavior state machine | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #508 | [NBDE-05] Movement and waypoint integration | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #509 | [NBDE-06] Personality and persona integration | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #510 | [NBDE-07] Centralized dialogue engine | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #511 | [NBDE-08] Bounded contextual memory | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #512 | [NBDE-09] Animation and asset integration | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #513 | [NBDE-10] Audio and narration integration | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #514 | [NBDE-11] AI Engine and child-safety integration | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #517 | [NBDE-14] NPC Manager and Django Admin improvements | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #520 | [NBDE-17] Reference demonstrations | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #522 | [NBDE-19] Documentation and Owner QA checklist | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #523 | [LWE-01] Existing architecture audit | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #524 | [LWE-02] ADR and public engine contracts | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #525 | [LWE-03] Centralized world clock | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #526 | [LWE-04] Day/night cycle | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #527 | [LWE-05] Dynamic lighting | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #528 | [LWE-06] Weather system | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #529 | [LWE-07] Atmospheric effects | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #530 | [LWE-08] Environmental audio | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #531 | [LWE-09] Seasonal environments | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #532 | [LWE-10] Environmental event lifecycle | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #533 | [LWE-11] Persistent environmental transformations | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #536 | [LWE-14] Foundational engine integration | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #538 | [LWE-16] Centralized realm environment profiles | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #539 | [LWE-17] Django Admin and content configuration | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #540 | [LWE-18] React and Three.js runtime | DEVELOPMENT COMPLETE | engine merged (#555 055b36ad / #556 ab7da67a / #557 ebcd1e62 / #558 a7502012, re-landed #596 200575d3); no production caller beyond noted; flags off | none; no DS9 engine Owner QA in #657 except Session E baseline |  |
| #569 | [SC-R11-04] P1 / Owner QA — Storykeeper Castle fullscreen Keeper Quill | DEVELOPMENT COMPLETE | #565 aab324e7 in #566 3ad87984; jsdom only | no row (2e proposal) |  |
| #570 | [LAI-NAV-02d] P0 / Owner QA — Storykeeper Castle primary Realms entry  | DEVELOPMENT COMPLETE | #564 58a106fc in #566 3ad87984; jsdom only | no row (2e proposal) |  |
| #572 | [CAE-01] Contracts, reuse audit and LAI-Humanoid-v1 provisional rig sp | DEVELOPMENT COMPLETE | CAE merged backend; flag LAI_CAE_ENABLED off; #583 200ed6ca | Session B |  |
| #573 | [CAE-02] Rig Registry and rig/animation compatibility validation | DEVELOPMENT COMPLETE | CAE merged backend; flag LAI_CAE_ENABLED off; #583 200ed6ca | Session B |  |
| #574 | [CAE-03] Appearance registry: definitions, parts (skins, clothing, acc | DEVELOPMENT COMPLETE | CAE merged backend; flag LAI_CAE_ENABLED off; #583 200ed6ca | Session B |  |
| #575 | [CAE-04] Server-authoritative avatar selection, unlock validation and  | DEVELOPMENT COMPLETE | CAE merged backend; flag LAI_CAE_ENABLED off; #583 200ed6ca | Session B |  |
| #576 | [CAE-05] CAPE and Asset Library integration for characters (publish, r | DEVELOPMENT COMPLETE | CAE merged backend; flag LAI_CAE_ENABLED off; #583 200ed6ca | Session B |  |
| #578 | [CAE-07] Runtime: shared animation library across compatible rigs, ret | DEVELOPMENT COMPLETE | #597 66420f7b; descriptions stale (say Backlog) | Session B |  |
| #579 | [CAE-08] Runtime: skins, modular clothing, accessories and attachment  | DEVELOPMENT COMPLETE | #597 66420f7b; descriptions stale (say Backlog) | Session B |  |
| #580 | [CAE-09] Character and Avatar Manager (admin): rigs, models, animation | DEVELOPMENT COMPLETE | #597; revert_to admin action only in open #630 head 7ec93588 (open) | Session B B-S3 (needs #630) |  |
| #581 | [CAE-10] Player avatar customisation UX: curated options, preview, per | DEVELOPMENT COMPLETE | #610 1473b818, #608 117e372e, #593 c5009271; flags off | Session B B-S4 |  |
| #583 | [CAE-12] Security, child isolation and regression tests across engines | AGENT REVIEW (moved by manager 2026-12-31) | flag-off byte-identical tests only in open draft #647 6d4707a8; import-direction test on main | Session B B-S1 |  |
| #586 | [SETUP-01] seed_all: one manage.py command for all setup seeding | DEVELOPMENT COMPLETE | #598 e2aa8595, #599 567afc63 | setup step of Session C |  |

## What this table does not claim

- No card is Owner QA passed, Integration Complete (unless stated) or Production Ready.
- Rows whose evidence reads "engine merged ... no production caller" are merged engines with no production
  caller; the DS9 engines (QPE, NBDE, LWE, OIE) are flag-off or unmounted and are not production-activated.
- Of the COMPLETE CANDIDATE rows, the manager told me on 2026-12-31 that #385, #381 and the eight REV cards
  were presented to the owner; #384 and #454 are queued for the next presentation, and #383 and #395 await
  the manager. The owner's answer is not recorded here.
