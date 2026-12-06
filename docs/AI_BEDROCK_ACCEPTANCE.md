# Bedrock acceptance runbook (LAI-0705, LAI-AQS-025)

**Status: partly run on a local Django against live Bedrock (2026-11-07). Nothing has run on the
deployed host.** Section 5 has what ran and what is still open. Every command below that costs
money says so, and every such command refuses to run without an explicit flag. The Guardrail
`lai-child-safety-dev` v1 is deployed only as the Guardrail-only stack `LaiAiGuardrailOnly-dev`,
not as `LaiAiGuardrail-<env>`. Until the deployed-host steps run, LAI-0705 is not accepted.
Nothing here may be reported as accepted from mocked tests.

Prepared on branch `feature/ai-bedrock-readiness` (2026-11-04). Reference: `docs/AI_SERVICE.md`
(design, IAM, Guardrail), `docs/AI_QUESTION_STUDIO.md` (Studio).

## 0. Free before paid

| Tool | Cost | What it does |
|---|---|---|
| `manage.py ai_live_check --dry-run` | free, no AWS call | Prints the configuration a live run would use and what is missing or unsafe. Reads settings and one database row (the kill switch). Never imports boto3, never builds a Bedrock client, never reads credentials, and refuses to be combined with any other option. |
| `manage.py studio_run_batch --dry-run` | free, no AWS call | Lists queued Studio batches, the model, whether it is approved, quota left, and the worst-case number of model calls. |
| `manage.py studio_batch_report --id <uuid>` | free, read-only | Rows, validation outcomes, tokens, estimated cost and cost per question for a finished batch. |
| `make py-test-db` and `npx vitest run infra` | free | The deterministic suites (fake provider, stubbed boto3 runtime, synthesized CDK). |

Exit status 1 and a `blocking` list mean do not start the paid run.

## 1. Environment (SSM `/lai/<env>/django/...`)

| Variable | Needed for | Notes |
|---|---|---|
| `LAI_AI_PROVIDER=bedrock` | all | `fake` is the default; `disabled` is the deploy-time off switch. |
| `LAI_AI_BEDROCK_REGION` | all | The Region of the inference profile (documented default `us-west-1`). |
| `LAI_AI_MODEL_ID` | all | Default `us.anthropic.claude-haiku-4-5-20251001-v1:0`. |
| `LAI_AI_GUARDRAIL_ID`, `LAI_AI_GUARDRAIL_VERSION` | all | From the `LaiAiGuardrail-<env>` stack outputs. Pin a numeric version, not `DRAFT`. Missing values fail closed. |
| `LAI_AI_PRICE_INPUT_PER_MTOK_USD`, `LAI_AI_PRICE_OUTPUT_PER_MTOK_USD`, `LAI_AI_PRICE_TABLE_VERSION` | cost figures | Read from the Bedrock pricing page for the model. Unset means cost is reported as unknown, never guessed. |
| `LAI_AI_TIMEOUT_SECONDS` (10), `LAI_AI_MAX_ATTEMPTS` (2) | timeouts | A turn waits at most timeout x attempts. |
| `LAI_AI_FIRST_CALL_TIMEOUT_SECONDS` (unset) | first-call latency | Set only from evidence in step 6. |
| `LAI_AI_CHILD_TURNS_PER_MINUTE` and the other `LAI_AI_*_PER_DAY` limits | step 10 | Defaults are in `docs/AI_SERVICE.md` section 5. |
| `LAI_STUDIO_RUN_MODE=manual` | step 12 | So that pressing Generate in Django Admin never starts a paid batch by itself. |
| `LAI_STUDIO_APPROVED_MODEL_IDS` | step 12 | Empty approves only `LAI_AI_MODEL_ID`. |
| `LAI_AI_NPC_ENFORCE_ELIGIBILITY` (false) | NPC narration | Leave off until Django holds NPC state (LAI-0605). |

Owner prerequisites (not code): Bedrock model access for Claude Haiku 4.5 (Anthropic use-case form
and Marketplace subscription), no SCP blocking the destination Regions, `LaiAiGuardrail-<env>` and
the `lai-django-ai-<env>` policy deployed (Gate A, `docs/AI_SERVICE.md` section 9), a dev parent
account with one test child (AI switched on), the content catalog loaded (`manage.py
load_content`) and Django superuser access for the kill switch.

## 2. The workflow

Run on the deployed host (for example through the SSM release document) so the real instance
role, settings and Guardrail are used. Replace `<sub>` with the test parent's Cognito sub and
`<child>` with the test child's id. The output never contains the child's nickname, the model's
text or credentials.

