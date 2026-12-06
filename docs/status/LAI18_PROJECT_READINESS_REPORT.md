# LAI 18: Project readiness report (2026-12-05)

- **Audit baseline:** `origin/main` `215696473fc8471da7e0f5a7791899594bceb3ba` (merge of #261), fetched 2026-12-05T23:08:46Z. CI ("CI"
  workflow: typecheck, lint, format, unit, build, end-to-end, Django on PostgreSQL) green on it.
- **Auditor:** LAI 18, branch `feature/lai-18-project-audit`. Read-only on git and GitHub; Trello
  updates only on Development Complete cards, as authorized in the LAI 18 assignment.
- **Status:** audit report. Nothing here is owner acceptance. No PR was merged or closed, no
  GitHub issue changed, no AWS call made, no application source changed.

## 1. Answer: is production on 2027-01-15 achievable?

**Not as things stand. On this evidence, LAI 18 rates a 2027-01-15 production launch with real
families as unlikely.** That is not because the code is missing: most Development Complete scope
is on `main` and CI is green. It is because every gate after Development Complete is still open:

- nothing is owner-accepted;
- nothing is deployed, in either dev or prod;
- the child-privacy gate G9 is open;
- child sign-in is unmerged;
- a committed credential is still on `main`.

A controlled owner and family pilot on a dev environment is realistic if the owner clears the
decisions in section 5 in December. The same conclusion is in LAI 05's living report
(`docs/status/2026-12-04-lai05-production-readiness-2027-01-15.md`).

Do not read the share of closed Trello cards as readiness. Complete is 84 of 366 cards before
this audit (85 after). That is about 23%, and many of those Complete cards record "scope merged,
not owner acceptance" (section 4).

## 2. Evidence-based completion measurements (the 101 Development Complete cards)

| Measure | Cards | Share |
|---|---|---|
| Implementation fully on `main` (verified by commit ancestry and files) | 79 | 78% |
| Implementation partly on `main` | 8 | 7% |
| Not on `main` (open PR, or nothing found) | 14 | 13% |
| Acceptance criteria fully met on `main` | 29 | 28% |
| Owner acceptance recorded | 0 | 0% |
| Deployed to any environment | 0 | 0% |
| Classified Complete (A) | 1 | 1% |

"Implemented" (code exists), "merged" (on `main`), "tested" (CI green on `main`; the Playwright
acceptance suites are excluded from CI), "owner-accepted" (none) and "production-ready" (none:
no production environment) are separate states. The audit found many cards at the first three
and none at the last two.

## 3. Workstream assessment

