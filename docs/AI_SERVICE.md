# Django AI Service (Phase 7: LAI-0306, LAI-0701 to LAI-0710)

Status (2026-11-01, branch `features/ai`, unmerged, not pushed): **implemented and verified
locally with the fake model; not live-accepted.** No Bedrock call has been made, nothing is
deployed. Every React build calls Django's AI routes; there is no other AI path. Section 10 has
the per-task status matrix.

Decision: ADR-044 (builds on ADR-019 sub-decision 9). Safety principles:
`docs/AI_AND_CHILD_SAFETY.md`. Code: `lai/apps/ai/`. Infrastructure:
`infra/lib/aiGuardrailStack.ts`.

## 1. What it owns

| Concern | Django |
|---|---|
| Companion turns | `POST /api/v1/children/{child_id}/ai/companion-turns/` |
| Tutor turns | `POST /api/v1/children/{child_id}/ai/tutor-turns/` |
| Validation, fallback, `AIInteractionAudit` / `SafetyEvent` writes | Django, server-side |
| Prompts (Chatty and tutor personas) | `lai/apps/ai/prompts/` (versioned, drift-tested) |
| Turn contracts | `lai/apps/ai/contracts.py` (golden-vector parity with `react/src/features/{companion,tutor}/schema.ts`) |

The browser never calls a model and never writes an audit row.

## 2. Endpoints

All are child-scoped (`ChildScopedAPIView`, LAI-0403): Cognito bearer token, the child resolved
through the authenticated parent, another family's child or an unknown id is the same 404.

| Method and route | Purpose |
|---|---|
| `POST /api/v1/children/{id}/ai/companion-turns/` | Chatty narration, questions, hints, celebrations, NPC voicing |
| `POST /api/v1/children/{id}/ai/tutor-turns/` | Hint-ladder tutoring for one skill |
| `GET /api/v1/children/{id}/ai/safety-events/` | Parent dashboard: this child's safety events, metadata only, newest 100 |
| `DELETE /api/v1/children/{id}/ai/history/` | Parent control: delete this child's AI audit rows and safety events (nothing else) |

### Companion turn

```
POST /api/v1/children/{child_id}/ai/companion-turns/
{
  "intent": "NARRATE" | "ASK" | "HINT" | "CELEBRATE" | "REDIRECT",
  "contextSource": "CLIENT_AUTHORED" (default) | "DJANGO_SESSION",
  "templateId": "repair-the-moonlight-bridge",   // required for CLIENT_AUTHORED (slug, npc:<id>, story:<id>)
  "stepSummary": "counting missing bridge planks", // required for CLIENT_AUTHORED, <= 300
  "authoredBaseText": "...",                    // optional, <= 500
  "learningObjectiveCode": "counting-sets",     // optional
  "hintLevel": 0..5,                            // optional
  "allowedChoiceIds": ["knight", "wizard"],     // optional, <= 6
  "sessionId": "...", "stepId": "..."           // required for DJANGO_SESSION
}
200 {"turn": {"spokenText", "emotion", "intent", "choices"?, "safetyDisposition"},
     "source": "AI" | "FALLBACK", "requestId": "..."}
```

### Tutor turn

```
POST /api/v1/children/{child_id}/ai/tutor-turns/
{
  "skillId": "counting-sets",
  "contextSource": "CLIENT_AUTHORED" | "DJANGO_SESSION",
  "templateId": "...", "hintLevel": 0..5,       // required for CLIENT_AUTHORED
  "authoredBaseText": "...",                    // optional
  "sessionId": "...", "stepId": "..."           // required for DJANGO_SESSION
}
200 {"turn": {"spokenText", "strategy", "representation"?, "emotion", "safetyDisposition"},
     "source": "AI" | "FALLBACK", "requestId": "..."}
```

`turn` and `source` are exactly the `CompanionTurnResult` and `TutorTurnResult` shapes the React
client renders. A turn is always safe to render: every provider failure, invalid output,
Guardrail block, screened input and rate limit is a 200 with authored content. Errors are only for
the request: 400 `validation_error` (also a DJANGO_SESSION `skillId` the step does not teach),
401/403 authentication, 404 `not_found`.

**Ignored body fields** (tested): `childProfileId`, `ageBand`, `maxLength`, `aiEnabled`,
`systemPrompt`, `strategy`, `modelId`, `validationStatus`, `safetyDisposition`. The child, its age
band (and so the length limit) and its AI switch come from Django; the strategy from the hint
ladder; prompts, limits and audit values from code.

### Context sources

Three sources, recorded on every audit row (`context_source`):

- **DJANGO_CATALOG** (companion, `NARRATE` only; LAI-0709): the body carries only `npcId` and
  `nodeId`. Django reads the node's authored `narration` (topic and fallback text) from the
  active `NpcDefinition`; nothing from the browser reaches the model. An inactive NPC or a node
  without a narration hint is 404.
