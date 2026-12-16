## QA-STAB-01: AI Engine review by LAI-09 (2026-12-16, `qa/LAI09-ai-stab`, base main `5d1653fa`), review only

Status: **review complete. Engine: ready with caveats.**

- No release-blocking defect was found, and no code was changed.
- The review was read-only. Tests ran by path on LAI-09's own databases (`lai_lai09`, `lai_lai09b`).
- No live AWS, Bedrock or Polly call was made.
- Coordination card: QA-STAB-01.

### 1. Provider failures and fallbacks: pass

- **Every child-facing AI route goes through `ai/services/pipeline.py:run_turn`.** The routes are:
  - companion, tutor, NPC hint;
  - the Castle Director and the Adventure Director, including pacing.

  Each of these falls back to authored content with HTTP 200:
  - timeout, throttling, AWS error, unexpected exception;
  - an open circuit, a refusal before the call (privacy review);
  - invalid schema or malformed values, a Guardrail intervention, a contract or policy violation;
  - the turn time budget, kill switches, rate limits, budget exhaustion;
  - a usage-store database error, a misconfiguration.
- **No exception can escape `run_turn`:**
  - `get_routed_client` raises only `ProviderConfigurationError`;
  - the usage, audit and charge writes catch `DatabaseError`;
  - the breaker and the response cache are in memory and do not raise.
- **Errors reach a child only for the request itself:**
  - 400 for a malformed body;
  - 401 or 403 for authentication;
  - 404 for another family's child or session;
  - 409 or 404 for NPC conversation state.

  None of these names the provider failure.
- **The React clients never throw.** `features/companion/api.ts` and `features/tutor/api.ts`
  turn any error into their own authored fallback.
- **Speech (Polly) is a separate request.** A failure costs only the audio ("Please read along");
  the text turn has already been delivered, and `approve_turn` catches every exception.
- **Evidence:** 212 + 14 passed across:
  - `test_ai_outage_integration.py`, `npcs/tests/test_ai_outage_npc.py`;
  - `test_castle_director.py`;
  - `test_director_model_choice.py::TestEveryFailureGivesD2`;
  - `npcs/tests/test_ai_hint_api.py`, `test_quest_assembly.py`, `test_castle_flavour.py`.

### 2. Safety: pass

- **Input screen** (`services/safety.py`): blocks prompt injection, requests for personal
  information, contact details, links, secrecy and gameplay manipulation, before any model call.
  A hit records `BLOCKED_INPUT` and a `SafetyEvent` (INPUT) holding the category only, and never
  echoes the text.
- **Output side:**
  - A Guardrail intervention gives `BLOCKED_GUARDRAIL` and the redirect line.
  - The contract validators and Django's output policy run on `spokenText` and on every choice
    label.
  - A model disposition of REDIRECT or STOP gives the redirect line.
  - Each of these records a `SafetyEvent`.
- **No child PII in safety records.** `SafetyEvent` holds closed, server-built vocabulary only:
  category, severity, source, action and route. The `ai.turn`, `ai.cost` and `ai.safety` metric
  lines hold closed vocabulary and numbers only.

### 3. Tenant and child isolation: pass

Endpoints checked:
- AI turns, safety events, history;
- NPC hint (Area and Place);
- the adventure and castle directors, next-learning-activity, story artifacts;
- speech and speech files;
- the Admin audit and Studio views.

Every one resolves the child through the signed-in parent and returns 404 for a foreign or unknown
child. Every nested id is looked up through that child.

Cross-family and sibling tests exist and pass: 15 named tests, run by path. A new route-generated
sweep covers every child route and method: `test_route_isolation_sweep.py`, draft PR #494. It is
mutation-checked: dropping parent scoping or the cookie's child check makes it fail.

Test gaps (not defects):
- no tutor-route test with a sibling's `DJANGO_SESSION` session id;
- no cross-family test on the Place NPC hint route. The view code is shared with the Area route,
  which is tested.

### 4. Cost and consent controls: pass

- **The parent switch is checked first in `run_turn`.** `ChildProfile.ai_enabled` gives authored
  content, with no model call and no audit row. Speech checks the switch too.
