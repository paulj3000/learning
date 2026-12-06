# AI Runtime Integration Audit (LAI-AI-01R)

- Traced commit: `main` @ `215696473fc8471da7e0f5a7791899594bceb3ba` (worktree branch
  `feature/lai-09-ai-engine-core`, clean at start; this file is the only change)
- Date: 2026-12-05. Ticket: LAI-AI-01R (retry of LAI-AI-01, Trello #342)
- Scope: ADR-044, Bedrock (and Polly), Chatty, Question Studio, AI-FU-1/2, GE-105, AP-06,
  SC-R08/09; each realm's AI API calls, feature flags, fallbacks and tests.
- Method: static trace (grep and read) of `main` at the SHA above. The existing AI tests were
  run by path (section 4). No live provider calls (Bedrock or Polly), no AWS access, no spending,
  no code changes.

Status legend: **Implemented** (code and tests on `main`), **Partial** (code on `main`, but a
live, deployment or owner gate is open, or part of the scope is missing), **Missing** (nothing on
`main`).

## 1. Evidence matrix: scoped items

| Item | Status | Evidence (file:line) | Tests | Notes and open gates |
|---|---|---|---|---|
| **ADR-044**: Django serves Chatty's companion and tutor turns through Bedrock Converse with a child-safety Guardrail | **Implemented** in code; **Partial** for live use | Decision `docs/DECISIONS.md:70`, `:3264`. One pipeline `lai/apps/ai/services/pipeline.py:113` (`run_turn`), order of steps documented at `pipeline.py:3-22`. Parent switch and deploy switch `pipeline.py:117`. Input screen `pipeline.py:115`, `lai/apps/ai/services/safety.py:59`. Limits and kill switch `pipeline.py:165`, `lai/apps/ai/services/usage.py:99-104`, `lai/apps/ai/models.py:254-262` (`AIServiceControl`). Guardrail redirect `pipeline.py:219-229`. Output policy `pipeline.py:236`, `lai/apps/ai/content_safety.py:132`. Audit and safety rows `lai/apps/ai/models.py:86` (`AIInteractionAudit`), `:166` (`SafetyEvent`) | `lai/apps/ai/tests/*` (510 passed; section 4) | Live Bedrock acceptance and the deployed-host run stay gated (LAI-0705; tracker `tasks/TASK_TRACKER.md:93`). The pipeline writes no progress, rewards or mastery (`pipeline.py:22`) |
| **Bedrock** provider | **Implemented** (fake-verified); **Partial** live | Provider selector `lai/apps/ai/providers/__init__.py:27-34` (`fake`, `bedrock`, `disabled`). Converse call `lai/apps/ai/providers/bedrock.py:202`, Guardrail config `bedrock.py:165`, boto3 default credential chain `bedrock.py:26`, `:120-123`. Settings `lai/config/settings/base.py:344-431`. Production fails closed: only `bedrock` or `disabled`, Guardrail id and a published version required, `lai/config/settings/production.py:102-111` | `test_providers.py`, `test_bedrock_reliability.py`, `test_ai_settings.py`, `test_live_check_command.py`, `test_guardrail_content_layout.py` | Live checks passed on local Django against real Bedrock (`docs/AI_BEDROCK_CHATTY_QA_REPORT.md:15`); still not run on a deployed Django host. Overall verdict there is "BLOCKED: needs AWS configuration" (`:9`) |
| **Bedrock Guardrail** (infrastructure) | **Partial** | CDK `infra/lib/aiGuardrailStack.ts:255-280` (`lai-child-safety-<env>`, denied topics `:82-109`, `PROMPT_ATTACK` HIGH `:267`) | CDK tests not run here (out of scope for AI pytest) | `LaiAiGuardrail-<env>` is synthesized but not deployed. In dev the Guardrail is owned by the out-of-band `LaiAiGuardrailOnly-dev` stack (`docs/infrastructure/reconciliation-report.md:73`, C2) |
| **Polly** (speech, ADR-049) | **Implemented** (fake-verified); **Partial** live | Decision `docs/DECISIONS.md:76` (Proposed). Client factory `lai/apps/speech/polly.py:308-321` (`disabled` default `:10`, fake `:62`, boto3 `:187`, `synthesize_speech` `:236`). Service `lai/apps/speech/services.py:79-80` (`speech_enabled`), `:334` (`speak`). Approved-utterance hand-off from AI turns `lai/apps/speech/integration.py:27-30` (off when speech or the child's AI is off), used by `lai/apps/ai/views.py:49`. Route `lai/apps/speech/urls.py:8`. Settings `base.py:262-299` | `lai/apps/speech/tests/*` (section 4); `lai/apps/ai/tests/test_speech_integration.py` | ADR-049 still Proposed. NPC hints never carry speech in contract v1 (`lai/apps/npcs/views_ai.py:14-15`, `:51`) |
| **Chatty** (companion and tutor routes) | **Implemented** | Routes `lai/apps/ai/urls.py:10-13` (companion-turns, tutor-turns, safety-events, history). Services `lai/apps/ai/services/companion.py:24`, `lai/apps/ai/services/tutor.py:29`. Authored fallbacks `lai/apps/ai/fallbacks.py:15`, `:94-116`. React client `react/src/api/ai/djangoAi.ts:167-180`; companion `react/src/features/companion/api.ts:74-81` (AI off: no network call), `:90-117` (client revalidates the turn); tutor `react/src/features/tutor/api.ts:71`, `:105` | pytest `test_companion_api.py`, `test_tutor_api.py`, `test_prompts.py`; vitest `src/api/ai/djangoAi.test.ts`, `src/features/companion/*`, `src/features/tutor/*` | Browser acceptance was partial (Gate B, `AI_BEDROCK_CHATTY_QA_REPORT.md:18`). `LAI_AI_ALLOW_CLIENT_AUTHORED` defaults to True (`base.py:386`, enforced `lai/apps/ai/serializers.py:72`); `ai_live_check` warns on it (`ai_live_check.py:287`) |
| **AI Question Studio** (ADR-046) | **Implemented** (fake-verified); **Partial** live | Decision `docs/DECISIONS.md:72`, `:3375`. Reuses the ADR-044 client `lai/apps/question_studio/generation.py:20-21`, `:131-145` (Bedrock client differing only by timeout). Kill switch `generation.py:191`, `:386`. Settings `base.py:512-540` | `lai/apps/question_studio/tests/*` (section 4) | Staff only; live five-question batch gated (LAI-AQS-025, `docs/AI_BEDROCK_ACCEPTANCE.md:70`) |
| **AI-FU-1** | **Not traceable on `main`** | No match for `AI-FU-1` anywhere in the repository at this SHA | none | Exists only on Trello. The owner should confirm its scope; the nearest repository gate is live Bedrock acceptance (#67, #23, `docs/status/2026-12-04-lai05-production-readiness-2027-01-15.md:39`) |
| **AI-FU-2** (Guardrail cut-over and SSM AI settings) | **Missing** (operational, blocked) | `docs/infrastructure/dev-acceptance.md:54` (A9), `docs/infrastructure/resource-ownership.md:99`, `:183` (D3), `docs/infrastructure/reconciliation-report.md:73` (C2) | none (operational) | Trello #68 is Blocked; its reason still cites Amplify Data (`docs/status/2026-12-04-lai05-production-readiness-2027-01-15.md:131`). Needs owner approval and AWS access; out of scope for workers |
| **GE-105** (levels) | **Implemented**; not AI | `lai/apps/scoring/rules.py:141-174` (`level_for`, `threshold_problems`), read model `lai/apps/scoring/projections.py:1`. Scoring is off by default `base.py:535` (`LAI_SCORING_ENABLED`) | `lai/apps/scoring/tests/test_rules.py` (section 4) | No AI path writes XP or levels (`pipeline.py:22`). LAI-AI-02 must keep that rule: AI may narrate a level, never grant it |
| **AP-06** (daily missions) | **Missing** | Backlog only: `docs/IMPLEMENTATION_STATUS.md:15786`, `react/src/features/child-home/ChildHomeDashboard.tsx:23` | none | No model, route or UI on `main`. If missions get AI copy later, they should follow the Castle Director pattern: the server picks the eligible set, AI only phrases or chooses |
| **SC-R08** (ambient castle events, secret chamber) | **Implemented** (development); not owner accepted | Tracker `tasks/TASK_TRACKER.md:1301`, `:1364`, `:1377`. Revisioned catalog `lai/apps/regions/castle_events.py:200` (`catalog`), `:292` (`eligible_events`), `:318` (`default_event`), `:406` (`record_shown`); migration `regions.0009_castle_director_catalog` | `lai/apps/regions/tests/test_castle_eligibility.py`, `lai/apps/ai/tests/test_castle_director_catalog.py` | Deterministic, visit count and never clock based (ADR-065, `docs/DECISIONS.md:91`, `:4537`) |
| **SC-R09** (Castle Director, Quill flavour) | **Implemented** (development); not owner accepted | Route `lai/apps/game_sessions/urls.py:59-63`; view `lai/apps/game_sessions/castle_views.py:69-100` (server recomputes eligibility, the model picks an id, an unknown id becomes the default `:98`); service `lai/apps/ai/services/castle_director.py:37-82`. Quill flavour through `npc_hint` `lai/apps/npcs/castle_flavour.py:35-68` (authored line is the fallback `:65-66`). React `react/src/api/play/castleDirectorApi.ts:32-55`, `react/src/features/great-storybook/useCastleDirector.ts:87` (room default line on any error) | pytest `test_castle_director.py`, `lai/apps/npcs/tests/test_castle_flavour.py`; vitest `castleDirectorApi.test.ts`, `useCastleDirector.test.tsx`, `castleDefaultLines.test.ts` | SC-R09-02 is service layer only (`TASK_TRACKER.md:1326`) |
| **NPC hybrid hints** (LAI-NPC-030; context for the realms) | **Implemented** | `lai/apps/ai/services/npc_hint.py:59-118` (persona `fallbackLines`); `lai/apps/npcs/ai.py:104-110`; route `lai/apps/npcs/urls.py:43-47`; eligibility flag `lai/apps/ai/services/context.py:181` (`LAI_AI_NPC_ENFORCE_ELIGIBILITY`, default False `base.py:398`). React `react/src/features/npc-manager/host/npcHintApi.ts:30`, `useNpcSceneHost.tsx:589-594` (authored line stays on any failure) | pytest `test_npc_hint_contract.py`, `lai/apps/npcs/tests/test_ai_hint_api.py`; vitest `npcHintApi.test.ts`, `useNpcSceneHost.test.tsx` | Eligibility enforcement is off by default; turn it on before NPC hints go live |

## 2. Per-realm AI inventory

Every realm reaches AI only through Django. No realm calls a provider from the browser, and no
realm has a realm-specific AI flag. The controls are global (section 2.1).

| Realm or surface | Actual AI API calls | Feature flags | Fallbacks | Tests |
|---|---|---|---|---|
| **Storykeeper Castle** | `POST children/<id>/castle/director/` (`castleDirectorApi.ts:32`, from `CastleGuide.tsx:107` via `useCastleDirector`); NPC hint route (`useCastleNpcs.tsx:86`); companion turns in castle adventures (`CastleTaleSession.tsx:136`, `CastlePaintedWordsSession.tsx:68`, `CastleSecretDoorStory.tsx:177` via `useAdventureSession`); speech (`castleTale/useCastleSpeech.tsx`, `lai/apps/speech/castle_lines.py`) | global (2.1); `aiEnabled` prop | Default event per room (`castle_views.py:83-98`); client quiet line (`useCastleDirector.ts:87`, `castleDefaultLines.ts`); Quill authored line (`castle_flavour.py:65`) | `test_castle_director.py`, `test_castle_director_catalog.py`, `test_castle_flavour.py`, `test_castle_speech_lines.py`; vitest castle director files |
| **Region-play realms** (Treasure Rush / Crocodile Creek, Treasure Cove, Firepeak Heart, North Pole; any Django-published region bound to `region-play`, `react/src/features/region-play/regionManifest.ts:474`) | NPC hint route only, through `RegionPlayCompanion.tsx:493` (`useNpcSceneHost`). The engine bridges (`region-play/firepeak`, `region-play/northPole`) make no AI calls | global (2.1) | Authored dialogue line stays (`useNpcSceneHost.tsx:594`); persona `fallbackLines` server side | `test_ai_hint_api.py`, `useNpcSceneHost.test.tsx` |
| **Legacy world views** (Island, Pirate Builder Bay, Wonderwild Forest, Fossil Ridge Camp, Castle Writing Room, Dragon's Sanctuary, Bolt's Workshop, Storykeeper Castle) | `NpcConversation` (e.g. `IslandWorldView.tsx:242`, `PirateBuilderBayWorldView.tsx:249`, `WonderwildForestWorldView.tsx:246`, `DragonsSanctuaryWorldView.tsx:261`) uses the companion route with a Django catalog node (`companion/api.ts:95-101`, `contextSource: DJANGO_CATALOG`) | global (2.1) | Narration `fallbackText` (`companion.py:32`); authored fallback (`fallbacks.py:94`) | `test_npc_narration_context.py`, `NpcConversation.test.tsx` |
| **Adventures and story chapters** (all realms that launch `AdventureRunner`, `DjangoAdventureRunner`, `StoryChapterRunner`) | Companion turns (`AdventureStepCard.tsx:91`, `StoryChapterRunner.tsx:141`) and tutor turns (`useTutorTurn`) | global (2.1); `aiEnabled` per child | Authored companion and tutor fallbacks (`fallbacks.py:94-116`); client never throws (`useCompanionTurn.ts:21-22`) | `test_companion_api.py`, `test_tutor_api.py`, `test_tutor_content.py`; vitest companion and tutor |
| **Writing Room** | No model call. Child text is screened with the AI safety helpers (`lai/apps/education/written_story.py:28-30`) | none | Rejection message | education tests (not run here) |
| **Question Studio** (staff, not a realm) | `ModelClient.invoke` per chunk (`generation.py:471`) | `LAI_STUDIO_*` (`base.py:512-540`), kill switch | Batch fails with a closed category; no child impact | `lai/apps/question_studio/tests/*` |
| **Math Mayhem, Clockwork Harbor, multiplayer** | None found | none | n/a | n/a |

### 2.1 Global AI controls (apply to every realm)

| Control | Where | Default | Effect |
|---|---|---|---|
| `LAI_AI_PROVIDER` | `base.py:344`; production `production.py:102` | `fake` (dev); `disabled` (production) | `disabled`: authored content only, no audit row (`pipeline.py:117`) |
| `ChildProfile.ai_enabled` (parent switch) | `pipeline.py:117`; client `companion/api.ts:77` | per child | Authored content, no network call from the client |
| `AIServiceControl.model_calls_enabled` (runtime kill switch) | `models.py:254-262`; `usage.py:103` | True | `KILL_SWITCH`: authored content without a deploy; Studio refuses (`generation.py:191`) |
| Rate limits (`LAI_AI_CHILD_*`, `FAMILY`, `SESSION`, `GLOBAL`) | `base.py:365-371`; `usage.py:99` | 12/min, 300/day per child, and others | `RATE_LIMITED`, authored content |
| `LAI_AI_ALLOW_CLIENT_AUTHORED` | `base.py:386`; `serializers.py:72` | True | Allows client-supplied step text (screened) |
| `LAI_AI_NPC_ENFORCE_ELIGIBILITY` | `base.py:398`; `context.py:181` | False | Node condition checks for NPC narration |
| `LAI_SPEECH_PROVIDER` | `base.py:262`; `polly.py:308` | `disabled` | No speech; turns carry no speech reference |
| `LAI_SCORING_ENABLED` | `base.py:535` | False | Scoring (GE-105 levels) off |

## 3. Safety and authority invariants confirmed

- **Server authority.** Clients send ids and context only; the server builds every `TurnSpec`
  (`pipeline.py:52-53`). The Castle Director recomputes eligibility from the child's own rows,
  and an unknown model id becomes the default (`castle_views.py:80-98`). No AI path writes
  progress, rewards, mastery or session state (`pipeline.py:22`).
- **Child safety.** Input screen, Guardrail, contract validation, output policy and disposition
  checks in a fixed order (`pipeline.py:3-19`); untrusted text goes in a guarded block only
  (`pipeline.py:84-110`); production refuses an unguarded Bedrock (`production.py:105-111`).
- **Deterministic fallbacks.** Every failure branch returns `spec.fallback` or `spec.redirect`
  (`pipeline.py:163-234`); clients repeat the fallback on any error (companion `api.ts:94`,
  director `useCastleDirector.ts:87`, NPC host `useNpcSceneHost.tsx:594`).
- **Platform-neutral contracts.** All routes are REST under `/api/v1/children/<id>/...`; NPC
  routes accept bearer tokens (`lai/apps/npcs/urls.py:26`). `docs/PLAY_API.md` documents them.
  No Android client consumes the AI routes yet (no reference in `docs/android`).

## 4. Test evidence (run 2026-12-05 at the SHA above)

| Command | Result |
|---|---|
| `python -m pytest -q lai/apps/ai/tests` | **510 passed** in 64.5 s |
| `python -m pytest -q lai/apps/question_studio/tests lai/apps/speech/tests lai/apps/npcs/tests/test_ai_hint_api.py lai/apps/npcs/tests/test_castle_flavour.py lai/apps/regions/tests/test_castle_eligibility.py lai/apps/scoring/tests/test_rules.py` | **513 passed, 1 skipped** in 66.3 s. The skip is the live Polly smoke test (`lai/apps/speech/tests/test_live_smoke.py:143`), which needs `LAI_SPEECH_LIVE_AWS=1` and AWS credentials; it was left skipped on purpose |
| `npx vitest run src/api/ai/djangoAi.test.ts src/api/play/castleDirectorApi.test.ts src/api/speech/speechApi.test.ts src/features/companion src/features/tutor src/features/great-storybook/useCastleDirector.test.tsx src/features/great-storybook/castleDefaultLines.test.ts src/features/npc-manager/host/npcHintApi.test.ts src/features/npc-manager/host/useNpcSceneHost.test.tsx` (run from `react/`) | **24 files, 204 tests passed** |

Note: the same vitest command run from the repository root fails 26 tests, because the jsdom
environment in `react/vite.config.ts` and the tests' relative paths only apply from `react/`. This is a
run-location issue, not a code defect.

No live provider test was run. The Polly live smoke test skips without credentials, and the
`ai_live_check` tests use the fake client.

## 5. Gap plan (reuses existing code)

| # | Gap | Reuse | Owner gate |
|---|---|---|---|
| G1 | Live Bedrock and Guardrail acceptance on a deployed Django host | `ai_live_check` command, `docs/AI_BEDROCK_ACCEPTANCE.md` workflow | Owner, AWS (LAI-0705, #67, #23) |
| G2 | Guardrail cut-over in dev (AI-FU-2, C2/D3) and `LaiAiGuardrail-prod` | `infra/lib/aiGuardrailStack.ts` as is | Owner approval to delete `LaiAiGuardrailOnly-dev`; update #68's Amplify-era reason |
| G3 | AI-FU-1 has no repository trace | n/a | Owner to confirm scope or close |
| G4 | `LAI_AI_NPC_ENFORCE_ELIGIBILITY` is off and `LAI_AI_ALLOW_CLIENT_AUTHORED` is on by default | Existing settings and checks (`context.py:181`, `serializers.py:72`) | Decide production values before NPC/companion go live |
| G5 | NPC hints carry no speech (contract v1) | `speech/integration.approve_turn` plus an NPC voice profile | Product decision; contract v2 |
| G6 | No per-realm AI switch | Add realm or route scope to `AIServiceControl` rather than new flags | Decision for LAI-AI-02 |
| G7 | AP-06 daily missions missing | Castle Director pattern (server-side eligibility, AI picks or phrases, authored default) | Product backlog |
| G8 | ADR-049 (Polly) Proposed; SC-R08/09 not owner accepted | Existing tests and evidence | Owner acceptance |
| G9 | Treasure Rush, Firepeak and North Pole engines have no AI beyond NPC hints | `run_turn` with a new `TurnSpec` route, as Castle Director did | Design in LAI-AI-02 |

## 6. What LAI-AI-02 (shared AI Adventure Engine) builds on

1. **One pipeline, new specs.** Add routes as new `TurnSpec` builders (the `castle_director.py`
   and `npc_hint.py` pattern) that call `run_turn` (`pipeline.py:113`). Do not add a second
   pipeline. Safety, limits, audit, metrics and fallback come for free.
2. **Choose, don't author.** ADR-065's pattern (server computes the eligible set, the model
   returns an id, an unknown id becomes the deterministic default) is the template for adventure
   beats, missions and realm events.
3. **Provider abstraction.** `ModelClient` protocol (`providers/base.py:103`), `FakeModelClient`
   with `fake_hints`, and `override_model_client` for tests (`providers/__init__.py:68`).
4. **Authored content as the floor.** `fallbacks.py`, persona `fallbackLines`, revisioned catalogs
   (ADR-047), and client-side default lines.
5. **Global controls.** Provider switch, parent switch, `AIServiceControl` kill switch, shared
   usage counters (`usage.py`) and cost estimate (`services/costs.py`).
6. **Speech.** Approved-utterance references via `speech/integration.approve_turn`, never free
   text to Polly.
7. **Contracts.** Child-scoped REST routes, documented in `docs/PLAY_API.md`, which a future
   Android client can call as is.

LAI-AI-02 must not: write progress, XP or levels from AI output (GE-105 stays deterministic), call
a provider from the browser, or add a path that skips the input screen, Guardrail or output
policy.