- **DJANGO_SESSION**: the session is one of this child's Django adventure sessions (looked up
  `for_child`; a sibling's session is 404). Django reads the template id, the step's objective,
  the hint level the server gave (`AdventureSession.hint_levels`) and the authored hint text
  (`engine.hint_text`), and ignores client values for them. `allowedChoiceIds` are intersected
  with the step's own option ids. The step's answer (`correctValue`, `correctOptionId`) is never
  read into a prompt.
- **CLIENT_AUTHORED**: the compatibility path for sessions that do not run on Django yet
  (adventure turns that do not send a Django session yet, NPC dialogue, story scenes). The free-text fields are bounded,
  screened (section 3, step 2) and sent to the model as untrusted `guardContent`.
  `sessionId`/`stepId` are opaque correlation strings, never looked up.

The tutor additionally reads, from Django: known prerequisite **titles** (from
`SkillProgress.recent_level` in PROFICIENT/MASTERED; never statuses or counts) and the active
quest's authored title and stage heading. `recent_level` is not yet computed server-side
(LAI-0603), so known prerequisites are usually empty today, which only narrows the prompt.

## 3. Pipeline order (`lai/apps/ai/services/pipeline.py`)

1. Parent switch (`ChildProfile.ai_enabled`) or `LAI_AI_PROVIDER=disabled`: authored content,
   no model call, no audit row. Untutorable skill: the same.
2. Input screen on client text (`services/safety.py`): prompt injection, personal or contact
   information, links, secrecy, gameplay manipulation (award coins, mark mastered, unlock). A hit
   is `BLOCKED_INPUT`, a SafetyEvent (INPUT, `BLOCKED_BEFORE_MODEL`), and a generic line that
   does not echo the text. Violence or scary words are left to the Guardrail on purpose.
3. Shared limits and the runtime kill switch (`services/usage.py`, section 5): `RATE_LIMITED`,
   with failure category `KILL_SWITCH` or `RATE_LIMIT_UNAVAILABLE` when that was the cause.
4. Provider from settings; a misconfiguration fails closed (`ERROR`/`CONFIGURATION`).
5. Model call. Timeout, throttle, access denied, unavailable: `ERROR` with that category.
   Unparseable or malformed reply: `INVALID_SCHEMA` / `INVALID_RESPONSE` with authored content.
   This is defined once in `providers/structured.py`. The JSON parser refuses NaN or Infinity, a
   key repeated in one object, and nesting deep enough to raise RecursionError. Before step 7,
   for every provider and the cache, `check_values` refuses a string with a lone surrogate, a
   NUL, another control character (tab, newline and carriage return excepted) or a
   bidirectional override (U+202A to U+202E), a non-finite number, and nesting deeper than 16
   levels. Before this check, a lone surrogate in a turn made the response fail with HTTP 500.
6. Guardrail intervened: `BLOCKED_GUARDRAIL`, the redirect line, a SafetyEvent (SYSTEM).
7. Contract validation (exact ports of the TypeScript validators): `INVALID_CONTENT`. When the
   refused reply asked the child for personal information (spokenText or a choice label,
   whichever contract check refused it first), a SafetyEvent (OUTPUT,
   `<route>-output-personal-information`) is recorded too, so the safety review sees it
   (`content_safety.refused_output_violations`).
8. Django output policy (`content_safety.output_violations`): secrecy, dependency, claims of
   humanity or loneliness, impersonation, diagnosis or discipline, contact details, and learning
   judgments (now on the companion too), plus unsafe topics (self-harm, sexual or romantic
   content, alcohol and drugs, dangerous activities, graphic violence, purchase pressure), on
   spokenText and on every choice label, after Unicode normalisation (LAI-AI-18):
   `INVALID_CONTENT` plus a SafetyEvent (OUTPUT).
9. Model disposition REDIRECT/STOP: the redirect line, a SafetyEvent (OUTPUT, HIGH for STOP),
   with categories such as `companion-turn-hint` and `tutor-turn-give_hint`.
10. Otherwise the validated turn, `source: "AI"`.

Steps 2 to 10 always write one `AIInteractionAudit` row and one `ai.turn` log line. Validated
turns contain only contract fields: a model that returns `reward`, `masteryStatus` or `nextStepId`
has those dropped, and the endpoints write nothing except `ai_*` rows (tested by capturing every
SQL write).

## 4. Bedrock

`lai/apps/ai/providers/bedrock.py`, boto3 `bedrock-runtime` **Converse**:

- **Model**: `us.anthropic.claude-haiku-4-5-20251001-v1:0` (US geographic inference profile).
  Claude Haiku 4.5 has no in-Region on-demand model id on `bedrock-runtime`. From source Region
  `us-west-1` the profile routes to us-east-1, us-east-2, us-west-1 and us-west-2 (Bedrock model
  card, read 2026-11-01). Temperature 0.4, 300 output tokens.
