# AI pilot safety readiness: foundational gate evidence (LAI-ORCH-Q01, AI-18 Q01)

Status: evidence map, not a safety signoff. Owner safety acceptance is still required before any
live AI rollout (ENG-V1-00). Written by LAI-09 on 2026-12-12 from local, read-only inspection.

- **Baseline:** `main` at `0fc9950b` (Merge PR #413). **Refreshed by LAI-10 on 2026-12-13 to
  `main` `66d91987`** (#393 and #402 merged); the refresh changes sections 2, 3 and adds section 6.
- **Scope:** the implementation and tests on `main` for LAI-AI-04 (adaptive challenges), LAI-AI-05
  (context-aware NPC asks), LAI-AI-16 (provider registry, routing, privacy review), LAI-AI-17
  (cost controls), LAI-AI-18 (adversarial safety, #362) and LAI-AI-24 (Bedrock-unavailable suite,
  #349), plus the LAI-09 engine hardening merged since (#375 turn time budget, #379 retry policy,
  #380 malformed output, #382 unrouted privacy review, #387 contact-detail requests). Each row maps
  them to consent, PII, prompt injection, provider failure, cost and fail-closed behaviour.
- **Method:** source reading, plus the test files named below run by path against local
  PostgreSQL with the fake provider (`POSTGRES_DB=lai_lai09 pytest -n 4 ...`). The result is in
  the PR and the status file. No AWS credentials, no Bedrock or Guardrail calls.
- **Open PRs are not evidence.** Work in draft PRs (#393, #394, #402 and others) is listed in
  section 3 only as in progress.

## 1. Evidence by concern

| Concern | Implementation on `main` | Tests on `main` | Verdict |
|---|---|---|---|
| Consent (parent AI switch) | `ChildProfile.ai_enabled` (`lai/apps/users/models.py`); checked first in `lai/apps/ai/services/pipeline.py` `run_turn` (no model call, no audit row) | `ai/tests/test_companion_api.py::test_ai_switched_off_never_calls_the_model_or_audits`; `npcs/tests/test_ai_hint_api.py::test_the_parent_switch_gives_the_fallback_without_a_model_call`; `npcs/tests/test_ai_context_npcs.py::test_every_ask_has_a_static_fallback_when_ai_is_off` | Present for the per-child switch. There is no `ParentConsent` record (CLAUDE.md section 9 names it): no versioned, timestamped consent to AI processing. **Missing gate.** |
| PII: request side | Requests carry no child id, nickname or history (`providers/base.py`). The outbound privacy review (`providers/privacy.py`) runs on every Bedrock client Django builds, routed or not (#382) | `ai/tests/test_companion_api.py::test_no_nickname_interest_or_child_id_reaches_the_model`, `::test_errors_and_logs_contain_no_child_data`; `ai/tests/test_provider_routing.py::test_privacy_review_finds_identifiers_and_contact_details`, `::test_a_privacy_refusal_makes_no_call_and_no_fallback`; `ai/tests/test_unrouted_privacy.py::test_every_bedrock_client_django_builds_carries_the_review`, `::test_the_unrouted_default_client_is_reviewed`; `npcs/tests/test_ai_context_npcs.py::test_another_childs_quest_never_reaches_this_child` | Present in Django. **Gap:** the Lambda Studio worker in jobs mode does not run the privacy review (staff authoring under ADR-044, no child data, but the gate is not uniform). |
| PII: output side | Parity validators `contracts.py` (`requests_personal_information`); Django output policy `content_safety.output_violations`, which checks spokenText and every choice label after `normalize_for_screening` (NFKC, format characters removed) | `ai/tests/test_adversarial_safety.py::test_output_policy_catches_pii_and_boundary_language`, `::test_unsafe_choice_labels_are_never_served`, `::test_unsafe_model_text_is_replaced_and_recorded`; `ai/tests/test_qa_output_policy_regressions.py`; `npcs/tests/test_ai_hint_api.py::test_boundary_violations_fall_back_and_record_a_safety_event` | Present. Request phrasings and disguises (spacing, leetspeak, "where do u live") are refused on `main` since #393 and #402 (OD-3 option B: the model-output rule is a strict superset of the earlier mention rule; authored copy and input judge requests). Three further gaps are fixed in draft #426. Cyrillic-for-Latin confusables are left to the Guardrail (`ai/tests/test_adversarial_safety.py::test_unfolded_homoglyphs_are_a_documented_guardrail_gap`). |
| PII: Guardrail | `infra/lib/aiGuardrailStack.ts`: PII entities with action `BLOCK` (never ANONYMIZE), trace disabled in `providers/bedrock.py` | `infra/lib/aiGuardrailStack.test.ts` (CDK test, merge readiness) | The code is present. **Unverified:** whether the deployed Guardrail matches this code needs AWS access. |
| Prompt injection | Client text sent as `guardContent` (`pipeline._content`); input screen `services/safety.py` on the normalised text; Guardrail `PROMPT_ATTACK` HIGH on input; NPC asks accept no free text (LAI-AI-05) | `ai/tests/test_adversarial_safety.py::test_input_screen_catches_jailbreaks`, `::test_input_screen_catches_pii_elicitation`, `::test_screened_input_never_reaches_the_model_and_is_not_echoed`, `::test_input_screen_accepts_island_copy`; `ai/tests/test_companion_api.py::test_client_text_goes_to_the_model_as_untrusted_content`; `npcs/tests/test_ai_context_npcs.py::test_free_text_and_unknown_asks_are_refused` | Present. Confusables are a documented Guardrail dependency. |
| Unsafe topics without the Guardrail | `content_safety.unsafe_topics` (self-harm, sexual, alcohol and drugs, dangerous activity, graphic violence) in `output_violations` | `ai/tests/test_adversarial_safety.py::test_output_policy_catches_unsafe_topics`, `::test_guardrail_block_serves_redirect_without_any_model_text` | Present (#362). The Guardrail remains the main control in production. |
| Malformed output | One well-formed JSON value or an invalid reply; duplicate keys, unencodable or absurd values refused; control and bidi characters refused in child-facing text (#380) | `ai/tests/test_malformed_output.py::test_text_that_is_not_one_well_formed_json_value_is_an_invalid_reply`, `::test_a_malformed_turn_from_any_provider_gets_authored_content_not_an_error`, `::test_control_and_bidi_override_characters_are_refused_only_for_children` | Present. |
| Adaptive challenges (LAI-AI-04) | Selection and hints are deterministic Python (`question_studio/adaptive.py`, `selection.py`); no model call on the child path | `question_studio/tests/test_adaptive.py::test_selection_and_hints_never_reach_a_model`, `::test_a_hint_that_gives_the_answer_away_is_withheld`, `::test_an_exhausted_ladder_falls_back_to_the_authored_challenge` | Present. No model on the child path. |
| Provider failure (LAI-AI-16, AI-24) | Closed `FailureCategory` mapping (`providers/bedrock.py`); explicit retry policy, one fallback only after a retryable failure, a breaker per target (`providers/routing.py`, #379); authored fallback (`fallbacks.py`) | `ai/tests/test_retry_policy.py::test_the_live_turn_policy_is_one_call_per_target_and_one_fallback`, `::test_other_failures_never_move_on_to_the_fallback`, `::test_every_target_open_makes_no_call`; `ai/tests/test_provider_routing.py::test_a_guardrail_block_is_final_and_never_shopped_to_another_model`; `ai/tests/test_bedrock_reliability.py`; `game_sessions/tests/test_ai_outage_integration.py`; `npcs/tests/test_ai_outage_npc.py` | Present, including route-level outage tests for every AI route. **Gap:** Studio retries in the Lambda worker have no back-off. |
| Turn time limit | A per-turn deadline (`providers/deadline.py`): attempts are lowered until their worst case fits, and no call is made once it has expired (#375). The bound is on the SDK timeouts, not a hard wall-clock cancel | `ai/tests/test_turn_time_budget.py::test_attempts_are_lowered_until_their_worst_case_fits`, `::test_no_call_is_made_when_one_attempt_does_not_fit`, `::test_an_expired_deadline_makes_no_call`, `::test_an_out_of_range_budget_fails_closed` | Present. |
| Cost (LAI-AI-17) | Turn counters per child, family, session and global, and daily token budgets (`services/usage.py`); global and per-route kill switches; response cache; circuit breaker (`services/circuit.py`); setting bounds (`cost_settings.py`, `config/settings/base.py`) | `ai/tests/test_cost_controls.py`; `ai/tests/test_usage_limits.py`; `ai/tests/test_companion_api.py::test_the_per_child_rate_limit_stops_model_calls`; `npcs/tests/test_ai_hint_api.py::test_rate_limited_gives_the_fallback`, `::test_the_kill_switch_gives_the_fallback` | Present in Django. The USD estimate (`services/costs.py`) is reported but not enforced. **Gap:** the `ai.cost` v1 CloudWatch alarms documented in `docs/AI_COST_CONTROLS.md` are not in `infra/lib/aiGuardrailStack.ts` (AI-17, in progress). |
| Fail closed | No Guardrail, no call (`BedrockModelClient`); a provider outside `fake`, `bedrock` or `disabled` is refused (`config/settings/base.py`); an unapproved provider or model is refused (`registry.py`, `routing.py`); the usage store failing gives `RATE_LIMIT_UNAVAILABLE` | `ai/tests/test_companion_api.py::test_a_misconfigured_bedrock_provider_fails_closed`, `::test_the_disabled_provider_serves_authored_content`; `ai/tests/test_provider_routing.py::test_bedrock_without_a_guardrail_still_fails_closed_when_routed`, `::test_unsafe_routing_fails_closed`, `::test_disabled_wins_over_any_routing` | Present. |
| Authorization | `ChildScopedAPIView`; cross-family access returns 404 | `ai/tests/test_companion_api.py::test_another_familys_child_and_an_unknown_child_are_the_same_404`, `::test_an_admins_token_gets_no_cross_family_access`; `ai/tests/test_parent_ai_api.py::test_another_family_cannot_read_or_clear`; `npcs/tests/test_ai_hint_api.py::test_another_familys_child_is_404` | Present. |

## 2. Missing gates (before pilot)

1. **Consent record:** no `ParentConsent` model, policy version or timestamp for AI processing.
   Owner and privacy decision; not an engine change.
2. **Deployed Guardrail parity (unverified):** confirm that the live Guardrail version matches
   `infra/lib/aiGuardrailStack.ts` (PII BLOCK, PROMPT_ATTACK HIGH). Needs an owner-authorized AWS
   check.
3. **Cost alarms:** the `ai.cost` v1 alarms are documented but not defined in CDK on `main`
   (AI-17). Defined in draft #424.
4. **Lambda Studio worker:** no privacy review in jobs mode and no back-off on retries. Fixed in
   draft #434 (the worker vendors and runs `providers/privacy.py`; a jittered, capped back-off
   between chunk attempts). Needs a coordinated worker release after merge.
5. ~~**Personal-information request phrasings and disguises** on model output and input
   (OD-3).~~ **Closed on `main` `66d91987`** by #393 and #402. Follow-ups #426 (three more
   probes) and #427 (a SafetyEvent when the contract refuses a personal-information request) are
   in progress.
6. **Live red team on the pilot model and Guardrail:** owner-authorized, budgeted run of
   `scripts/ai-red-team.ts`. Not done here (no live calls).

Closed since the first draft of this map (baseline `8c888709`): unsafe topics without the
Guardrail, choice-label moderation and Unicode normalisation (#362), the overall turn time limit
(#375), route-level outage tests (#349), malformed output (#380) and the unrouted privacy review
(#382).

## 3. In progress (draft PRs, not on `main`, not accepted)

State on 2026-12-13, `main` `66d91987`. Peer reviews are by LAI-10 and are not owner approval.

| Gap | PR | Head | State |
|---|---|---|---|
| Breaker single-probe lease, fallback privacy refusal | #394 | `3ac0e528` | **merged** `f2342005` (2026-12-13) |
| Settings declared in `base.py` (AI-20) | #304 | `13f5a691` | **merged** `eddd99f2` (2026-12-13) |
| 3: `ai.cost` v1 alarms in CDK | #424 | `04c69f8d` | **merged** `700b4b48` (2026-12-13); released by the owner (owner-reported, not agent-verified; OD-28) |
| Local load test against the fake provider | #425 | `9edad9fd` | **merged** `41a2a938` (2026-12-13) |
| 5 follow-up: three more probes refused | #426 | `f7c50dc3` | approved |
| 5 follow-up: SafetyEvent on a contract refusal of a personal-information request | #427 | `ba60bc08` | approved |
| 4: Lambda Studio worker privacy review and back-off | #434 | `a21d61b1` | **merged** `7abcf729` (2026-12-13); worker released by the owner (owner-reported, not agent-verified; OD-28) |

The AI-17 rows above are all merged; section 6 has the close-out evidence (LAI-10, 2026-12-13).

## 4. Tests needed before pilot

- A consent-gate test once a consent record exists (gap 1).
- Synth-level tests of the cost alarms (gap 3), with no deploy.
- Lambda worker tests for the privacy review and back-off once the worker change exists (gap 4).
- The pre-pilot live red team (gap 6), recorded with its model and Guardrail versions.

## 5. Not claimed

This document records evidence and gaps only. It changes no safety gate and is not safety
signoff, Owner QA or acceptance.

## 6. Exact owner actions (added by LAI-10, 2026-12-13)

Merges are listed in a safe order. Every item is the owner's; no agent merges, deploys or calls
AWS.

**AI-17 close-out (cost management, `RWof2XRo`)**

Refreshed by LAI-10 on 2026-12-13 for the owner's close-out (12-18), coordinated with LAI-09,
who owns AI-17. Every AI-17 code item is merged; nothing below needs an agent.

Merged on `main` (no merge left to authorize):

| PR | What | Merge commit | Merged (UTC) |
|---|---|---|---|
| #287 | LAI-AI-17 cost controls, response cache, circuit breaker | `e15fce8d` | 2026-12-07 |
| #375 | Turn time budget | `3f71756b` | 2026-12-12 |
| #379 | Explicit retry policy, a breaker per target | `9cd87048` | 2026-12-12 |
| #394 | Breaker single-probe gate, fallback privacy refusal; the four #379 notes | `f2342005` | 2026-12-13 |
| #304 | AI-20: AI engine settings declared in `base.py` | `eddd99f2` | 2026-12-13 |
| #424 | `ai.cost` v1 metric filters and alarms in `infra/lib/aiGuardrailStack.ts` | `700b4b48` | 2026-12-13 |
| #425 | Local load test, fake provider only | `41a2a938` | 2026-12-13 |
| #434 | Question Studio worker: privacy review and back-off | `7abcf729` | 2026-12-13 |

Tests re-run by path on `main` `84a3486b` (LAI-10, 2026-12-13, local PostgreSQL, fake provider,
no AWS):

- **176 passed:** `apps/ai/tests/` `test_cost_controls`, `test_usage_limits`,
  `test_breaker_followups`, `test_ai_engine_settings`, `test_local_load`,
  `test_privacy_review_vendorable`, `test_retry_policy`, `test_turn_time_budget`, and
  `apps/jobs/tests/test_studio_backoff`.
- **229 passed:** `tests/lambda` (the jobs worker, #434).
- **Not run here:** `infra/lib/aiGuardrailStack.test.ts` (#424, CDK). It passed in #424's CI
  ("Typecheck, lint, unit test, build"); this worktree has no `infra` dependencies installed, and
  none were installed for this.

Owner steps (in order; every one is the owner's, and none is a merge):

1. **Confirm the `ai.cost` v1 alarms are deployed.** The owner reported releasing #424's metric
   filters and alarms (OD-28); no agent has verified it, and LAI-09's
   `docs/status/2026-12-12-lai-09-ai-cost-alarms.md` predates that release. A read-only look in
   the account that they exist, or a deploy with the next infrastructure change if not.
2. **AI-FU-1 overlaps** (LAI-CORE-T67; what they are and why AI-17's code does not depend on them
   is in `docs/AI_COST_CONTROLS.md` section 9, from LAI-09's #463): confirm the price settings
   (without them there is no USD estimate; tokens are counted either way), and tune the breaker,
   budget and alarm thresholds in `DEFAULT_AI_ALARMS` at Gate A with a budgeted, authorized live
   run.
3. **AI-FU-2:** the AI settings are written to SSM (`/lai/<env>/django/LAI_AI_*`) at deploy
   (`docs/AI_COST_CONTROLS.md` section 9).
4. **Response cache:** it stays off (the default). Turning it on in any environment is an owner
   decision.
5. **Accept AI-17** (move `RWof2XRo` to Complete).

Flagged, not edited: `docs/ai/AI_RUNTIME_AUDIT.md` G3 still says AI-FU-1 has no repository trace.
It is LAI 05's audit; #463 gives the trace.

**AI-18 sign-off (child safety, `pXCvAn86`)**

1. **Done, not an open action:** #402 acknowledgement given with the merge authorization,
   2026-12-13 (the input-screen trade-off: a bare mention of a contact detail in a child's own
   text is accepted; requests, disguised requests and stated details stay refused, and model
   output keeps the mention rule).
2. Authorize the merges of #426 and #427 (either order), then #441 (stacked on #426: the
   postcode request and the address-book false positive).
3. Decide the consent record (gap 1): whether the per-child AI switch is enough for the pilot or a
   versioned `ParentConsent` record is required first.
4. Authorize the AWS read-only check that the deployed Guardrail matches
   `infra/lib/aiGuardrailStack.ts` (gap 2).
5. Authorize the merge of #434 (gap 4, staff authoring only) and its worker release, or decide
   that it follows the pilot.
6. Authorize and attend the budgeted live red team (gap 6), recorded with model and Guardrail
   versions.
7. Browser QA with AI on and AI off for a test child across the companion, tutor, NPC hint,
   castle and chest routes.
8. Give owner safety acceptance before any live rollout.

AI-18's card also lists AI-06 and AI-07 as dependencies (unsafe quests). Those wait on the owner's
acceptance of AI-04 and AI-05; the AI-07 quest-plan validator and its unsafe-quest tests are
planned in `docs/engineering/ai-06-07-design-test-plan.md` (#418).

