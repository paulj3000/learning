# Development Complete reconciliation, 2027-01-01

- **Status:** Working record (read-only reconciliation; no card was moved by this document)
- **Owner:** project owner
- **Last reviewed:** 2027-01-01
- **Canonical sources:** [trello-workflow.md](../engineering/trello-workflow.md),
  [definition-of-done.md](../engineering/definition-of-done.md),
  [Owner QA release checklist](../qa/OWNER_QA_RELEASE_CONSOLIDATED_2027-01.md),
  [dc-reconciliation-2026-12-31.md](dc-reconciliation-2026-12-31.md) (the earlier table, superseded for the cards below)

This record replaces the earlier 2026-12-31 table for the **108 cards** in the Trello Development Complete
list as read on 2027-01-01, against **main `dc4c2f21`**. It was built by LAI-14 from six slices, each read
by a different agent: LAI-09 (19 cards), LAI-10 (24), LAI-11 (17), LAI-12 (30), LAI-13 (13) and LAI-14 (5).
**Nothing here is an owner decision.** Trello was read only; no card was moved, closed or archived, no flag
was changed and nothing was deployed. Where a claim was not verified it is written UNVERIFIED.

**Numbering.** In the Card column, `#n` is a Trello card number. In the Evidence column, `#n` is a GitHub
pull request number unless it is written "card #n". The two number spaces overlap.

## How to read this record

- **Unit tests are not production readiness and not owner acceptance.** A test count below says only that
  the named suite passed for the named agent on the named SHA.
- **"Covered by recorded Owner QA"** needs the owner's recorded result with a date and a tested SHA. No card
  meets that today. The closest record is card #256 (2026-12-14, `fae774bd`), which has one failed row
  (E07) whose fix the owner has not retested. Most recorded passes (for example child sign-in AU02 to AU15,
  2026-12-25) carry no SHA, so they are reported as recorded, not as covering.
- **The implementation-only child provision** is `definition-of-done.md`, "Complete": "An implementation-only
  ticket may close at an earlier gate than its parent feature, as recorded on the parent card", and
  `trello-workflow.md`, "Separate completion gates": such a ticket may close at Development Complete or
  Merged while the parent stays open, and "The parent card lists its children and which gate each must
  reach". Every parent read for this record fails the second condition: #380 (navigation), #482 and #484
  (QPE and LWE), #571 (CAE-00, children only in a snapshot comment), #201 (scoring), #470 (lifecycle, lists
  children, no gates) and #2 (lists none). So **no card here can use the provision until someone records the
  child list and gate on its parent**, a Trello write for the manager after owner approval. Card #500 is the
  one card with a recorded owner decision (2026-12-30, tracked on #589) that accepts an engine slice on its
  own, and it does not mark Owner QA passed.
- Gates are the four in `definition-of-done.md`: Development Complete, Integration Complete, Owner Accepted
  and Complete (the last two are the owner's only). "Complete candidate" means ready for the owner to accept
  at the gate shown; it is not a gate.

## Summary

| Category | Cards | Count |
|---|---|---|
| COMPLETE CANDIDATE: technical acceptance only | #213, #357, #358, #362, #364, #382, #383, #389, #390, #394, #395, #396, #400, #419, #421, #422, #426, #427, #448, #455, #457, #471, #472, #474, #488, #489, #500, #502, #503, #504, #509, #511, #514, #517, #522, #523, #524, #536, #538, #539, #572, #586 | 42 |
| COMPLETE CANDIDATE: covered by recorded Owner QA | none | 0 |
| AWAITING MERGE | #401 | 1 |
| AWAITING INTEGRATION | #74, #485, #490, #491, #492, #497, #525, #528, #529, #530, #531, #532, #533, #573, #574, #575, #576 | 17 |
| AWAITING CONSOLIDATED OWNER QA | #78, #98, #100, #103, #112, #126, #256, #270, #340, #345, #346, #370, #374, #378, #387, #388, #450, #468, #486, #506, #507, #508, #510, #512, #513, #520, #526, #527, #540, #569, #570, #578, #579, #580, #581 | 35 |
| REQUIRES ADDITIONAL DEVELOPMENT | #105, #386, #473 | 3 |
| BLOCKED BY OWNER DECISION OR EXTERNAL DEPENDENCY | #2, #67, #76, #393, #424, #453, #487, #498, #505 | 9 |
| DEFERRED OR SUPERSEDED | #476 | 1 |
| **Total** | | **108** |

**No card is in "COMPLETE CANDIDATE: covered by recorded Owner QA"**, for the reason above.

**Changes from the 2026-12-31 table.** Card #453 was a Complete candidate and is now blocked: the owner's words
of 2026-12-31 (recorded by the manager) are "Keep open until the known safety-rule gap is resolved or
explicitly accepted". Card #270: PR #638 is a merged docs-only PR (`a7d9dab7`), not a fix. Card #421: the
REV-10 write-up exists (`nav-16g-16h-review.md`, "Pass 4"); the earlier statement that it did not was wrong.
Cards #386, #387, #388, #419, #421 and #422 were moved in after the earlier table and are reconciled here;
card #413 is already Complete.

## (a) Recommended for closure once the owner approves

The 42 technical candidates: #213, #357, #358, #362, #364, #382, #383, #389, #390, #394, #395, #396, #400, #419, #421, #422, #426, #427, #448, #455, #457, #471, #472, #474, #488, #489, #500, #502, #503, #504, #509, #511, #514, #517, #522, #523, #524, #536, #538, #539, #572, #586.

Each is a finished deliverable whose stated scope is on main, with the open follow-ups shown in the table.
Closing is the owner's call, and for a card that is a child of a parent feature the parent must first record
the child's gate (above). Follow-ups that the owner must accept explicitly: #455 (Studio chunk back-off) and
#457 (Lambda worker review hook), both needing a coordinated Lambda worker release; #364 (runbook predates
the 2026-12-15 evidence rule); #382 (no implementation of the metadata import step); #400 (licence report
count is stale); #394 (card rollback note wrong). #213 is a candidate alone but depends on #212, still in
development (draft PR #659).

## (b) Needing integration or development

- **Awaiting merge (1):** #401 (draft PR #674, needs three green CI jobs and the owner's "Merge").
- **Awaiting integration (17):** #74, #485, #490, #491, #492, #497, #525, #528, #529, #530, #531, #532, #533, #573, #574, #575, #576. The engines exist and their tests pass, but no realm or
  client code calls them (for QPE, two server routes use the engine but no client calls them): QPE-03/04/05/10, most LWE slices, OIE-00, the NBDE adapters and the four CAE server
  cards. The four CAE cards also need LAI-13's integrated-head run. #74 needs a mounted UI.
- **Requires additional development (3):** #386 (one missing seasonal deny-by-default test; LAI-12 offers a
  tests-only PR), #473 (no client calls the checkpoint route; documented deferral W-5), #105 (AU08 failed,
  cause unproven). #524 is a complete candidate with a docs follow-up: the ADR-093 text is in
  `docs/DECISIONS.md`, but the two file paths that cite it do not exist.