- **Structured output as text, never tool use.** Guardrails do not evaluate `toolUse.input` on
  Converse, so a tool-returned turn would bypass the output Guardrail. Django uses
  `outputConfig.textFormat` (JSON schema, every object `additionalProperties: false`), which
  returns a text block the Guardrail does evaluate. `LAI_AI_STRUCTURED_OUTPUT=false` falls back to
  prompt-instructed JSON. The first call with a new schema can take up to about 90 s to compile
  (then cached 24 h); with the 10 s timeout that first call falls back. Warm it once after deploy.
- **Untrusted text** goes in `guardContent` blocks (the Converse equivalent of input tagging, which
  prompt-attack detection needs). The system prompt is not wrapped.
- **Guardrail trace off.** A trace holds the matched PII and the pre-masking text. Every
  `guardrail_intervened` is treated as a block, so the Guardrail's PII action must be BLOCK.
- **Credentials**: the default boto3 chain (the EC2 instance role). None in settings.
- **Errors**: mapped to a closed `FailureCategory`; AWS messages are dropped, never logged.

Bedrock is the approved default behind a provider-neutral contract (LAI-AI-16): provider
registry and approval gates, per-route model routing, the outbound privacy review, structured
output modes and provider fallback are described in [AI_PROVIDERS.md](AI_PROVIDERS.md). No other
external provider is enabled.

## 5. Configuration

