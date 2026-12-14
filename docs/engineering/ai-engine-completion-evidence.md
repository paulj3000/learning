# AI engine completion evidence (LAI-10, 2026-12-12; refreshed 2026-12-13 at `main` `385b576c`, after the milestone 1 merges and the director, plan and decision-record merges)

Status: Evidence record for owner review. Nothing here is owner acceptance: Owner QA and Complete belong to the owner. **Merged is not Owner Accepted:** a PR shown as Merged is on `main`; the card it serves stays at its own status until the owner accepts it.

This is the **single** AI Engine completion evidence record (owner's Engine Completion Directive, 2026-12-13). LAI-10 maintains it; LAI-09 adds the core sections (providers, pipeline, safety, cost) in section 2 by PR to this branch. Section 0 tracks the two milestones separately.

This document lists, capability by capability, what the AI engine work has delivered and the evidence for it. It also lists what is still missing and what the owner needs to check. It follows the shape of the asset engine record (#389).

**The rules this record follows:**
- A merged PR is cited with its final head and its merge commit.
- An open PR is cited with its current head, and is **not** treated as delivered.
- Test counts come from two sources only:
  - runs recorded in the PR body at the time ("recorded");
  - the targeted re-run on `main` `13c7e7f5` that LAI-10 made on 2026-12-12 for this record ("main re-run").
- No count is estimated. Live Bedrock, Guardrail, Polly, browser, end-to-end, full-suite and build gates have not run for any of this work. They are deferred to merge or release readiness under [TESTING_STRATEGY](../TESTING_STRATEGY.md). The only live Bedrock evidence is the 2026-11-07 acceptance (#3, [AI_BEDROCK_ACCEPTANCE](../AI_BEDROCK_ACCEPTANCE.md)), which predates every PR below.

**How the main re-run was done.** It ran on branch `docs/AI-EVIDENCE-01-ai-engine-evidence`, which was created from `main` `13c7e7f5` before this document was added:
- pytest by path on PostgreSQL 18 with `POSTGRES_DB=lai_lai10`: 31 files, **1151 passed, 0 failed, 0 skipped** (per-file counts below come from that run's JUnit report);
- vitest by path: `game/src/contracts/adventureDirector.test.ts` **37 passed**; the chest hint files (`playApi.test.ts`, `regionPlayUi.test.ts`, `RegionPlayCompanion.test.tsx`) **153 passed**; the learning profile and parent insights files **40 passed** (4 files).

Every AI path in these runs uses the fake or mock provider. No AWS call was made.

## 0. Milestones

Two milestones, tracked apart so that pilot work never delays the core. Neither is owner accepted.

### 0.1 Milestone 1: AI Engine core

The shared engine every AI route uses: providers and routing, the `run_turn` pipeline, input and output safety, privacy review, retry, turn budget, breaker, usage and cost limits, cache, fallbacks, settings, and the AI-04, AI-05 and AI-16 to AI-18 cards.

**Status: Merged.** On the owner's authorization the manager merged all ten items in the merge-ready list below (2026-12-13). #441 was closed and replaced by **#446** (head `e8ed2f79`, merged `a35f2d60`), the same change without the stray `react/node_modules` symlink. The `ai.cost v1` alarms (#424) and the Question Studio worker fix (#434) were released by the owner (owner-reported 2026-12-13, not agent-verified; OD-28): the owner ran both from their own machine, and no agent made an AWS call to check them. M1's remaining items are only the AI-17 and AI-18 owner actions. LAI-10 approved #446 (`issuecomment-7675621419`): matching patch-ids against `f79d198f`; pytest `apps/ai` and `tests/golden` **1897 passed**; vitest **81 passed**; `golden:check` up to date; authored-content scan 16,874 strings, 0 changed. No test has been re-run on the merged `main` for this record.

| Item | State on `main` `a35f2d60` | Remaining | Who |
|---|---|---|---|
| Providers, routing, privacy review, retry, turn budget, malformed output (2.1 to 2.5, 2.7) | Delivered | none in code | none |
| Input and output safety, OD-3 (2.6) | Delivered: #387, #393, #402, #426, #427, #446 merged | none in code | none |
| Breaker single-probe gate (2.8) | Delivered: #394 merged | none | none |
| Usage and cost limits, alarms, load test (2.9) | Delivered: limits; alarms #424 merged and released by the owner (owner-reported 2026-12-13, not agent-verified; OD-28); load test #425 merged | Gate A tuning (AI-17 owner actions) | Owner |
| Settings in `base.py` (2.12) | Delivered: #304 merged | The pacing flag (default off) is declared beside the engine flags by #365 (merged `43922f3a`; not milestone 1) | none |
| Lambda Studio worker: privacy review and back-off (2.7, 2.4) | Delivered: #434 merged (`tests/lambda` 229 passed; `apps/ai`, `jobs`, `question_studio`, `tests/golden` 2136 passed at review); worker released by the owner (owner-reported 2026-12-13, not agent-verified; OD-28) | none | none |
| Exception logs carry no child data (2.17) | Delivered: #442 merged | none | none |
| AI-17 close-out | Development Complete; every code item merged | `docs/engineering/ai-pilot-safety-readiness.md` section 6: merged SHAs, re-run test counts and the owner steps (refreshed 2026-12-13) | Owner |
| AI-18 sign-off | Evidence map merged (#423, with #430 section 6) | Section 6: consent decision, Guardrail parity check, live red team, browser QA, safety acceptance | Owner |
| AI-04 and AI-05 acceptance | Development Complete | Owner acceptance (also gates AI-06) | Owner |

**Merge-ready list (peer review complete, 2026-12-13, `main` `66d91987`), with its outcome.** The merged heads below are the approved heads; merge commits read from GitHub on 2026-12-13.

| Order | PR | Head | Base | Peer review | Merge commit |
|---|---|---|---|---|---|
| 1 | #304 AI settings in `base.py` | `13f5a691` | `main` | LAI-10 approved (`issuecomment-7670959759`) | `eddd99f2` |
| 2 | #394 breaker single-probe gate | `3ac0e528` | `main` | LAI-10 approved (own changes unchanged since `4ad93ba9`) | `f2342005` |
| 3 | #426 three more personal-information probes | `f7c50dc3` | `main` | LAI-10 approved (`issuecomment-7670640956`) | `d289ed57` |
| 4 | #427 SafetyEvent on a contract refusal | `ba60bc08` | `main` | LAI-10 approved (`issuecomment-7670641186`) | `0c1bc0f6` |
| 5 | #441 postcode and residence-request widening | `f79d198f` | was `fix/LAI-09-pii-probe-gaps` | LAI-10 approved (`issuecomment-7671016071`) | Closed; replaced by **#446** at `e8ed2f79`, approved by LAI-10 (`issuecomment-7675621419`), merged `a35f2d60` |
| 6 | #442 log-capture tests for `logger.exception` | `5ad61c87` | `main` | LAI-10 approved (`issuecomment-7670934909`) | `7f4b3950` |
| 7 | #424 `ai.cost v1` alarms (CDK; deploy separate) | `04c69f8d` | `main` | LAI-10 approved at `7186021e`; the new head only merges `main` (own patch identical) | `700b4b48` |
| 8 | #425 local load test | `9edad9fd` | `main` | LAI-10 approved at `03b8295b`; the new head only merges `main` (own patch identical) | `41a2a938` |
| 9 | #434 Studio worker privacy review and back-off; worker released by the owner, owner-reported 2026-12-13, not agent-verified (OD-28) | `a21d61b1` | `main` | LAI-10 approved (`issuecomment-7670773654`) | `7abcf729` |
| 10 | #423 AI-18 Q01 evidence map (with #430) | `e290336b` | `main` | Docs; LAI-10 wrote section 6 (#430) | `2b0191ce` |

**Done when:** AI-17 is accepted and AI-18 has owner safety sign-off. Parent reporting (2.16), director v2 and pacing (2.13) and per-realm AI are **not** part of this milestone.

### 0.2 Milestone 2: AI-08 Treasure Rush AI pilot

The first realm consumer of the core, on top of milestone 1. Planning targets (OD-27) are not commitments.

| Item | State | Gate |
|---|---|---|
| LAI-CORE-T295 and the Crocodile Creek playthrough | Owner QA | Owner (target 12-13) |
| AI-04 and AI-05 owner acceptance | Owner Accepted (OD-32, 2026-12-13; not Complete) | Owner |
| AI-06 AI Game Director | Plan merged (#418, `385b576c`). Merged, flags off, not owner accepted: contract v2 #354 (`20ab324d`), pacing #365 (`43922f3a`), D3 model pacing choice #453 (`035a83fe`), D4 route variants in contract v3 #454 (`a9998bc5`, OD-30) | Development Complete pending the one-call follow-up |
| AI-07 quest assembly (LAI-10 since OD-25) | Validator Q1 merged (#455, `aef3ea34`; not owner accepted). Assembly (T7-3 to T7-7): LAI-10 branch `feature/LAI-10-ai-07-quest-assembly`, in review; draft `Quest` revisions an administrator publishes (OD-29), model step on the Question Studio staff path (manager ruling, 2026-12-13) | 12-17 |
| AI-17 close-out, AI-18 sign-off | Milestone 1 | 12-18, 12-19 |
| AI-08 pilot ready, then pilot Owner QA | Not started (OD-5). Design and test plan, docs only under OD-36: [ai-08-pilot-design-test-plan.md](ai-08-pilot-design-test-plan.md) | 12-20, 12-21 |

Owner questions A, B and C from #418 are answered (2026-12-13): OD-29 (draft `Quest` revisions an administrator publishes), OD-30 (`routeVariant` in contract v3 behind a default-off flag) and OD-31 (ADR-082 accepted, #452 merged `ff91ab8e`; EML-02 #342 merged `8be59b9a`).

AI-08 gate items (recorded at the manager's request, 2026-12-13):

1. **At most one model call per signal.** With both the component choice and the pacing choice on, the pacing choice runs only when no component-choice call ran for that signal; otherwise D2's value. Cost per signal stays at the v1 level, so caps and budgets need no change (`docs/AI_COST_CONTROLS.md` section 3). Built in the LAI-10 follow-up branch `feature/LAI-10-ai-06-one-call-per-signal`, tested by `TestOneModelCallPerSignal`. The AI-08 composer must pass `decide_with_call`'s flag to `director_pacing.choose`.
2. **The flag is required, and `run_turn` is counted** (manager ruling, 2026-12-13, after LAI-09's note on #456). `director_pacing.choose`'s `model_call_spent` is a required keyword-only argument with no default, so a composer that forgets it raises `TypeError` instead of silently making a second call. `TestAtMostOneRunTurnPerSignal` counts `run_turn` in both modules over 32 combinations (model choice and pacing on or off, one or four component candidates, two pacing options or one, the first call answering or failing). LAI-10 branch `feature/LAI-10-ai-06-model-call-spent-required`.
3. **Flags for the pilot.** `LAI_AI_ADVENTURE_PACING_ENABLED` (OD-11), `LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE` and `LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED` (OD-30) all default off; turning any on for the pilot is an owner decision.

## 1. PR index

| PR | Ticket | State | Head | Merge commit |
|---|---|---|---|---|
| #3 | Live Bedrock and Guardrail acceptance, child-safety fixes D-1 to D-4 | Merged | `1e3515df` | `db1ebb47` |
| #265 | LAI-CORE-T67 AI-FU-1 Bedrock runbook items and drills | Merged | `bafcb5e2` | `f46697dd` |
| #275 | LAI-AI-01R AI runtime audit | Merged | `53fefb6d` | `125d95dc` |
| #280 | LAI-AI-03 child learning profile | Merged | `6a68d6ac` | `6825810a` |
| #281 | LAI-AI-16 provider registry, routing and privacy check | Merged | `bf8134d3` | `bd4645f4` |
| #284 | LAI-AI-02 + AI-03 shared AI Adventure Engine to main | Merged | `6825810a` | `fa745b10` |
| #287 | LAI-AI-17 cost controls, response cache, circuit breaker | Merged | `e669c8dd` | `e15fce8d` |
| #293 | LAI-AI-05 + 05b context-aware NPCs | Merged | `7c0a21e3` | `5c53ef9a` |
| #298 | LAI-AI-04 adaptive educational challenges | Merged | `6138c522` | `179a6898` |
| #305 | LAI-CORE-T78 AP-09 parent learning insights | Merged | `5e2e58f9` | `8c888709` |
| #309 | LAI-AI-21 the two adaptive selectors and the AI-06 plan (docs) | Merged | `a9b717df` | `3e261625` |
| #317 | LAI-AI-23 deterministic limiter clock in tests | Merged | `f4cf4405` | `2ca8dabc` |
| #346 | LAI-AI-22 chest hint presentation | Merged | `903c4c6d` | `9738d694` |
| #348 | LAI-ORCH-Q02 AI Director gap map (docs) | Merged | `d413d2c9` | `ccfa947d` |
| #349 | LAI-AI-24 Bedrock-unavailable integration suite (tests) | Merged | `7b5af4cb` | `70415055` |
| #353 | LAI-AI-25 `docs/ai/AI_ADVENTURE_ENGINE.md` (docs) | Merged | `87d943f8` | `63a2fd44` |
| #362 | LAI-AI-18 adversarial safety suite and fixes | Merged | `18649f81` | `a8c4f0dd` |
| #367 | LAI-AI-15 parent report design (docs) | Merged | `97c9f183` | `9b14a600` |
| #375 | LAI-09 turn time budget | Merged | `147e9423` | `3f71756b` |
| #380 | LAI-09 malformed model output | Merged | `5d128eef` | `aada31b2` |
| #382 | LAI-09 privacy review on unrouted Bedrock clients | Merged | `206844f0` | `1ddba534` |
| #379 | LAI-09 retry policy and per-target breakers | Merged | `e32f9226` | `9cd87048` |
| #387 | LAI-09 (P0) request-shaped contact-detail rule (the #362 N1 fix) | Merged | `13c0414e` | `b31ae0f4` |
| #393 | LAI-09 more contact-detail request phrasings, screened on input | Merged | `1e75a9d6` | `40146ce5` |
| #402 | LAI-09 OD-3 option B: mention rule kept for model output, request rule for authoring and input (Python and TypeScript) | Merged | `fc7921ad` | `66d91987` |
| #304 | LAI-AI-20 declare AI engine settings in `base.py` | Merged | `13f5a691` | `eddd99f2` |
| #394 | LAI-09 breaker single-probe gate and fallback privacy-refusal fix | Merged | `3ac0e528` | `f2342005` |
| #423 | LAI-09 AI-18 Q01 pilot safety readiness evidence map (with #430 section 6) | Merged | `e290336b` | `2b0191ce` |
| #424 | LAI-09 AI-17 `ai.cost v1` metric filters and alarms (CDK; released by the owner (owner-reported 2026-12-13, not agent-verified; OD-28)) | Merged | `04c69f8d` | `700b4b48` |
| #425 | LAI-09 AI-17 local load test, fake provider | Merged | `9edad9fd` | `41a2a938` |
| #426 | LAI-09 OD-3 follow-up: three more personal-information probes refused | Merged | `f7c50dc3` | `d289ed57` |
| #427 | LAI-09 SafetyEvent when the contract refuses a personal-information request | Merged | `ba60bc08` | `0c1bc0f6` |
| #434 | LAI-09 Lambda Studio worker: outbound privacy review and back-off between chunk attempts; worker released by the owner, owner-reported 2026-12-13, not agent-verified (OD-28) | Merged | `a21d61b1` | `7abcf729` |
| #442 | LAI-09 log-capture tests for the 8 `logger.exception` calls (test only) | Merged | `5ad61c87` | `7f4b3950` |
| #430 | LAI-10 refresh of #423 and exact owner actions for AI-17 and AI-18 | Folded into #423 (merged `2b0191ce`) | `c25f00a5` | none |
| #441 | LAI-09 postcode and residence-request widening (approved by LAI-10 at `f79d198f`) | Closed; replaced by #446 | `f79d198f` | none |
| #446 | LAI-09 postcode and residence-request widening, #441 without the symlink, plus `.gitignore` for symlinked `node_modules` and `.venv` (approved by LAI-10, `issuecomment-7675621419`) | Merged | `e8ed2f79` | `a35f2d60` |
| #354 | LAI-AI-26 director contract v2 (no consumer; approved by OD-11; LAI-09 approved, `issuecomment-7677130672`) | Merged; not owner accepted | `b85ed60a` | `20ab324d` |
| #365 | LAI-AI-27 deterministic pacing rule behind `LAI_AI_ADVENTURE_PACING_ENABLED`, default off (LAI-09 approved, `issuecomment-7677131050`) | Merged; not owner accepted | `d0dd2bab` | `43922f3a` |
| #392 | LAI-10 this evidence record (LAI-09 approved, `issuecomment-7677131313`) | Merged; not owner accepted | `998494fd` | `71a59016` |
| #406 | LAI-10 owner decisions OD-5, OD-6, OD-10 in the AI docs (LAI-09 approved, `issuecomment-7677131585`) | Merged; not owner accepted | `c7993513` | `7e26dff1` |
| #418 | LAI-10 AI-06/AI-07 design and test plan, AI-08 gate checklist; owner questions A, B and C open (LAI-09 approved, `issuecomment-7677131835`) | Merged; not owner accepted | `01ea6501` | `385b576c` |

**CI.** This record does not claim a CI result for any head. Read each PR's checks.

## 2. Capability matrix

### 2.1 Provider interface and registry

- **Delivered.**
  - `providers/base.py` (`ModelClient`, `ModelRequest`, `ModelResponse`, the `ProviderError` categories) predates the LAI-AI tickets.
  - #281 added `providers/registry.py` (`ProviderSpec`: external, approved, guarded, structured-output mode, privacy review) and `providers/routing.py` (per-route targets, at most two, enabled providers and approved model ids, fail closed on configuration errors). It is documented in [AI_PROVIDERS](../AI_PROVIDERS.md).
- **Evidence.**
  - Recorded at #281: 894 passed (`apps/ai/tests`, the NPC hint API, the golden safety tests); `test_provider_routing.py` 55 passed.
  - Main re-run: `test_providers.py` **28 passed**, `test_provider_routing.py` **55 passed**.
- **Missing.** Only Bedrock and the fake provider are registered. No second external provider is planned (ADR-033).
- **Owner checks.** That `LAI_AI_MODEL_ROUTES`, `LAI_AI_ENABLED_PROVIDERS` and `LAI_AI_APPROVED_MODEL_IDS` hold the intended values in each deployed environment.

### 2.2 Bedrock and fake providers

- **Delivered.**
  - `providers/bedrock.py`, `providers/fake.py` and `providers/mock.py` predate the LAI-AI tickets. The live path was accepted on 2026-11-07 (#3).
  - #265 reconciled the Bedrock runbook items and rehearsed the drills.
  - #380 and #382 changed how the Bedrock client handles malformed replies and outbound privacy (see 2.5 and 2.7).
- **Evidence.**
  - Main re-run: `test_bedrock_reliability.py` **43 passed**, `test_runbook_drills.py` **5 passed**, `test_guardrail_content_layout.py` **5 passed**.
  - These are fake or stubbed SDK tests. No live call was made.
- **Missing.** No live Bedrock or Guardrail run since #3. Every change since then is verified only against stubs.
- **Owner checks.** An authorised live acceptance run (the `ai_live_check` command and [AI_BEDROCK_ACCEPTANCE](../AI_BEDROCK_ACCEPTANCE.md)) before release, after #304 is settled.

### 2.3 Turn time budget

- **Delivered.** #375: a total time budget per AI turn (`providers/deadline.py`). The SDK's attempts and timeouts are lowered to fit. A turn with no time left gets the authored fallback with no call, no charge and no breaker record. The router skips a fallback target that will not fit.
- **Evidence.**
  - Recorded at #375: `test_turn_time_budget.py` 32 passed; regression across `apps/ai`, `question_studio`, `npcs`, `game_sessions` and `education` 2,202 passed, 2 skipped.
  - LAI-10's review merge `3a9bb46d` (#375 with #362, #349 and #365): 1722 passed (PR comment).
  - Main re-run: `test_turn_time_budget.py` **33 passed**.
- **Missing.**
  - The bound comes from SDK connect and read timeouts, not a hard wall-clock cancel. The docs should say so (LAI-10 review note).
  - `LAI_AI_TURN_BUDGET_SECONDS` is declared in `base.py` since #304 (merged `eddd99f2`).
- **Owner checks.** That the default (40 s) suits the youngest band's patience. The worst case of the default call is 36 s.

### 2.4 Retry policy

- **Delivered.** #379 (`e32f9226`, merged `9cd87048`): one policy in `providers/retry.py`. Live turns never re-send to the same target, try at most one fallback after THROTTLED, UNAVAILABLE or TIMEOUT within the budget, and never shop a Guardrail block, invalid reply or privacy refusal. Each target has its own breaker.
- **Evidence.**
  - Recorded at #379: `test_retry_policy.py` 20 passed; regression 2,368 passed, 2 skipped.
  - LAI-10's review merge `a45c2606` (#379 with #365 `b83cfb2b`): targeted 121 passed; `apps/ai`, `game_sessions`, `npcs`, `question_studio` 2400 passed, 0 failed (PR comment `issuecomment-7657864190`).
  - Re-run on `main` `48495717` (after the merge), `POSTGRES_DB=lai_lai10b`: `test_retry_policy.py`, `test_cost_controls.py`, `test_provider_routing.py` and `test_turn_time_budget.py` together **145 passed** (20 of them retry policy).
- **Delivered later.** Studio chunk back-off: #434 (merged `7abcf729`); the worker was released by the owner (owner-reported 2026-12-13, not agent-verified; OD-28).
- **Missing.** Nothing known in code.
- **Owner checks.** None beyond the live acceptance in 2.2. The follow-ups are in section 3.

### 2.5 Malformed output

- **Delivered.** #380: one place for malformed model output (invalid JSON, wrong shape, truncation, bad values). Each gives `INVALID_RESPONSE` or `TRUNCATED` and the authored fallback. A reply counts as an answer for the breaker.
- **Evidence.**
  - Recorded at #380: `test_malformed_output.py` 41 passed; regression across seven apps 2,542 passed, 3 skipped.
  - Main re-run: `test_malformed_output.py` **41 passed**.
- **Missing.** Nothing known.
- **Owner checks.** None beyond the live acceptance in 2.2.

### 2.6 Input and output safety

- **Delivered.**
  - The layered policy (`services/safety.py`, `content_safety.py`, the Guardrail, the output policy) predates the LAI-AI tickets. Child-safety fixes D-1 to D-4 came with #3.
  - #362: a 125-case adversarial, jailbreak and PII-elicitation suite, and fixes for the 36 cases that failed on `main`. It widened `content_safety.boundary_violations` and the privacy key match.
- **Evidence.**
  - Recorded at #362: the new suite 125 passed (36 failed before); six apps 2167 passed, 3 skipped.
  - LAI-10's review merge `de5c7360`: 2321 passed, 3 skipped; vitest game 139, react 627 passed. Scan of authored content: 0 of 4,465 JSON strings changed verdict.
  - Main re-run: `test_adversarial_safety.py` **125 passed**, `test_safety_policy.py` **34**, `test_qa_output_policy_regressions.py` **68**, `test_red_team_narration_mastery.py` **20**, `tests/golden/test_ai_safety_python.py` **191** passed.
- **Delivered: the N1 regression fix.** #387 (`13c0414e`, merged `b31ae0f4`); #362 had merged without it. On `main`, `\b(home address|phone number|e-?mail address)\b` refuses a mention such as "Never share your phone number with a stranger." in the authoring gates (catalog, Question Studio, adventure components, speech, education, NPC personas). #387 (P0) makes the rule request-shaped. Recorded at #387: the adversarial suite 140 passed (15 new cases); regression 2,928 passed, 3 skipped. LAI-10's review of #387 (approve, PR comment `issuecomment-7658127780`): on local merge `02e97a42` (main `13c7e7f5` + #387 + #365) seven apps gave 3031 passed, 3 skipped, 0 failed. The authored-content scan found 10 strings that change result, all from flagged to clean. "Write down your address." passes both checks; that predates #362 and is a suggested adversarial case.
  - Re-run on `main` `59c022bd`: `test_adversarial_safety.py` plus `test_safety_policy.py` **174 passed**.
- **Delivered: OD-3** (owner decision 2026-12-12). #393 (merged `40146ce5`) and #402 (merged `66d91987`, option B).
  - Model output (the companion, tutor and NPC contracts and the TypeScript schemas) keeps the mention rule and adds request shapes, third-person requests, "Where do you live?" and disguise folding: a strict superset of the earlier rule.
  - Authored copy, speech and the input screen judge requests only, so safety advice can be authored.
  - LAI-10's reviews: changes requested twice (`issuecomment-7662523858`, `-7662987319`), then approved at `f5066253` (`issuecomment-7665415825`). On a local merge, 15 of 15 child-directed elicitation probes are refused as model output; vitest 193 passed; pytest 3112 passed, 3 skipped.
  - **Owner acknowledgement: given with the merge authorization, 2026-12-13.** The input screen now accepts a bare mention ("The crab had no phone number."); requests and stated details stay refused. Before the merge, the manager told the owner that the merge authorization would count as this acknowledgement, and the owner did not object.
  - Re-run on `main` `66d91987` (LAI-10, 2026-12-13): `test_adversarial_safety.py`, `test_safety_policy.py`, `test_qa_output_policy_regressions.py` and `tests/golden/test_ai_safety_python.py` **840 passed**; vitest `src/lib/ai` and `src/test/golden` **63 passed**.
- **Delivered after review: #426 (merged `d289ed57`) and #427 (merged `0c1bc0f6`).** Review history:
  - #426 (`ec43a6f6`): three probes from LAI-10's #402 review now refused. LAI-10 approved (`issuecomment-7670539809`): authored-content scan 16,868 strings, 0 changed; three new model-output-only false positives noted; "What's the postcode for your home?" still missed (pre-existing).
  - #427 (`b5edf704`): a SafetyEvent when the contract refuses a personal-information request. LAI-10 requested changes (`issuecomment-7670540055`): the branch predated #402, and two "no SafetyEvent" assertions failed on the combined merge `d88914db` (pytest 3217 passed, 3 skipped, 2 failed).
  - Re-review of #426 `f7c50dc3` and #427 `ba60bc08`, both with `main` merged: **approved** (`issuecomment-7670640956`, `-7670641186`). On local merge `7cf65d77`: pytest **3217 passed, 3 skipped, 0 failed**; vitest **202 passed**; authored-content scan 16,868 strings, 0 changed.
- **Delivered: #446** (postcode and residence-request widening; replaces #441; LAI-10 approved it at `e8ed2f79`; merged `a35f2d60`).
- **Missing.** No live Guardrail run of the adversarial suite.
- **Owner checks.** The live Guardrail run (AI-18 owner actions).

### 2.7 Privacy review

- **Delivered.**
  - #281: an outbound privacy review on every request to an external target (`providers/privacy.py`), and a review of every shipped system prompt (extended to NPC prompt v2 in #293).
  - #382: the same review on Bedrock clients that do not go through the router (Question Studio and speech). The hook is passed in, so the Lambda worker stays free of Django.
- **Evidence.**
  - Recorded at #382: `test_unrouted_privacy.py` 15 passed; `tests/lambda` 216 passed; regression 2,516 passed, 3 skipped.
  - Main re-run: `test_unrouted_privacy.py` **15 passed**; the routing privacy tests are in `test_provider_routing.py` (2.1).
- **Missing.** Nothing known.
- **Owner checks.** None beyond the live acceptance.

### 2.8 Circuit breaker

- **Delivered.** #287: `services/circuit.py`. It opens after `LAI_AI_BREAKER_FAILURES` transient failures in a window. While open, turns get the fallback with no call and no charge. It is per process and per provider client.
- **Evidence.**
  - Recorded at #287: `apps/ai` plus `education` 862 passed, 2 skipped; `test_cost_controls.py` plus `test_provider_routing.py` 92 passed.
  - Main re-run: `test_cost_controls.py` **37 passed** (breaker, cache and budgets together).
- **Delivered with #379 (2.4).** Per-target breakers: the router skips a target whose breaker is open and records each target it calls with its own breaker.
- **Delivered: the single-probe gate.** #394 merged (`f2342005`, head `3ac0e528`; section 3).
- **Missing.** Nothing known in code.
- **Owner checks.** None beyond the live acceptance.

### 2.9 Usage and cost limits

- **Delivered.** #287: per-child and per-session turn limits and daily token budgets (`services/usage.py`, `cost_settings.py`), cost estimates on the audit row, and `RATE_LIMITED` / `BUDGET_EXHAUSTED` fallbacks with authored content. #317 made the window tests deterministic (the limiter itself is unchanged). None of these is a play-time limit (ADR-053): a spent budget gives authored content and play continues.
- **Evidence.**
  - Recorded at #317: `apps/ai` 715 passed; the drill and usage files 21 passed in each of 8 consecutive runs.
  - Main re-run: `test_usage_limits.py` **16 passed**, `test_cost_controls.py` **37 passed** (2.8).
- **Missing.** `lai/apps/npcs/tests/test_ai_hint_api.py:347` has the same minute-boundary pattern and is outside #317's fixture (LAI-10's #317 review note N1).
- **Delivered (AI-17), merged 2026-12-13:** #424 (`700b4b48`, head `04c69f8d`) and #425 (`41a2a938`, head `9edad9fd`). Review history:
  - #424 (`7186021e`): `ai.cost v1` metric filters and four alarms in `infra/lib/aiGuardrailStack.ts`, not deployed at review time. LAI-10 approved (`issuecomment-7670540371`): `npx vitest run infra/lib/aiGuardrailStack.test.ts infra/lib/devPlatformStack.test.ts` **47 passed**.
  - #425 (`03b8295b`): a local concurrent load test (fake provider). LAI-10 approved (`issuecomment-7670540644`); it passed in the combined merge run.
- **Owner checks.** The production values of the token budgets against the expected cost. The alarms (#424) were released by the owner (owner-reported 2026-12-13, not agent-verified; OD-28).

### 2.10 Cache

- **Delivered.** #287: `services/response_cache.py`, opt-in per route and only for requests that carry no child data. A hit is re-validated through the safety and output steps and audited with provider `cache`. It is off by default (`LAI_AI_RESPONSE_CACHE_ENABLED` False).
- **Evidence.** Main re-run: `test_cost_controls.py` **37 passed** (2.8).
- **Missing.** No route has opted in on `main`.
- **Owner checks.** Whether to enable it for any route.

### 2.11 Fallbacks and outage behaviour

- **Delivered.**
  - Every `run_turn` route has an authored fallback in code (`services/pipeline.py`).
  - #349: a Bedrock-unavailable integration suite over the child routes: companion, tutor, castle, adventure director, NPC hint, chest question and bank serving.
- **Evidence.**
  - Recorded at #349: the three new files plus `test_adventure_director_api.py` and `test_castle_director.py` 128 passed.
  - LAI-10 on `main` `7da07f8f` (2026-12-12): the three outage files 15 passed; `apps/ai`, `game_sessions`, `npcs`, `question_studio`, `progression` 2411 passed, 0 failed.
  - Main re-run (`13c7e7f5`): `test_ai_outage_integration.py` **10**, `test_ai_outage_npc.py` **2**, `test_ai_outage_bank_serving.py` **3** passed.
- **Missing.** A real outage drill against Bedrock (an authorised live test).
- **Owner checks.** During Owner QA, play with AI off for a child (`ai_enabled` False) and confirm that every route still plays.

### 2.12 AI settings

- **Delivered.** #304 (merged `eddd99f2`, head `13f5a691`) declares the AI engine settings in `base.py`: the adventure engine flags, the cost and breaker settings and the turn budget. Recorded at #304: `apps/ai` 747 passed.
- **Before #304.** `cost_settings.py` and `adventure/flags.py` read the settings with code defaults only. Main re-run (`13c7e7f5`): `test_ai_settings.py` **15 passed**.
- **Delivered later.** #354 (merged `20ab324d`) updated the `docs/ai/AI_ADVENTURE_ENGINE.md` section 5 line; #365 (merged `43922f3a`) declares `LAI_AI_ADVENTURE_PACING_ENABLED` beside the engine flags, default off.
- **Missing.** Nothing known.
- **Owner checks.** None.

### 2.13 Director contracts v1 and v2, and pacing

- **Delivered (v1).**
  - #284: the shared AI Adventure Engine. It added the bounded `lai.adventure-decision` v1 contract (TS `game/src/contracts/adventureDirector.ts`, Python `adventure/contracts.py`, the golden vectors `tests/contracts/adventure-director-v1.json`), the component catalogue, the flags (all off) and the director route. Choose, don't author (ADR-065).
  - #353 restored [AI_ADVENTURE_ENGINE](../ai/AI_ADVENTURE_ENGINE.md). #348 mapped what the AI Director still needs.
- **Evidence (v1).**
  - Recorded at #284: 779 passed, 2 skipped; `test_adventure_director_api.py` 37 passed.
  - Main re-run: `test_adventure_contracts.py` **50**, `test_adventure_components.py` **58**, `test_learner_context.py` **11**, `test_castle_director.py` **76**, `test_adventure_director_api.py` **37** passed. Vitest `adventureDirector.test.ts` **37 passed**.
- **Merged, not owner accepted (v2 and pacing):** #354 (head `b85ed60a`, merged `20ab324d`) and #365 (head `d0dd2bab`, merged `43922f3a`). Pacing stays off by default (`env_bool(..., False)` in `base.py`). Review history:
  - #354 (`f61992c9`): contract v2 beside v1, adding `pacing` (STEADY, GENTLER, SUPPORT_IN_PLACE or null) and `hintOffer`. No pacing value may end, pause, time-limit or suggest leaving play (ADR-053), and tests enforce it. It has no consumer. At `f61992c9`: vitest contracts 139 passed, tsc clean, the v1 and v2 contract tests 98 passed, `apps/ai` 977 passed.
  - #365 (`b83cfb2b`): the deterministic server-side pacing rule, with no model call, behind the existing flags (off). At `b83cfb2b`: `apps/ai`, `game_sessions`, `npcs` 2135 passed, 0 failed.
- **Missing.**
  - Any consumer of v2. Realm adoption is AI-09 to AI-13, gated on AI-08 and reassigned to LAI-10 by OD-6.
  - Model choice under the director has never run live.
- **Owner decision OD-11 (2026-12-12).** The v2 contract and pacing are approved. Pacing ships behind `LAI_AI_ADVENTURE_PACING_ENABLED`, default off. #365 (merged `43922f3a`) adds the flag and tests that the off state changes nothing: `TestPacingFlagOD11`, 5 tests. Its targeted suites gave 247 passed and vitest contracts 139. The full Director is not a release prerequisite.
- **Owner checks.** Acceptance of the v2 contract and pacing (merged, not accepted); turning pacing on stays a separate owner decision (OD-11). AI-08's blockers (OD-5).

### 2.14 Chest hints

- **Delivered.**
  - #298 (AI-04): mastery-based question choice and safe bank hints for chests (`question_studio/adaptive.py`).
  - #346 (AI-22): the chest challenge panel shows the AI-04 bank hint (`ChestChallengePanel.tsx`, `react/src/api/play/parse.ts`). It is documented in [ADAPTIVE_CHALLENGES](../ai/ADAPTIVE_CHALLENGES.md).
- **Evidence.**
  - Recorded at #298: `question_studio`, `game_sessions`, `education` 950 passed, 2 skipped. Recorded at #346: 7 vitest files, 199 passed.
  - Main re-run: `test_chest_play.py` **33**, `test_adaptive.py` **33** passed. Vitest `playApi.test.ts`, `regionPlayUi.test.ts` and `RegionPlayCompanion.test.tsx` **153 passed**.
- **Missing.** No browser check of the panel (deferred to Owner QA).
- **Owner checks.** Open a chest in a realm that uses bank questions, ask for a hint, and confirm that the hint never gives the answer.

### 2.15 Adaptive selectors

- **Delivered.**
  - #280 (AI-03): the child learning profile and parent learning preferences. `learning_profile.adaptive_enabled(child)` fails closed.
  - #309 (AI-21): documents the two selectors that D-AI-2 keeps (React `adaptive` and server `education.director`) and the AI-06 consolidation plan ([ADAPTIVE_SELECTORS](../ai/ADAPTIVE_SELECTORS.md)).
  - #298 added AI-04's `question_studio/adaptive.py`, a separate consumer rather than a third selector.
- **Evidence.**
  - Recorded at #280: `education` plus `apps/ai` 769 passed, 2 skipped; vitest learning-profile 19 passed.
  - Main re-run: `education/tests/test_director.py` **16**, `test_learning_profile.py` **23** passed. Vitest `react/src/features/learning-profile` plus the parent insights files **40 passed** (4 files).
- **Missing.**
  - AI-06 (consolidation) is not started.
  - The table header in `ADAPTIVE_SELECTORS.md` still says AI-04's `adaptive.py` is "not on `main`". It has been on `main` since #298, so the doc is stale.
- **Owner checks.** That both selectors stay for the first release (D-AI-2).

### 2.16 Parent reports design

- **Delivered (design only).** #367: [PARENT_LEARNING_REPORTS](../ai/PARENT_LEARNING_REPORTS.md). It covers observed facts and suggestions, grounding rules (minimum evidence 5, banned claims), the authorization and isolation test matrix, an optional AI ordering layer with its fallback matrix, age bands, slices R1 to R4 and four owner questions. It reuses AP-09 insights (#305).
- **Evidence.**
  - Recorded at #367: `make docs-check` passed (docs only, no tests).
  - Main re-run, for the AP-09 base it reuses: `scoring/tests/test_learning_insights.py` **13 passed**; vitest parent insights files are in the 40 of 2.15.
- **Missing.** All code. It waits on AI-08 clearing and on the owner's answers.
- **Owner checks.** Answer the four questions in section 9 of the design.

### 2.17 Core verification on `main` `66d91987` (LAI-09, 2026-12-13)

LAI-09 ran these checks by path on a clean, detached checkout of `main` `66d91987`, with `POSTGRES_DB=lai_lai09` and `-n 4`. The fake and mock providers only: no live Bedrock or Guardrail call.

| Area | Test files | Result |
|---|---|---|
| Timeout, retry, fallback target, circuit breaker, usage and cost limits | `ai/tests/test_bedrock_reliability.py`, `test_retry_policy.py`, `test_turn_time_budget.py`, `test_provider_routing.py`, `test_providers.py`, `test_malformed_output.py`, `test_runbook_drills.py`, `test_cost_controls.py`, `test_usage_limits.py` | **278 passed** |
| Python and TypeScript safety parity | pytest: `tests/golden`, `ai/tests/test_adversarial_safety.py`, `test_safety_policy.py`, `test_qa_output_policy_regressions.py`. `npm run golden:check`. Vitest: `react/src/lib/ai`, `react/src/test/golden` | pytest **1004 passed**; golden vectors up to date (8 files); Vitest **63 passed** (2 files) |
| No child data in logs (log-capture tests) | `ai/tests/test_companion_api.py` (including `test_errors_and_logs_contain_no_child_data`), `test_admin_and_retention.py`, `test_adventure_components.py`, `test_unrouted_privacy.py`, `npcs/tests/test_voice_pregenerate.py`, `game_sessions/tests/test_game_launch.py`, `question_studio/tests/test_qa_acceptance.py`, `jobs/tests/test_jobs_services.py` | **249 passed** |
| Gameplay with AI unavailable | `game_sessions/tests/test_ai_outage_integration.py`, `npcs/tests/test_ai_outage_npc.py`, `question_studio/tests/test_ai_outage_bank_serving.py`, `npcs/tests/test_ai_hint_api.py`, `npcs/tests/test_ai_context_npcs.py`, `game_sessions/tests/test_adventure_director_api.py`, `game_sessions/tests/test_chest_play.py`, `ai/tests/test_castle_director.py`, `ai/tests/test_tutor_api.py` | **255 passed** |

- **Log grep.** There are 62 logging calls in `lai/apps/ai`, `question_studio`, `jobs` and `lambda/jobs_worker` (tests excluded). None passes prompt, model or child text: they log fixed event names, closed-vocabulary fields, ids and exception type names. `jobs.result invalid ... field=%s` logs an envelope validation message, not payload text.
- **Checked in #442:** the 8 calls are rendered by ADR-025's PrivacyFormatter as type and location only; per-site log-capture tests prove no child id, nickname or free text is logged. (LAI-10 approved #442, `issuecomment-7670934909`: 38 passed on a merge with `main`.)
- **Not run (environment).** `react/src/features/npc-manager/host/useNpcSceneHost.test.tsx` did not start in the scratch checkout: Vite denied a three.js asset path because `node_modules` was symlinked from another worktree. No test in that file ran, so it is not counted. Run it in CI or a normal checkout.
- **Not covered here.** A live outage drill, live Guardrail parity, and browser QA with AI on and off. These are owner-authorised steps (2.11, section 4).

## 3. Tracked follow-ups for LAI-09 (from LAI-10's #379 review)

#379 merged with these open. **#394** (merged `f2342005`, head `3ac0e528`) addresses all four: it fixes 2 and 4 and documents 1 and 3. LAI-10 approved it (PR comment `issuecomment-7658831327`): on local merge `7b2a161d` (main `48495717` + #393 + #394 + #365) seven apps gave 3081 passed, 3 skipped, 0 failed. Non-blocking note: a probe lease taken before a privacy refusal or a spent budget is not released until it expires (30 s by default).

1. **Audit label.** An open primary with too little time left for the fallback is audited as `CIRCUIT_OPEN`, not as a budget outcome. The audit cannot tell the two apart. At least add a sentence to `AI_COST_CONTROLS.md`.
2. **No single-probe gate.** When `open_until` passes, concurrent turns may all probe the recovering target. This predates #379, but it matters more with a breaker per target.
3. **Fake targets keep no breaker state.** `_fake_factory` builds a new client per turn, so local development never shows the skip behaviour. This predates #379. Tests inject a breaker and are unaffected.
4. **Privacy refusal masks the first failure.** On a route with a non-external primary and an external fallback, a `PrivacyReviewError` on the fallback replaces the primary's failure in the audit. Production routes are Bedrock only, so it is theoretical today.

Also open for LAI-09:
- the #375 note that the budget is a timeout bound, not a hard cancel (2.3);
- the #317 note on `test_ai_hint_api.py:347` (2.9);
- the Studio back-off follow-up from #379 (2.4): addressed in #434 (merged `7abcf729`), together with the worker's missing privacy review (2.7);
- **#393:** the input-screen issue LAI-10 raised (`issuecomment-7658831004`) is fixed in `6f263406` and approved on re-review (2.6).

## 4. What the owner needs to decide or check, in one list

1. **Milestone 1 (core):** merged (see 0.1); #424's alarms and #434's worker released by the owner (owner-reported 2026-12-13, not agent-verified; OD-28). Remaining: only the AI-17 and AI-18 owner actions in `docs/engineering/ai-pilot-safety-readiness.md` section 6.
2. **Not milestone 1:** #354 and #365 are merged (`20ab324d`, `43922f3a`), not owner accepted; pacing stays off until the owner turns it on. #418's questions A, B and C are open.
3. **Milestone 2:** AI-08's blockers (OD-5: wait, no bypass; the map is on the AI-08 card), which also gate AI-09 to AI-13 (now LAI-10, OD-6) and the AI-15 code.
4. The parent report questions are decided (OD-10a to OD-10d, recorded in #406, merged `7e26dff1`). The suggestion rule table is still open.
5. An authorised live Bedrock and Guardrail acceptance run after the merges, including the adversarial suite.
6. Owner QA with AI on and with AI off for a test child, across the chest, NPC hint, companion, tutor and castle routes.
