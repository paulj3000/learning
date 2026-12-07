# LAI 18: Development Complete audit (2026-12-05)

- **Audit baseline:** `origin/main` `215696473fc8471da7e0f5a7791899594bceb3ba` (merge of #261), fetched 2026-12-05T23:08:46Z. CI ("CI"
  workflow: typecheck, lint, format, unit, build, end-to-end, Django on PostgreSQL) green on it.
- **Auditor:** LAI 18, branch `feature/lai-18-project-audit`. Read-only on git and GitHub; Trello
  updates only on Development Complete cards, as authorized in the LAI 18 assignment.
- **Status:** audit report. Nothing here is owner acceptance. No PR was merged or closed, no
  GitHub issue changed, no AWS call made, no application source changed.

## 1. Scope and method

Every card in 🧪 Development Complete at the start of the audit was audited: **101 cards** (the
2026-12-05 review baseline said 98; three more arrived after it). For each card LAI 18 read the
current description and comments in Trello, then checked GitHub:

- PR state, merge commit and CI check rollup (`gh pr view`);
- whether the named implementation commit or merge commit is an ancestor of `main`
  (`git merge-base --is-ancestor`);
- whether the deliverable files exist on `main` (`git ls-tree`, `git show`, `git grep`);
- the acceptance criteria against what is on `main`;
- recorded owner acceptance (Trello comments, `docs/DECISIONS.md`, status and QA files).

Agent completion claims, closed issues, existing branches, open PRs and passing tests were
not accepted as proof on their own. The work ran in five themed batches (engine, scoring and
Treasure Rush 2.0, asset processing, platform and auth, movement and castle); each batch result
was checkpointed before Trello was touched. LAI 18 reviewed every batch and changed four
classifications (section 4).

## 2. Results

| Class | Meaning | Cards | Trello action |
|---|---|---|---|
| A | Complete | 1 | moved to ✅ Complete |
| B | Owner QA | 78 | moved to 👀 Owner QA |
| C | Awaiting Merge | 14 | stays in 🧪 Development Complete |
| D | Rework Required | 2 | moved to 🔧 Rework Required |
| E | Blocked | 5 | moved to 🚧 Blocked |
| F | Superseded or Duplicate | 0 | none in this list |
| G | Insufficient Evidence | 1 | stays in 🧪 Development Complete |
| | **Total** | **101** | |

Every audited card received one structured "LAI 18 audit" comment (date, audited SHA, previous
and new status, classification, PRs and issues, implementation, test and CI evidence, remaining
owner QA, dependencies, owner decisions and the reason). Descriptions, checklists, labels,
priorities and earlier comments were not changed. Trello update outcome per card is in the
table and the CSV.

### Trello counts

| List | 2026-12-05 review baseline | Before LAI 18 (23:08Z) | After LAI 18 |
|---|---|---|---|
| Backlog | 82 | 82 | 82 |
| Ready for Development | 41 | 38 | 38 |
| In Development | 11 | 11 | 11 |
| Development Complete | 98 | 101 | 15 |
| Owner QA | 22 | 22 | 100 |
| Rework Required | 2 | 2 | 4 |
| Ready to Merge |  | 0 | 0 |
| Complete | 84 | 84 | 85 |
| Blocked | 26 | 26 | 31 |
| **Total** | 366 | 366 | 366 |

The baseline numbers are the 2026-12-05 project review snapshot. "Before" was read from Trello
at the audit timestamp.
"After" is "before" plus the 101 applied LAI 18 updates. All 101 comments and 86 moves
succeeded with no skips, and Development Complete (15) and Rework Required (4) were re-read live
afterwards. Other agents may have changed other lists in the meantime.

### Policy conflicts (reported, not resolved)

- **Moving to Complete and Owner QA.** `CLAUDE.md` section 0 says agents never mark Complete,
  and `trello-workflow.md` lists the owner as the actor for Development Complete to Owner QA and
  to Complete. The LAI 18 assignment from the owner explicitly authorizes both moves for
  evidence-backed cards. Owner decisions take precedence, so LAI 18 followed the assignment, but
  conservatively: only #231 (test-only, no owner gate) went to Complete. The owner may reverse
  it. The policy documents should record whether audit agents may make these moves.
- **Trello "complete" flags.** #90 AMP-02, #91 AMP-03 and #93 AMP-05 already had Trello's
  `complete` and `dueComplete` flags set (owner instruction of 2026-11-11). They now sit in
  Owner QA with the flag still set; LAI 18 did not change it.
- **Comment truncation.** Some long fields in the Trello comments end in "…" (a length cap). The
  full text is in this report and the CSV.

### Why so few cards are Complete

1 card qualifies as A. Almost every card's implementation **is** on `main` (the audit
verified 79 as fully present and
8 as partly present), but the board policy
(`docs/engineering/trello-workflow.md`, `definition-of-done.md`) makes Complete an owner-accepted
state, and no owner acceptance is recorded for any of these cards. Gameplay, visual, device,
Admin and live-infrastructure checks are owner gates. Those cards are therefore B, with QA steps
in `LAI18_OWNER_QA_CHECKLIST.md`. The one A is a test-only defect with no owner gate.

## 3. Cards by disposition

### A: moved to Complete