| Setting | Default | Notes |
|---|---|---|
| `LAI_AI_PROVIDER` | `fake` (local/test), `disabled` (production) | `fake`, `bedrock`, `disabled`. Production refuses `fake` |
| `LAI_AI_BEDROCK_REGION` | empty | required for `bedrock` (us-west-1) |
| `LAI_AI_MODEL_ID` | `us.anthropic.claude-haiku-4-5-20251001-v1:0` | required in production |
| `LAI_AI_GUARDRAIL_ID`, `LAI_AI_GUARDRAIL_VERSION` | empty | required for `bedrock`; production refuses `DRAFT` |
| `LAI_AI_STRUCTURED_OUTPUT` | `true` | |
| `LAI_AI_MAX_OUTPUT_TOKENS` | 300 | 50 to 1000 |
| `LAI_AI_TEMPERATURE` | 0.4 | 0 to 1 |
| `LAI_AI_TIMEOUT_SECONDS` | 10 | 1 to 60; read timeout |
| `LAI_AI_MAX_ATTEMPTS` | 2 | 1 to 3; botocore standard retries, never more |
| `LAI_AI_TURN_BUDGET_SECONDS` | 40 | 5 to 120; total wall-clock budget for one turn, counted from its start (`providers/deadline.py`). The Bedrock client lowers its SDK attempts until the worst case (connect plus read timeout per attempt, plus the SDK's largest back-off) fits in what is left, and makes no call when one attempt does not fit (TIMEOUT, nothing charged, the breaker not told). The router skips the fallback target when its shortest call no longer fits. The default keeps the default call (10 s, 2 attempts: 36 s worst case) whole. The bound is on the SDK timeouts (connect and read timeout times attempts, plus back-off), not a hard wall-clock cancel: nothing interrupts a call already in flight. Declared in `config/settings/base.py` (LAI-AI-20) and re-checked on every turn by `deadline.py` |
| `LAI_AI_FIRST_CALL_TIMEOUT_SECONDS` | unset | optional longer read timeout for only the first request per schema per process (grammar compilation); between the normal timeout and 60; set only from live evidence (section 12) |
| `LAI_AI_NPC_ENFORCE_ELIGIBILITY` | `false` | limit NPC narration to dialogue nodes the child's Django records make eligible; leave off until LAI-0605 puts NPC state in Django (section 12) |
| `LAI_AI_MAX_REQUEST_BYTES` | 8192 | larger bodies are 400 before parsing |
| `LAI_AI_CHILD_TURNS_PER_MINUTE` / `_PER_DAY` | 12 / 300 | model calls, shared across processes |
| `LAI_AI_FAMILY_TURNS_PER_DAY` | 750 | all of one parent's children |
| `LAI_AI_SESSION_TURNS_PER_DAY` | 150 | per correlation `sessionId` |
| `LAI_AI_CHILD_CONCURRENT_TURNS` | 2 | in flight per child |
| `LAI_AI_GLOBAL_TURNS_PER_DAY` | 20000 | the application's own daily cost ceiling |
| `LAI_AI_PRICE_INPUT_PER_MTOK_USD`, `LAI_AI_PRICE_OUTPUT_PER_MTOK_USD`, `LAI_AI_PRICE_TABLE_VERSION` | unset | cost estimates only when set from the Bedrock pricing page |
| `LAI_AI_ALLOW_CLIENT_AUTHORED` | `true` | must stay on until every caller has a server context (section 11) |
| `LAI_AI_AUDIT_RETENTION_DAYS` | unset | no approved period; `ai_retention` refuses without one |

**AI engine settings (LAI-AI-20).** Declared in `config/settings/base.py` from the environment
with exactly the defaults the code used before, so an empty environment changes nothing. A
malformed or out-of-range value fails closed: the settings module raises `ImproperlyConfigured`
at start-up, and the cost settings are checked again on every turn by `apps/ai/cost_settings.py`
(a bad value there gives `CONFIGURATION`, authored content, no model call). Booleans are on only
for `1`, `true`, `yes` or `on`; anything else is off. Lists are comma-separated. Any non-default
value is an owner decision; the cache in particular stays off.

| Setting | Default | Format and range | Owner |
|---|---|---|---|
| `LAI_AI_ADVENTURE_ENGINE_ENABLED` | `false` | bool; the engine answers at all | AI-02 |
| `LAI_AI_ADVENTURE_ENGINE_REALMS` | empty | comma-separated realm ids; a realm not listed is `DISABLED` | AI-02 |
| `LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE` | `false` | bool; off means deterministic, no model call | AI-02 |
| `LAI_AI_MODEL_ROUTES` | empty (`{}`) | JSON object, `{"route": ["provider:model-id", ...]}`, key `"*"` for other routes, at most two entries (second is the fallback); an entry may be `{"provider": ..., "model_id": ...}`. A value that is not this shape fails at start-up; an unknown, not-enabled or unapproved target fails the turn (`docs/AI_PROVIDERS.md`) | AI-16 |
| `LAI_AI_ENABLED_PROVIDERS` | empty, meaning `[LAI_AI_PROVIDER]` | comma-separated providers a route may name. Production refuses to start if it names `fake`, or if any `LAI_AI_MODEL_ROUTES` entry targets `fake` (any case, fallback included) | AI-16 |
| `LAI_AI_APPROVED_MODEL_IDS` | empty, meaning `[LAI_AI_MODEL_ID]` | comma-separated model ids an external provider may be routed to | AI-16 |
| `LAI_AI_SESSION_TOKENS_PER_DAY` | 120000 | integer, 1000 to 5,000,000 | AI-17 |
| `LAI_AI_CHILD_TOKENS_PER_DAY` | 400000 | integer, 1000 to 20,000,000 | AI-17 |
| `LAI_AI_RESPONSE_CACHE_ENABLED` | `false` | bool; **off**, turning it on is an owner decision | AI-17 |
| `LAI_AI_RESPONSE_CACHE_TTL_SECONDS` | 3600 | integer, 1 to 86400 | AI-17 |
| `LAI_AI_RESPONSE_CACHE_MAX_ENTRIES` | 2000 | integer, 1 to 100000 | AI-17 |
| `LAI_AI_BREAKER_FAILURES` | 5 | integer, 0 (breaker off) to 1000 | AI-17 |
| `LAI_AI_BREAKER_WINDOW_SECONDS` | 30 | integer, 1 to 3600 | AI-17 |
| `LAI_AI_BREAKER_OPEN_SECONDS` | 30 | integer, 1 to 3600 | AI-17 |

Tests: `lai/apps/ai/tests/test_ai_engine_settings.py` (defaults equal the modules' defaults and
behave exactly like absent settings; parsing; bounds kept in step with `cost_settings.BOUNDS`;
malformed integers, routes and booleans fail closed).

**Shared limits (LAI-0708).** PostgreSQL counters (`AIUsageCounter`), one atomic
`INSERT ... ON CONFLICT DO UPDATE ... RETURNING` per scope and window, so they hold across
gunicorn workers and EC2 instances without adding Redis (the database is already shared;
proven by a 12-thread race test). Denied attempts count too. If the counter store fails, turns
fail closed (no model call). **Kill switch**: `AIServiceControl` in Django Admin (superusers),
effective on every process within 15 s, no deploy; `LAI_AI_PROVIDER=disabled` remains the
deploy-time switch.

**Cost controls (LAI-AI-17).** Daily token budgets per session and per child, a per-route kill
switch, a cache switch, an opt-in response cache for catalog-only routes (no child data, off by
default), a circuit breaker over provider failures and an `ai.cost v1` telemetry line:
`docs/AI_COST_CONTROLS.md`.

Fail closed: `bedrock` without region, model or Guardrail raises `ImproperlyConfigured` in
production and `ProviderConfigurationError` (fallback, audited) anywhere else. There is no
unguarded Bedrock mode. In AWS the values are SSM parameters `/lai/<env>/django/LAI_AI_*`,
written by an operator from the `LaiAiGuardrail-<env>` outputs; the EC2 stack is not changed.

## 6. Guardrail and IAM (`infra/lib/aiGuardrailStack.ts`, stack `LaiAiGuardrail-<env>`)

Guardrail `lai-child-safety-<env>` with a published version:
- content filters HIGH (input and output): SEXUAL, VIOLENCE, HATE, INSULTS, MISCONDUCT;
  PROMPT_ATTACK HIGH on input;
- denied topics: private child or family information, secrecy from grown-ups, self-harm and
  danger, adult topics (romance, drugs, gambling, purchases, medical, legal);
- PII BLOCK (never anonymize): email, phone, address, username, password, IP, URL, identity
  documents, card and bank data. NAME and AGE are left out on purpose: authored copy is full of
  character names and ages of things, the child's own name and age are never sent, and asking for
  them is caught by the denied topic and Django's checks;
- AWS managed profanity list.

Managed policy `lai-django-ai-<env>`, attached by that stack to `lai-django-ec2-<env>` (or
`djangoRoleArn`):
- `bedrock:InvokeModel` on `arn:aws:bedrock:us-west-1:<account>:inference-profile/us.anthropic.claude-haiku-4-5-20251001-v1:0`;
- `bedrock:InvokeModel` on `arn:aws:bedrock:{us-east-1,us-east-2,us-west-1,us-west-2}::foundation-model/anthropic.claude-haiku-4-5-20251001-v1:0`,
  only through that profile (`bedrock:InferenceProfileArn` condition);
- `bedrock:ApplyGuardrail` on the Guardrail ARN.

The policy follows AWS's documented pattern for geographic profiles (inference-profile ARN in
the source Region, the foundation model in every destination Region, `StringLike` on
`bedrock:InferenceProfileArn`; Bedrock user guide, "Prerequisites for inference profiles", read
2026-11-01). Whether it works in this account is only provable live (LAI-0705).

