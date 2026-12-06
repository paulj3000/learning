# LAI 18: Integration queue (2026-12-05)

- **Audit baseline:** `origin/main` `215696473fc8471da7e0f5a7791899594bceb3ba` (merge of #261), fetched 2026-12-05T23:08:46Z. CI ("CI"
  workflow: typecheck, lint, format, unit, build, end-to-end, Django on PostgreSQL) green on it.
- **Auditor:** LAI 18, branch `feature/lai-18-project-audit`. Read-only on git and GitHub; Trello
  updates only on Development Complete cards, as authorized in the LAI 18 assignment.
- **Status:** audit report. Nothing here is owner acceptance. No PR was merged or closed, no
  GitHub issue changed, no AWS call made, no application source changed.

For LAI 05 (integration) and the owner (merge authorization). LAI 18 merges nothing. All
**32 open PRs** have green CI (3 of 3 checks) on their current heads; "behind" counts
commits on `main` `21569647` that the PR head lacks. A green check on a base 80 to 282
commits old is weak evidence: the PRs marked "rebase" need an update and a fresh CI run first.

## 1. Cards Awaiting Merge (class C, still in Development Complete)

| Card | Task | PRs | Merge requirements and owner decisions |
|---|---|---|---|
| [#67](https://trello.com/c/CKoneC6E/67-lai-core-t67-ai-fu-1-ai-bedrock-local-runbook-items-drills-studio-batch-prices-cost) | LAI-CORE-T67 / AI-FU-1 | #265 OPEN draft; #3 MERGED | Authorize paid drill call; confirm prices; Cost Explorer review; consolidation with #23 |
| [#76](https://trello.com/c/dOvXoYAQ/76-ap-07-rewards-and-achievement-collection) | AP-07 | #260 OPEN | Economy ADR if XP/coins ever wanted |
| [#98](https://trello.com/c/dVpCkP7I/98-lai-auth-01-family-child-identity-architecture-migration) | LAI-AUTH-01 | #119 OPEN; #238 OPEN draft | R9 password length; merge authorization |
| [#100](https://trello.com/c/AUHP4l3l/100-lai-auth-03-secure-child-scoped-gameplay-sessions) | LAI-AUTH-03 | #119 OPEN; #238 OPEN draft | Merge authorization |
| [#103](https://trello.com/c/t8FQ8nYT/103-lai-auth-06-remembered-devices-and-shared-device-switching-no-pin) | LAI-AUTH-06 | #119 OPEN; #238 OPEN draft | Merge authorization |
| [#104](https://trello.com/c/mODdFHfj/104-lai-auth-07-parental-controls-and-account-safety) | LAI-AUTH-07 | #119 OPEN; #238 OPEN draft | Merge authorization; G9 consent text for enablement |
| [#105](https://trello.com/c/avroonJW/105-lai-auth-08-authentication-landing-page-and-child-sign-in-ux) | LAI-AUTH-08 | #119 OPEN; #238 OPEN draft | Merge authorization; owner device/screen-reader QA |
| [#126](https://trello.com/c/bYyvs39k/126-ap-05-featured-realm-adventure-on-child-home-dashboard) | AP-05 | #263 OPEN | Approve FeaturedArea model + migration 0012; Featured vs 'last adventure' priority |
| [#287](https://trello.com/c/omgOyIHK/287-lai-core-t287-tr2-01-p0-treasure-rush-20-shared-platforming-and-game-feel) | LAI-CORE-T287 / TR2-01 | #144 MERGED; #223 MERGED; #201 MERGED; #278 OPEN draft; #208 OPEN | ADR-078 ratification; #187/#208 'How tricky?' control; O-7, O-12; ER-12/13 ADRs |
| [#317](https://trello.com/c/Twd6WTEq/317-sc-r13-00-p1-storykeeper-castle-20-phase-0-audit-design-and-handoffs) | SC-R13-00 | #177 OPEN draft; #206 OPEN draft | D2 design approval; CD-1..CD-18 |
| [#340](https://trello.com/c/mXpoVQpd/340-lai-core-t340-fp-p0-d-proposal-lai-04-point-the-way-to-the-next-activity-in-the-3d-world) | LAI-CORE-T340 / FP-P0-D / GH-221 | #234 OPEN; #272 OPEN draft | FP-P0-D (whether to adopt the guidance) |
| [#362](https://trello.com/c/t8a1SppJ/362-tr2-02-p1-treasure-rush-child-facing-copy-audit-and-fixes-cove-creek-pirates-leap-bay-panels) | TR2-02 child copy | #250 OPEN; #251 OPEN | Refreshing unedited seed content in existing environments |
| [#364](https://trello.com/c/QelPJznM/364-lai-env-02b-p2-legacy-image-licence-back-fill-runbook-and-status-continuation-of-lai-env-02a) | LAI-ENV-02b | #277 OPEN draft; #268 OPEN draft | D-5 global licence_required enforcement (open, options A-D). |
| [#365](https://trello.com/c/2mxErGhE/365-lai-core-t79a-p1-keyboard-space-enter-on-a-focused-button-must-not-drive-the-3d-controls-ap-10-gap) | LAI-CORE-T79a | #276 OPEN draft | Fix exists only on draft PR #276 with green CI; defect still present on main. Merge then browser check of Space on focused 'Leave island'. |

## 2. Recommended merge order

The order respects stacking, the files they share and the owner gates. Each step needs explicit
owner merge authorization.

**Step 0: security, first.**
1. **#271** (LAI-17): removes the test-account credential from the tracked
   `.claude/settings.json` (still present on `main`; the repository is public). Its other files
   are LAI-17 review records and a proposal. Merging does not remove the value from git history:
   the owner must rotate the password (LAI-17 reports this is in progress) and decide whether to
   rewrite history.

**Step 1: status and documentation records on a fresh base** (0 to 41 behind, low risk):
#265 (AI-FU-1 runbook, card #67), #269 (AQS-025/026/027, card #23), #267 (SC-JMP-20, card #162),
#272 (FP-P0-D record, card #340), #273 (dev acceptance runbook, card #26), #266 (JMP-01d record,
Blocked card #133), #270 (AP-10 audit, Rework card #79), #262 and #264 (LAI 05 docs), and this
audit's PR. #254 is LAI 05's candidate branch and must not be merged.

**Step 2: product PRs with green CI and no open design decision:**
- #250 then #251 (Treasure Rush replay variety, then child copy; stacked, 80 behind; card #362).
- #276 (T79a keyboard fix, card #365), on a fresh base.
- #278 (TR2-01 gamepad jump release test and reconcile, card #287); ADR-078 still Proposed.
- #208 (TR2 ER-06 "How tricky?" control, 166 behind: rebase) before #234 and #258.

**Step 3: needs an owner decision before merge:**
- #263 AP-05 (card #126): new `FeaturedArea` model and migration need owner approval.
- #260 AP-07 (card #76): XP and coins deferred by the owner; treasure collection only.
- #234 GE-221 next-activity guide (card #340): owner FP-P0-D decision; after #208.
- #258 TR2-187 parent platforming control (Backlog card #260, GitHub #187).
- #119 then #238 family and child sign-in (cards #98, #100, #103 to #105; 92 behind: rebase):
  R9 password length, OD-2 consent text (G9), OD-3/G7 child pool, `LAI_NUM_PROXIES`, device and
  screen reader QA, live ADR-043 Cognito gate.
- #274 G9 consent and privacy design (card #29): owner and legal decisions F1 to F9 and retention.
- #177 then #206 Storykeeper Castle 2.0 (card #317; 282 behind: rebase): owner design approval.
- #210 Realm 2.0 objectives (282 behind: rebase) before any Realm 2.0 slice.
- #268 then #277 licence audit and runbook (Rework card #283, card #364).
- #226, #209, #211 LAI 07 asset audit, inventory and image packs: owner decisions D9, D10, D15.
- #275 LAI-AI-01R audit: LAI-17 review, then the owner (see the #342 finding in the readiness
  report).

## 3. All open PRs

| PR | Draft | Base | Head | Mergeable | CI | Behind | Title |
|---|---|---|---|---|---|---|---|
| #119 | no | `main` | `1d737a23` | MERGEABLE | SUCCESS:3 | 92 | LAI 08: independent child sign-in (ADR-075 Accepted) |
| #177 | yes | `main` | `37673f38` | MERGEABLE | SUCCESS:3 | 282 | SC-R13-00: Storykeeper Castle 2.0 Phase 0 design (The Inkstorm, gamepl |
| #206 | yes | `feature/storykeeper-castle-2-gameplay-first` | `c501d63e` | MERGEABLE | SUCCESS:3 | 282 | SC-R13-01/-02: the Enchanted Gardens Place, 3D Area and literacy slice |
| #208 | no | `main` | `b9d366de` | MERGEABLE | SUCCESS:3 | 166 | TR2 ER-06: the child's in-world "How tricky?" control (#187) |
| #209 | yes | `main` | `95463a67` | UNKNOWN | SUCCESS:3 | 100 | Docs: realm redesign asset inventory and reuse plan (LAI 07) |
| #210 | yes | `main` | `eff368a7` | MERGEABLE | SUCCESS:3 | 282 | TR2-06: Realm 2.0 catalog objectives and FP2_/NP2_ protected prefixes |
| #211 | yes | `main` | `e73576e8` | UNKNOWN | SUCCESS:3 | 100 | LAI-ENV: environment image packs and the pilot image set (LAI 07) |
| #226 | yes | `main` | `6353ff17` | UNKNOWN | SUCCESS:3 | 92 | LAI 07: Asset Engine audit, proposed asset budgets and realm inventory |
| #234 | no | `main` | `2e776722` | MERGEABLE | SUCCESS:3 | 92 | GE #221: opt-in guidance toward the child's next activity |
| #238 | yes | `feature/family-child-authentication` | `f09e4a72` | MERGEABLE | SUCCESS:3 | 92 | LAI 08: exhaustive child-session isolation tests (AUTH-03, stacked on  |
| #250 | no | `main` | `be8e5517` | MERGEABLE | SUCCESS:3 | 80 | Replay variety: more authored variants for the Creek puzzles and Cove  |
| #251 | no | `feature/tr2-replay-variety` | `0cceb9d8` | MERGEABLE | SUCCESS:3 | 80 | Treasure Rush child copy: Sprout prompts, read-aloud fixes, no deadlin |
| #254 | yes | `main` | `b7227795` | UNKNOWN | SUCCESS:3 | 4 | DO NOT MERGE: LAI 05 non-engine integration candidate v3 (5 docs PRs o |
| #258 | yes | `main` | `ef0cfe13` | UNKNOWN | SUCCESS:3 | 77 | TR2-187: parent control for the platforming setting (Relaxed, Standard |
| #260 | no | `main` | `c55c20e7` | MERGEABLE | SUCCESS:3 | 77 | AP-07: the child's treasure collection on the Treasures page |
| #262 | no | `main` | `9ae357eb` | UNKNOWN | SUCCESS:3 | 41 | Docs: LAI 05 Wave 2 PR classification, integration candidate v2 and re |
| #263 | no | `main` | `a93a17a1` | MERGEABLE | SUCCESS:3 | 41 | AP-05: staff-chosen featured adventure on the child Home dashboard (Tr |
| #264 | no | `main` | `b01c3b92` | UNKNOWN | SUCCESS:3 | 41 | Docs: Pirate Builder Bay dependency states refreshed for Wave 2 (LAI-2 |
| #265 | yes | `main` | `bafcb5e2` | MERGEABLE | SUCCESS:3 | 0 | LAI-CORE-T67 AI-FU-1: reconcile Bedrock runbook items, rehearse drills |
| #266 | yes | `main` | `bcaa9ba5` | MERGEABLE | SUCCESS:3 | 0 | LAI-JMP-01d: record camera preference sync reconciliation (blocked) |
| #267 | yes | `main` | `4a41f3b1` | MERGEABLE | SUCCESS:3 | 0 | SC-JMP-20: record movement acceptance reconciliation |
| #268 | yes | `main` | `750eca55` | MERGEABLE | SUCCESS:3 | 0 | LAI-ENV-02a: read-only legacy image licence audit (partial) |
| #269 | yes | `main` | `e2781a8f` | MERGEABLE | SUCCESS:3 | 0 | LAI-AQS-025/026/027: reconcile Studio status, test killed-worker retry |
| #270 | yes | `main` | `767fbadf` | MERGEABLE | SUCCESS:3 | 0 | LAI-CORE-T79 AP-10: record mobile and accessibility audit |
| #271 | yes | `main` | `cf75bd20` | MERGEABLE | SUCCESS:3 | 0 | LAI-17: remove exposed test credential from settings; WSL review recor |
| #272 | yes | `main` | `80a9c607` | MERGEABLE | SUCCESS:3 | 0 | LAI-CORE-T340 FP-P0-D: record next-activity guide reconciliation |
| #273 | yes | `main` | `e22f03f2` | MERGEABLE | SUCCESS:3 | 0 | LAI-1002/1004: dev acceptance runbook for the native environment |
| #274 | yes | `main` | `e9d70022` | MERGEABLE | SUCCESS:3 | 0 | LAI-0308 G9: propose parent consent and child-data privacy design |
| #275 | yes | `main` | `362c558c` | MERGEABLE | SUCCESS:3 | 0 | LAI-AI-01R: audit AI infrastructure and runtime integration |
| #276 | yes | `main` | `0b7a672c` | MERGEABLE | SUCCESS:3 | 0 | LAI-CORE-T79a: keep Space/Enter on a focused button out of the 3D cont |
| #277 | yes | `feature/LAI-ENV-02a-image-licence-audit` | `df70f213` | MERGEABLE | SUCCESS:3 | 0 | LAI-ENV-02b: legacy image licence back-fill runbook (stacked on #268) |
| #278 | yes | `main` | `7905a795` | MERGEABLE | SUCCESS:3 | 0 | LAI-CORE-T287 TR2-01: reconcile and test gamepad jump release |

"UNKNOWN" mergeability means GitHub had not computed it at query time.

## 4. Stacks and dependencies

- #251 is stacked on #250; #238 on #119; #206 on #177; #277 on #268.
- #208 should land before #234 (both touch region-play guidance) and before #258.
- #210 is the base for the Realm 2.0 slices (Castle 2.0, Firepeak 2.0, North Pole 2.0).
- Closed PRs #40 to #43 (Lambda) are superseded by merged #71; #27, #28, #29, #37 and #38 are
  closed but their commits reached `main` through #44 or #39. #215 and #216 were parked by the
  owner on 2026-12-05 (closed, branches kept).