| Card | Task | Class | On main | AC met | PRs | Trello update | Reason |
|---|---|---|---|---|---|---|---|
| [#231](https://trello.com/c/9OdaKlbs/231-lai-core-t231-defect-treasurerushaudiotesttsx-one-load-timeout-cascades-into-37-failures) | LAI-CORE-T231 | A | yes | yes | #44 MERGED | ok | Test-isolation fix (ecff0a9a) is on main and the guard is visible in the file; no timeout/retry change. It is a test-only defect without owner-approval requirements, and main CI is green. |

### B: moved to Owner QA

| Card | Task | Class | On main | AC met | PRs | Trello update | Reason |
|---|---|---|---|---|---|---|---|
| [#23](https://trello.com/c/nz6LLF8g/23-lai-aqs-025-026-027-ai-question-studio-acceptance-and-queue) | LAI-AQS-025/026/027 | B | partial | partial | #269 OPEN draft; #3 MERGED | ok | 025/026 are owner-accepted per the tracker on main and 027 code is on main (98dd9dc). What remains is owner-only (prices, instance-role rerun, quality judgment) plus the docs/test reconciliation in draft PR #269. Card is largely a duplicate of #67/#42 and could be consolidated. |
| [#27](https://trello.com/c/yo1v8rL0/27-lai-2001-2305-threejs-conversion-audit) | LAI-2001-2305 audit | B | yes | yes | #113 MERGED; #202 MERGED; #241 MERGED; #261 MERGED | ok | Audit documents are on main via merged #113/#202/#241/#261. The card explicitly waits for owner review of the audit, which is not recorded. Note: it is outside this batch's backend theme but was assigned here. |
| [#42](https://trello.com/c/oQylx6yH/42-lai-aqs-027-durable-background-queue-for-ai-question-studio) | LAI-AQS-027 | B | yes | partial |  | ok | Implementation and tests are on main via 98dd9dc under the owner-chosen Lambda/SQS architecture. Only live AWS verification (owned by #54, gated on dev deployment #26) and owner acceptance remain. |
| [#44](https://trello.com/c/N5lWZeq4/44-lai-lambda-001-shared-processing-library-and-job-contracts) | LAI-LAMBDA-001 | B | yes | yes | #40 CLOSED; #41 CLOSED draft; #42 CLOSED draft; #71 MERGED | ok | Library, contracts and tests are on main via owner-merged #71 with green CI and EC2 full-unit. The card itself says it stays Development Complete until owner acceptance; no owner acceptance recorded. Could move to A on owner sign-off since live verification is tracked separately in LAI-LAMBDA-011. |
| [#45](https://trello.com/c/PDHxtgBP/45-lai-lambda-002-glb-validator-and-metadata-extractor) | LAI-LAMBDA-002 | B | yes | yes | #41 CLOSED draft; #42 CLOSED draft; #71 MERGED | ok | Validator, parity tests and docs are on main via #71 with green CI. Remaining is owner acceptance and live acceptance (011); nothing deployed. |
| [#46](https://trello.com/c/ckPzB21a/46-lai-lambda-003-local-worker-storage-adapters-and-lambda-runtime-parity) | LAI-LAMBDA-003 | B | yes | partial | #41 CLOSED draft; #42 CLOSED draft; #71 MERGED | ok | Local/inline runtime and zip worker are on main with tests. Lambda-runtime parity is by construction and tests only; live parity is LAI-LAMBDA-011 and needs owner-authorized deployment. |
| [#47](https://trello.com/c/tMJsWpFd/47-lai-lambda-004-django-processingjob-models-and-api-admin-status) | LAI-LAMBDA-004 | B | yes | yes | #41 CLOSED draft; #42 CLOSED draft; #71 MERGED | ok | Job model, outbox and consumer are on main via #71 with migration checks clean. Remaining is owner acceptance; live DB outage/redrive drills are LAI-LAMBDA-011. |
| [#48](https://trello.com/c/cgbkYzMc/48-lai-lambda-005-aws-infrastructure-s3-sqs-and-lambda-workers) | LAI-LAMBDA-005 | B | yes | partial | #41 CLOSED draft; #42 CLOSED draft; #71 MERGED | ok | Infrastructure code and synth tests are on main; deploy jobs skip because gate variables are unset. The deliverable can only be verified by an owner-authorized deployment, which is a live-infra gate. |
| [#49](https://trello.com/c/SYUqyvWM/49-lai-lambda-006-s3-upload-queue-dispatch-and-completion-integration) | LAI-LAMBDA-006 | B | yes | partial | #41 CLOSED draft; #42 CLOSED draft; #71 MERGED | ok | Integration code and tests are on main; local demo exercised the flow with in-memory SQS/S3. Only live end-to-end verification and owner acceptance remain. |
| [#50](https://trello.com/c/WQAi4PAi/50-lai-lambda-007-django-asset-library-validation-results-and-release-gates) | LAI-LAMBDA-007 | B | yes | yes | #42 CLOSED draft; #71 MERGED; #84 MERGED | ok | Admin result display and publish gate are on main with tests. It is a staff-facing Admin UI that has not had owner QA; no owner acceptance recorded. |
| [#51](https://trello.com/c/r7BVm0fV/51-lai-lambda-008-sound-manager-audio-validation-and-transcoding-worker) | LAI-LAMBDA-008 | B | yes | partial | #43 CLOSED draft; #71 MERGED | ok | Phase 1 is on main via #71 with tests; phase 2 is a separate card. Only owner acceptance and live verification remain. |
| [#52](https://trello.com/c/ga6LzukZ/52-lai-lambda-009-npc-manager-animation-inspection-and-mapping-assistance) | LAI-LAMBDA-009 | B | yes | partial | #43 CLOSED draft; #71 MERGED | ok | Code and unit tests are on main. The card explicitly requires a manual NPC upload QA pass, which has not been recorded, so it waits on owner QA. |
| [#84](https://trello.com/c/Bly5qEcy/84-lai-infra-001-inventory-current-infrastructure-definitions) | LAI-INFRA-001 | B | yes | partial | #7 MERGED | ok | Deliverable doc is on main via owner-approved PR #7. Remaining items are owner-only: the read-only AWS verification and the missing YAML file, which the card itself said to request if absent. |
| [#86](https://trello.com/c/gdwR5KXG/86-lai-infra-003-reconcile-target-domains-hosting-and-security-design) | LAI-INFRA-003 | B | yes | partial | #9 MERGED | ok | Design and gated code are on main and tested. Remaining items are owner decisions and live DNS/cert rollout, which LAI 05 recommends moving to #82. |
| [#87](https://trello.com/c/ehsOJaqJ/87-lai-infra-004-reconcile-deployment-automation-ownership) | LAI-INFRA-004 | B | yes | yes | #10 MERGED | ok | Decision and gated workflows are on main; the owner made the architecture decision but has not recorded acceptance of the card, and live runs are pending. Card waits only on owner acceptance per LAI 05. |
| [#88](https://trello.com/c/TiDQBFa0/88-lai-infra-005-validate-reconciliation-and-open-owner-review-pr) | LAI-INFRA-005 | B | yes | partial | #11 MERGED | ok | The report is on main (#11) and only owner review remains. LAI 18 override E→B: the unfixed credential (C9) is a separate security item, being removed in open PR #271, and does not block review of this report. |
| [#90](https://trello.com/c/nAQAGfRN/90-amp-02-remove-amplify-auth-client-retain-cognito) | AMP-02 | B | yes | partial | #15 MERGED; #35 MERGED; #30 MERGED | ok | Direct Cognito client is on main with guard tests and no Amplify runtime dependency. Remaining: live sign-in/refresh QA with a real test parent and owner approval to protect the Cognito pool, which is a significant data-loss risk. |
| [#91](https://trello.com/c/1LpWgmvW/91-amp-03-complete-appsync-amplify-data-to-django-rest-migration) | AMP-03 | B | yes | partial | #15 MERGED; #35 MERGED | ok | Django-only data path is on main and tested; AppSync runtime removed. What remains is an owner data-import decision and verification on a deployed environment. |
| [#93](https://trello.com/c/NdqpprPr/93-amp-05-remove-amplify-functions-and-ai-runtime-dependencies) | AMP-05 | B | yes | partial | #15 MERGED; #35 MERGED | ok | Source removal and Django replacements are on main with tests. Remaining acceptance is live infra verification, which depends on the blocked dev deployment (#26). |
| [#109](https://trello.com/c/0PNa2O8g/109-lai-jmp-01-shared-3d-jump-controller-physics-standard-adventure-movement) | LAI-JMP-01 | B | yes | partial | #26 MERGED; #44 MERGED | ok | Controller merged to main via integration PR #44 (09bf988e) and lives in @lai/game-engine. Only unit evidence exists; no owner QA or acceptance recorded. Remaining work is device/browser gameplay QA. |
| [#110](https://trello.com/c/ovCNSi03/110-lai-jmp-02-platforms-checkpoints-safe-respawn) | LAI-JMP-02 | B | yes | partial | #37 CLOSED; #44 MERGED; #39 MERGED | ok | PR #37 closed but its commits are on main through #44. Unit tests cover checkpoint selection; the playable course completion has not been owner-verified. |
| [#111](https://trello.com/c/6Ax6XouK/111-lai-jmp-03-treasure-cove-pirates-leap-vertical-slice) | LAI-JMP-03 | B | yes | partial | #38 CLOSED; #39 MERGED; #44 MERGED | ok | Content and code merged via #39/#44, including the TR-21 bridge-refresh fix. The card's acceptance is a human walkthrough on desktop and mobile, which has no recorded result. |
| [#127](https://trello.com/c/4dIJJdDW/127-lai-jmp-01a-third-person-player-avatar-follow-camera-jump-animations-follow-up-to-lai-jmp-01) | LAI-JMP-01a | B | yes | partial | #27 CLOSED; #44 MERGED | ok | Delivered via #44. Acceptance is visual (transitions, no wall clipping), with no owner QA recorded. |
| [#135](https://trello.com/c/CLvik3L0/135-lai-core-t135-shared-player-running-sprinting) | LAI-CORE-T135 | B | yes | partial | #29 CLOSED; #44 MERGED | ok | Running/sprinting merged through #44 with unit tests. Owner QA is an explicit acceptance criterion and has not been recorded. |
| [#137](https://trello.com/c/WkboJVve/137-lai-core-t137-treasure-rush-environment-assets-tropical-scenery-and-pirate-props) | LAI-CORE-T137 | B | yes | partial | #36 MERGED; #39 MERGED; #44 MERGED | ok | Implementation is merged to main; the card's own AC includes three owner visual acceptance items that are open. Licence caveat: the supplied License.txt names a different Quaternius pack; the owner's written confirmation is the recorded authority. |
| [#138](https://trello.com/c/9MwiKO7q/138-lai-core-t138-asset-manager-configurable-collision-profiles) | LAI-CORE-T138 | B | yes | partial | #44 MERGED; #59 MERGED; #82 MERGED; #96 MERGED | ok | Merged to main with tests and docs; extended by #59/#82/#96. The card requires owner browser QA, which is not recorded. |
| [#139](https://trello.com/c/HRdBoIGx/139-lai-core-t139-p0-third-person-avatar-drifts-away-from-the-camera-when-blocked) | LAI-CORE-T139 | B | yes | partial | #44 MERGED | ok | The fix is on main via #44 with regression tests. The defect was found in owner QA and needs the owner's re-test to close. |
| [#141](https://trello.com/c/n98jjoMe/141-lai-core-t141-p1-campfire-model-integration-kenney-survival-kit) | LAI-CORE-T141 | B | yes | partial | #36 MERGED; #44 MERGED | ok | Code is on main with tests and a clean CC0 licence record. The owner-run import and visual QA the card names are outstanding. |
| [#142](https://trello.com/c/Yc6tlxqO/142-lai-core-t142-p1-feather-model-incorrectly-renders-as-a-key) | LAI-CORE-T142 | B | yes | partial | #36 MERGED; #44 MERGED | ok | The defect fix (pickups no longer drawn as keys) is on main with tests. Licence decision was made (keep stand-in), so only owner visual QA of the fix remains. |
| [#143](https://trello.com/c/hj71jv81/143-lai-lambda-013-asset-thumbnail-generation-and-image-conversion-worker) | LAI-LAMBDA-013 | B | yes | partial | #71 MERGED | ok | Parent card; both approved children are on main via #71 but neither is owner-accepted. Classify with children (B); close after 013a and 013b accepted. |
| [#146](https://trello.com/c/gqhAK3zt/146-sc-jmp-03-the-painted-words-educational-jumping) | SC-JMP-03 | B | yes | partial | #44 MERGED | ok | Implementation is on main and unit-tested. No owner acceptance; LAI 02 routes it to owner rows P-8/P-10. |
| [#160](https://trello.com/c/KNWgTpDq/160-sc-jmp-18-accessibility-and-age-band-movement-difficulty) | SC-JMP-18 | B | yes | partial | #44 MERGED | ok | Band rules are on main with tests that pin them to manifests. Remaining is the owner's Sprouts playtest decision and Q-12 check. |
| [#162](https://trello.com/c/CXw97vR3/162-sc-jmp-20-storybook-movement-integration-and-acceptance) | SC-JMP-20 | B | yes | partial | #267 OPEN draft | ok | Code and unit evidence are on main; PR #267 is a docs-only status record (can be merged at integration). Only owner browser/device acceptance remains. |
| [#173](https://trello.com/c/ymxSplYl/173-lai-lambda-008b-audio-transcoding-and-loudness-normalization-ffmpeg-008-phase-2) | LAI-LAMBDA-008b | B | yes | partial | #71 MERGED | ok | Implementation is on main with x86 real-FFmpeg tests. The remaining items are an arm64 layer build (recipe exists, needs arm64 runner) and owner-run DEV acceptance; control LAI_AUDIO_TRANSCODING stays off. |
| [#174](https://trello.com/c/t4yKfOjM/174-lai-lambda-013a-image-conversion-and-image-thumbnails-pillow-image-function) | LAI-LAMBDA-013a | B | yes | partial | #71 MERGED | ok | Implementation is on main via #71 with tests and a hash-pinned aarch64 bundle. Only live measurement/acceptance and owner sign-off remain. |
| [#175](https://trello.com/c/JIXPGmN1/175-lai-lambda-013b-glb-thumbnails-for-staff-asset-previews) | LAI-LAMBDA-013b | B | yes | partial | #71 MERGED | ok | Capture page and tests are on main, but the visual browser acceptance the card requires has not been run. Owner visual QA is the only remaining gate. |
| [#176](https://trello.com/c/UIrEqtdP/176-lai-lambda-014-shared-derived-artifact-storage-review-and-promotion) | LAI-LAMBDA-014 | B | yes | yes | #71 MERGED | ok | Foundation is on main via owner-merged #71 with full-unit pass. Remaining is owner acceptance and live verification of create-only writes. |
| [#201](https://trello.com/c/ZOB6w4DK/201-ge-100-game-engine-core-unified-points-scoring-and-progression) | GE-100 | B | yes | yes | #44 MERGED | ok | All child deliverables are verified on main and the P0 regression verification is recorded; the economy is default-off. What remains is purely owner decisions (economy ADR vs Accepted ADR-011 part A, policy approval, legacy quest, jumps, backfill), with no owner acceptance recorded. Epic should stay open until the own… |
| [#204](https://trello.com/c/daXbyyeL/204-ge-101-scoring-audit-and-shared-contracts) | GE-101 | B | yes | yes | #44 MERGED | ok | Docs-and-contracts card with owner_approval_required false; all three acceptance items are files verified on main, and the contract is in use by realm adapters and engine parity tests that pass in main CI. No owner gate is attached to this child specifically (economy gates sit on GE-100/102/105/107). LAI 18 override A… |
| [#205](https://trello.com/c/ON3cW95P/205-ge-102-scoring-versioned-policies-and-django-admin) | GE-102 | B | yes | yes | #44 MERGED | ok | Implementation and its guard tests are on main and the development ACs are met. The card itself records owner_approval_required: true for activating any non-development economy, and no owner approval exists; Django Admin was never walked in a browser. |
| [#206](https://trello.com/c/YMdpSaz0/206-ge-103-scoring-append-only-award-ledger) | GE-103 | B | yes | yes | #44 MERGED | ok | Backend-only card with owner_approval_required false; ledger code and the concurrency/append-only tests that prove each AC are verified on main and pass in CI and the 2026-12-04 P0 run. No UI or gameplay QA applies; it awards nothing while scoring is off. LAI 18 override A→B: held with GE-100 for the owner's ADR-011 e… |
| [#207](https://trello.com/c/dCpdlX7b/207-ge-104-scoring-server-validation-trust-boundary-and-scoring-api) | GE-104 | B | yes | yes | #44 MERGED | ok | Security/API card with owner_approval_required false; all four ACs map to tests on main that pass, and the earlier P0 tenant-isolation defect (GE-090-D1) is fixed on main (ba4acdf0). Deferred authoritative jumps are documented as an owner option, not a card AC. LAI 18 override A→B: held with GE-100 for the owner's ADR… |
| [#208](https://trello.com/c/Kw9AAouP/208-ge-105-scoring-xp-levels-learning-points-and-subject-mastery) | GE-105 | B | yes | yes | #44 MERGED | ok | Code and tests are on main and development ACs are met, but the card is explicitly owner_approval_required (provisional thresholds/values) and XP/levels conflict with Accepted ADR-011 part A until the owner decides the draft economy ADR. No owner approval recorded. |
| [#209](https://trello.com/c/HKg6VOaU/209-ge-106-scoring-achievements-trophies-and-adventure-stars) | GE-106 | B | yes | yes | #44 MERGED | ok | Implementation verified on main with tests for each AC. Although the card says owner_approval_required false, the completion report itself makes showing stars contingent on the owner economy decision and the projection is invisible while scoring is off; no owner acceptance is recorded, so it is not safely A. |
| [#210](https://trello.com/c/f8Jv36XK/210-ge-107-scoring-virtual-currency-coins-and-reward-stacking) | GE-107 | B | yes | yes | #44 MERGED | ok | Code and tests on main meet the development ACs. The card records owner_approval_required: true (any currency is an ADR-011 economy decision) and no approval exists, so only the owner decision remains. |
| [#211](https://trello.com/c/VknuGxvx/211-ge-108-scoring-react-scoring-hud-results-and-parent-dashboard) | GE-108 | B | yes | yes | #44 MERGED | ok | Unit ACs met and code verified on main, but the UI has never been rendered in a browser (scoring is off everywhere) and the orchestrator text says automated tests do not replace real-device/owner QA. Remaining work is human browser/a11y QA, which in turn needs the economy decision or a dev-only enable. |
| [#212](https://trello.com/c/yxKpjgWC/212-ge-109-scoring-migrations-backfill-and-realm-compatibility-adapters) | GE-109 | B | yes | yes | #44 MERGED | ok | Deliverables and tests are on main and the previously skipped Firepeak Heart / North Pole drift checks now run and pass. The card is owner_approval_required for any production backfill and MIGRATION_PLAN.md marks every deployed step as an owner approval; none recorded. |
| [#213](https://trello.com/c/6LfuAIwf/213-ge-110-scoring-regression-and-acceptance) | GE-110 | B | yes | partial | #44 MERGED | ok | The stated ACs (unit tests pass; browser gates deferred and listed) are met and the previously outstanding P0 verification is now recorded. A dedicated owner-QA acceptance checklist for scoring was not found under docs/scoring (minor gap), and owner acceptance is absent. |
| [#215](https://trello.com/c/mZnH7YkO) | GE-002..GE-007 | B | yes | partial | #44 MERGED | ok | All commits are on main via PR #44 and files exist; tests run in CI (green on current main). Card requires owner approval and GE-006's owner decisions (ADR number, LAI-2003) are still open per decisions.md. Only owner decisions/acceptance remain. |
| [#216](https://trello.com/c/xkAWBWWt) | GE-020..GE-028 | B | yes | yes | #44 MERGED; #57 MERGED; #235 MERGED | ok | Deliverables are on main and unit-tested in CI. Card's own YAML says no owner approval, but the completion record lists owner QA of movement feel and the parent Engine 1.0 acceptance as outstanding. Gameplay-feel items need human QA. |
| [#217](https://trello.com/c/euOhHwqG) | GE-030..GE-035 | B | yes | yes | #44 MERGED | ok | Camera, animation and character modules with tests are on main through #44. Remaining items are owner camera-feel QA and Engine 1.0 acceptance. |
| [#218](https://trello.com/c/JLK2InCb) | GE-040..GE-046 | B | yes | yes | #44 MERGED; #239 MERGED | ok | Components and their tests are on main; the follow-up test PR #239 also merged green. Only owner/Engine 1.0 acceptance remains; components are exercised in Pirate's Leap and Firepeak gameplay. |
| [#219](https://trello.com/c/bRZ66EWD) | GE-050..GE-056 | B | yes | yes | #44 MERGED | ok | SDK and validator code and tests are on main. No gameplay QA needed, but the card status and completion record list owner acceptance (Engine 1.0, Proposed) as the only remaining item; conservative B rather than A. |
| [#220](https://trello.com/c/YsrUdWFC) | GE-060..GE-063 | B | yes | yes | #44 MERGED; #200 MERGED | ok | GameHost, dev-only route and debug overlays are on main with tests. Owner acceptance remains per card; a production build check for the absent playground chunk is part of Engine 1.0 gates. |
| [#221](https://trello.com/c/3M8AAV14) | GE-070 | B | yes | partial | #44 MERGED; #36 MERGED | ok | Migration commits and evidence are on main via #44 (and #36). The card requires owner approval and owner QA; neither is recorded. |
| [#222](https://trello.com/c/MgQhAE0M) | GE-071 | B | yes | partial | #44 MERGED | ok | All Pirate's Leap commits including the parity audit and D4 fix are ancestors of main. Owner gameplay QA is required by the card and not recorded. |
| [#226](https://trello.com/c/4vKfRLjv) | GE-075 | B | yes | partial | #44 MERGED | ok | Definition-stage deliverables are on main with parity tests. Remaining: owner must accept the narrowed scope (swap in GE-076) and accept the card; no engineering left in the redefined scope. |
| [#229](https://trello.com/c/u1lAWeAg) | TR-21 | B | yes | yes | #36 MERGED; #64 MERGED; #74 MERGED; #97 MERGED | ok | Preparation deliverables and fixes are on main; card YAML says no owner approval, so the prep scope alone could be A. But LAI 01 tied TR-21 acceptance to the Treasure Rush release playthrough, which is not recorded; conservative B. Audio section of the release checklist is blocked separately. |
| [#230](https://trello.com/c/xjfcyUma) | GE-065 | B | yes | yes | #44 MERGED | ok | Bridge code is on main and used by Treasure Cove, Firepeak and North Pole. Card lists owner (Engine 1.0) acceptance as the only remaining item; live behaviour is QA'd through the realm playthroughs. |
| [#232](https://trello.com/c/PiCJcRUZ) | GE-066 | B | yes | yes | #44 MERGED | ok | All GE-066 commits are on main. Presentation (crumble blink, telegraph ring, weather views) is visual and needs owner QA; owner acceptance not recorded. |
| [#234](https://trello.com/c/jUueOR1J) | GE-067 | B | yes | yes | #44 MERGED | ok | Code and tests on main via #44. No child-visible gameplay change, but the card awaits owner acceptance as part of the engine; conservative B. |
| [#236](https://trello.com/c/xxgebW54) | GE-068 | B | yes | yes | #44 MERGED | ok | Implementation is on main. Staff tuning in Django Admin and the barrel model look are verifiable only by owner/staff QA; owner acceptance not recorded. |
| [#237](https://trello.com/c/C9uAhneQ) | GE-069 | B | yes | yes | #44 MERGED | ok | Commit is on main with tests. Owner audible check in Pirate's Leap remains; it may depend on audio assets being present. |
| [#238](https://trello.com/c/VoJ79N8E) | GE-L14 | B | yes | partial | #44 MERGED | ok | All commits are on main. Visual weather parity and Heart-stone carry need owner browser QA; residual Low items are moved to other tracking. |
| [#243](https://trello.com/c/VD4zv7WN) | GE-090-D7 | B | yes | partial | #63 MERGED; #61 CLOSED draft | ok | Fixes for all four clusters are on main and verified in source. Remaining: owner decision on the camera button and a fresh authorized full acceptance run on current main; nothing to rework. |
| [#245](https://trello.com/c/3NHGO8VH) | GE-L16 | B | yes | partial | #59 MERGED; #78 MERGED; #92 MERGED | ok | Merged via #59 with green CI and docs follow-ups merged. Remaining are owner-authorized live audit on DEV and owner gameplay acceptance. |
| [#246](https://trello.com/c/u2QXpcEM/246-lai-core-t246-lai-07-asset-library-w2-centralized-dependency-registry-npcs-avatars-sound-releases-realm-placements) | LAI-CORE-T246 | B | yes | partial | #65 MERGED; #80 MERGED; #81 MERGED; #85 MERGED; #86 MERGED; #87 MERGED; #88 MERGED; #89 MERGED; #91 MERGED | ok | All W2 PRs are merged to main with tests and EC2 evidence. The repo defines nine owner acceptance checks that have not been recorded. |
| [#247](https://trello.com/c/KdBDwiPC/247-lai-core-t247-lai-07-agent-4-bundled-typescript-asset-references-are-invisible-to-django-dependency-tracking-defect-design) | LAI-CORE-T247 | B | yes | partial | #70 MERGED; #75 MERGED; #77 MERGED; #78 MERGED; #88 MERGED; #92 MERGED | ok | Implementation is merged with the owner's design decisions recorded. The card marks owner approval as required and none is recorded. |
| [#249](https://trello.com/c/IsLxipfg) | GE-090-D8 | B | yes | partial | #67 MERGED | ok | Fix merged and still present on main; browser acceptance was green on the PR head. Phone-landscape device check and owner acceptance remain. |
| [#251](https://trello.com/c/whL8mONG/251-lai-eng-003-faster-unit-tests-pytest-xdist-and-test-speed-follow-ups) | LAI-ENG-003 | B | yes | partial |  | ok | Core scope is on main and CI is green and faster. It landed via direct commits outside the PR process with a CI change that needed separate approval, so owner review/ratification is the remaining gate; follow-ups are separate tickets. |
| [#253](https://trello.com/c/f81TLw3C) | GE-L17 | B | yes | partial | #94 MERGED; #96 MERGED | ok | Merged via #94 with green CI and the castle archway regression test on main. Behaviour change in Treasure Cove (ruins jambs now block) needs owner gameplay confirmation. |
| [#264](https://trello.com/c/66qzX8EF/264-lai-2201-welcome-harbor-3d-hub-parity-the-12-phaser-harbor-interactions-and-its-two-phaser-only-discoveries) | LAI-2201 | B | yes | partial | #126 MERGED | ok | PR #126 merged (6d5852fa) and the manifest uses the Phaser interaction table directly. Status file on main says NOT owner accepted; only owner browser QA remains. |
| [#266](https://trello.com/c/6d5Cb9xM/266-lai-2205-dragons-sanctuary-3d-gaps-egg-interaction-exit-unlock-guard) | LAI-2205 | B | yes | partial | #125 MERGED; #155 MERGED | ok | Both PRs merged and the owner's lock decision is implemented. Status files on main mark NOT owner accepted; browser QA remains. |
| [#284](https://trello.com/c/UhfEX894/284-lai-core-t284-p2-treasure-rush-jump-onto-crocodile-creeks-stepping-stones-with-a-gentle-water-recovery) | LAI-CORE-T284 / GH-128 | B | yes | partial | #161 MERGED; #223 MERGED | ok | Implementation is merged (PR #161, d17b530f) and remains on main through the later Creek v3-v7 layouts. The card's own last AC is an owner playtest, which has not occurred, and the browser re-check on main was inconclusive. Scope is duplicated by TR2-02 (#136) per owner decision O-9, so after the playtest it should be… |
| [#286](https://trello.com/c/vRLNbrk9/286-tr2-00-p0-treasure-rush-20-design-contract-and-github-reconciliation) | TR2-00 | B | yes | partial | #138 MERGED | ok | All Phase 0 documents and the dependency matrix are on main via PR #138, and issues #133-#137 exist. The acceptance criterion 'owner approves scope' is only partly recorded: O-7, O-11 and O-12 are explicitly returned for owner review in the plan on main. Only owner decisions remain. |
| [#292](https://trello.com/c/a42bvBdY/292-lai-core-t292-tr2-06-p0-treasure-rush-20-gameplay-based-assessment-collectibles-and-accessibility) | LAI-CORE-T292 / TR2-06 | B | yes | partial | #141 MERGED; #142 MERGED; #145 MERGED; #146 MERGED; #149 MERGED; #150 MERGED; #186 MERGED; #199 MERGED; #253 MERGED; #2… | ok | Every PR in the card's acceptance list is merged and verified on main with green CI and PG18 test evidence. The card is owner_approval_required and its ADRs (076/077) remain Proposed; remaining items are owner review/decisions plus the Creek playthrough under TR2-09. Description is stale (calls #186 open). |
| [#295](https://trello.com/c/qavcPzwT/295-lai-core-t295-tr2-09-p0-treasure-rush-20-integration-regression-and-owner-acceptance) | LAI-CORE-T295 / TR2-09 | B | yes | partial | #223 MERGED | ok | The Crocodile Creek wave is merged to main (#223) with recorded integration evidence and an acceptance package on main. The only remaining Creek-wave gate is the owner's observed playthrough, which has not happened; the card is a rolling gate card for later waves too. |
| [#361](https://trello.com/c/l04lMfBT/361-tr2-02-p0-gh-197-creek-doubloon-count-covered-the-camera-view-button-at-1280-px) | TR2-02 / GH-197 | B | yes | partial | #184 MERGED; #223 MERGED; #244 MERGED | ok | Fix and guard tests are verified on main (CSS pointer-events:none, row placement, tests). Only the owner's visual check (checklist I1) remains. Note GitHub #197 closed automatically on merge, contrary to the card's intent to keep it open for the owner. |

### C: Awaiting Merge (stay in Development Complete)

| Card | Task | Class | On main | AC met | PRs | Trello update | Reason |
|---|---|---|---|---|---|---|---|
| [#67](https://trello.com/c/CKoneC6E/67-lai-core-t67-ai-fu-1-ai-bedrock-local-runbook-items-drills-studio-batch-prices-cost) | LAI-CORE-T67 / AI-FU-1 | C | no | partial | #265 OPEN draft; #3 MERGED | ok | Agent deliverables (docs section 5, drill rehearsal tests) exist only on draft PR #265 with green CI. After merge, all remaining items are owner-only live Bedrock/cost actions. |
| [#76](https://trello.com/c/dOvXoYAQ/76-ap-07-rewards-and-achievement-collection) | AP-07 | C | no | partial | #260 OPEN | ok | Implementation exists only on open PR #260 with green CI. Needs LAI 05 integration review, owner merge approval and owner QA. |
| [#98](https://trello.com/c/dVpCkP7I/98-lai-auth-01-family-child-identity-architecture-migration) | LAI-AUTH-01 | C | no | partial | #119 OPEN; #238 OPEN draft | ok | ADR accepted by owner and implementation complete with green CI, but it lives only on open PR #119, which is 92 commits behind main. Merge requires owner authorization and R9. |
| [#100](https://trello.com/c/AUHP4l3l/100-lai-auth-03-secure-child-scoped-gameplay-sessions) | LAI-AUTH-03 | C | no | partial | #119 OPEN; #238 OPEN draft | ok | Security-critical session code with strong isolation tests exists only on PR #119 plus stacked draft #238; nothing on main. |
| [#103](https://trello.com/c/t8FQ8nYT/103-lai-auth-06-remembered-devices-and-shared-device-switching-no-pin) | LAI-AUTH-06 | C | no | partial | #119 OPEN; #238 OPEN draft | ok | Server-side device/session behavior is implemented on #119 and the client-cache follow-up on stacked draft #238; neither is merged. |
| [#104](https://trello.com/c/mODdFHfj/104-lai-auth-07-parental-controls-and-account-safety) | LAI-AUTH-07 | C | no | partial | #119 OPEN; #238 OPEN draft | ok | Controls implemented and tested on open PR #119; consent enablement remains gated on G9 but the PR ships disabled, so the immediate state is awaiting merge. |
| [#105](https://trello.com/c/avroonJW/105-lai-auth-08-authentication-landing-page-and-child-sign-in-ux) | LAI-AUTH-08 | C | no | partial | #119 OPEN; #238 OPEN draft | ok | UI is on open PR #119 only; device and accessibility QA required by the card are explicitly outstanding. |
| [#126](https://trello.com/c/bYyvs39k/126-ap-05-featured-realm-adventure-on-child-home-dashboard) | AP-05 | C | no | partial | #263 OPEN | ok | Code is only on open PR #263 (CI green, mergeable). Note: GitHub #126 is the LAI-2201 PR, unrelated to this Trello #126. Needs owner approval of the new model/migration, merge, then browser QA. |
| [#287](https://trello.com/c/omgOyIHK/287-lai-core-t287-tr2-01-p0-treasure-rush-20-shared-platforming-and-game-feel) | LAI-CORE-T287 / TR2-01 | C | partial | partial | #144 MERGED; #223 MERGED; #201 MERGED; #278 OPEN draft; #208 OPEN | ok | The core engine work ER-01..09 is verified on main, but the card's latest deliverable (reconcile/gamepad test PR #278) is an open draft and the ER-06 child control #208 is also unmerged; both are CI green. After those land, only owner feel QA and ADR-078 ratification remain. Card was moved to Development Complete on #… |
| [#317](https://trello.com/c/Twd6WTEq/317-sc-r13-00-p1-storykeeper-castle-20-phase-0-audit-design-and-handoffs) | SC-R13-00 | C | no | partial | #177 OPEN draft; #206 OPEN draft | ok | Design documents are only on draft PR #177 (CI green), not on main. Merge needs owner design approval D2; #206 (runtime increment) is stacked on it and must merge after. |
| [#340](https://trello.com/c/mXpoVQpd/340-lai-core-t340-fp-p0-d-proposal-lai-04-point-the-way-to-the-next-activity-in-the-3d-world) | LAI-CORE-T340 / FP-P0-D / GH-221 | C | partial | partial | #234 OPEN; #272 OPEN draft | ok | The proposal's implementation exists in open PR #234 (CI green) and the reconciliation note in draft #272; neither is on main. Merging is gated on the owner's FP-P0-D decision and on #208 landing first. Card sits in Development Complete though it is a proposal with no owner prioritisation recorded. |
| [#362](https://trello.com/c/t8a1SppJ/362-tr2-02-p1-treasure-rush-child-facing-copy-audit-and-fixes-cove-creek-pirates-leap-bay-panels) | TR2-02 child copy | C | no | unknown | #250 OPEN; #251 OPEN | ok | The deliverable lives only in PR #251, stacked on open PR #250; neither is on main. Both are now CI green. Trello's recorded head (17a0bc06) is stale relative to the PR head (0cceb9d8). |
| [#364](https://trello.com/c/QelPJznM/364-lai-env-02b-p2-legacy-image-licence-back-fill-runbook-and-status-continuation-of-lai-env-02a) | LAI-ENV-02b | C | no | partial | #277 OPEN draft; #268 OPEN draft | ok | Deliverable exists only on draft PR #277 stacked on draft #268; neither is merged, so nothing is on main. CI is green on both heads. Merge order #268 then #277 needs owner authorization. |
| [#365](https://trello.com/c/2mxErGhE/365-lai-core-t79a-p1-keyboard-space-enter-on-a-focused-button-must-not-drive-the-3d-controls-ap-10-gap) | LAI-CORE-T79a | C | no | partial | #276 OPEN draft | ok | Fix exists only on draft PR #276 with green CI; defect still present on main. Merge then browser check of Space on focused 'Leave island'. |

Merge details and order are in `LAI18_INTEGRATION_QUEUE.md`.

### D: moved to Rework Required

| Card | Task | Missing work | Responsible |
|---|---|---|---|
| [#112](https://trello.com/c/aSmyvCry/112-lai-jmp-04-bounce-moving-sinking-platform-library) | LAI-JMP-04 | Add a sinking platform kind (or record owner waiver accepting STAND vanish approximation); then owner gameplay QA of platform library. | LAI 04 / LAI-11 |
| [#203](https://trello.com/c/3ChFDL2E/203-lai-eng-002-multi-agent-development-and-game-engine-core-engineering-infrastructure) | LAI-ENG-002 | Locate the integration/multi-agent-dev branch (likely only in a local worktree), push it, and open a curated PR from current main for the still-wanted tooling (test_gate, agent_slot, migration_audit, merge_forecast, workspace check, slot DB settings, docs); or have the owner retire it and correct engine-1.0-acceptance.md and IMPLEMENTATION_STATUS references to test_gate.py. | Claude-06 / LAI-15 |

### E: moved to Blocked

| Card | Task | Blocker and who resolves it |
|---|---|---|
| [#26](https://trello.com/c/NIbMspLz/26-lai-1002-1004-aws-dev-infrastructure-acceptance) | LAI-1002/1004 | Owner must decide host names (dev/prod clash, D1), dev DB version, approve a cost budget and authorize provisioning of the six native dev stacks; then owner runs R1-R4 and pastes evidence. Separately: merge #273 and open a ticket to port scripts/aws/verify-dev.sh to the native stack. |
| [#29](https://trello.com/c/qaQQP7xb/29-lai-0308-g9-parent-consent-and-child-data-privacy-gate) | LAI-0308 / G9 | Owner and legal counsel: review PARENT_CONSENT_PRIVACY_DESIGN.md (#274) and CHILD_SIGN_IN_CONSENT_DRAFT.md (#119), decide F1-F9 and retention periods; then an agent implements the ParentConsent model and closes G9 in DECISIONS.md. |
| [#85](https://trello.com/c/MmdQrT6I/85-lai-infra-002-resource-ownership-and-duplicate-stack-audit) | LAI-INFRA-002 | Owner: attach lai-dev-complete.yaml or formally waive it; decide D1-D6 (re-baselined against ADR-055/Amplify retirement). Then LAI 05/infra agent completes section 5 comparison. |
| [#132](https://trello.com/c/PAnjOfl3/132-lai-jmp-01c-3d-glb-avatar-models-for-each-child-avatar-follow-up-to-lai-jmp-01a) | LAI-JMP-01c | Owner must approve CC0 sourcing or a commission for six GLBs (fox, owl, otter, dragon, robot, mermaid); then LAI 07 imports them and fills PLAYER_AVATAR_ASSET_IDS. |
| [#165](https://trello.com/c/jbg3ljWS/165-sc-r06-castle-sound-and-polly-narration) | SC-R06 | Owner approves CC0 sourcing (docs/audio/ASSET_SOURCING_SHEETS.md §3) and decides music/voice consent; LAI 07 imports; LAI 02 runs seed_castle_sound and publishes a SoundRelease; owner listens (P-13). |

### G: Insufficient Evidence (stays in Development Complete)

| Card | Task | Missing evidence and responsible |
|---|---|---|
| [#2](https://trello.com/c/RhxjzTcC/2-subproject-django-backbone-apis-postgresql) | Subproject Django Backbone | Child cards #26, #29, #98-#105 must close; owner acceptance of the backbone after a deployed dev verification (owner + LAI 05). |

### Cards requiring manual investigation or owner judgment

- **#112 LAI-JMP-04 (D):** the only gap is "slow-sinking barrels". If the owner accepts the
  STAND-vanish approximation, the card becomes B without code changes.
- **#203 LAI-ENG-002 (D):** no branch, PR or worktree exists locally or on `origin`
  (`integration/multi-agent-dev` is absent), and `scripts/dev/test_gate.py`, cited by
  `docs/engineering/game-engine/engine-1.0-acceptance.md` on `main`, is absent from all history.
  If the work exists on a machine LAI 18 cannot see, the responsible agent should push it.
- **#88 LAI-INFRA-005:** batch auditor proposed E; LAI 18 chose B (section 4). The credential
  finding it records is handled as a security blocker, not as this card's work.
- **#2 Django Backbone subproject (G):** a tracking card; its children are spread across lists.
  The owner should decide whether subproject cards belong in Development Complete at all.
- **#251 LAI-ENG-003 (B):** landed on `main` through direct commits `4509c87b` and `ab1abce2`
  with no PR, including a CI change the card said needed separate approval. Owner ratification
  is the QA item.

## 4. LAI 18 overrides of batch classifications

| Card | Batch | LAI 18 | Why |
|---|---|---|---|
| #204 GE-101 | A | B | Scoring is merged while ADR-011 part A (no XP, coins or levels) is still Accepted; the economy ADR has no number. The contracts card should close with the owner's GE-100 decision, not alone. |
| #206 GE-103 | A | B | Same reason. |
| #207 GE-104 | A | B | Same reason. |
| #88 LAI-INFRA-005 | E | B | The report is on `main`; only owner review remains. The committed credential it found (C9) is a separate security item, being removed in open PR #271. |

## 5. Evidence quality findings

- **PR #44 (the Game Engine integration, merge `09bf988e`, 2026-11-20) merged with red CI.**
  On its head `30d2fcf1`, "Typecheck, lint, unit test, build" and "Python, Django, PostgreSQL"
  failed and end-to-end was skipped. PR #57 merged the same way. `main` is green now, but most
  engine, jumping and asset cards rest on that merge.
- **The Playwright acceptance suites never run in CI.** `react/playwright.config.ts` has
  `testIgnore: ['acceptance/**']`; acceptance runs are local LAI 05 runs only, and the last full
  clean run was not on current `main`.
- **Stale card descriptions:** many cards still say "not merged", "Backlog" or "do not merge"
  after their PRs merged (for example #221, #222, #236 to #238, #243, #245, #249, #253, #231,
  #264, #266, #292, #287). The LAI 18 comment records the current state; descriptions were left
  unchanged as instructed.
- **Stale SHAs on cards:** #362 records head `17a0bc06` (PR #251 head is `0cceb9d8`); the AUTH
  cards record `d217b79b` (PR #119 head is `1d737a23`).
- **Number collisions:** Trello card numbers and GitHub numbers overlap (for example Trello #126
  is AP-05, GitHub #126 is the LAI-2201 PR). Cards should always write "GitHub #" or a full URL.

## 6. Limitations

- Trello's API shows every action as `paulj3000`, because all agents use the owner's account.
  LAI 18 cannot tell from activity whether the owner or an agent made a move or comment, so
  owner acceptance was accepted only when the text says it is the owner's decision or the repo
  records it.
- Batch auditors read up to the latest 25 comments per card (more when the API flagged more).
- No tests or builds were run (assignment restriction). CI results on GitHub are the test
  evidence; agent-reported local runs are cited as reported, not verified.
- Acceptance criteria were judged against the card text; where a card had none, its scope
  statement was used.
- Machine-readable inventory: `LAI18_DEVELOPMENT_COMPLETE_AUDIT.csv` (one row per card).