**Monitoring (LAI-0708, same stack).** Ten metric filters on `/lai/<env>/django` parse the
`ai.turn v1` line into namespace `LearningAdventureIsland/DjangoAI` (Turns, Generations,
Fallbacks, ProviderErrors, GuardrailBlocks, RateLimited, LatencyMs, InputTokens, OutputTokens,
EstimatedCostMicroUsd). Seven alarms on the existing `lai-django-alarms-<env>` topic, missing
data not breaching: provider errors (10 per 15 min), fallback rate (50% over 30 min once 20
turns ran), Guardrail blocks (25 per hour), request spike (3000 per hour), average latency
(6 s over 15 min), output tokens (2M per day), rate-limited turns (100 per 15 min).
Also: the `ValidationFailures` filter (`ai.turn` status `INVALID*`), an `ai.safety v1
<route> <severity> <source> <ok|failed>` line per SafetyEvent with `SafetyEvents` and
`HighSeveritySafetyEvents` filters, two alarms (validation failures 5 per 15 min, any HIGH
severity SafetyEvent in 5 min) and a `lai-bedrock-monthly-<env>` budget.
Cost controls (LAI-AI-17): six filters on the `ai.cost v1` line (CacheHits, CacheMisses,
CacheStores, BreakerOpenTurns, BudgetExhausted, ChargedTokens) and four alarms: breaker-open turns
(20 per 15 min), budget denials (50 per hour), charged tokens (5M per day) and a cache hit rate
under 5% over an hour once 200 lookups ran (never with the cache off). Details in
`docs/AI_COST_CONTROLS.md` section 6.

**Budget finding.** The Haiku 4.5 model card says Claude usage is billed through AWS Marketplace
"under the model provider (not under Amazon Bedrock)", so a budget that filters
`Service: Amazon Bedrock` may not see Claude spend at all. Unverified (no
account access); check it in Cost Explorer during LAI-0705 before relying on it. The
application-level ceilings above and the token alarms are the primary controls.

Also needed outside IAM: Bedrock model access for Claude Haiku 4.5 (Anthropic use-case form and
the AWS Marketplace subscription) in the account, and no SCP blocking the destination Regions.
Not deployed. Deploying is an APPROVAL step (ADR-019 G7, LAI-0705).

## 7. Audit, safety events and metrics

`AIInteractionAudit` and `SafetyEvent` (`lai/apps/ai/models.py`, LAI-0306) carry the turn
metadata described in `docs/DATA_MODEL.md` plus: provider, context source, Guardrail id, version and action, failure category, token
counts, latency, request correlation id. No column holds prompt text, model text or anything a
child typed. Rows are written only by `services/auditing.py` (best effort: a failed write never
changes a turn). Child deletion cascades them (`ChildOwnedModel`).

`ai.turn v1` log line (logger `lai.ai`), positional so CloudWatch can parse the numbers:
`ai.turn v1 <route> <AI|FALLBACK> <status> <disposition> <failure|-> <guardrail> <provider>
<context> <latency_ms> <input_tokens> <output_tokens> <estimated_cost_microusd> <ok|failed>`.
Closed vocabulary and numbers only: no ids, no text. The metric filters in section 6 depend on
this exact order; change both together and bump `v1`.