## (c) Covered by existing Owner QA

None covered by a recorded result with a SHA. **Existing rows that would carry a card once run with a
recorded SHA:** Session C TR20 and TR23 (#112), Session C B-S2-3 (#450), Session D HBR-01 to HBR-06 (#270,
#378, part of #393), Session B rows for CAE (#578 to #581), Session F Learning progress (#78) and the AU
checklist (#98, #100, #103).

## (d) New Owner QA steps genuinely required

Only steps no existing row covers, except the child sign-in row, which is a rerun of existing AU rows with a SHA. Run on one named SHA, with the result and SHA written beside each step.
None changes a flag in production; the flag steps are local builds.

| Package | Steps | Closes |
|---|---|---|
| **Navigation and entry** (about 25 minutes, one Explorer, one Sprout) | N1 enter Firepeak, North Pole Village and an earned secret Place from the Realms cards; a child who has not earned it sees a locked card and a direct URL shows the not-open page. N2 guide arrow (Sprout with guidance on; Explorer only when Settings is set to Always). N3 walk through a portal, Back to harbor, reload while arriving and land beside the door. N4 (optional, 5 minutes) Castle Writing Room: type a few words, press the browser Back, the leave warning appears once, Keep returns to full screen and a refused full screen is silent. | #374, #387, #340, #388 (with the NAV-05 matrix result), part of #386 |
| **Firepeak** (about 10 minutes) | E07 retest (#493): Explorer before the volcano sees a locked card with the Ember hint and no Visit link; after awakening and refresh "Visit Heart of Firepeak" enters; a Sprout sees no Firepeak card. Plus `FIREPEAK_OWNER_QA.md` section 0. | #256 |
| **Castle** (one step inside the navigation session) | As Explorer and as Sprout, Realms then Storykeeper Castle, primary button lands in the 3D castle with no Picture Story first; refresh; the secondary link still offers Quill's story; fullscreen on and off shows no persistent panel. | #570, #569 |
| **Lifecycle** (optional, existing rows extended) | Start Over, Continue, Play Again and Go Back (HBR-06 extended). | #270 with Session D HBR-04 to HBR-06 |
| **Living world and analytics** (local build, `VITE_LAI_LWE_ENABLED=true`) | Open Pirate Builder Bay as an eligible child: lighting follows the day cycle; with the flag off it is as today. Then the parent dashboard for a child with learning evidence shows the learning analytics panel with no raw chat. | #526, #527 (partial scope), #540, #486 |
| **AI and companion** (local, fake provider) | Wrong answer then hint in a chest with a hint bank; ask an NPC "hint", "what next", "about here". Expect short authored text, no free text box, a fallback line when AI is off, no timers or penalties. | #345, #346, #370 |
| **NPC** (one step) | As one child talk to one NPC in each of Treasure Cove, Firepeak, North Pole and the Castle: line appears and is read aloud, choices work, leave and return. | #506, #507, #508, #510, #512, #513, #520 |
| **CAE** (Session B subset, one integrated head, flag on locally then off) | B-S1-1, B-S2-2 and B-S2-4 (real tablet, GPU line recorded), B-S3-4 with B-S3-10, B-S4-1, B-S4-3, B-S4-6. Skip the rows proved by server tests. | #578, #579, #580, #581 |
| **Scoring** (local only; `LAI_SCORING_ENABLED` and `LAI_SCORING_ALLOW_UNAPPROVED` true, production refuses the second) | Q06-02a age-band stars; Q06-02b replay earns nothing twice; Q06-02c and c2 parent panel and "Provisional development values" notice; Q06-02d flag off shows nothing. Erase (Q06-02e) and Q06-02f are not runnable. | #78 (with an owner copy review); supports #211 and #205 |
| **Child sign-in** (existing AU checklist, rerun with a SHA) | AU01 to AU15 with the tested SHA written, after the 15-character minimum lands. AU08 capture procedure is in LAI-13's local branch. | #98, #100, #103; #105 after an AU08 fix |
| **Small lines to add** | Home page at two widths (#126); bridge target and signs inside HBR-01 (#378); one passive line for the PostgreSQL connection retest (#468); parent copy review (#78). | #126, #378, #468 |

Steps not needed for release: the per-component QPE, OIE, CAPE and remaining NBDE checklists (the journal and
the adapters are unmounted or unused), and the CAE rows proved by server tests.

## (e) Remaining blockers and owner decisions


Blocked cards: #2, #67, #76, #393, #424, #453, #487, #498, #505.

- **Child sign-in (release blockers, not cards):** the production release switch
  `LAI_CHILD_SIGN_IN_PRODUCTION_RELEASED` is **not on main**; the owner's 15-character child password
  minimum is **not enforced** (`child_auth.py:78` is 8). Both exist only on local, unpushed branches held by
  LAI-13, which needs its own user's push authorization. Child sign-in is held off by configuration only
  (`LAI_CHILD_IDENTITY_PROVIDER` default `disabled`, `base.py:711`).
- **#453:** resolve or explicitly accept the model-output contact-detail gap.
- **#393:** D-NAV-5 and any deployed back-fill authorization.
- **#76:** narrow the card to collectibles or split XP and coins to post-release.
- **#498, #487, #505:** QPE-11 admin meaning, CAPE as a contract only, ADR-092 acceptance (ADR-093 acceptance is also the owner's; #524 only needs its two dead file citations fixed).
- **#424:** reissue or supersede; `docs/DECISIONS.md` cites the missing file.
- **Parents that must record children and gates before any child closes:** #380, #482, #484, #571, #201,
  #470, #2.
- **#387:** is 11 of 18 guidance subjects, and none of the 71 world-change subjects, enough for the release
  candidate.
- Scoring activation, backfill, ADR-099 and the privacy and legal answers stay owner gates; never claim COPPA
  compliance without legal review.

## (f) Recommended Trello list changes (for the manager, after owner approval)

1. Technical candidates (a) to the owner for acceptance at the gate each card names, after parent records.
2. The 35 awaiting owner QA to the Owner QA list, each linked to its package in (d).
3. The 17 awaiting integration to In Development or a named integration card, with the realm adoption plan.
4. #401 to Agent Review or Merged once #674 merges; #386, #473, #105 to Rework Required.
5. The 9 blocked cards to Blocked with the decision named; #476 to a closed or deferred list.
6. Correct stale card text: #383 baseline, #583 (PR #647 is merged), #213 and Session F
   ("approved" for the older #659 head), #599 (merged), the #119 description on #98, and the #453 row here.

## (g) Projected counts after reconciliation

If every recommendation above is accepted: the Development Complete list falls from 108 to **0**; the Owner
QA list gains **35** cards; **42** cards are offered to the owner for acceptance; **21** return to
development or integration; **9** are Blocked; **1** are deferred. The existing Owner QA list count was
not read by me today, so the resulting Owner QA total is UNVERIFIED. Owner QA would be **11** packages
(table above), not 35 separate sessions.

## Evidence actually run

Each agent ran only what is listed; everything else is an author report and is marked as such in the table.
All runs were on detached main `dc4c2f21` unless noted, each on its own Postgres database.

| Agent | Command scope | Result |
|---|---|---|
| LAI-09 | `apps/characters apps/avatars ... apps/cape` (CAE) | 455 passed |
| LAI-09 | `apps/ai` whole | 1592 passed |
| LAI-09 | `test_ai_hint_api.py` and `test_usage_limits.py` on #674 `7c964722` | 51 passed |
| LAI-10 | QPE, npcs, living_world, analytics, cape, WSE and DS9 independence | 935 passed |
| LAI-10 | game `src/environment src/interaction`; react interaction, livingWorld, quest-journal | 117; 36 passed |
| LAI-11 | game navigation; react portal and related; destination access; living world and platform | 103; 374; 30; 37 passed |
| LAI-12 | react portal and runtime navigation (one file could not load) | 588 passed |
| LAI-12 | game navigation; backend navigation and Firepeak; `apps/npcs`; progression and bridge | 103; 426; 579; 89 passed |
| LAI-13 | assets licence and navigation metadata; scoring insights and child routes | 116; 18 passed |
| LAI-13 | child sign-in and isolation; `apps/scoring`; `tests/deploy` | 224; 415; 344 passed, 6 skipped |
| LAI-14 | `apps/core` at #664 head (for #586) | 257 passed |

Not run by anyone: Playwright, browser or device checks, live AWS or Cognito, typecheck, lint, full suites.
LAI-13's own check of the licence audit (`asset_licence_audit --declared`, read only): 64 declared, 12
flagged, all quarantined.

## Cards

| Card | Title | Category | Evidence | Owner QA / covered by | Missing |
|---|---|---|---|---|---|
| #2 | Django Backbone / APIs / PostgreSQL | BLOCKED BY OWNER DECISION OR EXTERNAL DEPENDENCY | Epic; lists no children or gates; open ADR-019 gates G9, G10; nothing deployed | Owner QA: Y (privacy, consent, deployment are owner decisions). Covered: none | Parent record of children and gates; owner decisions; keep on DC only as a tracker |
| #67 | [AI-FU-1] AI / Bedrock: local runbook items (drills, Studio  | BLOCKED BY OWNER DECISION OR EXTERNAL DEPENDENCY | PR #265 f46697dd; test_runbook_drills.py passes in apps/ai (1592) | Owner-run live Bedrock drill only. Covered: none | Owner runs the live drill (UNVERIFIED part) |
| #74 | AP-05 Learning Journey progression | AWAITING INTEGRATION | PR #497 584c9e61; API and client helper exist; no UI mounts journey.ts (verified) | QA: N until a UI exists | Mounted UI, or owner accepts the API as the deliverable; AP-05 id clash with #126 |
| #76 | AP-07 Rewards and achievement collection | BLOCKED BY OWNER DECISION OR EXTERNAL DEPENDENCY | PR #260 0a80f852, #251 0a602e5f; TreasureCollection mounted in AdventureLog | Optional look. Covered: none (#671 2e lists it) | Owner decision: narrow card to collectibles (XP and coins not built by economy decision D1 option C) |
| #78 | AP-09 Parent dashboard learning insights | AWAITING CONSOLIDATED OWNER QA | PR #305 8c888709; 18 tests passed (LAI-13); routes/ChildDashboard.tsx:443 renders ParentProgressionPanel, which renders LearningInsightsPanel | Y narrow: parent copy, definitions. Covered: Session F Learning progress panel, no result with SHA | Owner copy review; browser pass; consent purpose (G9 open) |
| #98 | LAI-AUTH-01 - Family/child identity architecture & migration | AWAITING CONSOLIDATED OWNER QA | PRs #506 04b20084, #508 f0b9f4a5, #494 5d847f6a (#119 closed unmerged); 224 auth tests passed | Y. AU02-AU07, AU09-AU15 reported PASS 2026-12-25 with NO SHA, so not covered by recorded QA; AU01 no result | 15-character minimum NOT on main (child_auth.py:78 is 8); production release switch NOT on main |
| #100 | LAI-AUTH-03 - Secure child-scoped gameplay sessions | AWAITING CONSOLIDATED OWNER QA | PRs #506, #508, #494; isolation sweep tests passed (224) | Y (security claim; unit tests do not satisfy it) | AU08 session revoke; cross-device audit #106; live pool not deployed |
| #103 | LAI-AUTH-06 - Remembered devices and shared-device switching | AWAITING CONSOLIDATED OWNER QA | ChildDevice routes and tests on main via #506/#494 | Y (shared-device privacy); remember-me PASS 2026-12-25 without SHA | Playwright two-children-share-one-device FAILED 2026-12-20, unexplained, no owning card |
| #105 | LAI-AUTH-08 - Authentication landing page and child sign-in  | REQUIRES ADDITIONAL DEVELOPMENT | UI on main via #506; #577 c7ae4d90, #579 723bd0d1 merged | AU08 FAILED 2026-12-25; cause not proven | AU08 fix and retest; keyboard, mobile, screen-reader review. Not an implementation-only child (AU08 is its own criterion) |
| #112 | LAI-JMP-04 / Bounce, Moving & Sinking Platform Library | AWAITING CONSOLIDATED OWNER QA | PR #44 09bf988e; sinking barrel waived by D-GE-3 | Y. Covered by Session C TR20/TR23, no recorded result | Owner run of TR20/TR23 with SHA |
| #126 | Featured Realm / Adventure on child Home dashboard | AWAITING CONSOLIDATED OWNER QA | PR #498 b7215aa9; FeaturedDestination admin on main; criterion 3 met by code | Y short (home page at two widths) | 320/375/768/1440 check; Cognito click-through (UNVERIFIED) |
| #213 | GE-110 / Scoring: regression and acceptance | COMPLETE CANDIDATE: technical acceptance only | PRs #44, #617 73aed4b6, #631 a3a34269, #620 bdaf60d2; apps/scoring 415 passed | Feature awaits the scoring package; card itself N | Depends on #212 (draft PR #659 open); parent #201 records no child gate |
| #256 | P0 / Firepeak / Volcano - child cannot enter | AWAITING CONSOLIDATED OWNER QA | PRs #107 fa6f1ed9, #222 2a3bd306, #289, #331, E07 fix #493 dc9d2a62, #495 bff50984 | Recorded: 2026-12-14 at fae774bd E06 PASS, E01-E12 others passed, E07 FAIL; fix unverified by owner. Not covered | E07 retest (3 steps) and Firepeak Landing, entry, exit, re-entry |
| #270 | LAI-2202 / Pirate Builder Bay - direct correct playable entr | AWAITING CONSOLIDATED OWNER QA | Fixes #604 df883319, #605 dcfd3519, #627 a0e311e4; #638 a7d9dab7 is docs only | PB01/PB02/PB08 failed 2026-12-17/18. Covered: Session D HBR-04..06, blank SHAs | Owner retest with SHA |
| #340 | FP-P0-D / Proposal (LAI 04): point the way to the next activ | AWAITING CONSOLIDATED OWNER QA | PRs #234 7bb72bde, #272 e711d25d; guide arrow on main | Y same as #387. Covered: none | Item 4 (gate prompts) is authored content, not built; decide if wanted |
| #345 | P1 / Adaptive educational challenges | AWAITING CONSOLIDATED OWNER QA | PR #298 179a6898; question_studio/adaptive.py, selection.py | Y. Browser QA not recorded | AI step below |
| #346 | P1 / Context-aware intelligent NPCs | AWAITING CONSOLIDATED OWNER QA | PR #293 5c53ef9a; npc_hint.py, npcHintApi.ts (#370 folded in) | Y. Browser QA deferred | AI step below |
| #357 | P1 / Multiple AI provider support | COMPLETE CANDIDATE: technical acceptance only | PR #281 bd4645f4; routing tests pass (apps/ai 1592) | N | Bedrock is the only live provider; card acceptance text not re-read |
| #358 | P1 / AI cost management and caching | COMPLETE CANDIDATE: technical acceptance only | PR #287 e15fce8d; test_cost_controls.py | N | Cache default OFF; enabling is an owner decision |
| #362 | P1 / Treasure Rush child-facing copy audit and fixes (Cove,  | COMPLETE CANDIDATE: technical acceptance only | PRs #250 dbc62b5d, #251 0a602e5f; test_treasure_rush_copy.py | Optional copy read (#671 2e) | Existing environments keep old wording (owner option 1, create-only seeding) |
| #364 | P2 / Legacy image licence back-fill runbook and status (cont | COMPLETE CANDIDATE: technical acceptance only | PRs #277 f756d97e over #268 eb72127e; 116 asset tests passed (LAI-13) | N | Runbook predates the 2026-12-15 evidence rule (small docs fix); D-5 is the owner's; parent #283 listing UNVERIFIED |
| #370 | P1 / Context-aware NPCs: wire the asks into the NPC host UI, | AWAITING CONSOLIDATED OWNER QA | Folded into #346 (PR #293 5c53ef9a) | Y. Covered: none | AI step below |
| #374 | P0 / LAI 03 - Firepeak and North Pole - direct entry and rea | AWAITING CONSOLIDATED OWNER QA | PRs #289 91217db6, #331 2db57c58, #493, #495; portal suite passed | Y. Firepeak partly by #256 results; North Pole none | Navigation step N1 incl. North Pole Village |
| #378 | P1 / LAI 07 - Destination identity, bridge visual guidance a | AWAITING CONSOLIDATED OWNER QA | PRs #291 34620d45, #292 e5c79128 | Y visual. Covered partly: Session D HBR-01/02 | One look at bridge target and signs inside HBR-01 |
| #382 | P1 / LAI 14 - Asset navigation metadata contract (anchors, s | COMPLETE CANDIDATE: technical acceptance only | PR #300 daa40cd3; navigation metadata tests passed (116) | N | Decision 1 of D-ASSET-1 (an import step writing metadata.navigation) has no implementation or owning card |
| #383 | P1 / LAI 16 - Cross-engine contract matrix and reference adv | COMPLETE CANDIDATE: technical acceptance only | PR #499 39d8560e; 83 of 84 cited paths exist | N. Covered: none | Baseline stale; owner decisions G9, G19 remain |
| #386 | world graph | REQUIRES ADDITIONAL DEVELOPMENT | PRs #359 13c7e7f5, #398 5236755d, #433 afb0073c, #449 970c1523; 103 game and 30 destination-access tests passed | Browser routes via N1 | No test for an out-of-season Island or Place (card criterion); parent #380 records no gate |
| #387 | objective waypoints | AWAITING CONSOLIDATED OWNER QA | PRs #378 fae774bd, #438 84a3486b, #465 43ea9493; 103 game tests passed | Y. Covered: none | Step N2; owner call whether 11 of 18 subject coverage is enough for RC; docs line 3 drift |
| #388 | typed portals | AWAITING CONSOLIDATED OWNER QA | PRs #405 32d5b29d, #431 06dc0be6; arrival and validator tests passed | Y. Session D HBR-01/02 touch harbor exits only | NAV-05 matrix not run (card #376 in Ready); 04c deferred to #595; stored to-string migration is an owner decision |
| #389 | P1 / LAI 11 - Shared carry and deposit (pick up, hold, depos | COMPLETE CANDIDATE: technical acceptance only | PR #306 eec07fbd; game navigation and mechanics tests | N | None |
| #390 | P1 / LAI 11 - Shared discrete-state mechanisms (switch-drive | COMPLETE CANDIDATE: technical acceptance only | PR #315 6ad10413 | N | None |
| #393 | P0 / LAI 06 - Protect BRIDGE_REPAIRED and TIDE_GATE_SET: aut | BLOCKED BY OWNER DECISION OR EXTERNAL DEPENDENCY | PRs #320 21a25ba2, #482 bd992676; 89 backend tests passed | Y for bridge retest. Covered partly: consolidated 2b WH01-WH08 (unconfirmed), Session D HBR-01..03 | Owner decision D-NAV-5; no deployed back-fill without backup, dry-run, rollback and authorization; no Vitest for TIDE_GATE_SET alone |
| #394 | P1 / LAI 16 - Dev defaults to dev-lai / dev-api / dev-ladm a | COMPLETE CANDIDATE: technical acceptance only | PR #308 1776635c; tests/deploy 344 passed, 6 skipped (LAI-13) | N | Card rollback note wrong; LAI_DEPLOY_ENABLED and LAI_DEV_NATIVE_ENABLED unset, nothing deployed |
| #395 | P1 / LAI 16 - Consolidated desktop and tablet walkthrough fo | COMPLETE CANDIDATE: technical acceptance only | PR #316 684dd863 | Running the script is owner QA, partly Session C B-S2-3 (blank) | ADR-076 and other ratifications stay owner decisions |
| #396 | P2 / LAI 10 - Document the two adaptive variant selectors (R | COMPLETE CANDIDATE: technical acceptance only | PR #309 3e261625; docs/ai/ADAPTIVE_SELECTORS.md on main | N | Refresh in #672 is optional |
| #400 | P1 / LAI 14 - Report-only licence gate for models and audio  | COMPLETE CANDIDATE: technical acceptance only | PR #350 48495717; gate tests passed (116) | N | Report is report-only by D-LIC-3; its 2 of 63 count is stale (now 12 flagged, all quarantined) |
| #401 | P1 / LAI 09 - Make the AI rate-limit drill test deterministi | AWAITING MERGE | PR #317 2ca8dabc merged; gap fixed in draft PR #674 7c964722, 51 tests passed | N | Merge of #674 (3 CI jobs and owner Merge) |
| #419 | [NAV-ENGINE-REV-09] | COMPLETE CANDIDATE: technical acceptance only | #325 19845374; review doc section at nav-16g-16h-review.md:773 | N; behaviour is optional step N4 | Delta d0d206f8..382eb420 approved by LAI-14 per card, not re-read today |
| #421 | [NAV-ENGINE-REV-10] | COMPLETE CANDIDATE: technical acceptance only | #328 ab966c55; review at nav-16g-16h-review.md:1020 | N; P4-1, P4-4 browser checks = N4 | Delta 7ffb4557..2bf4c074 not re-read today |
| #422 | [NAV-ENGINE-REV-11] | COMPLETE CANDIDATE: technical acceptance only | #331 2db57c58; nav-03b-card-entry-review.md verdict l.185 | N; entry behaviour is N1 | Optional follow-up card for review gaps G1-G5 |
| #424 | P1 / LAI 01 - Existing mechanic inventory and gap analysis | BLOCKED BY OWNER DECISION OR EXTERNAL DEPENDENCY | PR #340 closed unmerged 2026-12-31; doc exists only on a branch; DECISIONS.md cites the missing file | N | Owner call: reissue or supersede |
| #426 | P1 / Physical educational gameplay audit (LAI 03) | COMPLETE CANDIDATE: technical acceptance only | PR #338 1e2d2b25 | N | None |
| #427 | P1 / LAI 04: Engine integration architecture and public cont | COMPLETE CANDIDATE: technical acceptance only | PR #339 cba94d16 | N | None |
| #448 | GE-ZONE-01 / Engine zones: emit PlayerEnteredZone / PlayerLe | COMPLETE CANDIDATE: technical acceptance only | PR #369 8a1f6a9c; zoneEvents has no importer in react/src (adoption not in card scope) | N | None |
| #450 | GE-PHYS-01 / One collider truth: the location runtime's cont | AWAITING CONSOLIDATED OWNER QA | PR #388 e1afb1cf | Y. Session C B-S2-3 | Owner run with SHA |
| #453 | P0 / LAI-09 - Request-shaped contact-detail rule in boundary | BLOCKED BY OWNER DECISION OR EXTERNAL DEPENDENCY | PRs #387 b31ae0f4, #393 40146ce5, #402 66d91987; test_adversarial_safety.py:727 keeps the gap visible | N. Covered: none | Owner words 2026-12-31: keep open until the safety-rule gap is resolved or explicitly accepted |
| #455 | P1 / LAI-09 - Explicit retry policy and per-target circuit b | COMPLETE CANDIDATE: technical acceptance only | PRs #379 9cd87048, #394 f2342005; apps/ai 1592 passed | N | Documented follow-up: Studio chunk back-off (needs a coordinated Lambda worker release); outside the card's stated Change |
| #457 | P1 / LAI-09 - Outbound privacy review on unrouted Bedrock cl | COMPLETE CANDIDATE: technical acceptance only | PR #382 1ddba534 | N | Documented follow-up: Lambda Studio worker has no review hook; audit item 5.4 not re-read |
| #468 | P0 / Owner QA blocked twice by PostgreSQL “sorry, too many c | AWAITING CONSOLIDATED OWNER QA | PR #562 fef94117; local.py:51 CONN_MAX_AGE default 0 | Y retest, passive; no checklist row yet | Add one line to the consolidated checklist |
| #471 | LAI-ADV-LIFECYCLE-01a / Backend: authoritative lifecycle sta | COMPLETE CANDIDATE: technical acceptance only | PR #490 c1865814 | N | Lifecycle parent #470 lists children but no gates |
| #472 | LAI-ADV-LIFECYCLE-01b / Navigation: centralized adventure en | COMPLETE CANDIDATE: technical acceptance only | PR #489 747a2f7d | Optional device check of the dialog | Parent #470 gate record |
| #473 | LAI-ADV-LIFECYCLE-01c / Game Engine: checkpoints, attempt sc | REQUIRES ADDITIONAL DEVELOPMENT | PR #488 eb256335; no client call to entry/checkpoint/ in react/src or game/src | N | Documented deferral (W-5, G1, card X9DxI47t); needs client wiring or owner acceptance of deferral |
| #474 | LAI-ADV-LIFECYCLE-01d / Integration, regression and architec | COMPLETE CANDIDATE: technical acceptance only | PR #487 5d1653fa | N | Parent #470 gate record |
| #476 | QA-STAB-01 / QA Stabilization Sprint: preproduction readines | DEFERRED OR SUPERSEDED | Coordination card; the 17 stabilization PRs merged 2026-12-16 | N | Superseded by PRODUCTION_READINESS.md and the consolidated checklist |
| #485 | Object Interaction Engine - deep-space-nine | AWAITING INTEGRATION | PRs #558 a7502012, #642 8a1a2897; OIE registry and tests; flag VITE_LAI_OIE_ENABLED off | N now | Wiring OIE-05 to a scene needs separate approval |
| #486 | Learning Analytics Engine - deep-space-nine | AWAITING CONSOLIDATED OWNER QA | PR #559 123eaf20 via #596; LearningAnalyticsPanel mounted in ChildDashboard | Y one look. Covered: partly Session F (row unchecked) | ADR-095 acceptance is an owner decision; card text stale |
| #487 | Content Authoring and Publishing Engine - deep-space-nine | BLOCKED BY OWNER DECISION OR EXTERNAL DEPENDENCY | PR #560 59fcf64f via #596; registry, admin, commands only; no URLs or React | N | Owner decision: accept CAPE as a contract only (#633 item 6) |
| #488 | Architecture audit | COMPLETE CANDIDATE: technical acceptance only | PR #555 055b36ad; QPE audit doc | N | None |
| #489 | ADR-091 centralized engine boundary | COMPLETE CANDIDATE: technical acceptance only | PR #555; ADR-091 Proposed | N for text | ADR-091 acceptance is an owner decision |
| #490 | Quest lifecycle and state management | AWAITING INTEGRATION | PRs #555, #643; qpe_service.py; two server routes use the engine (objective complete, quest-journal) but no client or realm code calls them | N now | QPE-09 #496 integration |
| #491 | Centralized objective registry and evaluation | AWAITING INTEGRATION | PR #555; realm_integration.py registered in apps.py | N now | Same as #490 |
| #492 | Prerequisites, dependency graph, circular detection | AWAITING INTEGRATION | PR #555; graph validation in qpe_service.py | N now | Realm gameplay ignores the registry; client unwired |
| #497 | Player data preservation | AWAITING INTEGRATION | PR #555; preservation tests for the engine slice | N | Realm adoption |
| #498 | Django Admin | BLOCKED BY OWNER DECISION OR EXTERNAL DEPENDENCY | PRs #555, #596; admin.py is 5 lines and registers nothing | N | Owner decision: does the existing catalog Quest admin satisfy QPE-11 |
| #500 | Cross-realm progression | COMPLETE CANDIDATE: technical acceptance only | PRs #643 6ef64020, #555; owner decision 2026-12-30 accepts the slice independently | N for slice | Demo not delivered (#594); no production caller; #643 review is a PR comment, not a review state |
| #502 | Documentation | COMPLETE CANDIDATE: technical acceptance only | PR #555; QPE status docs | N | Add unmounted-client note (in #663) |
| #503 | Owner QA acceptance checklist | COMPLETE CANDIDATE: technical acceptance only | PR #555; checklist exists, never executed | It is the QA artifact; do not run per component | Several steps cannot run (journal unmounted) |
| #504 | Architecture audit | COMPLETE CANDIDATE: technical acceptance only | PR #556 ab7da67a; NBDE-00-architecture-audit.md | N | None |
| #505 | ADR-092 and public contracts | BLOCKED BY OWNER DECISION OR EXTERNAL DEPENDENCY | PR #556; ADR-092 Proposed | N | Owner acceptance of ADR-092; registry row via #668 |
| #506 | Centralized NPC runtime | AWAITING CONSOLIDATED OWNER QA | PR #556; apps/npcs 579 passed; NPC Manager serves four realms | Y. Covered: none (no NBDE session) | Step N5 |
| #507 | Behavior state machine | AWAITING CONSOLIDATED OWNER QA | PR #556; same | Y | Step N5 |
| #508 | Movement and waypoint integration | AWAITING CONSOLIDATED OWNER QA | PR #556; same | Y | Step N5 |
| #509 | Personality and persona integration | COMPLETE CANDIDATE: technical acceptance only | PR #556; server only | N | None |
| #510 | Centralized dialogue engine | AWAITING CONSOLIDATED OWNER QA | PR #556; same | Y | Step N5 |
| #511 | Bounded contextual memory | COMPLETE CANDIDATE: technical acceptance only | PR #556; server only | N | None |
| #512 | Animation and asset integration | AWAITING CONSOLIDATED OWNER QA | PR #556; same | Y | Step N5 |
| #513 | Audio and narration integration | AWAITING CONSOLIDATED OWNER QA | PR #556; same | Y | Step N5 |
| #514 | AI Engine and child-safety integration | COMPLETE CANDIDATE: technical acceptance only | PR #556; apps/npcs AI and safety tests pass; live Bedrock not run | N | None |
| #517 | NPC Manager and Django Admin improvements | COMPLETE CANDIDATE: technical acceptance only | PR #556; admin | N | None |
| #520 | Reference demonstrations | AWAITING CONSOLIDATED OWNER QA | PR #556; verified via seed content | Y browser demonstration | Step N5 |
| #522 | Documentation and Owner QA checklist | COMPLETE CANDIDATE: technical acceptance only | PR #556; NBDE-00-owner-qa-checklist.md exists | The 40 checks are unexecuted | Owner QA of NBDE-00 as a whole is open |
| #523 | Existing architecture audit | COMPLETE CANDIDATE: technical acceptance only | PR #557 ebcd1e62; docs/lwe/architecture-audit.md | N | None |
| #524 | ADR and public engine contracts | COMPLETE CANDIDATE: technical acceptance only | PR #557 ebcd1e62; ADR-093 decision text is in DECISIONS.md:5717 (Proposed); two cited file paths (docs/lwe/ADR-093-lwe.md, docs/decisions/ADR-093-lwe.md) do not exist | N | Docs follow-up: fix the two dead citations; ADR-093 acceptance is the owner's |
| #525 | Centralized world clock | AWAITING INTEGRATION | PRs #557, #644 d8e2230e; one realm behind VITE_LAI_LWE_ENABLED | N now | Realm adoption, flag decision |
| #526 | Day/night cycle | AWAITING CONSOLIDATED OWNER QA | PR #644; Bay only, flag off | Y one look. Covered: none | LWE Bay step |
| #527 | Dynamic lighting | AWAITING CONSOLIDATED OWNER QA | PRs #557, #644; Bay lighting only | Y, same step | LWE Bay step; partial scope |
| #528 | Weather system | AWAITING INTEGRATION | PR #557; engine weather modules predate LWE and North Pole snow ships through the engine bridge (north_pole_layout.py:2127); no realm uses the LWE profile or clock-driven weather | N now | Realm adoption |
| #529 | Atmospheric effects | AWAITING INTEGRATION | PR #557; engine particle and atmosphere modules predate LWE; no realm uses the LWE-driven effects | N now | Realm adoption |
| #530 | Environmental audio | AWAITING INTEGRATION | PR #557; no realm wires it | N now | Realm adoption |
| #531 | Seasonal environments | AWAITING INTEGRATION | PR #557; seasonFrom is defined in game/src/environment/livingWorld.ts; no other importer found (consumer claim from LAI-10 unverified) | N now | Realm adoption |
| #532 | Environmental event lifecycle | AWAITING INTEGRATION | PR #557; envEvent.ts no caller | N now | Realm adoption |
| #533 | Persistent environmental transformations | AWAITING INTEGRATION | PR #557 | N now | Realm adoption plus a real-consequence check |
| #536 | Foundational engine integration | COMPLETE CANDIDATE: technical acceptance only | In PR #557 ebcd1e62; docs/lwe/ticket-manifest.md l.45-48 marks it Complete | N | None |
| #538 | Centralized realm environment profiles | COMPLETE CANDIDATE: technical acceptance only | In PR #557 ebcd1e62; docs/lwe/ticket-manifest.md l.45-48 marks it Complete | N | None |
| #539 | Django Admin and content configuration | COMPLETE CANDIDATE: technical acceptance only | In PR #557 ebcd1e62; docs/lwe/ticket-manifest.md l.45-48 marks it Complete | N | None |
| #540 | React and Three.js runtime | AWAITING CONSOLIDATED OWNER QA | LWE-18; client flag default off; no server LWE flag | Y one flag-on step. Covered: Session E, one step | LWE Bay step |
| #569 | P1 / Owner QA - Storykeeper Castle fullscreen Keeper Quill p | AWAITING CONSOLIDATED OWNER QA | PR #565 aab324e7 in #566 3ad87984; jsdom only | Y real viewport, fullscreen on and off | Castle step |
| #570 | P0 / Owner QA - Storykeeper Castle primary Realms entry open | AWAITING CONSOLIDATED OWNER QA | PR #564 58a106fc in #566 3ad87984; no Sprout exception row in destinations.ts | Y. #671 2e: optional | Castle step |
| #572 | Contracts, reuse audit and LAI-Humanoid-v1 provisional rig s | COMPLETE CANDIDATE: technical acceptance only | PRs #571 dd8344ac, #597, #602; CAE contract docs | N | #571 lists children only in its 2026-12-31 snapshot comment and no per-child gate; rig spec provisional until Finn |
| #573 | Rig Registry and rig/animation compatibility validation | AWAITING INTEGRATION | CAE rig registry on main via #597; 455 CAE tests passed | N | LAI-13 integrated-head run |
| #574 | Appearance registry: definitions, parts (skins, clothing, ac | AWAITING INTEGRATION | CAE appearance registry on main | N | LAI-13 integrated-head run |
| #575 | Server-authoritative avatar selection, unlock validation and | AWAITING INTEGRATION | CAE selection and unlocks on main | Session B B-S4-5, B-S4-6 (no result) | LAI-13 integrated-head run |
| #576 | CAPE and Asset Library integration for characters (publish,  | AWAITING INTEGRATION | CAE publishing on main | Session B B-S3-4, B-S3-9, B-S5-2, B-S5-3 (no result) | LAI-13 integrated-head run |
| #578 | Runtime: shared animation library across compatible rigs, re | AWAITING CONSOLIDATED OWNER QA | PR #609 eb885290 | Y real GPU and tablet. Session B B-S2-2, B-S2-4 | CAE package |
| #579 | Runtime: skins, modular clothing, accessories and attachment | AWAITING CONSOLIDATED OWNER QA | PR #609 | Y. Session B B-S2-1, B-S4-3 | CAE package |
| #580 | Character and Avatar Manager (admin): rigs, models, animatio | AWAITING CONSOLIDATED OWNER QA | PRs #597, #630 c346923f | Y staff UI. Session B B-S3-1..11 | CAE package; row B-S3-10 still says draft PR #630 (stale) |
| #581 | Player avatar customisation UX: curated options, preview, pe | AWAITING CONSOLIDATED OWNER QA | PRs #610, #608, #593 | Y. Session B B-S4-1..7 | CAE package |
| #586 | seed_all | COMPLETE CANDIDATE: technical acceptance only | PRs #598 e2aa8595, #599 567afc63; seed_all tests; apps/core 257 passed at #664 head | Limited: Session C setup step | Card text says #599 draft (stale) |

## What this record does not claim

- It does not mark any Owner QA passed, any card Owner Accepted or Complete, or anything Production Ready.
- It does not claim COPPA compliance or legal sufficiency of any child-data control.
- It does not claim that any feature flag is on in any deployed environment. Nothing was deployed.
- Per-card confidence differs: paths, PR states and merge SHAs were read on main; per-realm wiring was read
  from code and searches, not a browser; LAI-12 did not open the code behind each NBDE card; Trello card
  text and comments were read through read-only agents and not all re-read by LAI-14.
- Parent cards #371, #503 and the NBDE epic, LAI-NAV-02 and #283 were not read by the agents who cite them,
  so whether they list children and gates is UNVERIFIED; the parents that were read are named above.