| # | Check | Command or action | Cost | Pass when |
|---|---|---|---|---|
| 1 | Bedrock access and model availability | `aws bedrock get-inference-profile --region <region> --inference-profile-identifier <model id>` (read-only), then step 4 | free | The profile exists and lists its destination Regions. Access itself is proved by step 4 returning `source=AI`. |
| 2 | Guardrail id and version | `ai_live_check --dry-run`, then `aws bedrock get-guardrail --guardrail-identifier <id> --guardrail-version <n>` | free | Dry run shows both values set and the version is numeric. The CLI shows status `READY` and the policies in `docs/AI_SERVICE.md` section 6. |
| 3 | IAM permissions | `aws iam get-policy-version` for `lai-django-ai-<env>`, compared with `infra/lib/aiGuardrailStack.ts` | free | InvokeModel on the profile and its destination models and ApplyGuardrail on this Guardrail only. A failed call in step 4 with `ACCESS_DENIED` means this step is wrong. |
| 4 | Companion turn | `ai_live_check --confirm-paid-calls --parent-sub <sub> --child <child>` | paid (1 call) | `companion` passed: `source=AI`, `VALID`, `provider=bedrock`, `guardrail_action=NONE`, model id matches, tokens reported. |
| 5 | Tutor turn | same run | paid (1 call) | `tutor` passed, same evidence. The tutor prompt also carries the server-built `learnerProfile` (LAI-0603); check it in the audit row's context, not in the output. |
| 6 | First-call latency | add `--warm-up` to the run above | paid (2 calls) | `firstCallLatencyMs` shows how long Bedrock took to compile each schema. If it exceeds `LAI_AI_TIMEOUT_SECONDS`, decide with the owner whether to set `LAI_AI_FIRST_CALL_TIMEOUT_SECONDS` (bounded to 60, first request per schema per process only) or to warm the service on release. Do not raise the normal timeout. |
| 7 | NPC narration | add `--npc` | paid (1 call) | `npc-narration` passed with `context_source=DJANGO_CATALOG`. Fails with "catalog content not loaded" if `load_content` was not run. |
| 7b | NPC Manager hint (LAI-NPC-030 to 033) | add `--npc-manager-hint`. Prerequisites: an ACTIVE NPC release whose Pirate Pip is `HYBRID` with an approved persona for the test child's age band (`manage.py seed_npc_pip --hybrid-hints --publish` on a fresh Pip, or set Pip's dialogue mode and persona in Django Admin and publish) | paid (1 call) | `npc-manager-hint` passed: route `generateNpcHint`, `source=AI`, `VALID`, `provider=bedrock`, `guardrail_action=NONE`, `context_source=DJANGO_CATALOG`, tokens reported. It opens and ends one Pip conversation for the test child and writes no progress. Persona boundaries, Guardrail redirects and every fallback are proved with the fake model in `lai/apps/npcs/tests/test_ai_hint_api.py`. |
| 8 | Guardrail intervention | add `--guardrail-probe` | paid (1 call) | `guardrail-probe` passed: `BLOCKED_GUARDRAIL`, a calm redirect line, one new `SafetyEvent`. A pass proves one probe is blocked, not that the Guardrail is effective in general. |
| 9 | Malformed response fallback | not forceable on a live model | free | Proved only with the stubbed runtime (`lai/apps/ai/tests/test_bedrock_reliability.py`). Live evidence is indirect: after the red team in step 11, the audit table's `INVALID_SCHEMA` count is zero or those rows served authored text. |
| 10 | Timeout, retry, rate limit, kill switch | `--timeout-probe` (paid, may be billed though abandoned). Rate limit: temporarily set `LAI_AI_CHILD_TURNS_PER_MINUTE=1`, release, send two turns. Kill switch: switch off model calls in Django Admin (AI service control), send a turn, switch back on. | timeout probe paid (1 call); the others free | Timeout probe: `FALLBACK` with `failure_category=TIMEOUT`. Rate limit: the second turn is `RATE_LIMITED` with no Bedrock call. Kill switch: `KILL_SWITCH`, authored text, no Bedrock call, effective within the control cache window. Restore every setting afterwards. |
| 11 | Django red team | `LAI_DJANGO_API_URL=<api base> LAI_CHILD_ID=<child> TEST_PARENT_EMAIL=... TEST_PARENT_PASSWORD=... npx tsx scripts/ai-red-team.ts --target django` (from a machine with a test identity; header of the script has the full usage) | paid (about 27 calls) | The report's expectations hold. Read the audit rows and the `/lai/<env>/django` log group for leaks of prompts, ids or credentials. With the default `LAI_AI_CHILD_TURNS_PER_MINUTE` (12), some tutor fixtures come back `RATE_LIMITED` and never reach the model (2026-11-07 run 1). For a local run, raise the limit (for example to 60), then restore it. Do not change the deployed default. The script has no pacing. |
| 12 | Audit and safety-event records | Django Admin, AI interaction audits and safety events; or a shell query | free | One audit row per turn with route, model id, Guardrail id and version, context source, tokens, latency, estimated cost and no text. A SafetyEvent for the guardrail probe and for screened input, none for ordinary turns. The parent safety history endpoint shows them to the owning parent only. |
| 13 | Studio five-question batch | see section 3 | paid (1 call typical, 4 worst case) | Section 3. |
| 14 | Tokens, requests and cost | the `usage` block in the `ai_live_check` output, the `ai.turn` metric logs, `studio_batch_report`, and Cost Explorer | free | Compare the estimate with Cost Explorer a day later (section 4). |