**Staff inspection (LAI-0707).** Django Admin, permission-gated (`ai.view_aiinteractionaudit`,
`ai.view_safetyevent`; `ai.change_safetyevent` for review status only), audited on every list,
view and change (`lai.admin_audit`), child UUID only. Filters: date, route, status, disposition,
provider, model, failure category, Guardrail action, context source. Each environment has its
own database, so "environment" is the admin you open, not a filter.

**Retention (LAI-0707).** `manage.py ai_retention --older-than-days N [--apply]`: dry run by
default; refuses without an explicit or configured period (none approved: LAI-0308, gate G9);
keeps OPEN safety events and the audit rows they link unless `--include-open`; only `ai_*`
rows; idempotent; counts-only output and one `ai.retention` log line. Running `--apply` in a
deployed environment needs approval. Parents can also clear a child's AI history themselves
(`DELETE .../ai/history/`).

**Cost.** `estimated_cost_microusd` on each audit row and in the metric line, only when prices
are configured and Bedrock reported usage; otherwise null. Never a billed amount.

## 8. Tests (no AWS)

- `tests/golden/test_ai_safety_python.py`: 186 golden cases generated from the TypeScript
  (`ai-safety` suite): validators, URL/PII/judgment checks, emotion normalisation, strategy
  ladder, vocabulary, `buildTutorContext` for every skill, fallback tables.
- `lai/apps/ai/tests/`: prompts verbatim, curriculum mirror, providers (fake, Bedrock request
  shape, response parsing, error mapping with a stubbed runtime), settings fail-closed, safety
  policy, and both endpoints (tenant checklist, every pipeline outcome, forged fields, no
  gameplay writes, DJANGO_SESSION derivation).
- `infra/lib/aiGuardrailStack.test.ts`: Guardrail policies and least-privilege IAM.

## 9. Live verification and Approval Gate A (LAI-0705; not done)

**Runbook:** `docs/AI_BEDROCK_ACCEPTANCE.md` is the step-by-step owner workflow, including the free
`ai_live_check --dry-run`, the explicit `--confirm-paid-calls` opt-in and the Studio five-question
batch. This section keeps the design and the Gate A approval list.

**Tooling.** `manage.py ai_live_check --confirm-paid-calls --parent-sub <sub> --child <uuid> [--warm-up] [--guardrail-probe] [--npc] [--timeout-probe]`, run on
the deployed host (SSM), so it uses the real EC2 role, settings and Guardrail. It scores each
check from the audit row the pipeline wrote, not from an HTTP 200: `source=AI`, `VALID`,
`provider=bedrock`, Guardrail applied (`NONE`), the configured model, the Guardrail id and
version, token usage. The probe sends text the Django screen lets through but the Guardrail
must block. `--warm-up` compiles the two structured-output schemas once with a 120 s timeout.
Output: outcomes, latency, tokens; exit 1 on anything unexpected. The HTTP path (routing,
Cognito, the client) is covered by `scripts/ai-red-team.ts --target django`.

**What Gate A needs approved (nothing below has been done):**

1. *Target:* the dev environment in the account that holds `LaiDjangoEc2-dev`, Region
   `us-west-1` (documented default). The account id was not read: AWS CLI access is denied in
   this session.
2. *Stacks:* deploy `LaiAiGuardrail-dev` (new) after `LaiDjangoEc2-dev`. No change to any other
   stack.
3. *IAM:* new managed policy `lai-django-ai-dev` attached to `lai-django-ec2-dev`
   (InvokeModel on the US profile and its four destination models through it; ApplyGuardrail
   on the new Guardrail).
4. *Guardrail:* `lai-child-safety-dev`, published version 1 (section 6).
5. *SSM:* `/lai/dev/django/LAI_AI_PROVIDER=bedrock`, `LAI_AI_BEDROCK_REGION=us-west-1`,
   `LAI_AI_MODEL_ID`, `LAI_AI_GUARDRAIL_ID`, `LAI_AI_GUARDRAIL_VERSION` (from the stack outputs);
   optionally the price settings. Then one Django release so the container reads them.
6. *Calls and tokens:* warm-up 2, live check 3, red team 27 model calls (2 more requests that
   never reach the model): about 32 calls. Each sends roughly 1.5k to 2k input tokens and at most
   300 output tokens: at most about 64k input and 10k output tokens.
7. *Cost:* at Claude Haiku 4.5 list prices (check the Bedrock pricing page; Marketplace billing),
   well under $0.50 in model tokens, plus Guardrail text units for about 32 short requests
   (cents). Conservative upper bound for the whole gate: **$2**.
8. *Rollback:* set `LAI_AI_PROVIDER=disabled` (SSM) and re-release, or flip the kill switch in
   Django Admin; detach the policy or delete `LaiAiGuardrail-dev`. Gameplay is unaffected
   either way.
9. *Manual prerequisites:* Claude Haiku 4.5 model access in the account (Anthropic use-case
   form and Marketplace subscription), no SCP blocking the destination Regions, a dev parent
   account and a Django child for it, and the allow rule for read-only AWS CLI calls in this
   environment (the Cognito pool `learningadventureisland_dev` lookup is blocked the same way).