| # | Workstream | Implemented and merged | Tested | Owner-accepted | Production-ready | Main gaps |
|---|---|---|---|---|---|---|
| 1 | Treasure Rush and TR 2.0 | Yes: MVP plus the Crocodile Creek slice (TR2-02 wave, #223), engine migration (GE-070, GE-071), ER-01 to ER-09 | Unit and CI green; Creek browser specs run locally by LAI 05 (33 passed, 4 fixme), not in CI | No: TR2-02 is in Owner QA; the Creek play-through is outstanding | No | 16 audio assets missing (#252); #250/#251 and #208 unmerged; #187 parent and child control UI unmerged; licence holds on `feather` and `npc-pip-pirate` |
| 2 | Storykeeper Castle and 2.0 | Castle 1 on `main` (SC-R01 to R04, SC-JMP movement); Castle 2.0 is design only (#177, #206, 282 behind) | Unit and CI green | No; SC-R12 final acceptance Blocked | No | 18 castle audio files missing (SC-R06, Blocked); Castle 2.0 owner design approval; Phaser castle still present (SC-R10-03 Blocked) |
| 3 | Firepeak and North Pole | Firepeak and North Pole merged; Firepeak P0 fixes merged (#224); 2.0 redesigns are design and backlog only | Unit and CI green | No: GitHub #100 (child cannot enter) still open pending owner retest; FPV-24 and SEA-04 in Owner QA | No | Owner retest; audio cue issue GitHub #229; Firepeak 2.0 and North Pole 2.0 slices Blocked |
| 4 | Game Engine and Three.js | `@lai/game-engine` (`game/src`, 196 files), movement, camera, components, SDK, bridge, all on `main` | CI green on `main`; but the integrating PR #44 merged with red CI | No; `engine-1.0-acceptance.md` still Proposed; engine-core ADR still `ADR-NNN` | No | GE-076 legacy retirement Blocked; Sprouts guided profile (LAI-2104S) Blocked; acceptance suite not in CI |
| 5 | Phaser retirement | Partial: 8 Phaser world views still import Phaser; `phaser ^4.2.1` in both package.json files | `phaserRetirement.test.ts` ratchet on `main` | No | n/a | LAI-2303 Sprouts gate, eight-world parity, LAI-2301R ratchet in Owner QA |
| 6 | Asset Engine and environment assets | Asset Library W1 and W2, collision profiles, Lambda processing (LAMBDA-001 to 014 via #71), environment contract and runtime (LAI-ENV-01 to 06) | Unit, Django and CI green | No (all in Owner QA) | No: processing not deployed, deploy gates unset | Licence gate covers profiled images only (R14); rollback restores unlicensed defaults; art direction D9 and publication D10 (#211); missing avatar GLBs (#132) |
| 7 | AI Engine and adaptive play | Django AI pipeline (`lai/apps/ai`), Bedrock and fake providers, Question Studio and queue on `main` | Unit and CI green; AQS-025/026 owner-accepted 2026-11-07 per TASK_TRACKER | Partly (AQS only) | No: no deployed host; `LaiAiGuardrail-prod` not provisioned | LAI-AI-01 audit not delivered (#275 draft; card moved to Complete anyway); live Bedrock acceptance (#67, #68 Blocked) |
| 8 | Scoring and progression | GE-100 to GE-110 on `main`, economy off; AP-07 (#260) and AP-05 (#263) unmerged | 2,450 Django tests reported; CI green | No | No | Conflict with Accepted ADR-011 part A; economy ADR unnumbered; HUD never browser-tested |
| 9 | Family auth and child-session isolation | Parent Cognito sign-in on `main` (direct SRP, AMP-02); child sign-in only in #119 and #238 | #119 and #238 CI green (92 behind) | Parent sign-in accepted 2026-11-02; child sign-in no | No | R9, OD-2 (G9), OD-3/G7 child pool, live ADR-043 gate; AUTH-04 and AUTH-05 Blocked |
| 10 | Consent, privacy and safety | Privacy log filter in code; no `ParentConsent` model on `main`; G9 design only in draft #274 | n/a | No | **No: launch blocker** | G9 and G10 open; `ai_enabled` defaults on with no consent (F1); #119 deletes consent and audit records with the child (F2); no approved retention (F3) |
| 11 | Infrastructure and CI/CD | CDK, EC2, site, worker and dev workflows in code; CI with typecheck, lint, unit, build, e2e and Django | CI green | No | **No: no prod, dev not proven deployed (#26 Blocked)** | Host-name clash between dev and prod; Cognito pool outside IaC, in a stack with DeletionPolicy Delete; no restore drill; direct pushes to `main` (14 non-merge commits since 2026-11-15) |
| 12 | Mobile, tablet, accessibility | Tablet-first layouts; axe, keyboard and reduced-motion specs in some suites | Desktop and tablet browser specs, locally | No | No | AP-10 (#79) in Rework; Space/Enter fix #276 unmerged; no real screen reader, Safari, Firefox or device performance pass |
| 13 | WSL orchestrator and workers | LAI-09 to LAI-16 jobs produce reconcile PRs (#265 to #278); LAI-17 review service is a proposal | CI green on the worker PRs | n/a | n/a | Workers reported test blocks (permission policy, no Docker socket); one job failed at its turn limit (LAI-AI-01); LAI 17 reported the credential on `main` |
| 14 | Production readiness | See section 1 | | | **Not ready** | Section 5 |

## 4. Project-wide consistency findings (Phase 5, read-only; no cards moved)

### Security and child safety (highest priority)
1. **A committed credential is still on `main`.** The tracked `.claude/settings.json` contains a
   test-parent e-mail and password in two permission allow rules. It has been in history since
   `93198fd3` (2026-08-07) and was last touched in `979e1ed3` (2026-11-11). The repository is public. INFRA-005 flagged it as C9 on 2026-11-10; the fix is
   only in open draft PR #271. Values not reproduced here. Owner: rotate the password, merge
   #271 and decide on history rewriting.
2. **Parent Cognito pool deletion risk.** Per the infrastructure docs, the pool sits in a
   retained Amplify sandbox stack with DeletionPolicy Delete. Its deletion protection has not
   been verified, and AMP-08 decommission (Blocked) could remove every parent account. Owner
   approval is needed to protect it.
3. **G9 open** (above): no production use with real family data until it closes.
4. **Asset licence risk:**
   - `feather` is CC-BY-4.0 and the app has no attribution surface;
   - `npc-pip-pirate` has an unknown source and licence, and a `--publish` path bypasses the check;
   - the Quaternius nature pack's supplied licence file belongs to a different pack;
   - quaternius.com moved from CC0 to its own licence on 2026-08-28 (LAI 07 D20);
   - asset rollback skips the licence check (`lai/apps/assets/services.py` rollback path).
5. **EXIF/GPS on existing uploaded images** is audited read-only but not cleaned (LAMBDA-013a).
   This matters for child photos.

### Process and evidence
6. **Card #342 LAI-AI-01 is in Complete with no deliverable.** It was moved there at 22:52Z on
   2026-12-05. LAI-17's comment 12 minutes earlier says the job failed and that the owner moves
   it after the retry (#275, draft) is accepted. Trello cannot show whether the owner made the
   move. If the owner did not, it should return to Ready for Development or In Development.
7. **"Complete" is used for "scope merged, not owner acceptance".** FPV-03 to FPV-23 (21 cards)
   and others were closed by agents under a 2026-12-01 brief ("close tickets whose completed
   scope is merged into main"). This conflicts with `trello-workflow.md`, where the owner moves
   cards to Complete after acceptance. The Complete count therefore overstates acceptance.
   Recommendation: the owner confirms the convention and the policy is updated to match.
8. **Complete cards with no GitHub reference in their description** (comments not reviewed in
   this phase):
   - LAI-AI-01 #342;
   - FPV-03 to FPV-21 and FPV-23;
   - TR-9/11/19 #24;
   - MERGE-GATE #37 and #38, BRANCH #33;
   - Cognito subproject #1, Dev Environment #66;
   - AP-02, AP-03, AP-04 (#71 to #73), AMP-01 #89;
   - SC-JMP-01, 02 and 09 (#144, #145, #151), SC-JMP #172, GE-073F #235.

   Most carry their evidence in comments (FPV-03's comment cites #44, #68, #73, #79 and #107);
   the description is not updated.
9. **Duplicate tickets:** Blocked cards #133 LAI-JMP-01d, #366 LAI-JMP-01e and #367 LAI-JMP-01f
   all cover camera-view preference sync, as successive retries. Recommend keeping one and
   closing the others as duplicates (owner). #284 (GitHub #128) overlaps TR2-02 (GitHub #136);
   owner decision O-9 approved closing #128 as superseded. #23 overlaps #42 and #67, as the LAI
   05 census also found.
10. **GitHub issue states that disagree with the cards** (LAI 18 changed no issue):
    - #197 closed automatically when #244 merged, though it was meant to stay open until the
      owner check;
    - #128 open though superseded;
    - #135 closed while ADR-076/077 are Proposed;
    - #100 open while its fix is merged, awaiting the owner retest.
11. **Open PRs with no reference in any card description:**
    - worker and reconcile PRs: #263 to #265, #267, #269, #271 to #278;
    - others: #208 to #211, #238, #254.

    Most are cited in card comments by LAI-17 or LAI 05. Cards should carry the PR URL in their
    ticket block.
12. **Merges with red CI:** #44 and #57. **Direct commits to `main` without PR:** for example
    `4509c87b` and `ab1abce2` (LAI-ENG-003, including a CI change); 14 non-merge first-parent
    commits since 2026-11-15. Both bypass the integration policy.
13. **Stale documentation on `main`:**
    - `docs/IMPLEMENTATION_STATUS.md` still calls merged work "not merged" (GE-100 to GE-110
      heading near line 1413, GE-090-D7 near line 1042, Lambda near lines 1895 to 2140);
    - `tasks/TASK_TRACKER.md` does the same for Lambda (near lines 1400 to 1490);
    - `docs/engineering/game-engine/engine-1.0-acceptance.md` cites `scripts/dev/test_gate.py`,
      which does not exist;
    - `docs/status/2026-12-04-lai05-integration-order.md` says #251 fails CI (it is green at
      `0cceb9d8`);
    - `scripts/aws/verify-dev.sh` targets the retired Docker stack.
14. **Stale blockers:** LAI-2201 (#264) and LAI-2205 (#266) list blockers on PRs that have
    merged. Rework Required held two cards before this audit (#283, #79), both with
    continuation cards (#364, #365) in Development Complete; the policy expects linked defect
    cards. The Ready to Merge list is unused.
15. **Baseline drift:** the 2026-12-05 review counted 98 Development Complete and 41 Ready for
    Development. At 23:08Z the lists held 101 and 38.
16. **Old bases:** #177, #206 and #210 are 282 commits behind `main`, #208 is 166 behind and #119
    is 92 behind, so their green CI is stale evidence.
17. **Unused dependencies:** `@aws-sdk/client-dynamodb` and `@aws-sdk/lib-dynamodb` remain in
    `react/package.json` with no browser runtime import.

## 5. Production blockers (owner unless stated)

1. Rotate the exposed test credential and merge #271 (security).
2. Close G9: consent model and text, retention, `ai_enabled` default (owner and legal; #29,
   #274). Then G10 (deployed logging) on dev.
3. Go-live infrastructure decisions (#82): production host names and DNS, protecting the Cognito
   pool, AI guardrail stack or AI off at launch, approval to provision dev (#26), then prod.
4. Child sign-in decisions and merge (#119 and #238), or an explicit launch with parent-only
   sign-in.
5. Owner QA of what is on `main`: Treasure Rush and Creek, Firepeak retest (GitHub #100), engine
   acceptance, asset and environment work (checklist in `LAI18_OWNER_QA_CHECKLIST.md`).
6. Asset licence decisions D11, D12, D13 and D20, and the missing audio (#252, SC-R06).
7. Scoring economy versus ADR-011.
8. Device, screen reader and browser pass (AP-10), and putting the acceptance suites in CI or a
   scheduled run (LAI 05).

## 6. Recommended assignments (handoffs; LAI 18 launches no agents)

| Agent | Recommendation |
|---|---|
| LAI 05 | Own the merge order in `LAI18_INTEGRATION_QUEUE.md`. Rerun the acceptance suites on current `main`, own #243. Correct the stale status docs listed in finding 13. Bring the stale PR bases up to date. |
| LAI 17 | Review #275 and resolve the #342 status. Consolidate the duplicate camera-sync cards #133, #366 and #367 (with owner approval). Make worker cards carry PR URLs. |
| LAI 01 | Treasure Rush: rebase and merge prep for #250 and #251, then AP-05 #263 after the owner approves the model. |
| LAI 02 | Castle 2.0 rebase of #177 and #206 after owner design approval. SC-R06 audio sourcing proposal. |
| LAI 03 | Firepeak retest support (GitHub #100), audio cue issue GitHub #229. |
| LAI 04 | LAI-JMP-04 sinking platform or waiver (#112, Rework). Rebase #208 before #234. Engine 1.0 acceptance package; GE-076 when unblocked. |
| LAI 06 | Economy ADR (numbered) for the owner's ADR-011 decision. AP-07 #260. Rebase #210. |
| LAI 07 | Licence-gate scope (R14, rollback check), D11, D12 and D20 evidence, EXIF clean-up plan, avatar GLB sourcing (#132). |
| LAI 08 | Rebase #119 and #238; R9 and OD-3; coordinate OD-2 with G9. |
| LAI 09 to 16 (workers) | LAI-ENG-002 (#203, Rework): push the missing tooling or close the card with the owner. Worker test environment (Docker socket, read-only allowlist). |

## 7. Limitations and open uncertainties

- Trello activity shows every action as `paulj3000`, so owner moves cannot be told apart from
  agent moves.
- Phase 5 read card descriptions for all lists. Comments were read only for the Development
  Complete cards and for spot checks (#342, FPV-03).
- No tests or builds were run, and no live AWS state was inspected. Infrastructure findings
  (Cognito stack policy, deployment state) come from repository documents and LAI 05 reports,
  not from AWS.
- Production-date judgment is LAI 18's assessment, not an owner or LAI 05 decision.