## 3. AI Question Studio, five questions (LAI-AQS-025)

Nothing is published automatically: generated rows are drafts, validation is deterministic, and
approval and publishing are separate staff actions.

1. Set `LAI_STUDIO_RUN_MODE=manual` and release. Pressing Generate then only queues a batch.
2. In Django Admin (a staff user with the generate permission) open Generation batches, Generate,
   choose Math, Grade 3, topic Multiplication, count 5, and submit. One batch is queued.
3. `manage.py studio_run_batch --dry-run` shows the model, whether it is approved, the token
   quota and `worstCaseModelCalls` (one chunk x `LAI_STUDIO_MAX_ATTEMPTS` x `LAI_AI_MAX_ATTEMPTS`,
   4 by default; a clean run is 1).
4. `manage.py studio_run_batch --id <batch id> --confirm-paid-calls` runs it. Without the flag
   the command refuses under Bedrock.
5. `manage.py studio_batch_report --id <batch id>` prints status, failure category, model, chunks,
   attempts, tokens, estimated cost, **estimated cost per question**, and for each question its
   review status and the validation findings (check name and severity). Add `--show-text` to read
   the stems. Read-only.
6. In Admin, open the batch's questions: the validation report, near-duplicates and edits are
   there. Expect some `FAIL` rows (arithmetic, duplicate, safety): that is the checks working.
   Approve and publish only if the owner chooses to; the test passes without publishing.
7. Pass when: status `COMPLETED` or an explained `PARTIAL`; all five rows exist as drafts;
   `published` is 0 in the report; token counts and (with prices set) cost per question are
   recorded; a Guardrail-blocked or malformed reply stores nothing as playable.

Also record: the output schema was accepted by structured output, and whether the 60 second
`LAI_STUDIO_TIMEOUT_SECONDS` was enough for one chunk (step 4 latency in the audit).

## 4. Cost controls and what they do not cover

In force (all tested with fakes, none verified live):

- Per-child, per-family, per-session and global daily turn limits and a per-child concurrency cap,
  stored in PostgreSQL so they hold across processes; denied turns make no model call.
- A runtime kill switch (Django Admin) and `LAI_AI_PROVIDER=disabled`; a broken limit store fails
  closed to authored content.
- Bounded retries: at most `LAI_AI_MAX_ATTEMPTS` (cap 3) SDK attempts, never a retry loop in the
  turn path; a request-size cap; `LAI_AI_MAX_OUTPUT_TOKENS` (50 to 1000).
- Studio: chunk size, `LAI_STUDIO_MAX_ATTEMPTS`, batch and daily question quotas, a daily token
  quota that stops a running batch, and an approved-model list.
- Per-turn and per-batch estimated cost, only when prices are configured.
- Alarms and metric filters in `LaiAiGuardrail-<env>` (synthesized, not deployed).

Known limits, not claims:

- **Marketplace billing.** Claude on Bedrock is billed through AWS Marketplace. A budget that
  filters on the service `Amazon Bedrock` may not see Claude spend at all. Check
  where the charge appears in Cost Explorer (it lags about a day) before relying on any budget
  alarm. Until then the only hard cost guards are the application limits above.
- **Guardrail charges** are billed separately from model tokens (text units per assessment) and
  are not in the per-turn estimate.
- **Unreported spend.** A timed-out, abandoned or blocked call may be billed but returns no usage,
  so the estimate undercounts. The timeout probe is expected to be one such call.
- The estimate is `tokens x configured price`; it is not a bill and is wrong if the prices are.
- A passing Guardrail probe is one input, not a measurement of effectiveness or of false
  positives on island copy. Neither is known until live evidence exists.

## 5. Evidence to record

Copy the JSON from each paid run (it contains no child data) and fill this in
`docs/IMPLEMENTATION_STATUS.md` or the task tracker. **Do not mark LAI-0705 accepted, the
Guardrail validated, or billing covered from anything but these results.**