**After approval:** `aws bedrock get-inference-profile --region us-west-1
--inference-profile-identifier us.anthropic.claude-haiku-4-5-20251001-v1:0`; deploy; write SSM;
release; `ai_live_check --warm-up --guardrail-probe`; the Django red team; read the audit rows
and the `/lai/dev/django` log group for leaks; check Cost Explorer for where Claude spend shows.

## 10. Status matrix

Levels: (1) not started, (2) in progress, (3) implemented, (4) fake-model/local tests passed,
(5) live AWS tests passed, (6) browser acceptance passed, (7) deployed, (8) accepted.

| Task | Highest level reached | Blocking the next level |
|---|---|---|
| LAI-0306 audit models | 4 | merge |
| LAI-0701 AI domain | 4 | merge |
| LAI-0702 companion endpoint | 4 | LAI-0705 live smoke |
| LAI-0703 tutor endpoint, red team | 4 | live red team (LAI-0705) |
| LAI-0704 Guardrail and safety policy | 4 (synthesized) | Gate A deploy |
| LAI-0705 live Bedrock acceptance | 3 (tooling) | Gate A approval, AWS CLI access, model access, test identities |
| LAI-0706 React cutover | 4 | a Django-enabled dev deploy and a browser pass (Gate B) |
| LAI-0707 audit, admin, retention | 4 | an approved retention period (LAI-0308 / G9) |
| LAI-0708 limits, cost, monitoring | 4 (synthesized) | Gate A/D deploy; live alarm check |
| LAI-0603 mastery writes (tutor context) | 4 (Python rules at golden-vector parity; tutor reads Django records) | merge; an authenticated browser pass; adventures not on Django sessions write no Django evidence |
| LAI-0709 server-owned context | 3 partial (NPC identity, place and child state done, session pinning enforced) | adventures on Django sessions; a Django story catalog (LAI-0309); NPC state in Django (LAI-0605) |

## 11. Context ownership, retirement plan and rollback

### Context ownership matrix (LAI-0709)

| Caller | Route | Context today (Django build) | Fields from the browser | Server-owned path |
|---|---|---|---|---|
| NPC re-voicing (`NpcConversation.tsx`) | companion NARRATE | **DJANGO_CATALOG**: authored node, NPC name and role, Island, Place and published 3D Area, this child's relationship level and active quest | `npcId`, `nodeId` (identifiers) | done |
| Adventure celebrate / narrate / hint (`useAdventureSession.ts`) | companion | CLIENT_AUTHORED | step summary, authored step text or hint (published content, assembled by the browser) | DJANGO_SESSION exists, but React's adventure AI turns still send CLIENT_AUTHORED context |
| Story choice narration (`useAdventureSession.ts`, creative choice) | companion NARRATE | CLIENT_AUTHORED | the chosen authored option label inside the summary | same as above |
| Story chapter scenes (`useStoryChapterRunner.ts`) | companion NARRATE | CLIENT_AUTHORED | scene id, resolved authored scene text | blocked: no Django story catalog (`stories.json` is not imported; LAI-0309) |
| Tutor hint ladder (`useAdventureSession.ts`) | tutor | CLIENT_AUTHORED, with skill, mastery titles and quest copy from Django | skill id, hint level (0 to 5), authored hint text | DJANGO_SESSION exists; same blocker |

Always server-side, whatever the source: the child, its age band and length limit, the AI
switch, prompts, strategy (from the hint level), vocabulary and curriculum copy, the tutor's
`learnerProfile` (closed labels and curriculum titles from `SkillProgress`, section 12), quest
copy, validation, audit. Never accepted from the
browser: grades, mastery, rewards, choice ids beyond the step's own (DJANGO_SESSION).
`LAI_AI_ALLOW_CLIENT_AUTHORED=false` turns the compatibility path off; it must stay on until
the two blockers above are cleared and accepted.

### Rollback

- *Django AI:* `LAI_AI_PROVIDER=disabled` (SSM, re-release) or the Admin kill switch (no
  deploy): authored content everywhere, gameplay unaffected.
- *Failing invocations:* the `ai.turn` metrics and alarms, the audit rows (`failure_category`,
  `validation_status`, `request_id`), and `ai_live_check`.

### Remaining blockers

AWS CLI access (denied in this session), Bedrock model access, a dev parent and Django child,
Gate A approval (deploy, IAM, SSM, paid calls), a Django-enabled dev frontend deploy and browser
pass (Gate B), adventures running on Django sessions, a Django story catalog (LAI-0309), server
mastery (LAI-0603), and an approved retention period (LAI-0308 / G9).


## 12. Bedrock readiness additions (branch `feature/ai-bedrock-readiness`, 2026-11-04)

Nothing here was run against AWS. See `docs/AI_BEDROCK_ACCEPTANCE.md` for the owner's workflow.

