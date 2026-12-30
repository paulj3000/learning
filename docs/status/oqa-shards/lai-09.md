# Owner QA reconciliation, shard LAI-09 (2026-12-20)

This is a read-only audit following the brief at `docs/status/oqa-shards/BRIEF.md` (commit `e40ba2de`). The shard covers educational functionality, scoring and progression, and the AI Question Studio.

It covers 13 cards: #23, #42, #201, #205 to #213 and #292. The audit:
- read every card's description and all of its comments;
- checked every cited PR and commit against GitHub `main` `3ad87984` (`gh api` REST, and `git merge-base --is-ancestor`);
- made no Trello writes, opened no PR and changed no application source.

**Tests:** none were run for this audit. Every test count below is cited from the cards and was not re-run. The brief's coordinated broader run is the place to re-confirm them.

**Owner QA records searched:**
- `docs/qa/` on `main` and on the brief branch;
- the cards' comments;
- one Trello search.

No owner QA record for scoring, progression or Question Studio from 16 to 20 December was found. The only owner QA result in this shard is the Crocodile Creek CC01 to CC20 PASS (2026-12-18), recorded on #292.

## Summary

| Class | Count | Cards |
|---|---|---|
| A Already Accepted | 1 | #23 |
| B Technical Verification Only | 4 | #42, #206, #207, #209 |
| C Manual Owner QA Required | 1 | #292 (with G decisions) |
| D Duplicate/Superseded | 0 | (AQS-027 in #23 belongs to #42; see #23) |
| E Development Incomplete | 1 | #213 (one missing document) |
| F Rework Required | 0 | |
| G Owner Decision Required | 6 | #201 (canonical), #205, #208, #210, #211, #212 |

**One decision unblocks seven cards:** #201 and the five G cards, #205, #208, #210, #211 and #212, plus the C-type HUD pass under #211. That decision is the scoring economy ADR. The draft is `docs/scoring/ADR_DRAFT_SCORING_ECONOMY.md`, with no number reserved. It would supersede ADR-011 part A, which is Accepted and still in the registry: "No XP/coins/level economy".

On `main`, scoring is built but off:
- `LAI_SCORING_ENABLED` and `LAI_SCORING_ALLOW_UNAPPROVED` default to False (`lai/config/settings/base.py:731-732`);
- production refuses `ALLOW_UNAPPROVED`.

So no scoring card has a child-facing surface to QA until the owner rules. The proposal is to keep #201 as the single owner-decision card and to hold the scoring G cards under it, not as separate Owner QA items.

**Unresolved defect, "quiz answer already selected when the quiz opens" (Crocodile Creek).** It is tracked on its own card, https://trello.com/c/HsqNggYw, and #292 references it. Code on `main` shows the cause:
- `react/src/features/island-map/three/extensions/regionPlay/AreaPuzzleLayer.tsx` (`openChoice`, about lines 389 to 413) deliberately preselects the option whose scene object the child touched to open the puzzle;
- `AreaPuzzleLayerChoice.test.tsx:106` pins this ("Touching the stone in the scene preselected its option").

No answer is submitted until the child presses "Check my answer" (ADR-076, deliberate commit). Grading is therefore unaffected, but the panel opens with a highlighted choice the child did not pick on purpose. This is a UX defect or an owner decision, not a grading fault.
- **Proposed dev ticket:** for CHOOSE_ANSWER, open with no selection when the touch was a walk-in or bump. Keep the preselection only for an explicit "tap this option" interaction, or drop it if the owner prefers. Update the pinned test.
- **Status:** still unresolved, and not fixed here.

**Overlap.** One Crocodile Creek and Treasure Cove playthrough (QA-02) also exercises #292's assessment, doubloon and persistence criteria. If the owner approves the economy, the same playthrough with scoring enabled in dev covers #211's HUD pass (QA-06). So no separate scoring session is needed.

## Cards

### #23 [LAI-AQS-025/026/027] AI Question Studio acceptance and queue
- **Classification:** A. Proposed list: Complete.
- **Implementation:**
  - PR #269 merged 2026-12-05, merge `4401a5e3` (status reconciliation and the killed-worker retry test);
  - PR #3 merged 2026-11-07, merge `db1ebb47` (live Bedrock and Guardrail acceptance);
  - AQS-027 code at `98dd9dc`.
  All three are on `main`.
- **Tests (cited):** PR #269 CI run 47568506086 green (full pytest). Question Studio, jobs and settings: 297 passed (2026-11-17).
- **Owner QA evidence:** `tasks/TASK_TRACKER.md` on `main`, lines 415 and 416:
  - LAI-AQS-025: "Owner accepted and merged 2026-11-07", with evidence in `docs/qa/aqs-2026-11-07/` (live batch, Guardrail, the Admin browser pass with screenshots);
  - LAI-AQS-026: the same wording.
- **Outstanding, not on this card:**
  - The owner confirms the Haiku 4.5 prices and sets `LAI_AI_PRICE_*`. These settings are empty by default on `main`.
  - Rerun one batch under the instance role once dev is deployed (#26).
  - Both belong to #67, the live-Bedrock card, as LAI 05 recommended 2026-12-04.
  - AQS-027 belongs to #42.
- **Package:** none. **Related:** #42, #67, #54, #26, #342.
- **Trello comment:**
  > LAI-09 OQA reconciliation, 2026-12-20. Scope: AQS-025 live Bedrock batch, AQS-026 Admin roles and browser pass, AQS-027 queue. Verified on main `3ad87984`: PR #3 (`db1ebb47`), PR #269 (`4401a5e3`), `98dd9dc`. Tests: PR #269 CI 47568506086 green; 297 passed 2026-11-17 (cited). Owner QA evidence: TASK_TRACKER "Owner accepted and merged 2026-11-07" for 025 and 026; `docs/qa/aqs-2026-11-07/`. Outstanding (moved, not lost): prices and the instance-role rerun go to #67; 027 goes to #42. Classification A. Disposition: Complete. Package: none.

### #42 [LAI-AQS-027] Durable background queue for AI Question Studio
- **Classification:** B. Proposed list: Complete.
- **Implementation:** `98dd9dc` on `main`. It includes:
  - `apps.jobs`;
  - ADR-055 Lambda+SQS, chosen by the owner over the card's PostgreSQL-worker default;
  - `ensure_studio_roles`.
  #269 (`4401a5e3`) adds the killed-worker regression test.
- **Tests (cited):** 297 passed 2026-11-17 on PostgreSQL. Files: `test_cancel_retry.py` (including the killed-worker test), `test_jobs_mode.py`, `test_studio_roles.py`.
- **Owner QA evidence:** the owner's architecture decision only (TASK_TRACKER, ADR-055). There is no acceptance of the deliverable.
- **Why B:** every development acceptance criterion is met and covered by tests:
  - enqueue and navigate away;
  - progress;
  - cancel, and retry of failed slots only;
  - no duplicate drafts after a crash (unique per-batch slot);
  - drafts never published.

  Live AWS acceptance is owned by LAI-LAMBDA-011 (#54) and needs the dev deployment (#26). It is not this card's gate.
- **Owner decision (minor, G item):** retire the unmerged branch `feature/ai-studio-queue`.
- **Related:** #54, #26, #23.
- **Trello comment:**
  > LAI-09 OQA reconciliation, 2026-12-20. Scope: durable Studio batch queue. Verified on main `3ad87984`: `98dd9dc` (ADR-055 jobs path) and #269 `4401a5e3` (killed-worker test). Tests: question_studio, jobs and settings 297 passed 2026-11-17 (cited); PR #269 CI 47568506086 green. Owner QA evidence: the ADR-055 architecture decision only. Outstanding: the live AWS run is on #54 (needs #26); the owner decides whether to retire `feature/ai-studio-queue`. Classification B. Disposition: Complete. Package: none (live check under #54, QA-10).

### #201 GE-100 Game Engine Core: unified points, scoring and progression (epic)
- **Classification:** G, and canonical for the scoring decision. Proposed list: owner decision, Blocked on the owner.
- **Implementation:** PR #44, merge `09bf988e`, plus follow-ups, all on `main`:
  - `ba4acdf0`;
  - #93 `2df12577`;
  - #111 `1e4d5e40`;
  - #114 `622e8ada`;
  - #186 `4e258050`;
  - #199 `ab8d28d4`;
  - #253 `ee49265f`.
  #210 (Realm 2.0 objectives) was closed unmerged on 2026-12-06; the LAI 18 audit still lists it as open.
- **Tests (cited):**
  - P0 integrity verification on `ef353c78` plus #253: Django 2,450 passed, 0 failed (PG18); Vitest 651.
  - CI 47454814825: pytest 9,757 passed.
- **Owner QA evidence:** none. Every report says "Not owner-accepted".
- **Decisions:**
  1. The economy ADR: supersede ADR-011 part A or not, and reserve a number.
  2. If yes, approve a non-fixture policy.
  3. The legacy `treasure-rush-cove` quest.
  4. Authoritative jumps (`TRUST_BOUNDARY.md` §7).
  5. Any production backfill.
  Until then the card stays as "built but off".
- **Children:** #205 to #213.
- **Trello comment:**
  > LAI-09 OQA reconciliation, 2026-12-20. Scope: unified scoring and progression (GE-101 to GE-110). Verified on main `3ad87984`: PR #44 `09bf988e`, `ba4acdf0`, #93, #111, #114, #186, #199, #253, all ancestors of main. #210 closed unmerged. Tests: P0 verification 2,450 Django and 651 Vitest passed; CI 47454814825 (cited). Owner QA evidence: none. Scoring is off by default (base.py:731-732). Outstanding: the owner's economy ADR against ADR-011 part A, policy approval, the legacy cove quest, jumps, backfill. Classification G (the canonical decision card for #205, #208, #210, #211 and #212). Disposition: owner decision. Package: QA-06, only after the decision.

### #205 GE-102 Scoring: versioned policies and Django Admin
- **Classification:** G, held under #201.
- **Implementation:** shared GE evidence (PR #44 `09bf988e`).
- **Tests (cited):** `test_policies` 26, `test_admin` 16, `test_defaults` (default off).
- **Owner QA evidence:** none.
- **Why G:** `owner_approval_required: true`. Its subject is activating and stamping an economy policy, which the ADR decides. The Admin walk-through only matters if the economy is approved. It would then join QA-06 as steps: draft, edit, clone, activate, previous retires, stamp superuser-only, fixture never approvable.
- **Trello comment:**
  > LAI-09 OQA reconciliation, 2026-12-20. Scope: versioned scoring policies and Admin. Verified: PR #44 `09bf988e` on main `3ad87984`. Tests: test_policies 26, test_admin 16 (cited). Owner QA evidence: none. Outstanding: the economy ADR (#201); then an Admin walk-through in QA-06. Classification G. Disposition: hold under #201. Package: QA-06 (conditional).

### #206 GE-103 Scoring: append-only award ledger
- **Classification:** B. Proposed list: Complete.
- **Implementation:** PR #44 `09bf988e`, on `main`.
- **Tests (cited):** `test_ledger` 23; `test_concurrency` (real parallel PostgreSQL transactions); P0 run, scoring and inventory, 363 passed.
- **Owner QA evidence:** none, and none required. `owner_approval_required: false`. Every criterion is objective and tested:
  - no duplicate or concurrent awards;
  - edits and deletes refused;
  - corrections reference an entry;
  - projections rebuild exactly.
  The ledger has no UI.
- **Note:** LAI 18 put the card in B Owner QA to keep it with #201. The ledger is economy-neutral infrastructure, so closing it does not decide the economy.
- **Trello comment:**
  > LAI-09 OQA reconciliation, 2026-12-20. Scope: append-only, idempotent, child-owned award ledger. Verified: PR #44 `09bf988e` on main `3ad87984`. Tests: test_ledger 23, test_concurrency, P0 run 363 passed (cited). Owner QA evidence: none required (owner_approval_required false; no UI). Outstanding: none for this card; the economy stays with #201. Classification B. Disposition: Complete. Package: none.

### #207 GE-104 Scoring: server validation, trust boundary and scoring API
- **Classification:** B. Proposed list: Complete.
- **Implementation:** PR #44 `09bf988e`, `ba4acdf0` (tenant-isolation fix) and `5977bed2` (write-route audit), all on `main`.
- **Tests (cited):** `test_api` 31, `test_collectors_and_reconcile` 48, users 351; the tenant-isolation guard runs in CI.
- **Owner QA evidence:** none required. Every criterion is objective and tested:
  - the client never sends amounts;
  - client-reported claims never award;
  - another family's child gets 404;
  - replays award nothing.
  Authoritative jumps are an owner option under #201, not a gate on this card.
- **Trello comment:**
  > LAI-09 OQA reconciliation, 2026-12-20. Scope: server-only collectors, trust tiers, read-only child-scoped scoring API. Verified: PR #44 `09bf988e`, `ba4acdf0`, `5977bed2` on main `3ad87984`. Tests: test_api 31, test_collectors_and_reconcile 48, users 351 (cited). Owner QA evidence: none required. Outstanding: the jumps option sits with #201. Classification B. Disposition: Complete. Package: none.

### #208 GE-105 Scoring: XP, levels, Learning Points and subject mastery
- **Classification:** G, held under #201.
- **Implementation:** PR #44, plus #111 `1e4d5e40` and #114 `622e8ada`, on `main`.
- **Tests (cited):** `test_rules`, `test_interactive_learning`, `test_collectors_and_reconcile`. Hinted and unhinted runs earn the same.
- **Owner QA evidence:** none.
- **Why G:** XP, levels and the thresholds are what ADR-011 part A forbids, and their values are provisional.
- **Trello comment:**
  > LAI-09 OQA reconciliation, 2026-12-20. Scope: XP, levels, Learning Points, mastery projections. Verified: PR #44, #111 `1e4d5e40`, #114 `622e8ada` on main `3ad87984`. Tests: rules, interactive learning, collectors suites (cited). Owner QA evidence: none. Outstanding: the economy ADR and threshold values (#201). Classification G. Disposition: hold under #201. Package: QA-06 (conditional).

### #209 GE-106 Scoring: achievements, trophies and adventure stars
- **Classification:** B. Proposed list: Complete.
- **Implementation:** PR #44, plus #149 `6c75e6d4`, on `main`.
- **Tests (cited):** collectors, rules and API suites; the `test_doubloons` star exclusion; P0 run 363.
- **Owner QA evidence:** none required (`owner_approval_required: false`). Every criterion is objective and tested:
  - stars never fall;
  - achievements come from inventory;
  - no duplicate models.
- **Note:** showing stars to children is the #201 decision. The child-visible treasure collection shipped separately as AP-07: PR #260, merge `0a80f852`, merged 2026-12-12, on `main`. The card's comments still treat AP-07 as pending.
- **Trello comment:**
  > LAI-09 OQA reconciliation, 2026-12-20. Scope: achievements and trophies projected from inventory, stars 0 to 3 per Area. Verified: PR #44, #149 `6c75e6d4` on main `3ad87984`; AP-07 shipped as #260 `0a80f852` (2026-12-12). Tests: collectors, rules, api, doubloons (cited). Owner QA evidence: none required. Outstanding: whether stars are shown to children is #201's decision. Classification B. Disposition: Complete. Package: none.

### #210 GE-107 Scoring: virtual currency (coins) and reward stacking
- **Classification:** G, held under #201.
- **Implementation:** PR #44 `09bf988e`, on `main`.
- **Tests (cited):** `test_rules`, `test_collectors_and_reconcile`, `test_doubloons`.
- **Owner QA evidence:** none.
- **Why G:** coins are exactly what ADR-011 part A forbids, and `owner_approval_required` is true.
- **Trello comment:**
  > LAI-09 OQA reconciliation, 2026-12-20. Scope: earn-only coins, stacking and replay rules. Verified: PR #44 `09bf988e` on main `3ad87984`. Tests: rules, collectors, doubloons (cited). Owner QA evidence: none. Outstanding: approve or reject coins in the economy ADR (#201). Classification G. Disposition: hold under #201. Package: none until approved.

### #211 GE-108 Scoring: React scoring HUD, results and parent dashboard
- **Classification:** G. It becomes C (QA-06) once #201 is decided.
- **Implementation:** PR #44 `09bf988e`, on `main`.
- **Tests (cited):** Vitest 252 and 115 (2026-11-19), and 297 on the merged tree.
- **Owner QA evidence:** none. The HUD has never been rendered, because scoring is off everywhere.
- **Manual steps once the economy is approved (QA-06), on a dev stack only:**
  1. Set `LAI_SCORING_ENABLED=true` and `LAI_SCORING_ALLOW_UNAPPROVED=true`.
  2. Run `python manage.py scoring_load_dev_policy`.
  3. As a test child, play Treasure Cove (open a chest) and the Crocodile Creek learning steps.
     - **Expected:** a pending notification, then a confirmed one; the screen reader announces it (aria-live); no animation with reduced motion on.
  4. As the parent, open the child dashboard.
     - **Expected:** the progression panel shows the same totals as the child's HUD.
  5. Turn the flags off and reload.
     - **Expected:** the HUD and the parent panel are hidden.
  - **Evidence required:** screenshots, plus a note of the screen reader used.
  - **Overlap:** this is the same playthrough as QA-02.
- **Trello comment:**
  > LAI-09 OQA reconciliation, 2026-12-20. Scope: scoring HUD, results, parent panel. Verified: PR #44 `09bf988e` on main `3ad87984`. Tests: Vitest 252 and 115, merged tree 297 (cited). Owner QA evidence: none; never rendered (scoring off). Outstanding: the economy ADR (#201), then the QA-06 browser and accessibility pass, run with the QA-02 Cove and Creek playthrough. Classification G (C after #201). Disposition: hold under #201. Package: QA-06.

### #212 GE-109 Scoring: migrations, backfill and realm compatibility adapters
- **Classification:** G, held under #201.
- **Implementation:** `0fc3420c`, `6bf69b1d` and `ba4acdf0` through PR #44, on `main`.
- **Tests (cited):** `test_realms` 18 passed (2026-12-04, PG18); `test_concurrency` 4; integration tree 1,918.
- **Owner QA evidence:** none.
- **Why G:** two owner decisions remain:
  - approving any production backfill (`MIGRATION_PLAN.md` steps 1 to 8), which is `owner_approval_required: true`;
  - the legacy `treasure-rush-cove` quest.
- **Related:** TR-21 (#229).
- **Trello comment:**
  > LAI-09 OQA reconciliation, 2026-12-20. Scope: scoring migration, idempotent backfill, realm adapters. Verified: `0fc3420c`, `6bf69b1d`, `ba4acdf0` via PR #44 on main `3ad87984`. Tests: test_realms 18, test_concurrency 4 (cited). Owner QA evidence: none. Outstanding: owner approval of any production backfill; the legacy cove quest (#201). Classification G. Disposition: hold under #201. Package: QA-12 (backfill, if approved).

### #213 GE-110 Scoring: regression and acceptance
- **Classification:** E. Proposed list: Ready for Development, documentation only.
- **Implementation:** PR #44 and the later regressions #93, #111, #114, #186, #199 and #253, all on `main`.
- **Tests (cited):** P0 integrity verification on `ef353c78` plus #253:
  - Django 2,450 passed, 0 failed;
  - Vitest 651 passed;
  - not re-run on later `main`.
- **Owner QA evidence:** none.
- **Gap:** the scope includes "an acceptance checklist for owner QA". `docs/scoring/` on `main` has none: the folder holds 9 files, none of them a checklist. The regression part is done.
- **Proposal:** add the checklist as one short document, reusing the QA-06 steps under #211. Then this card is B.
- **Related:** GitHub issue #187 is still open; #253 covers only its scoring-neutrality part.
- **Trello comment:**
  > LAI-09 OQA reconciliation, 2026-12-20. Scope: scoring regression and an owner-QA acceptance checklist. Verified: PR #44 and #93, #111, #114, #186, #199, #253 on main `3ad87984`. Tests: P0 verification 2,450 Django and 651 Vitest passed (cited; not re-run on current main). Owner QA evidence: none. Outstanding: the owner-QA checklist is missing from `docs/scoring/` (docs-only task; reuse the QA-06 steps). Classification E. Disposition: Ready for Development (docs). Package: QA-06.

### #292 [TR2-06] Treasure Rush 2.0: gameplay-based assessment, collectibles and accessibility
- **Classification:** C, with G decisions. Stays in Owner QA.
- **Implementation:** all merged and on `main`:
  - #141 `0e015577`;
  - #142 `1253a571`;
  - #145 `039b5537`;
  - #146 `cffa45e9`;
  - #149 `6c75e6d4`;
  - #150 `4f49d194` (the re-land of #148);
  - #186 `4e258050`, merged 2026-12-04, head `121837ea`. The card's YAML says `38141add` and still calls #186 open; both are stale.
  - #199 `ab8d28d4`;
  - #253 `ee49265f`.
- **Stale references on the card:**
  - #210 was closed unmerged on 2026-12-06, so NP2-02 and FP2-02 keep their fallback skill codes.
  - LAI 08 #119 was closed unmerged on 2026-12-16.
- **Tests (cited):** #141 29; #145 30 (game_sessions 481); #186 66 creek plus 19 doubloon integrity; `test_gameplay_settings` 35; P0 run 2,450.
- **Owner QA evidence:** "Owner QA 2026-12-18: CC01–CC20 PASS". It covers:
  - direct entry and instructions;
  - movement, landing and crossing;
  - safe recovery and progress;
  - doubloon collection and persistence;
  - the camera;
  - learning selections, feedback and hints;
  - completion and replay;
  - all three exits;
  - performance.
  The comment itself records the pass as partial: "replay/dashboard and accessibility evidence remain". Do not repeat CC01 to CC20.
- **Outstanding manual QA (QA-02, with QA-06):**
  1. Replay and dashboard evidence: after the Creek pass, open the parent dashboard. Expected: the learning objectives the Creek recorded appear by area; a replay adds no duplicate rewards; doubloons show "found N of M".
  2. Accessibility evidence:
     - keyboard only and the PANEL route for every learning step;
     - reduced motion;
     - a screen reader announcing feedback;
     - the Relaxed, Standard and Challenge platforming setting chosen by the parent. The setting is server-side and has no UI yet; see #187 below.
  - **Evidence required:** screenshots and a short checklist marked by the owner. Partly verified: CC01 to CC20.
- **Owner decisions (G):**
  - accept or amend ADR-076 and ADR-077, both still "Proposed" on `main` (DECISIONS.md lines 4977 and 5017);
  - D-1, D-3 and D-4;
  - "courses completed" on the dashboard;
  - the per-adventure parent line;
  - CD-6.
- **Development gaps to ticket separately; they are not this card's merged scope:**
  - #187, the parent platforming-control UI: issue open, unassigned;
  - #204, the Sprouts picture field: open;
  - #136, the TR2-02 Creek slice: open.
- **Defect:** the preselected quiz answer (HsqNggYw; see the summary).
- **Related:** TR2-09 (#295, the Creek playthrough); LAI 01 #250 and #251; LAI 04 #183 and #201.
- **Trello comment:**
  > LAI-09 OQA reconciliation, 2026-12-20. Scope: gameplay-based assessment, collectibles, platforming accessibility. Verified on main `3ad87984`: #141 `0e015577`, #142 `1253a571`, #145 `039b5537`, #146 `cffa45e9`, #149 `6c75e6d4`, #150 `4f49d194`, #186 `4e258050`, #199 `ab8d28d4`, #253 `ee49265f` (card YAML stale: #186 merged, #210 closed unmerged). Tests: #141 29, #145 30, #186 66+19, settings 35, P0 2,450 (cited). Owner QA evidence: CC01–CC20 PASS 2026-12-18 (partial). Outstanding: replay and dashboard evidence and accessibility evidence (QA-02, no repeat of CC01–CC20); owner decisions on ADR-076 and ADR-077 (Proposed), D-1, D-3, D-4, courses-completed, per-adventure line, CD-6; open dev issues #187, #204, #136; defect HsqNggYw (quiz preselection, cause in AreaPuzzleLayer.openChoice). Classification C (+G). Disposition: stays in Owner QA. Package: QA-02 (+QA-06).