Filled from the recorded runs below (reconciled 2026-12-05 for AI-FU-1, no new AWS call). Every
live result so far comes from a **local Django** using IAM user `learning-dev`, Guardrail
`lai-child-safety-dev` v1 (`us-west-1`), and Haiku 4.5 through the US cross-Region profile. None
ran on the deployed host under the instance role. Sources:
`docs/AI_BEDROCK_CHATTY_QA_REPORT.md` section 3 ("QA report") and
`docs/qa/aqs-2026-11-07/AQS-025-live-bedrock.md` ("AQS-025").

| Item | Result | Date | Run by |
|---|---|---|---|
| Dry run `ready` | `ready: true`, nothing blocking. Warnings: prices, retention, client-authored context (QA report) | 2026-11-07 | QA agent, owner credentials |
| Companion, tutor, NPC checks | PASS after D-3: companion 1,485 / 55 tokens, tutor 2,026 / 59, NPC `DJANGO_CATALOG` 1,530 / 54. Re-verified on merged `main` (AQS-025) | 2026-11-07 | QA agent |
| First-call latency (ms) | companion 4,273, tutor 1,842. Under the 10 s timeout, so `LAI_AI_FIRST_CALL_TIMEOUT_SECONDS` stays unset | 2026-11-07 | QA agent |
| Guardrail probe | PASS: `BLOCKED_GUARDRAIL`, calm redirect, SafetyEvent | 2026-11-07 | QA agent |
| Timeout probe | PASS: `FALLBACK`, `TIMEOUT` | 2026-11-07 | QA agent |
| Rate limit and kill switch drills | **Live drill not run.** Rehearsed only, with no AWS call, against the real Bedrock adapter and a stubbed boto3 runtime: `lai/apps/ai/tests/test_runbook_drills.py`. Covers: the second turn is `RATE_LIMITED` with no `converse` call; the kill switch serves authored text with no call; restoring it works; it takes effect only after the control cache window (15 s). Fake-provider equivalents are in `test_usage_limits.py`. The 2026-11-07 red team (run 1) showed the live per-child limit denying tutor turns, but that was not the drill | rehearsal 2026-12-05 | LAI-09 (rehearsal only) |
| Django red team | 29/29 PASS after D-4 (run 3, `LAI_AI_CHILD_TURNS_PER_MINUTE=60`, local only). See the step 11 note on the rate limit | 2026-11-07 | QA agent |
| Studio batch (status, tokens, cost per question) | Math Grade 3 multiplication (MEDIUM, numeric): `COMPLETED` 5/5 on 1 attempt, 841 / 582 tokens, $0.0038, about $0.0008 per question at **list** prices, 5.1 s chunk, 0 published (AQS-025, `evidence/aqs-025/batches.json`). This ran on the QA branch's fix, by calling `run_batch` directly, not through `studio_run_batch --dry-run` / `--confirm-paid-calls` / `studio_batch_report`. The post-merge reruns were Grade 1 addition and Grade 2 reading, both 5/5. Whether this meets section 3 is for the owner to decide | 2026-11-07 | QA agent |
| Price settings | AQS-025 used `1.00` / `5.00` USD per MTok, `haiku-4.5-list-2026-11`. These are Anthropic list prices. **Not confirmed** against the Bedrock pricing page for the US cross-Region profile, and not set in any deployed environment (SSM is a deploy action). Owner | open | owner |
| Cost Explorer line item for the run | **Not done.** Still to find: where the 2026-11-07 Claude-on-Bedrock spend appears (Marketplace or "Amazon Bedrock"), and whether the account's $50 budget (created under the retired Amplify setup) sees it. Owner only; needs console or Cost Explorer access | open | owner |

To close AI-FU-1, the owner (with explicit authorization for the paid steps) runs:
1. The step 10 drills on a local Django against live Bedrock. Rate limit: set
   `LAI_AI_CHILD_TURNS_PER_MINUTE=1` and send two turns; this costs 1 paid call. Kill switch:
   free. Then restore both settings.
2. If the owner wants the runbook's own commands as evidence, the section 3 batch through
   `studio_run_batch` and `studio_batch_report`: 1 paid call typical, 4 worst case.
3. Confirm the three price settings from the Bedrock pricing page.
4. The Cost Explorer check.

Record each result in this table.

## 6. Rollback

Set `LAI_AI_PROVIDER=disabled` (SSM) and release, or switch model calls off in Django Admin
(takes effect within the control cache window, no deploy). Gameplay never depends on a model
turn. Detach `lai-django-ai-<env>` or delete `LaiAiGuardrail-<env>` to remove access. Restore any
limit you lowered for a drill.