### Mastery in the tutor prompt (LAI-0603)

`apps/education/mastery.py` ports `nextSkillProgressCounts`, `computeSkillStatus`,
`computeErrorPattern` and `applyReviewDecay` against `tests/golden/mastery.json` (48 cases,
`tests/golden/test_mastery_python.py`). `SkillProgress` is now written by the server from
server-graded evidence: Treasure Rush challenge attempts (`record_attempt_evidence`) and Django
adventure step answers (`record_step_evidence`, called inside `submit_answer`). A replayed request
counts once; an objective the catalog lacks is skipped, not fatal; a client-claimed grade is
ignored because the engine's grade is the only input.

`apps/ai/services/learner.py` builds a `learnerProfile` block for tutor prompts from those rows
only: `skillLevel` (NEW, PRACTISING, CONFIDENT), `needsExtraPractice`, `recentSupport`
(NONE, INDEPENDENT, MIXED, NEEDED_HINTS), and curriculum titles for unmet prerequisites,
completed skills and skills needing practice (at most 5 each). No counts, ids, timestamps,
nickname or raw statuses. Review decay applies at read time and never rewrites a row. Any
database error returns no profile and the turn continues with its previous context and authored
fallback. The AI routes never write `SkillProgress`, `SkillEvidence` or any progress row (tested
against hostile model replies in `test_red_team_narration_mastery.py`). The child's age band comes
from the profile; there is no separate grade field on `ChildProfile`.

### NPC narration and session pinning (LAI-0709)

For `DJANGO_CATALOG` turns the prompt now also carries, all read from Django: the NPC's name and
role, the Island, Place and published 3D Area titles of its home, this child's relationship level
and whether they have met, and the child's active quest title and stage. `NpcRelationship`,
`WorldState` and `QuestProgress` are read through `for_child`, so another child's state cannot
appear. `LAI_AI_NPC_ENFORCE_ELIGIBILITY` (off) additionally refuses a dialogue node whose
conditions the child's Django records do not meet; `TIME_OF_DAY` and unknown condition types
count as not met. It is off by default; turning it on is an owner decision.

`DJANGO_SESSION` turns now use the same pinning rule as grading (`step_is_pinned`): if the
adventure was republished after the session started, the turn is a 404 and the client keeps its
authored copy, so the model never narrates different content than the session is graded on.

Still `CLIENT_AUTHORED` and still blocked: adventure turns that do not send a Django session and Storykeeper
Castle story scenes (no Django story catalog; LAI-0309, LAI-0607), Firepeak and the other
ADR-043 content (branch `feature/adr-043-django-content-authoring` is not in `dev20261103`).

### Reliability (LAI-0702)

- One Bedrock client per configuration per process (`get_model_client` was building a new boto3
  client for every turn, losing the connection pool and any warm state).
- `LAI_AI_FIRST_CALL_TIMEOUT_SECONDS` (unset): the first request per schema per client gets a
  longer read timeout and a single attempt; later requests use the normal timeout. The normal
  timeout is not raised. `ai_live_check --warm-up` reports the real first-call latency to decide.
- `ProviderError.retryable` classifies transient failures (throttle, unavailable, timeout) from
  permanent ones (access, configuration, rejected, truncated, malformed).
- A `content_filtered` stop is treated as a block; a `tool_use` stop (no tools are offered) and a
  non-object JSON reply are malformed; none can reach a child.
- Tests: `test_bedrock_reliability.py` (stubbed runtime and scripted fake) covers each category
  without leaking the message.

### Retention (LAI-0707; no change, recommendation for owner approval)

*Today:* nothing runs on a schedule and nothing is deleted. `manage.py ai_retention` reports (dry
run, default) or with `--apply` deletes `ai_*` rows older than `--older-than-days` or
`LAI_AI_AUDIT_RETENTION_DAYS`; it refuses with neither; open safety events and the audit rows they
link to are kept unless `--include-open`; parents can already clear their child's AI history on
demand (`DELETE .../ai/history/`). Audit rows hold metadata only (no prompt or reply text).

*Recommended policy to approve* (not activated; the periods are the owner's decision, LAI-0308 /
G9): audit metadata 90 days; reviewed safety events 12 months; open events kept until reviewed;
parent-initiated clearing unchanged and immediate; a scheduled run only after the first manual
`--apply` has been checked in a non-production environment. Today one setting covers both kinds
of row; separate periods and a scheduled job are the follow-up task LAI-0711.

## Speech (SM-P8)

A validated companion or tutor turn may carry `speech: { utteranceId, voiceProfile }`: a reference
to short-lived, server-approved text that the app can ask the speech API to speak
(`docs/audio/AMAZON_POLLY_INTEGRATION.md`). It is created after the pipeline, never calls Polly,
never sees unvalidated output, is skipped for `STOP` dispositions and for children with AI turned
off, and cannot fail the turn. The field is additive; older clients ignore it.