- **Spend controls** (`services/usage.py`):
  - the global, per-route and runtime kill switches;
  - the global daily ceiling;
  - per child per minute and per day, per family per day, and per session per day;
  - a concurrency cap;
  - daily token budgets per child and per session.

  All of these are server-side, stored in PostgreSQL, and **fail closed** if the store errors.
- **Production defaults:**
  - `LAI_AI_PROVIDER` defaults to `disabled` in production.
  - Bedrock requires a Guardrail ID and a published, non-DRAFT version.
  - The adventure engine flags all default to off.

### 5. Defects found (none child-facing, none release-blocking)

| # | Severity | Finding | Evidence | Proposed owner |
|---|---|---|---|---|
| D1 | Low (staff) | A database error in the quest-assembly Admin action is a 500 for the editor. `model_calls_enabled()` and `_staff_gate()` run outside any try. | `lai/apps/quests/assembly.py:361-364`; `catalog/admin.py:328-335` catches only `NotPermitted` and `AssemblyRefused` | LAI-10 (AI-07) |
| D2 | Low (control) | The per-route kill switch cannot switch off quest assembly alone. Assembly calls `model_calls_enabled()`, not `switch_denial(route)`, and is not a `RouteName`. | `quests/assembly.py:361`; `ai/models.py` `RouteName` | LAI-10 (AI-07) |
| D3 | Low (observability) | Director pacing shares `RouteName.ADVENTURE_DIRECTOR`, so it cannot be switched off apart from the component choice. Pacing is behind its own flag, which is off by default (OD-11). | `ai/services/director_pacing.py:73` | LAI-10 (AI-06) |
| D4 | Low (catalog gating) | A speech `npcNode` reference skips the age-band and reachability checks that `npcDialogueNode` applies. It exposes only published authored narration text. | `lai/apps/speech/services.py:138-154` | LAI-09 |

### 6. Open AI cards

| Card | State | Release-critical? |
|---|---|---|
| LAI-AI-08 Treasure Rush AI pilot (wdpMbxTK) | Blocked, not started; its dependencies are AI-06, AI-07 and AI-18 sign-off | **Post-release.** The pilot is a rollout gate. The deterministic engine is complete without it, and the engine flags stay off. |
| AI epic LAI-AI-00 (z2TPMDBl) | Tracking only | **Post-release** as an epic. Its release-relevant child is AI-18 (safety sign-off), which is critical **if AI is turned on at release**. |
| LAI-AI-09 Storykeeper Castle AI (3H9hiE48) | Ready, depends on AI-08 | **Post-release.** The Castle Director (SC-R08/09) already ships with its fallbacks. |
| LAI-AI-10 Firepeak AI (wM97u8lK) | Ready, depends on AI-08 | **Post-release.** |

The PRs that AI-17 and AI-18 were waiting on are now all merged on `5d1653fa`:
- AI-17 cost controls: #304, #394;
- AI-18 safety: #393, #402.

What remains for those cards is owner acceptance, an authorized live Guardrail run, and the
`ai.cost v1` alarms deployment.

### 7. Deployment and security gaps (owner decisions, no change made)

- **G-1: the AI worker IAM role is broad.** It allows `bedrock:InvokeModel` and
  `InvokeModelWithResponseStream` on `foundation-model/*` in every Region, and on every inference
  profile (`infra/lib/devPlatformStack.ts:1261-1276`). The Django role is tightly scoped to one
  profile and one Guardrail (`aiGuardrailStack.ts:340-371`). The worker role should be narrowed
  to the same.
- **G-2: no live Guardrail evidence on this baseline.** The adversarial suite has run only
  against the fake provider. An authorized live Bedrock and Guardrail run is needed before AI is
  turned on in production (AI-18).
- **G-3: AI audit retention.** `LAI_AI_AUDIT_RETENTION_DAYS` is unset, and no production timer
  exists for `ai_retention` or `speech_cleanup` (G9 F3 and F4; PR #496).
- **G-4: default on.** `ChildProfile.ai_enabled` defaults to on, with no consent record (G9 F1).
  Production is safe today only because `LAI_AI_PROVIDER` defaults to `disabled`.
- **G-5: secrets.** No AI secret is in source: Bedrock is reached through the instance role, and
  the Guardrail ID and version come from the environment. The `ai.cost v1` CloudWatch alarms are
  defined in `aiGuardrailStack.ts`, but deploying them needs approval.
