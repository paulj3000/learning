# Numbered migration tracker

Two tracks. **Track A** (Phases 1 to 13): Django backend migration, ADR-019, **Accepted in part**.
**Track B** (Phases 20 to 23): Phaser to unified Three.js engine, ADR-020, **Accepted**. Source
of detail: `docs/DJANGO_MIGRATION_ROADMAP.md`; Track B inventory and matrix:
`docs/THREEJS_ENGINE_CONVERSION.md`. Statuses: TODO / IN_PROGRESS / BLOCKED / DONE / CANCELED (kept as history, struck through). ADR-019's
direction is approved; its open gates (G1 to G10, G4 resolved) still apply. A Track A task proceeds
when its own dependencies and the gates it touches are satisfied (owner, 2026-10-24; CLAUDE.md
section 18). Track B docs-only tasks (LAI-2001 to 2003) do not wait for
it; Track B code tasks wait for LAI-0201. A task marked in the roadmap as APPROVAL must stop and ask
before touching AWS.

- [x] **LAI-0001** Phase 0 migration assessment and documentation
- [x] **POST-MERGE-01** Reconcile merged content export and duplicate ADR ids (not a roadmap task). DONE locally: export schema v2, ADR-027 to ADR-030 renumbered from the incoming line; see `docs/IMPLEMENTATION_STATUS.md`. Not pushed.
- [x] **POST-MERGE-02** Integrate `origin/main` (eab0817) into the Django migration branch, locally. DONE: ADR-023 to ADR-032 reconciled, ported to the `react/` layout, all checks green; see `docs/IMPLEMENTATION_STATUS.md`. Not pushed. Starts no roadmap task.
- [x] **POST-MERGE-03** Reconcile the Storykeeper Castle and Treasure Rush Django backbones on `integration/post-merge-03` (not a roadmap task). DONE locally: one app set on the canonical LAI-0304/0305/0601 models, Treasure Rush adapted onto it, region layouts seed-authored until LAI-0805 (ADR-033); see `docs/IMPLEMENTATION_STATUS.md`. Not pushed or merged
- [x] **POST-MERGE-04** Merge verification of `integration/post-merge-03` (not a roadmap task). DONE locally: all merge-time gates pass; browser gameplay not verifiable here (needs a real Cognito sign-in); see `docs/IMPLEMENTATION_STATUS.md`. Not merged or pushed
- [x] **POST-MERGE-05** Pre-merge acceptance of `dev20261102` (Phase 28 AQS-001 to 024, TR-12 to TR-20, AM-13, AM-17) into `main` (not a roadmap task). DONE: every local gate and the new browser acceptance suites (`npm run test:acceptance`) pass; defects found and fixed: duplicate pickup/finale reveal, collapsed 3D stage with overlapping HUD, no Admin path to Studio corrections, saveable published questions, out-of-sync lockfile; see `docs/IMPLEMENTATION_STATUS.md`. Still pending and not closed by this: owner playtest (TR-9 feel items), live Bedrock (LAI-0705, AQS-024), live S3, live Cognito (ADR-024 A6), legacy data screens
- [x] **LAI-0002** Record ADR-020 (Three.js exclusive) and plan Track B (docs only, this change set)
- [x] **ADR-053** Remove child gameplay time limits and forced session cutoffs (Trello card 123; not a roadmap task). DONE 2026-11-11 and merged to `main`: session clock, calm stop and the Treasure Rush time-based session end removed; parent session-length control removed; `ChildProfile.session_minutes` dropped (`users.0007`). All merge gates passed. Migration not yet run on a deployed database

## Phase 1 — Governance and baseline

- [x] **LAI-0101** Resolve open decisions (depends: assessment). DONE WITH OPEN GATES: ADR-019 Accepted in part; gates G1 to G7 stay open (see ADR-019). Assessment Q1 to Q5 are recorded as open, not answered
- [ ] **LAI-0102** Tracker tooling (depends: 0101)
- [ ] **LAI-0103** Capture deployed AWS evidence (read-only) (depends: 0101)
- [ ] **LAI-0104** Relieve IAM pressure independently (depends: 0103)
- [ ] **LAI-0105** Behaviour baseline (depends: none)

## Phase 2 — Repo restructure and Django skeleton

- [x] **LAI-0201** Move the frontend to `react/` (depends: 0101). DONE: merged locally as d27f554 (not pushed) and re-verified on the merged tree. A hosted build with the new layout is still unverified until a real deploy
- [x] **LAI-0202** Python tooling (depends: 0201). Done; its deferred CI criterion was delivered by LAI-0206
- [x] **LAI-0203** Engine import boundary guard (depends: 0201). DONE locally: `react/src/test/engineBoundary.test.ts`; six React edges recorded for LAI-2102; lint and formatting deferred to merge verification
- [x] **LAI-0204** Django project skeleton (depends: 0202). DONE locally: Django 6.1.2, DRF 3.18.3, psycopg 3.3.6 (ADR-021); health endpoint; verified against PostgreSQL 16
- [x] **LAI-0205** DRF conventions (depends: 0204). DONE locally: error contract, exception handler, request IDs, access log, deny by default. Two roadmap criteria deliberately not done here: cursor pagination (moves to the first list endpoint, LAI-0502) and OpenAPI generation (LAI-0207)
- [x] **LAI-0208** Privacy review of server-side logging (application layer) (depends: 0205). DONE locally (ADR-025). Deployed logging remains open as gate G10 (LAI-0210)
- [ ] **LAI-0210** Deployed logging verification: server and proxy access logs, load balancer, CDN, CloudWatch, PostgreSQL server logs, monitoring (gate G10). Required before production; needs the infrastructure to exist (depends: 1004)
- [ ] **LAI-0209** Revocation-aware verification and recent-authentication check for sensitive actions (ADR-024 A3). Specify, implement, test. Asset-mutation scope retired 2026-11-02 (ADR-045); still blocks account/child deletion (0602), consent changes (0308), and privileged admin mutations (0404; the asset administrator API, AM-14) (depends: 0402). 2026-11-01 on `feature/lai-0209-recent-auth`: specified (`docs/platform/RECENT_SIGN_IN.md`, ADR-043 proposed), implemented and unit-tested (pytest, Vitest): `RequiresRecentAuthentication` (Cognito `auth_time` within 300 s, `origin_jti` session anchor so refresh cannot reset it, Cognito `GetUser` revocation check failing closed; `403 recent_auth_required`), React re-authentication dialog. Open: owner acceptance of ADR-043, live Cognito gate L1 to L6, browser verification, merge. Account deletion and consent changes still use `SensitiveActionBlocked`
- [ ] **LAI-0207** Committed OpenAPI schema generation (split from LAI-0205; needs a recorded dependency decision for PyYAML and uritemplate) (depends: 0205)
- [x] **LAI-0206** Python CI job (carries LAI-0202's deferred CI criterion). DONE locally; REMOTE VERIFICATION PENDING until the first GitHub-hosted run succeeds (depends: 0204)

## Phase 3 — Content export and relational models

- [x] **LAI-0301** Users domain models (depends: 0204). DONE locally: `ParentAccount` (user model) and `ChildProfile` (ADR-022). CompanionProfile and ParentConsent split out to 0307 and 0308
- [ ] **LAI-0307** CompanionProfile model (split from 0301) (depends: 0301)
- [ ] **LAI-0308** ParentConsent privacy design, then model (split from 0301; never implemented in the legacy backend). REQUIRED GATE G9 before the migrated platform handles live children's data (depends: 0301)
- [x] **LAI-0302** Content export to versioned JSON (depends: 0201). DONE locally: 13 files under `content/`, schema v1, 38 tests. Spatial data and logic are not exported (see DATA_MODEL.md)
- [x] **LAI-0303** Golden vectors (depends: 0302). DONE locally: `tests/golden/*.json` (6 suites), Vitest stale check, pytest format check; no Python rules yet (Phase 6)
- [x] **LAI-0304** Catalog models and loader (depends: 0302, 0301). DONE locally: `lai/apps/catalog` (World, Location, Adventure, AdventureStep, Quest, ContentAsset, LocationAsset, ContentRelease), `manage.py load_content`, export schema 3 `locationAssets`; catalog admin built but not mounted (LAI-0404). Item and learning-objective models not built
- [x] **LAI-0305** Progress models (depends: 0301, 0304). DONE locally: apps `game_sessions`, `education`, `progression`, `inventory`, `quests` (14 models, 5 migrations), persistence services for sessions, quests and world changes; no endpoints
- [x] **LAI-0306** Audit models (depends: 0301). DONE on `features/ai` 2026-11-01 (unmerged): `apps.ai` `AIInteractionAudit` and `SafetyEvent`, the legacy fields plus provider, context source, Guardrail, failure category, tokens and request id; no free-text columns (docs/AI_SERVICE.md section 7)
- [x] **LAI-0309** Remaining catalog models: items, reward rules, learning objectives, stories, NPCs (depends: 0304). **P1 for content authoring (ADR-047); see the content-authoring plan below.** Audit 2026-11-02: PARTIAL, confirmed in code (no `Story` catalog model; `stories.json` is exported but not loaded; `StoryProgress.story_slug`, `NpcRelationship.npc_id` and objective codes are unvalidated strings). PARTIAL via POST-MERGE-03: items, collectible sets, reward rules, learning objectives and NPCs are catalog rows (inventory now references items and rules by foreign key). Remaining: stories, and validated references from `SkillEvidence`/`SkillProgress` objective codes, `StoryProgress.story_slug` and `NpcRelationship.npc_id`. ACCEPTED 2026-11-10 with the LAI-0821 milestone: owner browser and deployed acceptance confirmed; merged to `main` in PR #12 (`e82a188`)

## Phase 4 — Cognito integration and authorization

- [x] **LAI-0401** Auth decisions (depends: 0204). DONE as decisions (ADR-024, docs only). Open gates A1 to A6 are not approved
- [x] **LAI-0402** Cognito JWT authentication (depends: 0401, 0301). DONE locally 2026-10-18: PyJWT verifier, bounded JWKS cache, `POST /api/v1/me/` onboarding. Verified only against locally generated keys, never a real Cognito token (gate A6)
- [x] **LAI-0403** Tenant isolation harness (depends: 0402). DONE locally: `ChildScopedMixin`/`ChildScopedAPIView`, shared fixtures, route checker, authorization matrix. Nested-record behaviour is proven against a stand-in queryset only; real nested-model tests are required in each model's own task
- [ ] **LAI-0404** Admin group and Django admin gating (depends: 0402)
- [ ] **LAI-0405** Cognito ownership runbook (depends: 0103)
- [x] ~~**LAI-AUTH-DUAL**~~ **CANCELED / REVERTED 2026-10-31 by LAI-AUTH-ROLLBACK (ADR-040 supersedes ADR-038); the record below is history.** Environment-selectable API authentication (depends: 0402, 0403, 0404 Django Admin part; ADR-038). DONE 2026-10-30; merged to `main` 2026-10-31 (`beebb6a`) after the full merge gate (Playwright acceptance not run): `AUTH_PROVIDER` (`cognito` in AWS, `django` for local development), local Django sign-in, one `ParentAccount` model, React auth adapters. Follow-ups: React child management on Django (LAI-CHILD-001), Android local-sign-in flavor (not built, no Kotlin code in the repository)
- [x] **LAI-CHILD-001** Parent and child profile management on Django (depends: LAI-AUTH-DUAL, 0403; ADR-039). DONE 2026-10-31; merged to `main` 2026-10-31 after the full merge gate and a Django-mode browser acceptance (Cognito browser sign-in not verified): `PATCH /api/v1/me/`; every React build with the Django API reads and writes profiles through Django under either sign-in; archival via `active`; read-only audited Django Admin view. Unit-tested only. Open: hard deletion (LAI-0209 / LAI-0602), photos (LAI-1103), legacy adventures and Lambdas that read DynamoDB children (Phase 6), production import (Phase 11/12, approval)
- [x] **LAI-AUTH-ROLLBACK** Remove dual authentication; Cognito is the sole application sign-in (ADR-040, supersedes ADR-038). DONE 2026-10-31: merged to `main` on the owner's direction with the real-Cognito browser acceptance still OPEN (not passed, not waived as passed; ADR-024 gate A6). Before the merge: every local merge gate passes (Ruff, Ruff format, Django and migration checks, pytest 1097, ADR, typecheck, oxlint, Prettier, Vitest 3158, build, Docker image, compose, Playwright smoke 7); the real-Cognito browser acceptance (sign-in, `me/`, children, Treasure Rush, sign-out) is blocked on a confirmed nonproduction pool and test parent credentials. Scope: no `AUTH_PROVIDER` / `VITE_AUTH_PROVIDER`, no `/api/v1/auth/{csrf,login,logout}/`, no `create_local_parent`, no local sign-in form or session credential; Django Admin staff sign-in unchanged; LAI-CHILD-001's Django profile authority, `PATCH`/`DELETE` client support and Django-backed play settings kept. LAI-CHILD-001 no longer depends on LAI-AUTH-DUAL.

## Phase 5 — Read-only frontend API migration

- [ ] **LAI-0501** Frontend API layer (depends: 0201)
- [ ] **LAI-0502** Profiles read endpoints + client (depends: 0403, 0501)
- [x] **LAI-0503** Catalog read endpoints + client (depends: 0304, 0501). **P1 for content authoring (ADR-047 K).** Audit 2026-11-02: PARTIAL. Existing child-scoped reads already cover islands (`child-islands`), Places and 3D Areas (`child-regions`, `play-region` bootstrap with NPC dialogue, puzzles, quests and catalog assets), Place adventures (`child-region-adventures`), inventory and progress. Missing: published adventure and step reads without answers, quest, item, reward and learning-objective reads, story reads (after 0309), and the published revision ids that ADR-047 K requires in responses. Dependency on 0501 is satisfied for Django builds by `react/src/api/`. ACCEPTED 2026-11-10 with the LAI-0821 milestone: owner browser and deployed acceptance confirmed; merged to `main` in PR #12 (`e82a188`)
- [ ] **LAI-0504** Progress read endpoints + client (depends: 0305, 0403)
- [ ] **LAI-0505** Parent dashboard and admin read endpoints (depends: 0504)

## Phase 6 — Authoritative progression, inventory, mastery

- [x] **LAI-0601** Python adventure engine + answers endpoint (depends: 0303, 0305, 0403). DONE locally: `apps/adventures/engine.py` (golden parity), answers and hints endpoints, G6 verified for them; React still calls the legacy Lambda until the frontend API layer (LAI-0501) switches it
- [ ] **LAI-0602** Profile writes and deletion (depends: 0502). 2026-10-31 on `feature/lai-0905-photo-clients`: child deletion service `lai/apps/users/deletion.py` (photo objects first via `delete_all_child_photos`, child kept on storage failure, idempotent retry), pytest only. 2026-11-01 safety review: partial storage failure, storage-ok-then-database-failure and concurrent-purge cases tested; a spurious refusal when a concurrent purge removed a row first was fixed. Route still blocked until LAI-0209. 2026-11-01 on `feature/lai-0209-recent-auth`: `DELETE /api/v1/children/<id>/` enabled behind the recent sign-in guard; React dashboard re-authenticates and confirms; pytest and Vitest. Open: live Cognito gate, browser verification, merge
- [ ] **LAI-0603** Mastery writes (depends: 0601). 2026-11-04 on `feature/ai-bedrock-readiness`: IMPLEMENTED and verified locally (not accepted): `apps/education/mastery.py` ports `nextSkillProgressCounts`, `computeSkillStatus`, `computeErrorPattern`, `applyReviewDecay` at golden-vector parity (48 cases); Treasure Rush attempts and Django adventure step answers now write `SkillProgress` from server-graded evidence in the same transaction (replays count once); the tutor prompt gets a coarse `learnerProfile` built only from Django records (`apps/ai/services/learner.py`), with a safe fallback. **Open:** React adventures still run on legacy sessions so they write no Django evidence until LAI-0501; the parent dashboard still reads legacy progress; no authenticated browser pass
- [ ] **LAI-0604** Rewards and inventory writes (depends: 0603)
- [ ] **LAI-0605** Quests, NPC, discovery, world state writes (depends: 0604)
- [ ] **LAI-0606** Next-learning-activity (depends: 0603)
- [ ] **LAI-0607** Story artifacts and progress writes (depends: 0305)

## Phase 7 — AI service

Status ladder (docs/AI_SERVICE.md section 10): 1 implemented, 2 verified with the fake provider,
3 live Bedrock verified, 4 React cutover, 5 legacy AI routes retired. On `features/ai` (2026-11-01,
unmerged, not pushed): levels 1 and 2 reached; 3 to 5 not started.

- [x] **LAI-0701** AI domain without Bedrock (depends: 0306). DONE (implemented, fake-verified): personas verbatim and versioned, contracts and validators with `ai-safety` golden-vector parity, authored fallbacks, `FakeModelClient`, settings. Merge verification deferred
- [ ] **LAI-0702** Companion turn via Bedrock (depends: 0701, 0403). IMPLEMENTED and fake-verified: `POST .../ai/companion-turns/`, `BedrockModelClient` (Converse, structured text output, Guardrail), server audit. **Open: the APPROVAL live smoke** (LAI-0705); not accepted until a human runs it
- [ ] **LAI-0703** Tutor turn and red-team re-point (depends: 0702). IMPLEMENTED and fake-verified: `POST .../ai/tutor-turns/`, server-built tutor context; `scripts/ai-red-team.ts --target django` (legacy target unchanged). **Open: a live red-team run against Django** (LAI-0705)
- [ ] **LAI-0704** Bedrock Guardrails and child AI safety policy (depends: 0702, 0703). IMPLEMENTED and fake-verified: `LaiAiGuardrail-<env>` CDK stack (synthesized, not deployed) and `lai-django-ai-<env>` policy, input screening, Django output policy, fail-closed settings, server safety events (ADR-044). **Open: Guardrail deployment and live block verification** (LAI-0705)
- [ ] **LAI-0705** Live Bedrock and Guardrail verification in dev (depends: 0702, 0703, 0704). **APPROVAL: AWS credentials, Bedrock cost, IAM change, deploy** (docs/AI_SERVICE.md section 9). IMPLEMENTED (level 3): `manage.py ai_live_check` (audit-row scoring, bounded warm-up, Guardrail probe), IAM policy checked against the AWS documented pattern, Gate A plan and cost bound written. **BLOCKED for live acceptance:** AWS CLI access denied in this session, Gate A approval, model access, test identities. 2026-11-04 readiness: `ai_live_check --dry-run` (free, no AWS, never imports boto3), mandatory `--confirm-paid-calls` under Bedrock, `--npc` and `--timeout-probe` checks, first-call latency and token/cost summary; runbook `docs/AI_BEDROCK_ACCEPTANCE.md`. **Not accepted: no live run has happened**. 2026-11-07 QA (QA-AI-20261107): with the session's IAM user, one 5-token Converse probe returned AccessDeniedException (no tokens billed); Bedrock reads denied; no `LaiAiGuardrail-*` or `LaiDjangoEc2-*` stack and no `/lai/*` SSM parameters in us-west-1, us-east-1, us-east-2 or us-west-2; `ai_live_check --dry-run` blocks on guardrail id, version and client builds. Still not accepted
- [ ] **QA-AI-20261107** AI / Bedrock / Chatty final acceptance QA (not a roadmap task; branch `qa/ai-bedrock-chatty-acceptance-20261107`, report `docs/AI_BEDROCK_CHATTY_QA_REPORT.md`). **BLOCKED — NEEDS AWS CONFIGURATION.** Done: branch audit (features/ai merged; ai-bedrock-readiness 71 ahead, includes Sound Manager and Storybook), backend and safety suites pass, two safety defects fixed (D-1 output policy let secrecy, guilt, human claims and private-detail questions through as AI; D-2 input screen whitespace bypass), 49 regression tests, Chatty browser acceptance spec (5 tests, fake provider), all merge gates. Open: the session's IAM user gets AccessDenied on Bedrock InvokeModel and every Bedrock read; no Guardrail, Django host or `/lai/*` SSM in the account; Chatty screens still need the legacy data layer (Gate B). Not merged
- [ ] **LAI-0706** React cutover of companion and tutor turns to Django behind `VITE_BACKEND` (depends: 0705, 0501). IMPLEMENTED and Vitest-verified (level 4): `react/src/api/ai/djangoAi.ts`, Django paths in `companion/api.ts` and `tutor/api.ts` (no browser audit writes), `templateId` from every caller, parent dashboard safety events and history clearing on Django (`GET .../ai/safety-events/`, `DELETE .../ai/history/`). Legacy path unchanged for builds without the Django API. **Open:** Django-enabled dev deploy and browser acceptance (Gate B)
- [ ] **LAI-0707** Safety review views, review workflow and retention for `SafetyEvent` / `AIInteractionAudit` (depends: 0306, 0404; retention with 0308). IMPLEMENTED and tested (level 4): permission-gated audited Django Admin (review status the only editable field), `manage.py ai_retention` (dry run default, refuses without a period, keeps open events), indexes. **Open:** an approved retention period (LAI-0308 / G9) before any `--apply` in a deployed environment. Retention policy recommendation for owner approval in docs/AI_SERVICE.md section 12; nothing activated
- [ ] **LAI-0708** AI operations: shared rate-limit store, `ai.turn` metric filters and alarms, Bedrock budget kept (depends: 0705). IMPLEMENTED and tested (level 4): PostgreSQL counters (child minute/day, family day, session day, concurrency, global ceiling; 12-thread race test), runtime kill switch, bounded retries, request-size cap, configured-price cost estimate, 10 metric filters and 7 alarms in `LaiAiGuardrail-<env>` (synthesized). **Open:** deploy and live alarm check; the legacy $50 budget may not see Marketplace-billed Claude spend (verify)
- [ ] **LAI-0709** Server-built context for NPC and story turns and server mastery status; retire `CLIENT_AUTHORED` (depends: 0603, 0605, 0607). PARTIAL (level 3): NPC narration is server-owned (`DJANGO_CATALOG`); `LAI_AI_ALLOW_CLIENT_AUTHORED` switch added. **BLOCKED:** React adventures still run on legacy sessions; no Django story catalog (LAI-0309); server mastery (LAI-0603). `CLIENT_AUTHORED` must stay on. 2026-11-04 on `feature/ai-bedrock-readiness`: NPC narration now also carries the NPC's name and role, Island, Place and published 3D Area, and this child's own relationship level and active quest (child-scoped); optional eligibility enforcement from Django records (`LAI_AI_NPC_ENFORCE_ELIGIBILITY`, off until LAI-0605); `DJANGO_SESSION` turns refuse content republished after the session started (`step_is_pinned`). **Still blocked:** story scenes and legacy-session adventures stay `CLIENT_AUTHORED` (no Django story catalog, LAI-0309/0607); Firepeak content (ADR-043 branch `feature/adr-043-django-content-authoring`) is not in `dev20261103`
- [ ] **LAI-0711** Separate AI retention periods and a scheduled run (depends: 0707; owner approval of the periods, LAI-0308 / G9). One setting today covers audit rows and safety events. Add `LAI_AI_AUDIT_RETENTION_DAYS` for audit metadata and a separate period for reviewed safety events, keep open events, and schedule `ai_retention --apply` only after one manually checked non-production run. Recommended periods in docs/AI_SERVICE.md section 12. Nothing is activated

## Phase 8 — Admin

- [x] **LAI-0801** Django admin for catalogs (depends: 0304, 0404). Widened by ADR-047 (formerly numbered ADR-043 on the branch) into staged authoring editors. **P1.** Stage 1 DEVELOPMENT COMPLETE (draft, publish, discard, restore as JSON drafts with validation; `ensure_content_roles`; pytest `test_authoring_admin.py`). Remaining stages: see the content-authoring plan below. PARTIAL. ACCEPTED 2026-11-10 with the LAI-0821 milestone: owner browser and deployed acceptance confirmed; merged to `main` in PR #12 (`e82a188`)
- [ ] **LAI-0802** React admin views on Django (depends: 0505, 0404). **REVISED 2026-11-02 (audit):** ADR-045 (assets) and ADR-047 (content) put all staff authoring in Django Admin, so this task no longer covers any staff content or asset authoring page. What remains of it, if anything (for example a read-only safety-review queue), needs an owner decision before it is reactivated. Not started; not reactivated
- [ ] **LAI-0805** Spatial layout administration in Django Admin (depends: 0801, 0304, 2103, and a spatial-content ADR first). **DEFERRED** (audit 2026-11-02): ADR-047 H keeps 3D layouts seed-authored in code; not reactivated by content authoring
- [x] **LAI-0806** Island / Place / 3D Area hierarchy and Adventure launch points (ADR-041; depends: 0304, 0601, POST-MERGE-03). DONE: labels, one 3D Area per Place, `AdventureLaunchPoint` with Django Admin, launch API, islands API, React launch and return flow; all suites green at merge (`docs/IMPLEMENTATION_STATUS.md`). Open follow-up: a Django-backed step-adventure client (the runner is still on the legacy backend in Django builds), now tracked as **LAI-0816**
- [ ] **LAI-0807** Ungated child exit from Islands, Places, 3D Areas and Adventures (owner request 2026-10-31). Implemented on `feature/lai-ungated-island-exit`: a "Leave island" link in `IslandLayout` goes straight to the sailing dock with no arithmetic question; the separate adult exit to the parent space keeps `ParentGate` (owner decision). Targeted unit tests and typecheck pass; merge gates (full suites, lint, Prettier, Playwright) not yet run
- [x] **LAI-0808** Island Explorer on the child homepage (Trello "[Subproject] Island Explorer / Homepage"; depends: 0806, Phase 29 travel). Rebuilt 2026-11-07 on `ccr-e637a676-n40y0h` because the original commit `73fd152` was never pushed. `/island/:childId` now shows every Island the child's age band can see: the current Island first with its Places, open Islands linking to their hub, locked Islands with their authored hint and no link. Unit, component, typecheck, lint, Prettier, build, Playwright smoke and a harness browser check at phone, tablet and desktop widths: see `docs/IMPLEMENTATION_STATUS.md`. Merged to main 2026-11-07 (PR #5). Owner closed it the same day without a tablet acceptance check, because the homepage will be redesigned

### ADR-047 content authoring (Accepted 2026-11-01 as ADR-043; renumbered ADR-047; `docs/platform/DJANGO_CONTENT_AUTHORING.md`)

Implementation and verification are reported separately; "implemented" never means accepted.
Audited 2026-11-02 against `feature/content` (`59c788b`); the plan, dependency graph and
milestone definition of done are in `docs/platform/DJANGO_CONTENT_AUTHORING.md` section 13.

Status words used in this section (they refine the tracker's TODO / IN_PROGRESS / BLOCKED / DONE):
NOT STARTED; PARTIAL (some acceptance criteria built); DEVELOPMENT COMPLETE (all development
acceptance criteria built and the relevant automated checks pass); VERIFIED (merge-gate suites
pass on the integration branch); ACCEPTED (browser and, where required, deployed acceptance
passed); BLOCKED; DEFERRED. A box is ticked only at ACCEPTED. Priorities: P0 blocks the branch
merge; P1 is required for the content-authoring milestone; P2 can follow it.

Built (foundation):

- [x] **LAI-0810** ContentRevision model, migrations, revision service, kind registry (depends: ADR-047). DEVELOPMENT COMPLETE (pytest `catalog/tests/test_authoring.py`; full pytest 1972 passed on `feature/content` after the main merge). Audit gaps against ADR-047, moved to the tasks that own them: `manage.py check_content` (impact assessment section 10) not built (LAI-0814); publish, rollback and discard are recorded on the revision but not in the Django admin log (ADR-047 D; LAI-0818); "Use the exported version" admin action not built (ADR-047 J; LAI-0801); retiring a record used by an open session has no named-session confirmation (ADR-047 E; LAI-0818); copy length is one 600-character limit, not per age band (ADR-047 D; LAI-0818). ACCEPTED 2026-11-10 with the LAI-0821 milestone: owner browser and deployed acceptance confirmed; merged to `main` in PR #12 (`e82a188`)
- [x] **LAI-0811** Authority-aware importer and conflict report (depends: 0810). DEVELOPMENT COMPLETE; pytest. Report shape gains `skipped` and `conflicts` counts and a `conflicts` list (documented change). ACCEPTED 2026-11-10 with the LAI-0821 milestone: owner browser and deployed acceptance confirmed; merged to `main` in PR #12 (`e82a188`)
- [x] **LAI-0812** `AreaPuzzle`, puzzle-kind registry with Python graders, solve route (depends: 0810). DEVELOPMENT COMPLETE; pytest, `area-puzzles` golden vectors on both sides, Vitest. Browser acceptance through FP-13 only (owner playtest 2026-11-01). ACCEPTED 2026-11-10 with the LAI-0821 milestone: owner browser and deployed acceptance confirmed; merged to `main` in PR #12 (`e82a188`)
- [x] **LAI-0813** Session version pinning (depends: 0810; required before Admin publication may affect active sessions, ADR-047 requirement 1). DEVELOPMENT COMPLETE for step adventures, region copy, puzzles, NPC dialogue, offered quests and chest challenge specs; pytest. Reward rules resolve at grant time (documented). After the main merge a published Question Studio question is chosen before the pinned chest spec (ADR-046); covered by the merged pytest suite. ACCEPTED 2026-11-10 with the LAI-0821 milestone: owner browser and deployed acceptance confirmed; merged to `main` in PR #12 (`e82a188`)

P0, before `feature/content` merges into `main`:

- [x] **LAI-0819** ADR-047 reference cleanup (depends: none). DONE on `feature/content-p1` (2026-11-03). Documents were renamed in the 2026-11-02 audit. Code comments and docstrings in `lai/` and `react/src` that meant content authoring now say ADR-047 (63 files, comment text only; no behaviour changed). Kept as ADR-043 on purpose: the recent sign-in guard (LAI-0209: `users/recent_auth.py`, `permissions.py`, `deletion.py`, `models.py`, `config/settings/base.py`, `recentSignIn.ts`) and three historical migrations whose docstrings and stored `NOTE` strings are already in deployed history (`catalog/0006`, `education/0007`, `regions/0004`). ADR-047 relates itself to ADR-045 and ADR-046 (done in the audit). `adr:check` passes
- [x] **LAI-0820** Branch integration of `feature/content` (depends: 0819, and every P1 task intended for the merge). DEVELOPMENT CHECKS COMPLETE (non-browser merge gates, 2026-11-03, on `feature/content` after the LAI-0817 and integrity fixes; local PostgreSQL 16 via `make up`). Baseline at `c1ecea4`, in a separate worktree and database: full pytest 2133 passed. Final: `make py-test-db` 2154 passed, 0 failed, 0 skipped (includes export/import round trip `test_export_content.py`, published content authorization `test_content_reads.py` and `test_tenant_isolation.py`, session pinning `TestContentVersions`, `test_step_runner.py`, `test_firepeak.py`); full Vitest (`npm test`) 325 files, 3471 passed and 1 failed, the failure being the stale `director-content.json` digest from the content change, regenerated, then `src/test/golden` 6 of 6 passed; `make py-lint` (Ruff) passed; `make py-format-check` passed (483 files); `make django-check` no issues; `make migrate-check` no changes; `npm run typecheck` passed; `npm run lint` (oxlint) 0 errors, warnings only; `npm run format:check` passed after formatting this file (the only file it flagged, blank lines before lists); `npm run build` passed; `content:check` up to date (13 files); `golden:check` up to date (8 files) after regeneration; `adr:check` 47 decisions; `admin-preview:check` passed. Defects found and fixed: the manifest integrity exception from `c1ecea4` skipped every Place reference (now only documented pseudo-locations and the hub; mutation-checked), and the golden digest. NOT RUN, by instruction: `test:e2e`, `test:acceptance` and other browser or WebGL checks (PENDING; must not be marked passed until executed), deployed verification (PENDING). NOT RUN, not requested: Docker image build. Review Firepeak (FP-n) and content authoring (LAI-081n) as separate workstreams although they share the branch. ACCEPTED 2026-11-10: the PENDING browser and deployed checks are now done. `test:acceptance` ran on the integration branch (2026-11-09: 43 passed, 2 skipped by design), the owner confirmed browser and deployed acceptance, and `dev20261103` (which carries `feature/content`) merged to `main` in PR #12 (`e82a188`) with CI green. `test:e2e` Firepeak scenarios remain `test.fixme` (FP-13)
  - **Integration into `dev20261103` (2026-11-04, branch `integration/content-dev20261103`).** `origin/dev20261103` (Sound Manager SM-P1 to SM-P8, Storykeeper SC-R02 to SC-R04) merged into `feature/content` at `bc04a48`; 11 conflicts resolved. The Castle room-discovery ADR, which collided on ADR-047, is renumbered ADR-051; ADR-047 stays Django Content Authoring. Export and golden vectors regenerated; one test mock fixed (`RegionPlaySceneApi` gained four members). Non-browser gates on the merged tree: pytest against PostgreSQL 2483 passed, 0 skipped; Vitest 4382 passed (389 files); Ruff, oxlint, Prettier, typecheck, build, content:check, golden:check, adr:check, Django check and makemigrations --check clean. Browser and deployed acceptance and LAI-0821 remain PENDING.
  - **Main merged into `dev20261103` (2026-11-07).** PR #3 (AI / Bedrock, LAI-0603 mastery evidence) and PR #5 (LAI-0808) merged in; evidence written once through `record_step_evidence`, `step_is_pinned` pin-aware, Firepeak listed in the Island Explorer. Full pytest, Vitest 4399, Playwright acceptance 35/35 run and passing after the seam fix (`docs/IMPLEMENTATION_STATUS.md`, same date). Owner browser and deployed acceptance still pending.

P1, the remaining content-authoring work (ordered; see the dependency graph in the plan):

- [x] **LAI-0818** (P1 order 1) Child-facing publication safety (depends: 0810 done, 0801 stage 1 done). DEVELOPMENT COMPLETE on `feature/content-p1` (2026-11-03; the targeted tests named here pass; the full pytest, full Vitest, build and repo-wide gates were not run, see LAI-0820; pytest `catalog/tests/test_publication_safety.py` and `test_authoring_admin.py`). Built: `apps.ai.content_safety` screening of every child-facing string; per-age-band copy limits (Sprouts 160, Pathfinders 320, Explorers and unbanded 600); `SUBMITTED` and `REJECTED` states with a rejection reason; owner-set independent approval (`LAI_CONTENT_INDEPENDENT_APPROVAL`, off by default, ADR-047-Q1 unchanged); Django admin-log entries for start, save, submit, return, reopen, publish, restore, discard and retire; permission checks inside the authoring service (no system bypass; every bypass attempt tested); named-session confirmation before retiring a record an open session pinned, in the service and on the record admin page. See `docs/platform/DJANGO_CONTENT_AUTHORING.md` section 14.1. Browser acceptance PENDING. ACCEPTED 2026-11-10 with the LAI-0821 milestone: owner browser and deployed acceptance confirmed; merged to `main` in PR #12 (`e82a188`)
- [x] **LAI-0801** (P1 order 2) Structured editors (depends: stage 1, 0818). DEVELOPMENT COMPLETE on `feature/content-p1` (2026-11-03; pytest `test_authoring_forms.py`, `test_authoring_admin.py`). One schema-driven editor (`authoring_forms.py`) serves every authorable kind: text, number, checkbox, enum select, repeatable rows with add, remove and move, discriminated unions, reference selectors (missing references flagged), field-level errors, a "what changes" list and a per-band preview; raw JSON for the whole body needs `catalog.edit_content_json` (group "Content developers"); "Use the exported version" (ADR-047 J). Submit, publish, discard, restore and retire come from LAI-0818. 3D Area copy, puzzles and challenge specs have no schema definition and are edited through the shape of their current body. Browser acceptance PENDING. ACCEPTED 2026-11-10 with the LAI-0821 milestone: owner browser and deployed acceptance confirmed; merged to `main` in PR #12 (`e82a188`)
- [x] **LAI-0817** (P1 order 3) Age-band NPC dialogue authoring (depends: 0810, 0801). DEVELOPMENT COMPLETE on `feature/content` (2026-11-03; verified in code, full pytest and Vitest above). Built earlier: optional `speaker`, `ageBands`, `questId` and `adventureSlug` on dialogue nodes; Django serves a node only to a child whose band it lists and drops choices to lines the band never hears; publishing refuses duplicate node ids, unknown choice targets, a band with no unconditioned opener and a node whose choices all lead away from its band; quest and adventure references are checked. Built 2026-11-03 (FP-D9): Firepeak's `intro`, `completeMessage` and `scienceNote` left puzzle parameters and are 19 banded `puzzleLine` nodes in Professor Ember's exported dialogue (`firepeakContent.ts`, `content/` re-exported); puzzle rules refuse those keys; the seed no longer writes them; the bootstrap adds the child's band lines, from the pinned NPC version, to each puzzle's served `parameters` (client and payload unchanged, so play is unchanged); puzzle lines are never served in conversation; publishing refuses malformed, duplicated, choice-bearing or choice-targeted puzzle lines; a visit pinned before the move keeps its old lines; a puzzle with no intro opens with its title. Tests: `test_age_band_dialogue.py` (`TestPuzzleLines`), `test_firepeak.py` (`TestPuzzleLinesAreDialogue`, edits reach new visits only), `test_puzzles.py`, `test_export_content.py` (dialogue round trip), `test_authoring_forms.py` (every record of the real export round-trips the editor unchanged). Browser acceptance PENDING (Firepeak panels show the same text; FP-13). ACCEPTED 2026-11-10 with the LAI-0821 milestone: owner browser and deployed acceptance confirmed; merged to `main` in PR #12 (`e82a188`)
- [x] **LAI-0309** (P1 order 4) Story catalog and validated references (depends: 0304, 0810). DEVELOPMENT COMPLETE on `feature/content-p1` (2026-11-03; pytest `test_story_catalog.py`). `catalog.Story` loaded from `stories.json` (counts in the import report, `story` revision kind, admin, editor); adventures come from ADVENTURE scenes, characters, learning objectives and quests are derived; `references.py` and `manage.py check_references` report progress ids (`StoryProgress.story_slug`, `NpcRelationship.npc_id`, objective codes) that name no record, counts only, without rewriting any progress row or adding foreign keys to child tables. Run `load_content --force` once on an existing database. Storykeeper Castle is untouched (it still runs on the legacy backend). ACCEPTED 2026-11-10 with the LAI-0821 milestone: owner browser and deployed acceptance confirmed; merged to `main` in PR #12 (`e82a188`)
- [x] **LAI-0503** (P1 order 5) Published content reads (depends: 0810, 0309, 0817). DEVELOPMENT COMPLETE on `feature/content-p1` (2026-11-03; pytest `test_content_reads.py`; Vitest `stepRunnerApi.test.ts`). Child-scoped, read-only routes for adventures and steps (no answers, hints or transitions), quests, items, reward rules, learning objectives, stories and NPCs with band-filtered dialogue; every response carries the published revision id and number (ADR-047 K); drafts, submitted versions, inactive and other-band content are 404; tenant isolation and read-only tested. Documented in `docs/PLAY_API.md`. ACCEPTED 2026-11-10 with the LAI-0821 milestone: owner browser and deployed acceptance confirmed; merged to `main` in PR #12 (`e82a188`)
- [x] **LAI-0816** (P1 order 6) Django-backed step adventure runner (depends: 0601, 0813, 0503). DEVELOPMENT COMPLETE on `feature/content-p1` (2026-11-03; the targeted tests named here pass; the full pytest, full Vitest, build and repo-wide gates were not run, see LAI-0820; pytest `test_step_runner.py`; Vitest `stepRunnerApi.test.ts`, `servedStep.test.ts`, `DjangoAdventureRunner.test.tsx`). Built: start or resume by slug (pinned), `GET sessions/{id}/step/` to resume, grading in Python, skill evidence per graded objective, world-change step consequence, the configured `ADVENTURE_COMPLETED` reward once per child, quest progress on completion, replay safety, mid-session publication and retirement leave a visit unchanged, tenant isolation; `AdventurePage` plays through `DjangoAdventureRunner` (existing `AdventureStepCard`) in a Django build. Limits: the Django path shows authored text only (Chatty AI bubble, coop and the tutor scaffold stay with the legacy runner); `SkillProgress` mastery counters remain LAI-0603. Browser acceptance PENDING. ACCEPTED 2026-11-10 with the LAI-0821 milestone: owner browser and deployed acceptance confirmed; merged to `main` in PR #12 (`e82a188`)
- [x] **LAI-0814** (P1 order 7) `export_content`, `check_content` and promotion (depends: 0811, 0309). DEVELOPMENT COMPLETE on `feature/content-p1` (2026-11-03; the targeted tests named here pass; the full pytest, full Vitest, build and repo-wide gates were not run, see LAI-0820; pytest `test_export_content.py`). Deterministic export of published versions in the existing format with a manifest of records (revision id and number, owner, publish time, dependencies, checksum); drafts excluded unless `--include-drafts`; `check_content` (validation, row/version consistency, references, orphan warnings) gates the export; promotion through `load_content` (dry run and conflict report as before) after a manifest integrity check; repeatable; second-environment round trip and rollback procedure documented (`DJANGO_CONTENT_AUTHORING.md` section 14.7). Django-created assets and `wonderWallQuestions` are not exported. ACCEPTED 2026-11-10 with the LAI-0821 milestone: owner browser and deployed acceptance confirmed; merged to `main` in PR #12 (`e82a188`)
- [x] **LAI-0821** (P1 order 8) Content-authoring milestone acceptance (depends: all of the above). The definition of done in the plan, section 13.4: automated backend and frontend parts pass on `feature/content` (LAI-0820, 2026-11-03). DONE 2026-11-10: the owner confirmed browser acceptance (Django Admin authoring flows, Firepeak, Storykeeper Castle, Island Explorer with Firepeak) and deployed acceptance (hosted Django, live Cognito), and merged `dev20261103` into `main` (PR #12, `e82a188`). Before the merge: full pytest 2759 passed, Vitest 4399 passed, Playwright acceptance 43 passed and 2 skipped by design, all repo-wide gates clean, CI green on the merged head (`docs/IMPLEMENTATION_STATUS.md`, 2026-11-09 and 2026-11-10). Open follow-up, not part of this acceptance: the 11 Firepeak Playwright scenarios are still `test.fixme` (FP-13)

Deferred and excluded (not reactivated by this plan):

- [ ] **LAI-0815** Read-only audited child-progress inspection in Django Admin. **DEFERRED** by the owner (2026-11-01) pending its own authorization and privacy decision; child-owned records stay out of Django Admin
- LAI-0805 (3D layout authoring): DEFERRED, ADR-047 H. LAI-0802 (React staff pages): REVISED by ADR-045 and ADR-047, see its entry.
- Firepeak's missing GLB models (FP-3, FP-13): separate asset and game acceptance work, not content authoring.
- Question Studio live Bedrock acceptance (LAI-AQS-025, LAI-0705): separate Phase 28 and Phase 7 work.
- Sound Manager (`origin/feature/sound-manager`, TR-19): separate subsystem; content authoring must not author sound cues until that subsystem defines them.

## Phase 9 — Realtime (co-op) and storage

- [ ] **LAI-0901** Atomic co-op slot claim (depends: 0305, 0403)
- [ ] **LAI-0902** Co-op update stream (depends: 0901)
- [ ] **LAI-0903** Realtime go/no-go record (depends: 0902)
- [ ] **LAI-0904** Child photo storage and API in a separate private bucket (ADR-042) (depends: 0602; APPROVAL: deploying the bucket). Repository side done 2026-10-31 on `feature/lai-0904-child-photo-storage`: `LaiChildPhotos-<env>` CDK stack and EC2/SSM wiring (synthesized, not deployed); `GET/PUT/DELETE /children/<id>/photo/` and `photo/content/`; `ChildPhoto` model; JPEG validation and metadata stripping; `child_photo_storage_audit`. Unit-tested only; synth re-verified 2026-10-31. Not deployed: on 2026-11-01 the owner's `list-stacks` in account 008331939914 / us-west-1 showed no `Lai*` stack at all, so neither this stack nor the Django EC2 platform it plugs into exists yet; no change set prepared. Open until deployed and verified on dev (`docs/platform/CHILD_PHOTO_STORAGE.md`)
- [ ] **LAI-0905** React and Android clients on the Django photo API (depends: 0904). Started 2026-10-31 on `feature/lai-0905-photo-clients`: React Django builds upload, show and remove photos through `children/<id>/photo/` (`djangoPhotos.ts`, `photoWrite: 'after-save'`); Android contract in `docs/android/ANDROID_API_CONTRACT.md`. Implementation done and committed; Vitest only. Not deployed or accepted: needs the dev bucket (LAI-0904 approval) and a Cognito test sign-in (gate A6)

## Phase 10 — AWS infrastructure (may start after Phase 4)

- [ ] **LAI-1001** CDK app and environment config (depends: see roadmap)
- [ ] **LAI-1002** Network, RDS PostgreSQL, S3 (depends: 1001). Asset bucket and, since 2026-10-31, the separate child photo bucket (ADR-042) are defined and synthesized, not deployed
- [ ] **LAI-1003** ECR and image build (depends: 1001)
- [ ] **LAI-1004** Dev EC2 + Docker deploy (depends: 1002, 1003)
- [ ] **LAI-1005** Edge: CloudFront for React and `/api/*` (depends: 1004)
- [ ] **LAI-1006** Monitoring parity (depends: 1004)
- [ ] **LAI-1007** Production ECS Fargate definitions (depends: 1005)

## Phase 11 — Data migration and parallel verification

- [ ] **LAI-1101** DynamoDB export tool (read-only) (depends: 0103, 0305)
- [ ] **LAI-1102** Transform and import dry-run (depends: 1101)
- [ ] **LAI-1103** Photo object migration plan and dry-run into the private child photo bucket (depends: 0904, 1101; APPROVAL: bucket read, copy). Specified 2026-10-31 (`docs/platform/CHILD_PHOTO_STORAGE.md` section 10); utility not built because its inputs do not exist yet. Not started (2026-10-31)
  - [ ] **LAI-1103a** Legacy photo inventory, read-only (depends: 1101, G1)
  - [ ] **LAI-1103b** Photo migration planner and dry run (depends: 1103a, profile import applied)
  - [ ] **LAI-1103c** Photo copy (APPROVAL) (depends: 1103b, 0904 deployed, G9)
  - [ ] **LAI-1103d** Photo migration verification (depends: 1103c)
- [ ] **LAI-1104** Shadow comparison (depends: 1102, Phase 6)

## Phase 12 — Cutover

- [ ] **LAI-1201** Cutover and rollback runbook (depends: 1104, 1007)
- [ ] **LAI-1202** Rehearsal on dev (depends: 1201)
- [ ] **LAI-1203** Production cutover (depends: 1202, 0405)

# Track B: unified Three.js engine (ADR-020, Accepted)

## Phase 20 — Engine discovery and architecture (docs only)

> Track B status, the 27% completion measure, the eight-world parity matrix and the Phase 2
> task list: `docs/engineering/game-engine/phaser-retirement-audit.md` (LAI 04, 2026-11-27).

- [ ] **LAI-2001** Phaser experience inventory (verify and complete the 8-world inventory) (depends: none)
- [ ] **LAI-2002** Existing Three.js capability assessment (depends: none)
- [ ] **LAI-2003** Shared engine architecture (APPROVAL) (depends: 2001, 2002)

## Phase 21 — Engine extraction into `game/`

- [x] **LAI-2101** `game/` package skeleton and boundary guard (depends: 0201, 2003). DONE as GE-002 (`f10e3a1e`, `0b4c68c3`): npm workspace `@lai/game-engine` in `game/`, deny-by-default guard `game/src/boundary.test.ts`; on `main`, Engine 1.0 owner-accepted 2026-11-22 (GE-090). Reconciled 2026-11-27 (LAI 04); LAI-2003's formal APPROVAL of the build wiring is still listed open on GE-001
- [x] **LAI-2102** Extract pure engine modules (depends: 2101). DONE as GE-020 to GE-028 (movement, `c8385700`, `3f9fc423`), GE-030 to GE-034 (camera, animation, character, `aa502cb8`, `1ad00461`) and GE-S1 (last 8 re-export shims removed, PR #57); on `main`. Not pure, so not part of this task: the live location runtime (`createLocationEngine`, `platformSystem`, `atmosphere`, `playerAvatar`), tracked as GE-076 items 3 to 7. Reconciled 2026-11-27 (LAI 04)
- [~] **LAI-2103** Shared scene lifecycle and world loading (depends: 2102). IN_PROGRESS. Built on `main`: GE-003 core runtime (`f10e3a1e`), GE-050 to GE-056 Realm and Adventure SDK and lifecycle, GE-075 every 3D location declared as validated engine data (`dab68c00`). Not done: the runtime swap. Live play still loads through `createLocationEngine` and `createStandardEngine` has no production consumer (GE-076 item 7). Reconciled 2026-11-27 (LAI 04)
- [ ] **LAI-2104** Player controls and interaction standardisation (depends: 2103)
- [ ] **LAI-2105** Performance harness and budgets (depends: 2103)
- [x] **LAI-2106** Asset loader reliability: skeleton-safe cloning, failed-load eviction, load events (depends: none; in place, before 2102). DONE locally: jsdom-verified; no browser or WebGL run

## Phase 22 — World conversions (one task per Phaser world)

- [ ] **LAI-2201** Welcome Harbor (depends: 2103, 2104)
- [ ] **LAI-2202** Pirate Builder Bay (depends: 2103, 2104)
- [ ] **LAI-2203** Wonderwild Forest (depends: 2103, 2104)
- [ ] **LAI-2204** Storykeeper Castle gate (depends: 2103, 2104, SC-2 to SC-9)
- [ ] **LAI-2205** Dragon's Sanctuary (depends: 2103, 2104)
- [ ] **LAI-2206** Fossil Ridge Camp (depends: 2103, 2104)
- [ ] **LAI-2207** Castle Writing Room, consolidated into SC-9 (depends: 2204, SC-9)
- [ ] **LAI-2208** Bolt's Workshop (depends: 2103, 2104)

## Phase 23 — Verification and Phaser retirement

- [ ] **LAI-2301** Gameplay parity tests (written with each world task) (depends: 2103)
- [ ] **LAI-2302** Performance validation on target devices (APPROVAL) (depends: 2105, world tasks)
- [ ] **LAI-2303** Sprouts playtest gate (APPROVAL, human) (depends: 2104, 2201, 2202)
- [ ] **LAI-2304** Phaser dependency removal (APPROVAL) (depends: 2201 to 2208, 2301, 2302, 2303)
- [ ] **LAI-2305** Final Three.js-only verification (depends: 2304)

# LAI-2200 Shared Django Asset Library (`docs/ASSET_LIBRARY.md`, ADR-035)

Platform workstream. AM-1 to AM-10 (the foundation and admin preview) were merged into `main` on
2026-10-25 after merge verification (`docs/ASSET_LIBRARY.md` section 18). It is not deployed as an
asset service until AM-11 and LAI-1002 provide the infrastructure. Subtasks use their own ids
(AM-n) because LAI-2201 to LAI-2208 are the Phase 22 world conversions.

- [x] **AM-1** Architecture and contract (depends: none)
- [x] **AM-2** Models and migrations (depends: AM-1)
- [x] **AM-3** Model validation service (depends: AM-1)
- [x] **AM-4** Storage abstraction and upload lifecycle (depends: AM-2, AM-3)
- [x] **AM-5** Django Admin management, permissions and groups (depends: AM-4, LAI-0404)
- [x] **AM-6** Published-asset resolver API and delivery (depends: AM-4, LAI-0403)
- [x] **AM-7** Frontend Django resolver adapter (depends: AM-6, LAI-2106)
- [x] **AM-8** Existing asset import tooling (depends: AM-4)
- [x] **AM-9** Security and integration tests, documentation (depends: AM-5 to AM-8)
- [x] **AM-10** Admin 3D model preview (depends: AM-5). Unit-tested and browser-checked (headless Chromium, software WebGL)
- [ ] **AM-11** Signed CloudFront delivery (APPROVAL: AWS) (depends: AM-6, LAI-1002, LAI-1005). DEFERRED optimisation, not needed for launch (`docs/ASSET_LIBRARY.md` section 8); Django-signed delivery is the launch path
- [x] **AM-12** Production S3 storage as code: `LaiAssetStorage-<env>` private bucket, Django role IAM on the model, image and audio prefixes, CORS, image and runbook (`docs/ASSET_LIBRARY.md` sections 12 and 19). Done as code and documentation, synthesized and tested in `infra/`; deploying it is LAI-1002 (APPROVAL: AWS) and is verified by AM-16. Tracker row added 2026-11-11 (it was missing; the work was already recorded as done in `docs/ASSET_LIBRARY.md` section 14)
- [x] **AM-13** Non-model asset kinds (textures, images and sprites, audio): validation by content, key families `assets/images/` and `assets/audio/` with matching IAM prefixes, Django Admin previews, resolver `family` and `media` fields, Three.js texture and sound helpers (depends: AM-4; ADR-042, ADR-045). DEVELOPMENT DONE 2026-11-02 on `feature/asset-manager`, unit-tested (pytest `test_media_validation.py`, `test_media_library.py`; Vitest `mediaAssets.test.ts`). Not checked in a browser; the asset bucket and IAM policy are synthesized, not deployed (AM-16).
- [x] **AM-14** SUPERSEDED 2026-11-02 by ADR-045: the administrator asset REST API was removed. Staff use Django Admin. History: built 2026-11-01 on `feature/lai-django-asset-storage`.
- [x] **AM-15** SUPERSEDED 2026-11-02 by ADR-045: the React staff asset pages, legacy upload wizard and admin asset hub were removed. Reusable loaders and the Django resolver adapter stay.
- [ ] **AM-16** End-to-end asset publishing and delivery verification on the deployed dev environment: upload, validate, publish, resolve in a child scene (Treasure Cove), retire stops new fetches, nothing public (depends: LAI-1002 asset bucket deployed, LAI-1004 Django on dev). 2026-11-01: the LAI-0209 code dependency is implemented on its branch; still blocked by deployment (LAI-1002, LAI-1004) and LAI-0209's live acceptance. Reconciled 2026-11-11: the AM-14, AM-15 and LAI-0209 dependencies are void (AM-14 and AM-15 superseded by ADR-045; LAI-0209's asset scope retired, `docs/ASSET_LIBRARY.md` section 21.11), so AM-16 now waits only on the deployed dev platform and a live browser pass. Local owner QA (2026-11-05) does not satisfy it. Closure report: `docs/qa/ASSET_LIBRARY_CLOSURE_2026-11-11.md`
- [x] **AM-17** Django Admin lifecycle completion (ADR-045): rollback (republishing a retired version after re-verification), asset reactivation, stored-file verification, admin-history audit entries, image thumbnails and audio players, hardened media route. DEVELOPMENT DONE 2026-11-02, unit-tested; not browser-verified.
- AM-13 and AM-17 reached `main` in merge `5222b690` (2026-11-02, POST-MERGE-05); `feature/asset-manager` (head `a4fc833`) has no commits that are not in `main`. Owner-reported local QA accepted 2026-11-05: QA-01 to QA-07, the Treasure Rush Asset Library integration pass and the automated checks (isolated local QA checkout, PostgreSQL on port 5440; Trello card Cv2g9zI2). That is local acceptance, not deployed AWS acceptance (AM-16)

# Treasure Rush (`docs/TREASURE_RUSH_ROADMAP.md`)

Feature roadmap with its own ids, like SC-n. Since POST-MERGE-03 (ADR-033) Treasure Rush runs on
the canonical Django backbone; rows that were built as copies of LAI tasks are recorded as
absorbed, so no LAI task is counted twice. Decisions TR-D1, TR-D2, TR-D4, TR-D8 and TR-D11 are
accepted; TR-D3 (admin-authored layout as authoritative) is **not** adopted and waits for
LAI-0805's ADR; TR-D5 is still Proposed.

- [x] **TR-0** Plan: gap analysis, dependency map, decisions, asset contract
- [x] **TR-1** Server-side math challenges (`lai/apps/education/challenges.py`)
- [x] **TR-2** Catalog models. Built on `feature/treasure-rush-slice` as a parallel LAI-0304; **superseded in POST-MERGE-03** by the canonical catalog (`apps/catalog`). Kept from it: item, collectible-set, reward-rule, learning-objective and NPC catalog models (moved into `apps/catalog`), the JSON-schema validator (now part of the canonical import), and the region models (now `apps/regions`, seed-authored)
- [ ] **TR-3** Django admin access and catalog admin, is LAI-0404 then LAI-0801 (APPROVAL: TR-D5) (depends: TR-2)
- [x] **TR-4** Progress models and play services. **Absorbed into the canonical LAI-0305 models in POST-MERGE-03**: session kinds, `ChallengeAttempt`, attempt evidence, foreign-key inventory, append-only world changes, the quest refresh; play services in `apps/game_sessions/play.py`
- [x] **TR-5** Treasure Rush play API (depends: TR-4, LAI-0403). 8 child-scoped routes, contract unchanged by POST-MERGE-03 (`docs/PLAY_API.md`)
- [x] **TR-6** Frontend Django client slice (depends: TR-5, TR-D8). `react/src/api/` client and play DTOs, `features/region-play/` hooks
- [ ] **TR-7a** Placeholder-mesh asset adapter (depends: none)
- [x] **TR-7** Treasure Rush region (depends: TR-6, TR-D2, TR-D4, TR-D14, TR-D15). Treasure Cove on the existing Three.js engine via the `region-play` extension. Not verified in a browser
- [x] **TR-8** Challenge and quest-complete UI (depends: TR-7). DONE locally: Pip dialogue and quest acceptance, chest challenge with hints and retry, reward reveal and chest-opening animation, backpack from progress; no audio (no Polly system exists, TR-D19)
- [x] **TR-8a** Make it runnable locally (depends: TR-8). DONE locally: automatic Django account setup via `POST /me`, correct 403 messages, dev-only `publish_treasure_rush`, `docs/TREASURE_RUSH_LOCAL_DEV.md`
- [x] **TR-9** End-to-end and playtest (depends: TR-8a; real families also need LAI-0502, LAI-0602, gate G9, ADR-024 A6. Locally, the child mirror step in `docs/TREASURE_RUSH_LOCAL_DEV.md` stands in for LAI-0602). Browser automation of the whole cove done 2026-11-02 (POST-MERGE-05, `react/e2e/acceptance/treasure-rush.spec.ts`); still open for the owner's playtest of the feel items in `docs/TREASURE_RUSH_PLAYTEST_CHECKLIST.md`. OWNER QA ACCEPTED 2026-11-11 (owner-reported, local; Trello WTQR3qTS closed).
- [ ] **TR-10** Integrate LAI-2106 shared asset management (depends: LAI-2106, TR-7a)
- [x] **TR-11** Second chest and quest chain (depends: TR-9). Superseded in substance by TR-14 (evidence in the roadmap, section 19). Closed as superseded by TR-14 with the owner's Treasure Rush QA sign-off, 2026-11-11
- [x] **TR-12** Reboot Stage A: child-friendly interaction and guidance (`docs/TREASURE_RUSH_ROADMAP.md` section 17). Implemented: forgiving aim, focus marker, tappable action prompt with the E key only on fine pointers, closed-chest beacons, HUD objective and on-request hint, all behind `interactionAssist` (on for Django regions only). Targeted tests and typecheck pass; not played in a browser (TR-9); merge gates not run. OWNER QA ACCEPTED 2026-11-11 (owner-reported, local; Trello WTQR3qTS closed).
- [x] **TR-13** Treasure Cove four-zone layout (depends: none). Implemented on `quest/tr.reboot`: Pirate Landing, Palm Tree Grove, Shipwreck Beach, Ancient Treasure Ruins and an unreachable Lookout Point, carried as `scene.layout` (TR-D24) from `treasure_cove_layout.py`; procedural placeholders and ambient animation; stage control slot and in-stage exit. Asset list: `docs/TREASURE_RUSH_ASSET_REQUIREMENTS.md`. Targeted vitest and the regions pytest suite (Postgres) pass; not looked at in a browser; merge gates not run. OWNER QA ACCEPTED 2026-11-11 (owner-reported, local; Trello WTQR3qTS closed).
- [x] **TR-14** Four chests and "Pip's Missing Treasure" quest (depends: TR-13; owner ordered it before TR-9). Implemented on `quest/tr.reboot`: four encounters (open, hidden, key-locked, rune-stone puzzle then golden chest), key pickup, Pip finale with completion reward and `TREASURE_COVE_QUEST_COMPLETE`; migration `regions.0003`; two play routes. Django gameplay suites and targeted vitest pass; not played in a browser (TR-9); merge gates not run. OWNER QA ACCEPTED 2026-11-11 (owner-reported, local; Trello WTQR3qTS closed).
- [ ] **TR-15** Locked chest and key pickup (depends: TR-14). Development complete, unit/API verified: pickups proven in a second region, counts-only admin view of who reached each pickup and chest (`apps/regions/activity.py`). Left: a finished `treasure-key` model (art); pending browser acceptance and owner playtest. Owner QA accepted 2026-11-11 (owner-reported, local). Remaining items deferred to a later Treasure Rush expansion, not complete.
- [ ] **TR-16** Ruins environmental puzzle (depends: TR-14). Development complete for "touch the answer", unit verified: stones sink and flash with the server verdict. Left: ordering and matching kinds (TR-D27, proposed), pedestal model (art), sound (TR-19); pending browser acceptance. Owner QA accepted 2026-11-11 (owner-reported, local). Remaining items deferred to a later Treasure Rush expansion, not complete.
- [x] **TR-17** Completion, persistent bridge unlock, achievement (depends: TR-14). Development complete, unit/API verified: gate lifts, bridge laid, Lookout Point reachable and walkable both ways, unlock persists across visits, the spyglass beyond is locked by Django until the quest completes. Engine walking tests on real collision code. Pending browser acceptance and owner playtest. OWNER QA ACCEPTED 2026-11-11 (owner-reported, local; Trello WTQR3qTS closed).
- [ ] **TR-18** Living cove: ambient animation and Pip animation (depends: TR-13; animated Pip asset). Development complete with the existing Pip clips (`Talk`, `Wave`; a hop for a figure with no model), shimmering water, fireflies; reduced motion respected. Left: Pip `Cheer` and `Point` clips (art); pending browser acceptance. Owner QA accepted 2026-11-11 (owner-reported, local). Remaining items deferred to a later Treasure Rush expansion, not complete.
- [ ] **TR-19** Sound effects with mute. BLOCKED on owner decision TR-D26 (where the setting lives; recommendation in the roadmap, section 19). Done and independent of it: `soundCues.ts` raises named cues, silent until a player registers. Not part of the 2026-11-11 QA sign-off; deferred to a later Treasure Rush expansion.
- [x] **TR-20** Replayable activity after completion (depends: TR-17). Development complete, unit/API verified: the Lookout spyglass, a `REPLAY` chest that never opens, grants nothing permanent, and records skill evidence. Pending browser acceptance and owner playtest. OWNER QA ACCEPTED 2026-11-11 (owner-reported, local; Trello WTQR3qTS closed).

# Sound Manager (`docs/audio/SOUND_MANAGER_ARCHITECTURE.md`)

Feature roadmap with its own ids, like TR-n. Phase 1 (foundation) is SM-001 to SM-010 on
`feature/sound-manager`. Nothing here changes Treasure Rush or Storykeeper Castle. Verified with
Vitest and fakes only; no real-browser audio check has been run.

- [x] **SM-001** Audit existing audio. DONE: there is none; `docs/audio/SOUND_MANAGER_AUDIT.md`
- [x] **SM-002** Architecture and decisions SM-D1 to SM-D6 (no ADR number minted; assign at merge). DONE: `docs/audio/SOUND_MANAGER_ARCHITECTURE.md`
- [x] **SM-003** Shared TypeScript contracts (`AudioTypes.ts`). DONE
- [x] **SM-004** Central `SoundManager` over an `AudioEngine` abstraction with a Web Audio engine. DONE, unit-tested; audible output unverified
- [x] **SM-005** Five channels, per-channel and master volume and mute (`AudioChannels.ts`). DONE; ducking not built by design
- [x] **SM-006** Lifecycle: scopes, instance tracking, pending-load cancellation, bounded buffer cache. DONE
- [x] **SM-007** Browser unlock: gesture listeners, suspended and interrupted contexts, no permission screen. DONE; real Safari and Chrome autoplay behavior unverified
- [x] **SM-008** Error handling, silent fallback and diagnostics ring. DONE
- [x] **SM-009** React integration (`SoundProvider`, `useSound`, `useSoundScope`, `useSoundSettings`, `useAudioStatus`), StrictMode-safe. DONE; no game wired in
- [x] **SM-010** Tests and developer guide (`docs/audio/SOUND_MANAGER_USAGE.md`). DONE: 94 Vitest tests in `react/src/audio`
- [x] **SM-P2** Django sound library, cue definitions, publishing and manifest API; React manifest adapter (depends: AM-13, ADR-045). DONE 2026-11-02 on `feature/sound-manager` (unit-tested; ADR-050 Proposed, owner acceptance pending; not heard in a browser, nothing deployed). Needs `origin/feature/asset-manager`, merged into this branch because `main` has no audio support. Sub-tasks:
  - [x] **SM-P2-01** Audit of the Asset Library's audio support and gap analysis (`docs/audio/PHASE_2_ASSET_INTEGRATION.md`). Finding: audio exists only on `feature/asset-manager`
  - [x] **SM-P2-02** `SoundCue` (stable id, channel, asset reference, mix settings), `apps/audio`, migration `0001`
  - [x] **SM-P2-03** Django Admin: cues (preview, filter, search, status, enable and disable), assignments, releases, publish page, rollback action
  - [x] **SM-P2-04** `SoundAssignment` over Island, Place and 3D Area with a closed event and target vocabulary, validated against real rows; deepest scope wins per channel
  - [x] **SM-P2-05** Immutable `SoundRelease` snapshots pinning exact asset versions; atomic publish; draft isolation; retirement handling; rollback
  - [x] **SM-P2-06** Read-only child-scoped manifest API for Islands, Places and 3D Areas (revision, ETag, no urls)
  - [x] **SM-P2-07** React: manifest parser and sync, Django audio source, `useAudioManifest`, expired-url recovery, owned definitions
  - [x] **SM-P2-08** Permissions (`Sound editors`, `Sound publishers`), read-only API, no new auth, audit through admin history and release records
  - [x] **SM-P2-09** Tests: Django `apps/audio` and React `src/audio`, `src/api/audio`
  - [x] **SM-P2-10** Documentation, tracker, ADR-050 (Proposed)
- [x] **SM-P3** Sound library reporting (unassigned and orphaned cues), tags and search, per-Island releases if needed (depends: SM-P2). DEVELOPMENT DONE 2026-11-03 for reporting, search and diagnostics; per-Island releases and cue tags deliberately NOT built (no need shown; releases stay library-wide, ADR-050). Sub-tasks are `SM-P3-R1` to `R6` (the batch brief's P3-01 to P3-06), so they do not clash with the Treasure Rush brief's `SM-P3-01` to `10` under SM-P4. Detail: `docs/audio/SOUND_LIBRARY_REPORTING.md`
  - [x] **SM-P3-R1** Inventory (assets, cues, releases, last publication) from real tables
  - [x] **SM-P3-R2** Per-game coverage with a strict readiness chain; Treasure Rush supported; coverage by Island, Place, 3D Area and Adventure
  - [x] **SM-P3-R3** Diagnostics with remediation: missing, unpublished and retired audio, missing cues, invalid assignments, absent from manifest, orphans
  - [x] **SM-P3-R4** Django Admin Library report page (read-only, filterable, searchable, accessible tables, existing permissions)
  - [x] **SM-P3-R5** `manage.py audio_library_report` (read-only, deterministic, `--strict` exits 2)
  - [x] **SM-P3-R6** Tests and staff documentation
- [x] **SM-P4** Treasure Rush integration behind a scope (depends: SM-P2, TR-9; supersedes TR-D19). DEVELOPMENT DONE 2026-11-03 on `feature/sound-manager` as the Phase 3 brief, sub-tasks named `SM-P3-01` to `SM-P3-10` (the tracker's `SM-P3` stays the unrelated sound library reporting task). Unit-tested with the fake engine only; NOT heard in a browser and no audio asset is uploaded or published, so the cove is silent until staff publish a release. Detail: `docs/audio/TREASURE_RUSH_AUDIO.md`
  - [x] **SM-P3-01** Gameplay event audit and event-to-cue map (no coin, gem or generic pickup mechanic exists; Lookout Point has no zone)
  - [x] **SM-P3-02** Region manifest loaded through `useAudioManifest` and the Django audio source; failures leave a silent game
  - [x] **SM-P3-03** Ambience by zone (`ocean`, `jungle`, `cave`), one bed at a time, no restarts; `wind` unwired (no Lookout zone)
  - [x] **SM-P3-04** Chest, treasure reveal, key, reward and bridge effects from authoritative results
  - [x] **SM-P3-05** Exploration, puzzle and victory music over one slot, fades, restore after victory
  - [x] **SM-P3-06** Educational feedback: correct, soft retry, puzzle complete, quest complete, only after the server confirms
  - [x] **SM-P3-07** `treasure-rush` scope cleanup, late-response guards, StrictMode, replay and rapid entry and exit
  - [x] **SM-P3-08** Silent fallback for every failure mode; diagnostics only
  - [x] **SM-P3-09** Tests: 39 hook tests, 3 companion tests, 6 Django seed tests (see status doc for runs)
  - [x] **SM-P3-10** Docs, tracker, idempotent `seed_treasure_rush_sound` command, audio content checklist
  - [ ] **SM-P4-V** Audible verification in a browser by the owner, after the 15 required audio files are uploaded, seeded and published (checklist in `docs/audio/TREASURE_RUSH_AUDIO.md` section 8)
- [x] **SM-P5** Persisted sound preferences per child profile, parent controls (depends: LAI-0301). DEVELOPMENT DONE 2026-11-03 on `feature/sound-manager`; unit-tested only, not used in a browser. Detail: `docs/audio/CHILD_AUDIO_PREFERENCES.md`
  - [x] **SM-P5-01** Audit of child settings, tenancy and the Sound Manager's settings hooks
  - [x] **SM-P5-02** `ChildAudioSettings` (migration `0002`), child-scoped `GET|PATCH children/<id>/audio/settings/`, reduced-intensity mix mode, React client and per-child sync
  - [x] **SM-P5-03** Reusable `AudioMixControls`, Sound button and panel in Treasure Rush (stage slot, full screen)
  - [x] **SM-P5-04** Parent controls on the child's edit page
  - [x] **SM-P5-05** Live apply without restart, no reset on scene disposal, per-child switching, StrictMode and stale-response safety
  - [x] **SM-P5-06** Tests and documentation
- [x] **SM-P6** Playlists, music transitions and ducking. DEVELOPMENT DONE 2026-11-03 on `feature/sound-manager`; fake-engine tests only, not heard. Detail: `docs/audio/MUSIC_MIXING.md`
  - [x] **SM-P6-01** `MusicDirector`: gap-free overlapping crossfades, rapid-request cancellation, no duplicates or orphaned handles, streaming
  - [x] **SM-P6-02** Manager ducking: automatic voice ducking to 30 percent, stacking holds, restore on end, interrupt, disposal or failure, never a saved setting
  - [x] **SM-P6-03** Data-driven playlists: sequential, shuffle (injectable random), loop-all, repeat-one, one-shot
  - [x] **SM-P6-04** Shared music states: exploration, puzzle, suspense, victory, narration, idle
  - [x] **SM-P6-05** Treasure Rush music moved onto the shared states (true crossfades, no gameplay change)
  - [x] **SM-P6-06** Tests and documentation
- [x] **SM-P7** Spatial audio for Three.js scenes on the shared `AudioContext` (depends: SM-P4). DEVELOPMENT DONE 2026-11-03 on `feature/sound-manager`; fake-engine tests only, not heard. ADR-048 (Proposed). Detail: `docs/audio/SPATIAL_AUDIO.md`
  - [x] **SM-P7-01** Audit of context ownership, Three.js lifecycle, zones and object positions
  - [x] **SM-P7-02** Positional playback through a panner on the one shared context (distance, rolloff, cones, moving sources, listener, cap, culling, flat fallback)
  - [x] **SM-P7-03** Reusable range-aware `SpatialEmitters` and structural Three.js bindings (no `three` import)
  - [x] **SM-P7-04** Reusable `AudioZones`: priority and overlap, crossfaded beds, fallback, Django zone assignments
  - [x] **SM-P7-05** Lookout Point zone and `PlayerLeftZone` exit events (no navigation, geometry or progression change); `ambient.treasure_rush.wind` now required
  - [x] **SM-P7-06** Treasure Rush: chest, reveal, key and gate heard from their objects; feedback, rewards, quest and music stay flat
  - [x] **SM-P7-07** Django spatial settings on cues, `zone` assignment target and priority (migration `0004`), validated, backward-compatible manifest
  - [x] **SM-P7-08** Positional voice cap, range culling, allocation-free frame path, no orphaned nodes, StrictMode-safe
  - [x] **SM-P7-09** Tests (engine, manager, emitters, zones, Treasure Rush, Lookout engine, Django)
  - [x] **SM-P7-10** Documentation and tracker
  - [ ] **SM-P7-V** Audible verification of positions, falloff and the Lookout wind bed (owner, in a browser)
- [x] **SM-P8** Narration and companion voice, captions (depends: provider decision, SM-P6). DEVELOPMENT DONE 2026-11-03 on `feature/sound-manager` with a FAKE Polly client; nothing heard, no live AWS or Bedrock call. ADR-049 (Proposed). Detail: `docs/audio/AMAZON_POLLY_INTEGRATION.md`
  - [x] **SM-P8-01** Audit of the AI service, dialogue, Storykeeper, audio engine and AWS configuration
  - [x] **SM-P8-02** Django `apps.speech` Polly service: fake client, timeouts, bounded retries, safe errors, length limits, SSML only where supported
  - [x] **SM-P8-03** Admin-managed voice profiles with an explicit voice / engine / language table, starter profiles, authored speech lines, Speech editors group
  - [x] **SM-P8-04** Authorized speech API by reference (utterance, line, npcNode), child-scoped, rate-limited, safe failures
  - [x] **SM-P8-05** Dedicated speech cache and store, advisory-locked single synthesis, signed expiring delivery, expiry cleanup, child purge, usage and estimated-cost counters
  - [x] **SM-P8-06** React `SpeechPlayer` on the voice channel: queue, interrupt, pause, resume, skip, replay, cancel, scope cleanup
  - [x] **SM-P8-07** Captions and controls (`SpeechCaption`), text-only fallback, utterance-level only
  - [x] **SM-P8-08** Bedrock to Polly: validated turns become short-lived approved utterances; nothing unvalidated is spoken
  - [x] **SM-P8-09** Storykeeper's Castle: Keeper Quill's lines spoken from his position, story narration flat; `adventures/storybook` NOT merged
  - [x] **SM-P8-10** Chatty and tutor adapters through an opt-in speech binding; documentation
  - [ ] **SM-P8-LIVE** Complete and verify the Amazon Polly integration (OPEN; Trello https://trello.com/c/IONglPNa). DEVELOPMENT DONE 2026-11-07 on `feature/sm-p8-live-polly` (base `feature/npc-manager`, which contains every `feature/sound-manager` commit): real client hardening, S3 region/SigV4 and scoped keys, presign fallback, cache invalidation, Pirate Pip voice, opt-in `speech_live_smoke`, deployment runbook `docs/audio/POLLY_DEPLOYMENT_RUNBOOK.md`. Unit tests pass. **Live AWS: FAIL / not verified** (the dev container's credentials were refused, `UnrecognizedClientException`).
    - [x] **SM-P8-LIVE-01** Real `Boto3PollyClient`: MP3 and size checks, classified errors, retries only for transient failures, no retry for IAM / voice / input errors, log-safe observability
    - [x] **SM-P8-LIVE-02** S3 speech store: explicit region and SigV4, timeouts, `speech/shared/` and `speech/child/` prefixes for lifecycle, presign failure falls back to Django delivery, missing object invalidates the cache row
    - [x] **SM-P8-LIVE-03** Pirate Pip voice: `pirate-pip` starter profile (Justin, neural), `seed_npc_pip --attach-voice`, published lines spoken end to end
    - [x] **SM-P8-LIVE-04** Opt-in live smoke test (`manage.py speech_live_smoke --confirm-live-aws`, pytest skipped unless `LAI_SPEECH_LIVE_AWS=1`)
    - [x] **SM-P8-LIVE-05** Unit tests: Django (Stubber-backed client, storage, API end to end, Pip, smoke command) and React (live-path answers, mute, fallback)
    - [x] **SM-P8-LIVE-06** Deployment runbook: IAM, env vars, region, bucket and lifecycle, costs, smoke test, audible QA, rollback
    - [ ] **SM-P8-LIVE-07** Live `speech_live_smoke` PASS in the target AWS account (owner)
    - [ ] **SM-P8-LIVE-08** Audible QA in a browser, Pirate Pip included (owner; runbook section 9)
    - [ ] **SM-P8-LIVE-09** Bedrock turns producing speech references end to end, and cost against the AWS bill (owner)
- [x] **TR-11** Second chest and quest chain (depends: TR-9). Closed 2026-11-11 as superseded by TR-14

## Phase 28 — AI Question Studio (branch `features/studio`, ADR-046 Accepted)

Detail: `docs/AI_QUESTION_STUDIO.md`.

- [x] **LAI-AQS-001** Existing architecture audit (depends: docs/AI_QUESTION_STUDIO.md sections 1 to 3). DONE locally: architecture assessment written; no code
- [x] **LAI-AQS-002** Question types and curriculum taxonomy. DONE locally: `taxonomy.py` (subjects, grades to age bands, topics, difficulties, question type registry); tests in test_validation
- [x] **LAI-AQS-003** Database models. DONE locally: `question_studio` models and migration 0001 (ADR-046 accepted); `ChallengeAttempt` gains `source` and `bank_revision_id` (game_sessions 0005, additive)
- [x] **LAI-AQS-004** Generation and publishing contracts. DONE locally: `contracts.py` (request, output schema, untrusted item parsing); immutable `QuestionRevision` enforced in the model
- [x] **LAI-AQS-005** Bedrock generation service. DONE locally, fake-verified: `generation.py` reuses the ADR-044 `ModelClient`; Bedrock studio client differs only by timeout. Live Bedrock not run (LAI-0705 gate)
- [x] **LAI-AQS-006** Versioned prompt templates. DONE locally: `prompts.py` `studio-q-v1`; untrusted notes sent as a Guardrail-screened part; prompt, schema and model recorded per batch and question
- [x] **LAI-AQS-007** Batch question generation. DONE locally: chunked batches (5 per call, 25 per batch by default), partial success, `thread`/`manual`/`inline` run modes, `manage.py studio_run_batch`
- [x] **LAI-AQS-008** Reliability and cost controls. DONE locally: bounded retries by failure category, tokens and configured-price cost on the batch, `StudioLimits` quotas, ADR-044 kill switch, approved-model list
- [x] **LAI-AQS-009** Draft storage and provenance. DONE locally: drafts only, provenance on every question, review events; nothing publishes automatically
- [x] **LAI-AQS-010** Structural validation. DONE locally: `validation.check_structure`
- [x] **LAI-AQS-011** Answer verification. DONE locally: `validation.check_answer` (arithmetic, contradictory keys, unverifiable flagged)
- [x] **LAI-AQS-012** Duplicate detection. DONE locally: exact and normalised hashes, bounded word-trigram near-duplicate warning, no model calls
- [x] **LAI-AQS-013** Educational quality and safety. DONE locally: grade, skill, reading length, answer range, hint leak, ADR-044 safety patterns; heuristics only
- [x] **LAI-AQS-014** Validation reports. DONE locally: `ValidationFinding` runs, PASS/WARNING/FAIL, revalidation, publish blocked by blocking findings
- [x] **LAI-AQS-015** Generation interface (Django Admin). DONE locally: Generate Questions form in Django Admin, batch status feedback. Verified with the Django test client, not a browser
- [x] **LAI-AQS-016** Question review and editing. DONE locally: review page with choices, key, hint, explanation, report and history; edits revalidate
- [x] **LAI-AQS-017** Approval workflow. DONE locally: Draft, Needs review, Approved, Rejected, Published; separate approve and publish permissions; reviewer, time and events recorded
- [x] **LAI-AQS-018** Bulk review operations. DONE locally: bulk approve, reject, revalidate, submit, publish, regenerate with per-question refusal reporting
- [x] **LAI-AQS-019** Publishing and version management. DONE locally: immutable revisions, partial unique active revision, supersede-on-correction, retire, row-lock plus constraint against concurrent publish (two-thread test)
- [x] **LAI-AQS-020** Question-to-adventure integration. DONE locally for integer-answer questions: `QuestionPool` per region and chest; drafts, rejected and retired never served. Real data needs a catalog objective: `multiplication-facts` (Grade 3) is now in the curriculum export
- [x] **LAI-AQS-021** Question selection. DONE locally: subject, grade and band, topic, skill, difficulty and adventure filters; no repeat within a session; falls back to the authored challenge
- [x] **LAI-AQS-022** Grading and mastery integration. DONE locally: `grade_answer` and `SkillEvidence` unchanged; attempt snapshots the revision; no model call at runtime. React multiplication picture added and verified (Vitest, typecheck)
- [x] **LAI-AQS-023** Automated testing. DONE locally: 125 Studio tests plus two updated guard tests; full Python suite 1389 + 354 passed (see IMPLEMENTATION_STATUS)
- [x] **LAI-AQS-024** End-to-end acceptance (depends: 015 to 023; live Bedrock needs LAI-0705 approval). IN PROGRESS: workflow verified end to end with the fake model, and most of the Admin browser pass done 2026-11-02 (POST-MERGE-05, `react/e2e/acceptance/question-studio.spec.ts`); DONE 2026-11-07: LAI-AQS-025 (live Bedrock) and LAI-AQS-026 (Admin browser pass) passed and were owner-accepted (`docs/qa/aqs-2026-11-07/`)

### Phase 28 follow-ups (025 and 026 done 2026-11-07; 027 and 028 open)

- [x] **LAI-AQS-025** Live Bedrock verification of Studio generation (depends: 024 code, LAI-0705). **APPROVAL: AWS credentials, Bedrock cost, Guardrail.** Run one small batch (5 questions, one chunk) under the real instance role with `LAI_AI_PROVIDER=bedrock`, then score it from the stored rows, not from a 200: batch status, model id, token counts, estimated cost, and per-question validation results. Confirm the Guardrail applies, the output schema is accepted by structured output, the 60 second timeout is enough for a chunk, and a deliberate Guardrail probe stores nothing. Record the real cost per question and set the price settings. Closes half of LAI-AQS-024. 2026-11-04 readiness: `studio_run_batch --dry-run` and `--confirm-paid-calls`, read-only `studio_batch_report` (validation outcomes, tokens, cost per question); owner steps in docs/AI_BEDROCK_ACCEPTANCE.md section 3. **No live batch has been run.** QA 2026-11-07 follow-up (branch `qa/aqs-acceptance-20261107`): PASSES live after fix QA-AQS-D4, which stopped the Guardrail's prompt-attack filter from blocking every batch. Three real batches (5/5 each), probe stored nothing, about $0.001 per question at list price. Left unchecked: the owner confirms the price, judges quality, and reruns under the instance role. Report: `docs/qa/aqs-2026-11-07/AQS-025-live-bedrock.md`. **Owner accepted and merged 2026-11-07.** The Guardrail layout defect (QA-AQS-D4) is fixed on main by the AI/Bedrock QA (`ContentPart.guarded`, `test_guardrail_content_layout.py`); live results re-verified on the merged code.
- [x] **LAI-AQS-026** Django Admin browser acceptance pass (depends: 024 code). Walk the whole flow in a real browser as separate author, reviewer and publisher accounts: generate, follow batch status, review and edit, approve, publish, correct, retire, and a bulk action with mixed results. Check permission denials, read-only published pages, mobile-width layout of the review page, and that a `thread` run mode batch finishes. Capture findings in `docs/IMPLEMENTATION_STATUS.md`. Closes the other half of LAI-AQS-024. **Progress 2026-11-02 (POST-MERGE-05, automated, fake model, `inline` run mode):** done in Chromium: generate with form validation, batch page, approve, reject, publish, correction (and a second one refused), retire, a bulk action with mixed results, permission denials per role, read-only published pages, the question list at phone width, and a pool serving published questions to Treasure Rush. Still to do: edit a draft in the browser, the review (change) page at phone width, and a `thread` run mode batch finishing. QA 2026-11-07 (branch `qa/aqs-acceptance-20261107`): automated browser pass PASSES (Chromium; `question-studio-qa.spec.ts`), three defects fixed (QA-AQS-D1 to D3); left unchecked for owner acceptance. LAI-AQS-025 BLOCKED in that pass (no AWS credentials). Report: `docs/qa/aqs-2026-11-07/README.md`. **Owner accepted and merged 2026-11-07.**
- [x] **LAI-AQS-027** Task queue decision and implementation for long batches (depends: none; ADR needed). The `thread` run mode can strand a batch on a worker restart (reclaimed after 15 minutes only if someone runs it again). Decide between a polling worker running `studio_run_batch` as its own service, SQS with a worker, or a library queue, record it in an ADR, then implement with a heartbeat, safe retry of a chunk, and a visible "stalled" state in Admin. **APPROVAL if it needs new AWS infrastructure.** Acceptance: killing the worker mid-batch loses at most the chunk in flight and the batch completes on restart; tests prove it. **Decided and implemented in the repository (2026-11-16, ADR-055):** Lambda and SQS (`apps.jobs`, `LAI_STUDIO_RUN_MODE=jobs`), one chunk job in flight per batch; a lost chunk is retried by SQS and swept as `timeout`; staff Cancel and Retry (failed chunks only, slot uniqueness so no duplicate drafts) in Django Admin; production refuses `thread` and `inline`. The EC2 PostgreSQL worker on the unmerged `feature/ai-studio-queue` is not adopted (no second processing path); the branch is kept until the owner retires it. Live acceptance on AWS is open (LAI-LAMBDA-011).
- [x] **LAI-AQS-028** Automate the Question Studio staff groups (owner decision 6, 2026-11-17). `manage.py ensure_studio_roles` creates or resets Question authors (with `cancel_generationbatch` and `retry_generationbatch`), reviewers, publishers and pool managers; idempotent, never changes membership, staff-only by construction; run by the dev bootstrap `ensure-roles` task and `install-debug.sh`. Tests: repeated runs, exact permissions, membership kept, reviewers and parents refused.
- [x] **LAI-PROC-064** One canonical background-processing path (ADR-064, owner decisions 1 to 5, 2026-11-17): transactional outbox and relay on `apps.jobs`, a consumer that never receives while PostgreSQL is down, sweep deferral while results are queued, results DLQ after 5 receives; PR #40 and #41 reconciled (not merged, branches kept); zip packaging recorded as the dev default; Bedrock Region configurable (`LAI_DEV_BEDROCK_REGION`) with `scripts/aws/smoke-ai-speech.sh`. Live verification open (LAI-LAMBDA-011, LAI-LAMBDA-012). Re-landing the contract kinds and GLB validator stays with LAI-LAMBDA-002 and 004.
- [ ] **LAI-AQS-028** Storykeeper Castle and other adventures adopt the question bank (depends: LAI-0309, LAI-0603, LAI-0709; ADR needed). Those adventures run on legacy sessions with no Django story catalog, so the bank cannot serve them yet. Once their steps exist in Django, add a pool keyed by adventure, serve through the same snapshot and grading path, keep the authored fallback, and extend the question types served (text stems, short answer, division) with a grader for each.

`LAI-AQS-024` closes when LAI-AQS-025 and LAI-AQS-026 are done.

## Phase 30 — NPC Manager (branch `feature/npc-manager`, ADR-054 Accepted) — ACCEPTED 2026-11-11

Owner acceptance and merge approval 2026-11-11, merged to `main` through
https://github.com/paulj3000/learning/pull/22. Live AI/Polly evidence:
`docs/NPC_MANAGER_AI_POLLY_ACCEPTANCE.md`. Deployment to the dev host is a separate,
owner-approved step.

Plan: `docs/NPC_MANAGER_IMPLEMENTATION_PLAN.md`. Contracts: `docs/NPC_MANAGER_CONTRACTS.md`.
Statuses: NOT STARTED, IN PROGRESS, DEVELOPMENT COMPLETE, BLOCKED, ACCEPTED. ACCEPTED needs the
owner's browser acceptance; passing unit tests alone is DEVELOPMENT COMPLETE at most. No live
AWS (Bedrock, Polly) has been called.

| Task        | Description                                                                                                                          | Depends                 | Workstream  | Status               | Branch / commit                                                                         | Test evidence                                                                                                                                                            | Remaining acceptance                                                                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------- | ----------- | -------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LAI-NPC-001 | Architecture: NPC Manager ADR (ADR-054) and frozen contracts                                                                         | -                       | Foundation  | DEVELOPMENT COMPLETE | feature/npc-manager (foundation)                                                        | pytest `lai/apps/npcs` 21 passed; catalog regression passed; Vitest contracts 7 passed; tsc clean                                                                        | Owner review of ADR-054 text                                                                                                                                    |
| LAI-NPC-002 | Character registry: `apps.npcs`, `NpcCharacter` on canonical `NpcDefinition` (roles, personality, age bands, status, audit)          | 001                     | Foundation  | DEVELOPMENT COMPLETE | feature/npc-manager (foundation)                                                        | pytest `lai/apps/npcs` 21 passed; catalog regression passed; Vitest contracts 7 passed; tsc clean                                                                        | Admin authoring (LAI-NPC-005); owner browser acceptance                                                                                                         |
| LAI-NPC-003 | Asset Library integration: variant/portrait/texture/audio/accessory references, signed delivery reuse, no broken or unpublished refs | 034                     | A Admin     | DEVELOPMENT COMPLETE | feature/npc-manager-admin b1b0030, merged dace337                                       | pytest apps/npcs apps/assets apps/catalog 365 passed; Ruff clean                                                                                                         | Owner browser acceptance of asset pickers in Django Admin                                                                                                       |
| LAI-NPC-004 | Model variants: skins, scale, offsets, animation mapping, availability                                                               | 003                     | A Admin     | DEVELOPMENT COMPLETE | feature/npc-manager-admin b1b0030, merged dace337                                       | pytest 365 passed (animation map checked against the version's clips)                                                                                                    | Owner browser acceptance; variant extras (accessories) are validated and published but not yet rendered by the runtime                                          |
| LAI-NPC-005 | Django Admin: characters, assets, variants, animation maps, placements, preview, draft and publish controls                          | 002, 004, 006, 034      | A Admin     | DEVELOPMENT COMPLETE | feature/npc-manager-admin b1b0030, merged dace337                                       | pytest admin tests (characters, releases) in 365 passed                                                                                                                  | Owner browser acceptance of Django Admin authoring, validate, publish, rollback, retire                                                                         |
| LAI-NPC-006 | Placement foundation: `NpcPlacement` (Island, Place, 3D Area, transform, radius, spawn conditions, active), hierarchy validation     | 002                     | Foundation  | DEVELOPMENT COMPLETE | feature/npc-manager (foundation)                                                        | pytest `lai/apps/npcs` 21 passed; catalog regression passed; Vitest contracts 7 passed; tsc clean                                                                        | Admin authoring (LAI-NPC-005); owner browser acceptance                                                                                                         |
| LAI-NPC-007 | Runtime API: published catalog and placement endpoints, authorization, filtering                                                     | 006, 034                | B Runtime   | DEVELOPMENT COMPLETE | feature/npc-manager-runtime fd5ca4b + 7b1079d, merged; route fix 78853d3 (contract 1.1) | pytest apps/npcs 76 passed at merge; tenant isolation suite passed after path() routes; Vitest api tests                                                                 | Owner browser acceptance                                                                                                                                        |
| LAI-NPC-008 | NPC renderer (Three.js): resolver URLs, transform, loading, fallbacks, cleanup                                                       | 007                     | B Runtime   | DEVELOPMENT COMPLETE | feature/npc-manager-runtime 7b1079d, merged                                             | Vitest npc-manager 121 passed at merge (fake loaders); tsc clean                                                                                                         | Owner browser/WebGL acceptance; variant extras not rendered                                                                                                     |
| LAI-NPC-009 | Animation controller: AnimationMixer, 11 states, clip mapping, crossfade, loop/one-shot, priorities, fallback                        | 008                     | B Runtime   | DEVELOPMENT COMPLETE | feature/npc-manager-runtime 7b1079d, merged                                             | Vitest npcAnimator tests (11 states, fallbacks, priorities, crossfade, one-shot)                                                                                         | Owner browser/WebGL acceptance with real clips                                                                                                                  |
| LAI-NPC-010 | Pirate Pip integration as a managed NPC                                                                                              | 005, 007, 008, 009, 012 | Integration | DEVELOPMENT COMPLETE | feature/npc-manager-treasure 91424c5, merged 395ee02                                    | Vitest host 24, Treasure Rush NPC 13 (exactly one Pip; legacy kept on fallback); pytest npcs/regions/game_sessions/quests 611 passed; acceptance flow test               | Owner browser playtest (checklist B4 to B6, Treasure Rush checklist section Pip from the NPC Manager)                                                           |
| LAI-NPC-011 | Dialogue models: dialogue, node, choice (text, emotion, animation, audio, age band, conditions, branching)                           | 002, 034                | C Dialogue  | DEVELOPMENT COMPLETE | feature/npc-manager-dialogue 11e47bd + b71e9de, merged                                  | pytest apps/npcs 81 passed in worktree; dialogue validation tests                                                                                                        | Owner browser acceptance                                                                                                                                        |
| LAI-NPC-012 | Dialogue trees: paths, conditional choices, valid transitions, no unauthorized gameplay actions                                      | 011                     | C Dialogue  | DEVELOPMENT COMPLETE | feature/npc-manager-dialogue, merged                                                    | pytest dialogue API: branching, conditional choices, invalid transitions, release change                                                                                 | Owner browser acceptance                                                                                                                                        |
| LAI-NPC-013 | Interaction trigger registry mapped to existing gameplay events                                                                      | 012                     | C Dialogue  | DEVELOPMENT COMPLETE | feature/npc-manager-dialogue, merged                                                    | pytest test_dialogue_triggers (11 triggers); Vitest trigger mapping and controller 22 passed                                                                             | Owner browser acceptance                                                                                                                                        |
| LAI-NPC-014 | Interaction UI: prompts, dialogue display, keyboard, pointer, touch, captions, focus                                                 | 008                     | B Runtime   | DEVELOPMENT COMPLETE | feature/npc-manager-runtime 7b1079d, merged                                             | Vitest + React Testing Library prompt and panel tests (keyboard, focus, captions)                                                                                        | Owner browser acceptance on tablet (touch)                                                                                                                      |
| LAI-NPC-015 | Sound Manager integration: dialogue and reaction cues, captions, mute, interruption, cleanup, channels                               | 014, 029                | Integration | DEVELOPMENT COMPLETE | feature/npc-manager-treasure 91424c5, merged 395ee02                                    | Vitest host and treasureRushAudio tests (NPC cues, mute, interruption, cleanup)                                                                                          | Owner browser acceptance with audio; Pip's voice profile seeded by SM-P8-LIVE (not yet heard)                                                                   |
| LAI-NPC-016 | Adventure events: NPC reactions on Treasure Rush's existing lifecycle (no second reward engine)                                      | 013, 023                | Integration | DEVELOPMENT COMPLETE | feature/npc-manager-treasure 91424c5, merged 395ee02                                    | Vitest useRegionPlay onOutcome to notifyPlay, one reward call per outcome; pytest acceptance flow triggers                                                               | Owner browser playtest                                                                                                                                          |
| LAI-NPC-017 | Child NPC state: conversation cursor, last interaction, validated local flags; progress read from existing engine                    | 012                     | C Dialogue  | DEVELOPMENT COMPLETE | feature/npc-manager-dialogue, merged                                                    | pytest test_dialogue_state; no-progress test across progression, quests, inventory, game_sessions, rewards, mastery                                                      | Owner browser acceptance                                                                                                                                        |
| LAI-NPC-018 | Treasure Rush dialogue migration: Pip greets, explains, hints, reacts, celebrates, recognizes return                                 | 010, 012, 013           | Integration | DEVELOPMENT COMPLETE | feature/npc-manager-treasure e65893c, merged 395ee02                                    | pytest test_treasure_pip_seed 13 passed (idempotent, six behaviours in snapshot)                                                                                         | Owner review of Pip's migrated lines; owner browser playtest                                                                                                    |
| LAI-NPC-019 | Behavior profiles: stationary, wander, patrol, follow, guide, reactive, scripted                                                     | 006                     | D Behavior  | DEVELOPMENT COMPLETE | feature/npc-manager-behavior 57d5367 + 57813a5, merged 04b8c66                          | pytest test_behavior_validation 24 passed; Vitest behavior 170 passed                                                                                                    | Owner browser acceptance                                                                                                                                        |
| LAI-NPC-020 | Behavior state machine: transitions, interruption, cancellation, restoration                                                         | 019                     | D Behavior  | DEVELOPMENT COMPLETE | feature/npc-manager-behavior, merged                                                    | Vitest state machine: transitions, interrupt, resume, cancel                                                                                                             | Owner browser acceptance                                                                                                                                        |
| LAI-NPC-021 | Waypoint movement: waypoints, speed, rotation, arrival events                                                                        | 020                     | D Behavior  | DEVELOPMENT COMPLETE | feature/npc-manager-behavior, merged                                                    | Vitest waypoint arrival, speed, heading                                                                                                                                  | Owner browser acceptance                                                                                                                                        |
| LAI-NPC-022 | Follow behavior with stop distance                                                                                                   | 020                     | D Behavior  | DEVELOPMENT COMPLETE | feature/npc-manager-behavior, merged                                                    | Vitest follow stop distance and leash                                                                                                                                    | Owner browser acceptance                                                                                                                                        |
| LAI-NPC-023 | Reactive animations from published adventure events                                                                                  | 020                     | D Behavior  | DEVELOPMENT COMPLETE | feature/npc-manager-behavior, merged                                                    | Vitest reaction mapping and hold                                                                                                                                         | Wiring to Treasure Rush events (LAI-NPC-016); owner browser acceptance                                                                                          |
| LAI-NPC-024 | Collision and boundaries using existing scene facilities                                                                             | 021, 022                | D Behavior  | DEVELOPMENT COMPLETE | feature/npc-manager-behavior, merged                                                    | Vitest bounds clamping and collider rectangles                                                                                                                           | Owner browser acceptance in real scenes                                                                                                                         |
| LAI-NPC-025 | Behavior validation and preview                                                                                                      | 019, 005                | D Behavior  | DEVELOPMENT COMPLETE | feature/npc-manager-behavior, merged                                                    | pytest test_behavior_preview 8 passed                                                                                                                                    | Owner browser acceptance of the admin preview                                                                                                                   |
| LAI-NPC-026 | Voice profiles (reuse `speech.VoiceProfile`, ADR-049)                                                                                | 002                     | E Voice     | DEVELOPMENT COMPLETE | feature/npc-manager-voice d3c15d9, merged                                               | pytest test_voice_validation; apps/speech apps/npcs 171 passed in worktree                                                                                               | Owner acceptance                                                                                                                                                |
| LAI-NPC-027 | Amazon Polly adapter (reuse ADR-049 client; fake for tests)                                                                          | 026                     | E Voice     | DEVELOPMENT COMPLETE | feature/npc-manager-voice d3c15d9, merged                                               | FakePollyClient only (reuses ADR-049 adapter)                                                                                                                            | BLOCKED on owner approval: live Polly call and voice quality never verified                                                                                     |
| LAI-NPC-028 | Speech caching and publish-time generation for authored dialogue                                                                     | 027, 034, 011           | E Voice     | DEVELOPMENT COMPLETE | feature/npc-manager-voice d3c15d9, merged; publish hook 87d24d4                         | pytest test_npc_dialogue_node, test_voice_pregenerate; apps/npcs apps/speech 277 passed                                                                                  | Live Polly pre-generation pending owner approval; pre-generation runs synchronously after commit                                                                |
| LAI-NPC-029 | Speech synchronization: captions, playback, talk animation, interruption, completion                                                 | 028, 014, 009           | E Voice     | DEVELOPMENT COMPLETE | feature/npc-manager-voice d3c15d9, merged                                               | Vitest voice coordinator and hook 21 passed                                                                                                                              | Owner browser acceptance with audio                                                                                                                             |
| LAI-NPC-030 | Bedrock integration through the existing AI service; authored, hybrid, AI modes                                                      | 011, 034                | F AI        | DEVELOPMENT COMPLETE | feature/npc-manager-ai ae19110, merged                                                  | pytest apps/npcs apps/ai 476 passed in worktree (fake model)                                                                                                             | BLOCKED on owner approval: live Bedrock and Guardrail check (with LAI-0705)                                                                                     |
| LAI-NPC-031 | Versioned NPC personas                                                                                                               | 030                     | F AI        | DEVELOPMENT COMPLETE | feature/npc-manager-ai ae19110, merged; roles 904209b                                   | pytest test_ai_persona                                                                                                                                                   | Owner prompt red-team review                                                                                                                                    |
| LAI-NPC-032 | Hybrid dialogue: AI hints and lines without changing gameplay state                                                                  | 031, 012                | F AI        | DEVELOPMENT COMPLETE | feature/npc-manager-ai ae19110, merged                                                  | pytest test_ai_hint_api 35 passed (no gameplay rows changed)                                                                                                             | Live Bedrock pending; hint speech is null (no per-NPC utterance voice yet)                                                                                      |
| LAI-NPC-033 | AI safety: screening, validation, Guardrails, timeouts, fallbacks, ownership, rate limits                                            | 032                     | F AI        | DEVELOPMENT COMPLETE | feature/npc-manager-ai ae19110, merged                                                  | pytest apps/ai 229 passed (safety regression) plus NPC hint safety cases                                                                                                 | Live Bedrock/Guardrail and cost review pending owner approval                                                                                                   |
| LAI-NPC-034 | Publishing foundation: immutable releases, validation, activation, retirement, rollback, transactional                               | 002, 006                | Foundation  | DEVELOPMENT COMPLETE | feature/npc-manager (foundation)                                                        | pytest `lai/apps/npcs` 21 passed; catalog regression passed; Vitest contracts 7 passed; tsc clean                                                                        | Admin publish controls (LAI-NPC-005); owner browser acceptance                                                                                                  |
| LAI-NPC-035 | Configuration validation: assets, dialogue refs, animation maps, placement, release deps                                             | 003, 004, 034           | A Admin     | DEVELOPMENT COMPLETE | feature/npc-manager-admin b1b0030, merged dace337                                       | pytest test_assets_validation, publishing tests in 365 passed                                                                                                            | Owner browser acceptance of refusal messages                                                                                                                    |
| LAI-NPC-036 | Asset dependency protection and reporting                                                                                            | 003, 034                | A Admin     | DEVELOPMENT COMPLETE | feature/npc-manager-admin b1b0030, merged dace337                                       | pytest test_dependencies, assets test_retirement_guards in 365 passed                                                                                                    | Owner decision: superseded releases block asset retirement until retired (strict by design)                                                                     |
| LAI-NPC-037 | Performance: model cache, animation efficiency, distance-aware updates, disposal, measurements                                       | 008, 009, 021           | Production  | DEVELOPMENT COMPLETE | feature/npc-manager-perf 1bd91b1, merged                                                | Vitest npc-manager 318 passed; perf tests: 20 NPCs ~0.035 ms/frame (fakes), one load per asset version, 0 per-frame loads/traversals                                     | Owner tablet profiling with WebGL (see docs/NPC_MANAGER_PERFORMANCE.md)                                                                                         |
| LAI-NPC-038 | Accessibility: captions, keyboard, touch, focus, reduced motion, mute/volume, prompts                                                | 014, 029                | Production  | DEVELOPMENT COMPLETE | feature/npc-manager-a11y b62308d, merged 583da11                                        | Vitest npc-manager + regionPlay 478 passed (30 new a11y tests: dialog focus trap, focus return, live region, 56 px targets, replay, mute text-only, live reduced motion) | Owner manual: VoiceOver/TalkBack on tablets, switch access, target size for ages 3 to 4 (docs/NPC_MANAGER_ACCESSIBILITY.md section 4); no axe scanner installed |
| LAI-NPC-039 | Storykeeper's Castle: Keeper Quill through the NPC Manager                                                                           | 007, 008, 012           | Production  | DEVELOPMENT COMPLETE | feature/npc-manager-castle 361c1ff, merged; gestures 67b3d07; boundary fix 9a6bd85      | pytest test_castle_quill_seed 13 passed (Pip and Quill in one release); Vitest castle integration 10, castleNpcProgress 7; engineBoundary passed                         | Owner browser acceptance (checklist B13); Quill conditions cannot see the castle's legacy quest state; castle wrong answers do not raise on_incorrect_answer    |
| LAI-NPC-040 | Acceptance test suite (automated) and written browser scenarios                                                                      | all                     | Production  | DEVELOPMENT COMPLETE | feature/npc-manager-acceptance ac71c9a, merged                                          | pytest test_acceptance_flow 14 passed; Vitest npcManager.acceptance 1 scenario; coverage matrix in docs/NPC_MANAGER_BROWSER_ACCEPTANCE.md Part A                         | Owner runs Part B browser checklist (not run by any agent); live Polly and Bedrock steps need owner approval                                                    |

### Phase 30 QA (OWNER QA readiness, 2026-11-07, branch `qa/npc-manager-acceptance`)

Report: `docs/NPC_MANAGER_QA_REPORT.md`. Automated browser acceptance against a real Chromium,
Django and PostgreSQL: `react/e2e/acceptance/npc-1-admin`, `npc-2-treasure`, `npc-3-castle`,
`npc-4-a11y` (32 tests). Status of every LAI-NPC task stays DEVELOPMENT COMPLETE until the owner
accepts; nothing is ACCEPTED by this pass.

| Task      | Description                                                                                                                                                                             | Status                          | Evidence                                                                                                                                                                                           | Remaining                                                                                        |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| QA-NPC-01 | Django Admin browser QA (authoring, GLB upload, variants, placements, dialogue, behaviour, validate, publish, rollback, retire, dependency guard, permissions, ownership, mobile width) | DONE                            | `npc-1-admin.spec.ts` 12 passed                                                                                                                                                                    | Owner review                                                                                     |
| QA-NPC-02 | Treasure Rush browser QA with managed Pip (one Pip, reach, dialogue, keyboard, quest, reactions, rewards once, return visit, legacy fallback, placeholder)                              | DONE                            | `npc-2-treasure.spec.ts` 8 passed; pre-existing `treasure-rush.spec.ts` fails 3 tests with managed Pip (F-B)                                                                                       | F-B decision; owner tablet playtest                                                              |
| QA-NPC-03 | Storykeeper's Castle browser QA with managed Quill                                                                                                                                      | DONE with limits                | `npc-3-castle.spec.ts` 7 passed                                                                                                                                                                    | Legacy-backed tale and quest log (B13.4, B13.6 to B13.9)                                         |
| QA-NPC-04 | Animation and GLB QA (Mixamo take names, maps, AnimationMixer)                                                                                                                          | DONE                            | asset, Admin and animator regression tests; `generic_clip_name` warning                                                                                                                            | Re-export the owner's Mixamo pirate (report section 4)                                           |
| QA-NPC-05 | Accessibility (axe, semantics, reduced motion, mute) and repeated-use performance                                                                                                       | DONE (automated)                | `npc-4-a11y.spec.ts` 5 passed; axe 0 violations in NPC UI                                                                                                                                          | VoiceOver/TalkBack, switch access, tablet profiling                                              |
| QA-NPC-06 | Polly and Bedrock                                                                                                                                                                       | Fake clients PASS; live BLOCKED | pytest npcs/speech/ai/assets 891 passed                                                                                                                                                            | Approved test environment and spending limit                                                     |
| QA-NPC-07 | Defects QA-D1 to QA-D4 (choice order, captions-only talk animation, return visit, replay after refused speech)                                                                          | FIXED                           | regression tests fail without each fix                                                                                                                                                             | None                                                                                             |
| QA-NPC-08 | Limitations 1 to 4 classified (none a release blocker)                                                                                                                                  | DONE                            | report section 7                                                                                                                                                                                   | Owner decisions: Pip's voice, one talk prompt (O1), merge order vs `dev20261103`                 |
| QA-NPC-09 | Merge gates on the QA branch                                                                                                                                                            | NOT READY                       | pytest 2503, Vitest 4242, tsc, Ruff, Prettier, oxlint, adr:check, build, migrations all PASS; full browser acceptance 56 passed, 6 failed (F-A, F-B)                                               | Owner decision on F-A (404 when no release) and F-B (modal ambient lines); rerun; merge approval |
| QA-NPC-10 | F-A and F-B fixes (owner decision 2026-11-07: no release is `200` with `release: 0`; unprompted lines are a non-modal bubble in a stage speech slot; idempotent `end`)                  | READY FOR OWNER REVIEW          | Branch `fix/npc-qa-fa-fb`. pytest 2505, Vitest 4255, tsc, Ruff, Prettier, oxlint, adr:check, build, makemigrations, admin preview all PASS; full browser acceptance 63 passed, 1 skipped, 0 failed | Owner review of the bubble UX in the browser; merge approval                                     |

# Firepeak Volcano (`docs/FIREPEAK_VOLCANO_ROADMAP.md`)

Feature roadmap with its own ids, like TR-n and SC-n. Owner-directed 2026-11-01 (FP-D1); ages
Pathfinders and Explorers (FP-D2). Built on ADR-047 (content authoring; accepted as ADR-043 before renumbering). Implementation and verification statuses
are kept separately in the roadmap's section 5 and `docs/IMPLEMENTATION_STATUS.md`.

- [x] **FP-1** Architecture audit and adventure specification (ADR-047, then numbered ADR-043, accepted by the owner)
- [ ] **FP-2** Firepeak Place and 3D Area configuration (depends: LAI-0810, LAI-0812). IMPLEMENTED; pytest and Vitest only
- [ ] **FP-3** Asset manifest and placeholder environment (depends: FP-2). IMPLEMENTED (`docs/regions/firepeak_assets.md`; 11 GLBs missing, stand-ins drawn); engine harness only, not seen in a browser
- [ ] **FP-4** Base Camp and Professor Ember (depends: FP-2). IMPLEMENTED; not browser-verified
- [ ] **FP-5** Telescope exploration activity (depends: FP-4). IMPLEMENTED; not browser-verified
- [ ] **FP-6** Lava crossing puzzle, hazard and respawn (depends: FP-5). IMPLEMENTED; not browser-verified
- [ ] **FP-7** Steam vent puzzle (depends: FP-6). IMPLEMENTED; not browser-verified
- [ ] **FP-8** Crystal chamber and collection (depends: FP-7). IMPLEMENTED; not browser-verified
- [ ] **FP-9** Adventure orchestration and persistence (depends: LAI-0813). IMPLEMENTED; pytest end to end, engine harness for resume
- [ ] **FP-10** Rewards and Discovery Journal (depends: FP-9). IMPLEMENTED; pytest and Vitest
- [ ] **FP-11** Django Admin authoring and publishing (depends: LAI-0801 stage 1). IMPLEMENTED; pytest
- [x] **FP-12** Unit and integration acceptance (depends: FP-2 to FP-11). Development checks pass (see IMPLEMENTATION_STATUS); merge-gate checks run 2026-11-09 on the integration branch (full pytest 2759 passed, Vitest 4399 passed, Playwright acceptance 43 passed and 2 skipped by design) and CI green at the PR #12 merge (2026-11-10)
- [ ] **FP-13** Browser playtesting and performance verification (depends: FP-12; needs a Cognito test sign-in, ADR-024 A6). manual owner playtest PASSED 2026-11-01 (whole adventure, local browser, real Cognito sign-in, reported by the owner); automated Playwright scenarios and Android performance still open. 2026-11-10: owner browser QA of Firepeak confirmed again on the integration branch before the PR #12 merge; the 11 automated Playwright scenarios (still `test.fixme`) and Android performance remain open

# Storykeeper Castle Reboot (branch `adventures/storybook`)

Feature roadmap with its own ids (SC-Rnn-nn), consolidating
`docs/STORYKEEPER_CASTLE_3D_ROADMAP.md` and `docs/regions/storykeeper_castle.md`. Detail:
`docs/regions/STORYKEEPER_CASTLE_REBOOT_ROADMAP.md`; baseline audit:
`docs/regions/storykeeper_castle_implementation_audit.md`. Development status is kept separate from
browser/device acceptance: **no browser tests are run on this branch (owner instruction)**, so
every visual task's browser acceptance stays open for the owner. SC-11 (Sprouts playtest,
real-tablet profiling) stays open and is carried as SC-R11. Commit references are recorded by the
following task's commit.

- [x] **SC-R01-01** Current implementation audit (depends: none). DONE: audit with working, partial,
      missing and browser-only inventory; findings AUD-1 (band-blind claim in `castle-tale`) and
      AUD-2 (card route ignores band routing). Tests: baseline 37 castle/asset Vitest files (504)
      and typecheck pass; docs only. Commits `229c359`, `d7389ab`. Browser/device: none needed
- [x] **SC-R01-02** Consolidated reboot roadmap (depends: SC-R01-01). DONE:
      `docs/regions/STORYKEEPER_CASTLE_REBOOT_ROADMAP.md`: Great Storybook premise, eight existing
      rooms kept with the upgrade roadmap's functions merged in (Observatory into the Setting Tower,
      Trophy Room into the Costume Room, Map Room into the corridor), Writing Room and Secret Chamber
      as the only new spaces, Quest / Adventure / 3D Area boundaries, derived pages and ranks, band
      table, SC-R02 to SC-R12 task breakdown, owner decisions. Docs only; adr:check passes. Commit
      `e698b4d`
- [x] **SC-R01-03** ADR-028 art direction recommendation and asset conventions (depends: SC-R01-02).
      DONE: "Recommended decision, 2026-11-02" added to ADR-028, **status left Proposed** (owner
      acceptance pending); `docs/regions/storykeeper_castle_art_direction.md` with style, sourcing and
      ledger rules, material and naming conventions, room palettes, provisional LOW/MEDIUM/HIGH
      budgets, import rules, fallbacks. Docs only; adr:check passes. Owner: accept ADR-028; fund
      commissioned Quill, Ember and Storybook art; decide KayKit wall height. Commit `aeaa3d2`
- [x] **SC-R01-04** Gameplay and compatibility contracts with contract tests (depends: SC-R01-02).
      DONE: `docs/regions/storykeeper_castle_contracts.md` (C-1 to C-11);
      `castleRebootContracts.test.ts` (13 tests: frozen interactions, band-aware claims, one mission
      per band, bindings against content, planned page sources, quest model). Fixes AUD-1:
      `castleTaleClaims.ts` makes `castle-tale` claim only for bands it hosts. The page-source
      contract corrected the roadmap (no Explorer mission writes `FIRST_STORY_TOLD`). Tests: 29 castle
      and extension Vitest files (406) pass; typecheck and build pass. Browser: the Explorer story
      hall and Sprout secret door now open the generic panel; confirm in a browser (owner). Commit
      `e193f79`
- [x] **SC-R01-05** Acceptance and test plan (depends: SC-R01-04). DONE:
      `docs/regions/storykeeper_castle_acceptance.md`: whole-castle criteria A-1 to A-21 and SC-R02
      criteria V-1 to V-12, each mapped to unit, browser, device or playtest; owner checklist for
      SC-R02; SC-11 kept open as SC-R11. Docs only. Commit `881bc57`
- [x] **SC-R02-01** Reusable visual system in the generic location runtime (depends: SC-R01-03).
      DONE (development): `runtime/visual/`: material presets with shared materials, deterministic
      tileable procedural textures (8 patterns), runtime-built surfaces with world-scaled UVs, motes,
      LOW/MEDIUM/HIGH quality tiers (texture size, light budget by `priority`, pixel-ratio cap, motes),
      reduced motion, fallbacks, disposal; new optional manifest fields `materials`, `surfaces`,
      `effects`, `LightSpec.priority`, validated. The view passes the tier and reduced-motion
      preference. Tests: 60 new (visual), 101 three/region-play files (1276) pass; typecheck, build,
      Prettier pass. Browser (owner): textures look right, no shimmer; LOW on a weak device
- [x] **SC-R01/02-AUDIT** Verification audit of SC-R01 and SC-R02 against code, tests and Git
      (depends: SC-R02-01). DONE: `docs/regions/storykeeper_castle_verification_audit.md`. Verified:
      SC-R01-01 to 05 delivered (ADR-028 still **Proposed**); SC-R02-01 delivered; **SC-R02-02 to 09
      not implemented** (no room re-dressed, the castle manifest declares no `materials`, `surfaces`
      or `effects`). No duplicate Phaser, sound, asset-manager or content-backend code. Maps the
      owner brief's SC-R02-02..10 onto this tracker's ids. Tests: 9 files, 118 pass (visual, region,
      contracts, manifest). The full `three/` suite did not complete on this machine (worker
      timeouts, 8 GB RAM; environmental). Browser: none run. Commits `42bac2b`, `2e52c87` (the second
      corrects the test-environment finding: `@colyseus/sdk` missing from the shared `node_modules`,
      so the parity suite is run with a scratch stub; it passes, 44 tests)
- [x] **SC-R02-02** Great Library visual overhaul (depends: SC-R02-01). DONE (development):
      `runtime/manifests/storykeeperCastleVisuals.ts`, a data layer over the SC-R02-01 visual
      system: three presets (`planks-library`, `ashlar-library`, `trim-dark-wood`), one `RoomLook`
      (textured floor, ceiling, ashlar walls, baseboard and cornice, candle-dust motes), and
      procedural `BOX` decor: the empty **Storybook dais** (`STORYBOOK_DAIS`, solid, for SC-R04),
      three ceiling beams, two table candles. The kit floor, walls and ceiling stay underneath as the
      fallback; surfaces stand 1 to 4 cm in front of them. New `testing/castleReachability.ts`
      walks the castle **with the manifest's own colliders** (the region flood fill cannot see
      manifest colliders): every room, zone and authored spot is still reachable. Tests: 38 new and
      related (visuals, runtime, manifest) pass; castle engine, bindings, HUD equivalence, contracts
      and region suites pass (93); parity suite passes with the scratch stub (44); `tsc --noEmit -p
tsconfig.app.json` has one error, the missing `@colyseus/sdk` module, none in castle files;
      Prettier passes. **Deferred, not done:** columns and chairs (the puzzle spots leave no safe
      floor), varied book art (needs kit or commissioned art, ADR-028 is Proposed), a dais glow
      light (SC-R02-06). Browser (owner): overall look, readability of the clues and rods against
      the new walls, dais position. Commit `4c792b4`
- [x] **SC-R02-03** Entry Hall visual overhaul (depends: SC-R02-01). DONE (development): each
      room's look now lives in its own module under `manifests/castleRooms/` (`greatLibrary.ts`
      moved there unchanged, plus `entryHall.ts` and a shared `castleVisualKit.ts`); the core
      aggregates them, so a room pass is one file and one line. Entry Hall: flagstone floor with a
      blue and gold **medallion inlay** (new `inlays` field, 5 mm above the floor, under the 2 cm
      carpet), warm ashlar, plaster ceiling, trim, four columns (solid, clear of the carpet line),
      four blue and gold banners, a framed **blank mural** (`ENTRY_MURAL`, filled by SC-R04),
      daylight motes. Tests: 44 (visuals, runtime, manifest) pass, including the walk through the
      castle with the columns as colliders; typecheck has only the missing `@colyseus/sdk` error;
      Prettier and oxlint clean. **Deferred:** a path-to-library floor inlay (wayfinding, SC-R03-06).
      Browser (owner): first impression, carpet against the medallion, banner colours. Commit `216ad7d`
- [x] **SC-R02-04a** Story Hall visual overhaul (depends: SC-R02-01). DONE (development):
      `castleRooms/storyHall.ts`: honey planks, warm plaster over an ashlar wainscot (the first
      room to use `wainscot`), crimson rug inlay before the hearth, a stone hearth surround with fire
      and flame (solid), three crimson and gold banners on the north wall, ember motes. The jambs stop
      at y 2.0 so the **mantel carving at y 2.2 stays visible** (tested); the carpet line to Quill
      stays clear (tested hub-wide). Tests: 46 (visuals, runtime, manifest) pass; typecheck has only
      the missing `@colyseus/sdk` error; Prettier and oxlint clean. Browser (owner): warmth,
      the hearth read, mantel legibility. Commit `98164d5`
- [x] **SC-R02-04b** Character Gallery visual overhaul (depends: SC-R02-01). DONE (development):
      `castleRooms/characterGallery.ts`: honey planks, deep green plaster, a crimson runner inlay
      that stops short of the portrait zones, a brass plaque under each portrait (below the frames,
      tested against `GALLERY_PORTRAIT_SPOTS`; the test caught a first draft that overlapped the
      frame bottoms), gold dust motes. Adds nothing solid, so the portrait and arrival zones stay
      open (tested). Tests: 48 (visuals, runtime, manifest) pass; typecheck has only the missing
      `@colyseus/sdk` error; Prettier and oxlint clean. **Deferred:** plinths and rope barriers (they
      would stand in the portrait zones). Browser (owner): green against the portraits, plaque legibility. Commit `ccf39cb`
- [x] **SC-R02-04c** Costume Room visual overhaul, including the unplaced costume racks (depends:
      SC-R02-01). DONE (development): `castleRooms/costumeRoom.ts`: plum carpet and plaster, **the
      three `COSTUME_RACK_SPOTS` racks the region authored in Phase 14 and never placed are now
      stood up**, each solid on its authored spot with posts, brass bar and coloured garments (tested
      against the region's spots, with a 0.5 m walkway between neighbours), and a brass-framed mirror
      flat on the west wall. Tests: 51 (visuals, runtime, manifest) pass, including the walk
      through the castle with the racks solid; typecheck has only the missing `@colyseus/sdk` error;
      Prettier and oxlint clean. Racks remain decorative, with no interaction. **Deferred:** the Trophy
      Room pedestals (SC-R03-03 and SC-R07). Browser (owner): the plum, the rack silhouettes. Commit `d336b12`
- [x] **SC-R02-04d** Setting Tower visual overhaul (depends: SC-R02-01). DONE (development):
      `castleRooms/settingTower.ts`: cool grey flagstone and ashlar (two new presets, taking the
      castle to the 16-preset budget), a blue and gold compass medallion at the room centre (reusing
      the Entry Hall's tile preset), a brass **orrery** in the north-east corner (the Observatory's
      first instrument, the roadmap having merged the two; the telescope and observing arrive in
      SC-R03-04), cool star-dust motes. The orrery overlaps none of the arrival or window zones, and
      nothing stands near a window (both tested). Tests: 57 (visuals, runtime, manifest) pass;
      typecheck has only the missing `@colyseus/sdk` error; Prettier and oxlint clean. Browser
      (owner): the cool mood against the window views, orrery read. Commit `86b5b7a`
- [x] **SC-R02-04e** Illustration Studio visual overhaul (depends: SC-R02-01). DONE (development):
      `castleRooms/illustrationStudio.ts`: honey planks, cream plaster (both reused presets), a solid
      paint table in the south-east corner with four paint pots, three framed drawings flat on the
      east wall above it. The table keeps more than a metre from the easel and out of the easel zone
      (tested). Tests: 59 (visuals, runtime, manifest) pass; typecheck has only the missing
      `@colyseus/sdk` error; Prettier and oxlint clean. All eight rooms now have a look (SC-R02-02,
      03, 04a-f). Browser (owner): brightness, the easel against the cream walls. Commit `9de8c0c`
- [x] **SC-R02-04f** East Corridor visual overhaul (depends: SC-R02-01). DONE (development):
      `castleRooms/eastCorridor.ts`: flagstone, dim grey ashlar, a 19 m crimson runner inlay, eight
      brass sconces (four a side, each tested clear of every archway), a framed island map on the
      west wall (`CORRIDOR_MAP`, which SC-R03-06 and SC-R04 will mark; flat, clear of the hub
      archway and the sconces). No collider added, so the spine to the deep rooms is unchanged
      (tested). Tests: 54 (visuals, runtime, manifest) pass; typecheck has only the missing
      `@colyseus/sdk` error; Prettier and oxlint clean. The map shows no page marks yet (SC-R04).
      Browser (owner): the dim mood, sconce read, map legibility. Commit `78d9e76`
- [~] **SC-R02-05** Magical interaction feedback and reduced motion (depends: SC-R02-01).
  **PARTIAL (development).** Done: the audit found that the castle's swaying secret tapestry
  ignored `prefers-reduced-motion` (only the motes honoured it). `WorldExtensionContext` now
  exposes `reducedMotion` (generic, no region branching) and `castle-tale` holds the tapestry at a
  fixed 0.02 rad lean instead of swaying, so the nook's only visual hint survives without
  movement. Tests: sways by default and stays within 0.036 rad; holds exactly one lean under
  reduced motion; a walk ends in the same place either way (3 new; with the castle engine,
  engine-runtime and contract suites, 61 pass; parity with the stub, 44 pass); typecheck has only
  the missing `@colyseus/sdk` error. **Not done:** new state-flip glow or light pulses. The
  existing `-lit` portrait and window variants and the plate and rod seating are the castle's
  state feedback and are unchanged; extra pulses were not added. Quill's authored idle and
  gesture clips are character animation and are not suppressed. Browser (owner): reduced-motion
  feel; whether more glow is wanted. Commit `249e98a`
- [x] **SC-R02-06** Lighting moods and quality-tier light budgets (depends: SC-R02-01). DONE
      (development): each room look carries a `mood` (lamp colour from the art direction palette, and
      a `priority`); the manifest's room lamps wear them, so the previously all-white lamps are warm
      or cool. A new `RoomVisuals.lights` hook adds the **Storybook dais glow** (violet-gold, priority
      6). The hearth (10) and doorway (7) are prioritised, so LOW keeps the hearth, hub, library,
      doorway, dais and corridor (tested). 11 lights, under the MEDIUM budget of 14 (tested). The
      library stays the dimmest room (tested). Intensities are unchanged. Tests: 63 new and related
      plus 71 engine and visual-system pass; typecheck has only the missing `@colyseus/sdk` error;
      Prettier and oxlint clean. Browser (owner): exposure consistency room to room, the dais glow
      against the dark library. Commit `6e80d0a`
- [x] **SC-R02-07** Asset manifest doc (depends: SC-R02-02 to 04). DONE:
      `docs/regions/storykeeper_castle_asset_manifest.md`, with counts generated from the real
      manifest (141 scenery of 160, 16 presets of 16, 38 surfaces, 102 BOX decor, 11 lights): every
      logical id with its source and fallback (two imported KayKit pieces, the rest generated), the
      twelve extension state-variant ids, the procedural art by room, and a missing-art table
      (Quill, Ember and Storybook models, library columns, chairs and book art, gallery plinths, wall
      height) with what blocks each. Flags the **SC-R03 budget headroom problem** (19 scenery and no
      presets to spare). No asset manager, registry or loader added; every id resolves through the
      existing registry and the Asset Library (ADR-030). Docs only; Prettier clean. Commit `21cf1aa`
- [x] **SC-R02-08** Static performance budgets as tests (depends: SC-R02-02 to 06). DONE
      (development): `storykeeperCastleBudgets.test.ts`, 10 tests counted from the manifest, **all
      provisional until SC-R11-01 measures a tablet**: presets 16 of 16, scenery 141 of 160, estimated
      draw calls **219** of 300 (one per surface, emitter, cluster, placed model, prop and NPC, plus
      the extension's 12 variants; an estimate, not a measurement), lights 11 of 14 at MEDIUM, motes
      140 at MEDIUM, procedural texture memory under 8 MB at HIGH, runtime-built triangles **1,558** of
      6,000 (surfaces 334, BOX decor 1,224), manifest 91 KB of 250 KB, unique texture seeds. A failing
      budget means decide, not edit the number. Tests: 10 pass; typecheck has only the missing
      `@colyseus/sdk` error; Prettier and oxlint clean. Real frame rate stays with SC-R11 (owner, real
      tablet). Commit `f5615c7`
- [x] **SC-R02-09** Final development verification (depends: all SC-R02). DONE (development; SC-R02-05
      stays partial). Gate run: 32 files, **467 tests pass** (every region manifest, the castle parity
      suite **with the scratch `@colyseus/sdk` stub**, the visual system, contracts, bindings, HUD
      equivalence, region geometry, castle kit); `tsc --noEmit -p tsconfig.app.json` has one error,
      the missing `@colyseus/sdk` module, none in castle files; **production `vite build` succeeds**
      (also with the stub; output to a scratch folder); Prettier and oxlint clean on changed files.
      `docs/regions/storykeeper_castle_verification_audit.md` section 8 records each room's
      before and after, the repair commits, and the owner checklist. Nothing is marked visually
      accepted. Still owed by the owner: a browser look at all eight rooms, LOW tier, reduced motion,
      ADR-028 acceptance. Commit `5a92d9b`
- **SC-R03 World expansion** (owner brief of 2026-11-03; its numbering supersedes the roadmap's
  SC-R03-01 to 03, which are folded in: the Writing Room shell and wayfinding are SC-R03-06 and a
  later shell task). Decisions recorded in the roadmap section 6: the **Observatory is the Setting
  Tower** (the roadmap merges them; the brief allows that), the **Trophy Room is a new room**
  (the brief overrides the roadmap's merge into the Costume Room), the **Secret Chamber is a new
  space** (the brief is the approval the roadmap asked for).
- [x] **SC-R03-01** Canonical world layout (depends: SC-R02-09). DONE (development):
      `three/castleLayout.ts`, one typed layer **derived** from `ROOMS`, `ARCHWAYS` and `ZONES` (no
      second router): the eight stable room ids as a save-compatibility contract (tested), a
      narrative role, destination sentence and safe spot per room, one door per archway with a
      landing point a metre inside each side and a yaw facing into the room, door labels read from
      either side, optional door locks in the same `WorldRequirement` vocabulary (**none locked
      today**; the castle is open by design), the two exits (harbor, Writing Room) mirrored from the
      authored interactions and kept in step by a test, discovery state, `routeBetween` and
      `nextDoorToward` around locks, and `safePlacementFor` that never returns a wall. Tests: 21 pure
      layout tests and 3 manifest-collider tests (every safe spot, landing point and doorway is
      reachable with the solid decor in place) pass; typecheck has only the missing `@colyseus/sdk`
      error; Prettier and oxlint clean. **Not yet wired into any view:** the hub cues, guidance and
      the map (SC-R03-02, SC-R03-06) read it. Browser: none needed. Commit `bc28e4f`
- [x] **ADR-028 accepted** (owner, 2026-11-03). Status changed to Accepted in `docs/DECISIONS.md`
      after checking the wording against the owner's adopted direction; `npm run adr:check` passes
      (46 decisions). Living docs updated (art direction, roadmap, asset manifest). Earlier tracker
      and audit entries keep their original wording as history. Production art remains unfunded.
- [x] **ENV-1** Repaired `@colyseus/sdk` (owner-approved): the pinned 0.18.4 installed into this
      checkout's own ignored `node_modules/@colyseus/` (its private deps nested in
      `@colyseus/node_modules/` so nothing else is shadowed); the shared
      `/home/pdimitriu/Coding/node_modules` was not touched. With it, the castle parity suite passes
      **without the stub** (44 tests) and `tsc --noEmit -p tsconfig.app.json` is **clean (exit 0)**.
      A **real production build** (no stub) then passed: `tsc -b` exit 0 and `vite build` exit 0
      (output to a scratch folder). Commit `e772dae`
- [x] **SC-R03-02** Grand Hall navigation hub (depends: SC-R03-01). DONE (development):
      **Generic engine API** (reusable by any Three.js region, tested on Welcome Harbor, not the
      castle): `FirstPersonController.canStandAt` and `teleportTo` (zeroes velocity, levels the
      gaze, refuses solid ground), `LocationEngine.placeChild` and `childPlacement` (also on the
      extension context), which refuse a non-finite spot, a spot outside the region bounds and a
      spot inside any collider as it is now. **Castle rules** in `castleLayout.planTravel`: unknown
      room, already there, and a locked door all refused with child-safe words (the locked refusal
      names the shut door and carries its own hint); never a way around a lock. **Scene API**
      `currentRoomId` and `goToRoom`. **`CastleGuide`**: the accessible equivalent of walking, real
      buttons at least 44 px, a polite live region for arrivals and refusals, the walking route in
      words door by door, a disabled locked entry with its hint, and a back-to-the-story-hall button
      always offered away from the hub; Escape closes it. **Door cues**: a colour-coded lintel
      plate above each of the four hub archways, derived from the canonical doors so they cannot
      drift (distinct colours, above the 2.6 m archway, clear of the banners). Tests: 11 new
      engine and controller, 6 planner, 13 guide, 6 cue and 3 view-integration; the whole runtime,
      extension and castle group is **62 files, 806 tests** passing with the real SDK; typecheck
      clean (exit 0); oxlint clean on the new files; Prettier clean. The parity suite's fake scene
      needed the two new methods, which is what the 43 failures on the first run were. **Not done:**
      aiming at a doorway in 3D to use it (the guide is the interactive equivalent), spoken or
      3D-text door labels (a box cannot carry text), and persisted discovery (SC-R03-06).
      Browser (owner): guide placement over the HUD on a tablet, tap sizes, cue colours. Commit `8128896`
- [x] **SC-R03-03** Trophy Room (depends: SC-R03-01, SC-R03-02). DONE (development): a **new room**
      (the brief overrides the roadmap's merge into the Costume Room), 4 m by 4 m, east of the Costume
      Room and joined by a new archway `arch-trophy` (the ninth room id, **appended** so the first
      eight keep their order; the layout, guide and routing pick it up with no second router).
      Six solid pedestals with a walk-up zone in front of each (the castle's no-aiming rule). **No
      second reward store**: `castleTrophies.ts` is a pure display rule over the existing inventory
      (`ownedItemIds`) and the existing item catalog. Two pedestals are reserved for the existing
      castle items (`storykeepers-quill`, `blank-page-storybook`, both proven to be granted by a
      reward rule), **four are open** and read as an honest empty state ("An empty pedestal. A treasure
      you earn will be kept here one day."), ready for SC-R07 to bind items. Walk-up lines are
      `SHOW_MESSAGE` only (tested: nothing grants, records or moves). 3D: item-gated treasure and
      empty plate per pedestal using the castle's own `ITEM_OWNED` and `ITEM_ABSENT` requirements.
      Accessible list: **Your treasures** in the guide, from the same `trophyDisplay`, live as the
      inventory changes. **Per-room scenery budgets** replace the single castle-wide 160 (the original
      eight rooms keep 160, not raised; Trophy 20, using 15; Secret Chamber 24 reserved); presets
      still 16 of 16, so the room reuses presets. The frozen-interactions contract now says the
      inherited 12 come first and unchanged, and only the declared trophy lines follow. Tests: 13
      trophy-contract, 4 runtime (item gating), 5 guide, plus the updated layout, budgets and contract
      suites; the whole runtime, extension and castle group is **63 files, 823 tests** passing
      with the real SDK; parity 47; typecheck clean (it caught a real bug: an unloaded inventory
      would have thrown); Prettier and oxlint clean. **Not done:** persistent artifacts (SC-R07);
      a treasure earned in this visit appears on the pedestal on the next entry to the room
      (requirements are read when the scene is built), while the guide list updates live.
      Browser (owner): the room's look, pedestal height, the walk-up message. Commit `5235f80`
- [x] **SC-R03-04** Observatory function in the Setting Tower (depends: SC-R03-01, SC-R02-04d). DONE
      (development): the Observatory is the **Setting Tower's second job**, not a duplicate room
      (the roadmap merges them and the owner confirmed it): `setting-tower` keeps its stable id,
      primary role (`choose-setting`), three story windows, window zones and arrival zone, all
      asserted unchanged; `CastleRoomNode.functions` now records `['choose-setting',
'observatory']`, and there is no `observatory` room id. Added: a **big telescope** (solid stand,
      tube above head height, never solid), a **star chart** on the west wall with five gold stars,
      and two walk-up observing points (`castle-observatory-telescope`, `castle-observatory-chart`).
      **Flavour only**: both are `SHOW_MESSAGE`, so looking can never grade, grant, record, start or
      move anything and the outcome is always the same (deterministic). The chart message invites a
      child to count but names no number, so no one can be told they counted wrong, and the chart
      draws exactly as many stars as the constant says. No new graded educational content was
      authored (still a separate owner decision). The test caught a first draft whose telescope
      zone was centred inside the telescope's own stand; fixed. The sky is star-dust motes and the
      three windows: a starry ceiling would need a seventeenth preset (16 of 16). Tests: 8 new
      observatory plus the updated layout and contract suites; the whole runtime, extension and
      castle group is **64 files, 837 tests** passing; typecheck clean; Prettier and oxlint clean.
      Browser (owner): the telescope read, chart legibility, the cool mood. Commit `72c49b0`
- [x] **SC-R03-05** Secret Chamber behind the tapestry nook (depends: SC-R03-01, -02, -04). DONE
      (development). **The castle's one secret room, and it stays secret**: the tenth room id
      (`secret-chamber`, appended), 7 m by 6 m, west of the Story Hall's south-west corner, reached only
      through the 1.5 m passage `arch-secret` that the swaying tapestry hangs over. **Hidden until the
      nook is found** (`DISCOVERY_PRESENT castle-tapestry-stair`): the guide does not list it (not
      even greyed out), `planTravel` refuses it as "not on the map" in the very words used for a room
      that does not exist (never "locked", which would say there is something to find), no list
      names it, and none of its content is available or listed. **Physically sealed**: a solid
      collider fills the passage and three gated wall-fill surfaces cover the gap on the hall's face
      (the derived walls leave a literal hole there, which behind a tapestry would be a signpost),
      the secret archway is built only once found and is narrowed to 1.5 m, and a bright cue plate
      is deliberately **not** hung over it. **Opens live**: when the nook is found mid-visit the
      castle-tale scene removes the seal and hides the fill (same pattern as the library door),
      idempotent; a child who found it on an earlier visit never sees it sealed. New generic
      requirement `DISCOVERY_ABSENT` (the mirror of `DISCOVERY_PRESENT`, 2 switch cases, tested as
      its exact complement). Chamber: three glowing crystals, a sealed round door that is a
      **promise, not a puzzle** (the pattern lock and secret door stay in the Library and are not
      duplicated), a gold arrow on the floor and a warm lantern (priority high enough to survive
      LOW) pointing the way out, and the guide's always-offered back-to-hub. Four **flavour-only**
      walk-up lines (nothing grades, grants, records or opens). Tests: 7 hidden-room layout, 7
      chamber interactions, 6 seal and passage, 6 runtime (a child is **physically stopped at the
      wall until found**, passes after, and the live opening works), 3 requirement, 5 guide and
      parity, plus the updated reachability helper (it now evaluates gated colliders with a world
      state); the whole runtime, extension and castle group is **66 files, 905 tests** passing;
      parity 49; typecheck clean; Prettier and oxlint clean. **Limits, all now at the line:** the
      original rooms 160 of 160 scenery, presets 16 of 16, lights **14 of 14** at MEDIUM, estimated
      draw calls about 277 of 300. **Not done:** chamber content and puzzles (SC-R08), a starry
      ceiling (needs a 17th preset). Browser (owner): that the hall wall looks seamless where the
      gap is filled, the tapestry hides the passage, the chamber mood and lantern, the opening
      feel. Commit `489497a`
- [x] **SC-R03-06** Castle map and room discovery, **persisted in Django** (depends: SC-R03-01, -02,
      -05). DONE (development). Per the owner's decision, discovery persists in Django/Postgres, scoped
      to the child, and React only displays and caches (**ADR-051**). **Django**: a discovery is an
      ordinary `WorldChange` (`ROOM_DISCOVERED`, key `castle-room:<id>`) written by the existing
      idempotent `record_world_change`, so **no new model, no migration**; one child-scoped,
      bearer-only endpoint `GET` and `POST children/{id}/castle/rooms/` with a closed body, the room ids
      in `castle_rooms.json` (shared with the client's `CASTLE_ROOM_IDS`, a Vitest test fails if they
      drift), `201` first time and `200` after. **A secret stays secret**: `secret-chamber` is recorded
      only once the nook discovery is on the child's `WorldState`, and before that it gets the
      byte-identical `404 not_found` an unknown room gets, and is never listed. **React**: a typed
      client (`api/play/castleRoomsApi.ts`, `disabled` without the Django API), a
      `useCastleDiscovery` hook (reads the saved list once, marks each room for the visit, records
      each new room once and only after the list is known; **any refusal, no API or a network failure
      means "not saved", never an error a child sees**), and the map: `CastleMap` built from the
      canonical layout (`castleMapGeometry.ts`, north up), a real button per visible room, the current
      room marked with `aria-current` and a thick filled tile, unexplored rooms dashed with a question
      mark, locked or unreachable rooms disabled with the reason in their name, the secret chamber
      simply absent until found, and a legend in words; the guide's list also says "Not explored
      yet." and keeps the always-offered way back to the hub. Tests, **Django** (PostgreSQL, isolated
      container): 16 new endpoint tests covering the whole child-scoped checklist (own children,
      foreign and unknown identical 404, 401 and 403, no INSERT on a foreign write, ids in body and
      query ignored, sibling isolation, Admins gain nothing, no nickname or foreign id in errors) plus
      idempotency, order, closed bodies, the secret rules and the id file; with the structural
      tenant-isolation guards, native API and regions suites **126 passed**; Ruff check and format
      clean; `manage.py check` and `makemigrations --check` clean. **Frontend**: 8 client, 9 hook, 4
      contract, 5 geometry, 10 map and 5 guide tests; the whole runtime, extension, API and castle
      group is **77 files, 1069 tests**; typecheck clean; Prettier and oxlint clean (no new
      warnings). **Honest limits**: the nook discovery is written through the legacy client today, so
      until that write path moves to Django a Django-mode server will not see it and will not persist
      a secret-room discovery (the room still works and nothing leaks); the east corridor's tile is
      small on a phone (the list is the full-size equivalent). Browser (owner): the map's look and
      tap sizes on a tablet, tile placement, the dashed and dotted states. Commit `82b63e7`
- [x] **SC-R03-07** World navigation regression (depends: SC-R03-01 to 06). DONE (development;
      **SC-R03 is complete**). `castleNavigationRegression.test.ts`, 27 tests that prove the pieces hold
      **together**, in both worlds a child can be in (before and after finding the nook), in the real
      runtime, with no browser: the **room graph** is exactly the nine open edges (eight without the
      secret passage) with the story hall as the hub and the trophy room and secret chamber as dead
      ends; **walking** on the real colliders reaches every visible room from the spawn, and from every
      room to every other, enters every trigger zone and every authored castle interaction's zone,
      and keeps the secret chamber cut off until found; the **accessible tour** takes a child to every
      room and back, 90 trips in each world, without a single step, refuses the secret before it is
      found without moving the child, and lands the child on standable ground at every door from
      either side; **spawning and saves**: the five saved checkpoint ids older saves hold are
      unchanged, a child with no save starts in the entry hall, each checkpoint spawns where it says,
      a save from a newer version or another region falls back to the entrance, and no fallback is ever
      a wall; **the persisted names** (discovery id, the first eight room ids) are pinned; and
      **navigation never goes around a rule** (the planner and the runtime refuse and allow the same
      things). The guide's **age-band parity** is proved for Sprouts, Pathfinders and Explorers: the
      same rooms and the same request for every band (age gates stories, never corridors). Gates at
      the phase boundary: castle, runtime, extension and API Vitest group **80 files, 1130 tests**;
      `tsc --noEmit -p tsconfig.app.json` clean; **real `tsc -b` and `vite build` both exit 0 with no
      stub**; `content:check` and `golden:check` up to date; `adr:check` passes (47 decisions);
      Prettier and oxlint clean on new files; **Django 640 passed** (game_sessions, regions,
      progression, users) on an isolated PostgreSQL container (port 5455), Ruff and
      `makemigrations --check` clean. Browser (owner): the whole castle tour on a tablet, the guide
      over the HUD, the map, the secret passage opening
- **SC-R04 The Great Storybook** (owner brief 2026-11-03: SC-R04-00 to 07, development only, no
  SC-R05 until SC-R04 is complete)
- [x] **SC-R04-00** Django discovery persistence (depends: SC-R03-06). DONE (development). The
      defect: the tapestry nook discovery was written only through the legacy client, and Django
      had a `WorldState.discovered_objects` column that nothing wrote, so in Django mode the server
      could prove no discovery (the Secret Chamber's access and the quest engine, which "evaluates
      discoveries as not yet complete", both depended on it). **Fix, no new model and no
      migration**: `progression/discoveries.py` records a discovery on the existing
      `WorldState.discovered_objects`, validated against the digest-verified export's `discoveries`
      collection, writing its world change through `record_world_change` and firing its reward rules
      through `grant_reward_rule` (one fire per rule), all under a row lock; one child-scoped endpoint
      `GET` and `POST children/{id}/discoveries/` (`FOUND_NOW` 201, `ALREADY_FOUND` and `LOCKED` 200,
      unknown id 404, closed body). **Client**: in Django mode the server is asked first and is the
      authority (a `LOCKED` answer keeps a secret shut and writes nothing to the legacy store), its list is
      merged into `getWorldState`, and a secret found before Django mode is told to the server;
      with no Django API, or a failing server, the legacy path is untouched. The Secret Chamber now
      rests on a real server record (tested end to end through the two endpoints; the secret still
      gets the identical 404 an unknown room gets). Tests: **Django 17** (the full child-scoped
      checklist, idempotency, the world change and the book granted once, locked by item and by world
      change against real content, ordering, and **four parallel finds** giving one `FOUND_NOW`),
      **frontend 8 client and 12 behaviour**; discovery, API, island-map manifest, quests and rewards
      suites pass (222 and 512); typecheck clean; Ruff, Prettier and oxlint clean. ADR-051's
      consequence note is resolved. Browser: none needed. Commit `5ccaf44`
- [x] **SC-R04-01** Great Storybook quest definition (depends: SC-R04-00). DONE (development).
      **Premise**: the Great Storybook was damaged and its pages scattered through the castle; Keeper
      Quill asks the child to bring them back. **Pages are derived, never stored** (SC-R01 contract
      C-5): `features/great-storybook/pages.ts` is the one registry, five pages each naming a record the
      castle's existing server-validated content already writes (a world change a finished adventure or
      story records, or the nook discovery), with pure `storybookProgress` over it. **Three quests,
      one per age band, each on its own page set** (`restore-the-great-storybook-sprouts`,
      `-pathfinders`, `-explorers`, ids in `GREAT_STORYBOOK_QUEST_IDS`), added to the existing
      `islandQuests.ts` so every existing validator applies: stage 1 meets Quill (`TALK_TO`), stage 2
      brings back the pages (`BUILD` per required page; Sprouts and Pathfinders: the first story;
      Explorers: three clues, the pattern lock, what was waiting). **The hidden nook page is an
      optional bonus in every band**: requiring it would force a child to find the castle's one
      unmarked secret to finish, and its journal line is deliberately vague (a test forbids naming
      where). Completion records `GREAT_STORYBOOK_RESTORED`, sets Quill's `restoredTheStorybook`
      memory flag and fires the `great-storybook-seal` reward (a Trophy Room keepsake) through one
      `QUEST_COMPLETED` rule per quest, all through existing services. **Quill** offers the quests
      and speaks the premise (`quill-the-damaged-book`) and the ending (`quill-storybook-restored`); his
      existing nodes and choices are unchanged. **Pipeline**: `content:export` regenerates `quests.json`,
      `npcs.json`, `rewards.json` and the manifest; the director golden vector regenerated;
      `content:check` and `golden:check` pass; Django imports the new quests (catalog 94 tests).
      **Server engine**: the Python quest engine now evaluates `DISCOVER` (the server records
      discoveries since SC-R04-00). The existing island-quest validator was extended to accept a story's
      completion world change as a `BUILD` source. Tests: **frontend 22 new** (registry, real-content
      truth, an exhaustive truth table proving the quest completes **exactly when the book is whole**
      across every combination of records, for each band, with and without meeting Quill) and the
      quests, npc and rewards suites **240 pass**; **Django 14 new** (the quests import per band,
      eligibility, a Pathfinder, Sprout and Explorer lifecycle, replay grants nothing, the bonus page
      never blocks and never counts alone, a page cannot be satisfied by another record, sibling
      scoping, plus **four parallel refreshes** completing once) and engine unit tests; quests and
      catalog **94 pass**; typecheck clean; Ruff, Prettier and oxlint clean. **Limit, recorded**: the
      Python engine does not apply a quest's `setsNpcMemoryFlags` on completion (a pre-existing port gap
      that affects other quests too), so Quill's ending line follows the client engine for now.
      Browser: none needed. Commit `512b1bc`
- [x] **SC-R04-02** Missing-page discovery and recovery (depends: SC-R04-01). DONE (development).
      **Recovery has no frontend write path to guard**: a page is derived from a record the existing
      server-validated content writes, so it is back exactly when that record exists, cannot be
      recovered twice (the records are idempotent), and cannot be satisfied by a different challenge
      (each page names one record; tested). **Server**: `GET children/{id}/castle/storybook/`
      (`regions/great_storybook.py` over `great_storybook_pages.json`, which mirrors the client
      registry and quest ids, a Vitest test fails on drift): read-only (asserted: no INSERT, UPDATE or
      DELETE), the child's own band from their profile, required pages always, the hidden bonus page
      **listed only once it is found** and no word in the response names the secret before then, plus
      the band quest's status. **Client**: typed `storybookApi`, pure `visibleEntries`,
      `withRestored` (union with the server's pages) and `newlyRestored`, and `useGreatStorybook`: the
      book from the records plus the server's, and `onPageRestored` and `onBookRestored` that fire
      only for a page that came back **during the visit**, never on first load and never because the
      server answered late (so a child who finished the Tale last month is not told it just
      happened). **Child-facing**: a `StorybookSection` in the castle guide (accessible equivalent): how
      many missing pages are back in words and a `<progress>`, each page's title with where to look or
      what it says now it is back, a way to go to the right room, "you are in the right place" when
      there; a page already back shows no button and nothing to grant; a toast "A page flew back into
      the book" and "The Great Storybook is whole again!" at the moment. Tests: **Django 18** (the full
      child-scoped checklist, read-only, derived from real records, a different record never restores
      a page, each band sees only its own, an Explorer needs all three, the hidden page's secrecy and
      sibling isolation, the quest status); **frontend** 5 client, 15 registry and contract, 10 hook,
      9 section and 5 castle-view tests; the wider group is **90 files, 1195 tests**; typecheck
      clean; Ruff, Prettier and oxlint clean. **Not here**: the 3D book (SC-R04-03), and Django
      cannot yet prove pages whose records are written by adventures that complete on the legacy
      engine (SC-R04-04 records the boundary). Browser: none needed
- [x] **SC-R04-03** 3D Great Storybook and restoration (depends: SC-R04-02). DONE (development).
      **No new budget used**: the original-room scenery pool stays exactly 160 of 160 because the
      Library's dais, beams and candles were merged to make room for the book (cover, pages block and
      four page slots, all existing `BOX` decor); no new preset, light or surface. The hearth flame in
      the Story Hall was merged into the fire. **Scene**: `showStorybook(state)` on the castle-tale
      scene API, drawn from the pure `toSceneState(progress)` (the same derived progress as the card, so
      card and 3D cannot disagree): closed torn book at mount, pages block once any page is back, one
      slot per required page (Sprout and Pathfinder 1, Explorer 3), the bonus slot only once found,
      cover and the Entry Hall mural turn gold when whole, a page that comes back mid-visit pulses its
      slot (never for a book already restored on arrival, never under reduced motion). Idempotent,
      decides nothing. Tests: 7 engine, 5 state and capacity; the `three/` and book groups are
      **108 files, 1398 tests**; typecheck, Prettier and oxlint (no errors) clean, production vite build
      passes. Browser: none run
- [x] **SC-R04-04** Integrate the existing castle adventures (depends: SC-R04-03). DONE (development).
      **Mapping, as authored (read from the content, not assumed)**: `page-first-story` (Sprout,
      Pathfinder) is written by `the-storykeepers-tale` step `story-written` and `quills-picture-story`
      step `picture-story-made` (`FIRST_STORY_TOLD`); `page-three-clues` (Explorer) by
      `secret-door-chapter-1-three-clues` step `clues-collected`; `page-pattern-lock` by
      `secret-door-chapter-2-pattern-lock` step `door-opened` (`CASTLE_SECRET_DOOR_OPENED`);
      `page-what-was-waiting` by the story `the-castles-secret-door` completion
      (`THE_CASTLES_SECRET_DOOR_COMPLETE`); the bonus `page-tapestry` by discovery
      `castle-tapestry-stair`. **No second mapping table**: `great-storybook/adventureMapping.ts` joins
      each page's named record to the authored adventures and stories (`producersOf`), used by tests;
      a new castle adventure that writes a page's record is picked up with no edit, and a page whose
      record nothing writes for its band fails a test. **Qualification**: a page is back only when its
      record exists, and a test proves each record is written only after a step the child must answer
      (`reachableWithoutAnswering`), so opening, viewing or failing an adventure awards nothing.
      **Historical**: pages are derived, so a child who finished before the Storybook existed has the
      page with no replay and no migration; Django tests prove an old record (kept row, original
      timestamp) completes the quest once with one seal, repeated reconciliation changes and grants
      nothing, partial history restores only what it proves, retired or unrelated keys are ignored, and
      a sibling's history never counts. **Card and 3D**: both read the one derived progress; a test
      checks every band against every combination of records. **Retries and failures**: unchanged
      from SC-R04-02 (a failing server read leaves the records' answer, a page is shown only when a
      record confirms it; records and rewards are idempotent and row-locked). Tests: 14 mapping and
      history, 1 parity (frontend); 8 Django. **Boundary, unchanged**: Django proves pages only from
      records it holds, so legacy-run adventure completions reach the quest when they are synced
      (SC-R04-06 / the legacy to Django sync). Owner acceptance: play the Tale and each secret-door
      chapter and watch the page return in both card and 3D. Browser: none run
- [x] **SC-R04-05** The Painted Words (depends: SC-R04-04). DONE (development), not owner accepted.
      Branch `feature/storykeeper-castle-completion`, commits `091d763c` and `6ad0225f`. A Pathfinder
      phonemic-awareness mission in the Illustration Studio (rhyme gallery, beginning-sound hunt, syllable
      workshop, restoration) writing `STUDIO_PAGE_MENDED` and restoring `page-painted-words`, required for
      Pathfinders only. Approved word bank with rime, onset and syllable facts proven by tests
      (`paintedWordsBank.ts`); two approved word sets so a replay shows fresh words (`the-painted-words`,
      `the-painted-words-again`, same page and record, idempotent); existing step types only, no timers,
      no free text, wrong answers loop. Lives at `storykeeper-castle` (the content export and the manifest
      validator require a real location); the one-adventure-per-band invariants skip
      `PREFERRED_ONLY_ADVENTURES`. Studio wall zone `castle-painted-wall` plus first-play and replay
      interactions. **Phaser note**: a 2D zone mirror was added only because `storykeeperCastleZones.test.ts`
      requires one per APPROACH interaction (a shim, no new 2D feature; removal waits on ADR-020 and
      LAI-2303). Tests: **Django 40 passed** (4 Storybook files, run on commit `32afe8b6`); **Vitest 35
      files, 438 passed** (adventures, great-storybook, catalog, worlds) and the previously failing
      island-map files pass on re-run; `content:check` and `golden:check` clean. Not run: browser,
      Playwright, end-to-end. Owner acceptance: play the mission on the Studio wall in both word sets.
- [x] **SC-R04-06** Storybook progression (depends: SC-R04-05). DONE (development), not owner accepted.
      Commit `32afe8b6`. `great-storybook/pageStates.ts`: derived page state (undiscovered, discovered, in
      progress, restored), the adventure each page links to (with Painted Words replay selection), and
      retired content set aside without ever removing an earned page. 10 unit tests.
- [x] **SC-R04-07** Storybook completion and polish (depends: SC-R04-06). DONE (development), not owner
      accepted. Commit `32afe8b6`. `useGreatStorybook` reports loading, offline (with retry) and local;
      `StorybookSection` shows page-state words, a celebration status region (animation only when motion is
      allowed), and empty and offline states. Not here: page-turn animation in the 3D book and sound cues
      (SC-R06). The generic world-change POST can forge a page record (storybook_integrity_prep.md B; closed by SC-SEC-01 below).
- [x] **SC-R04-08** Versioned Storybook completion (section A of `docs/regions/prep/storybook_integrity_prep.md`).
      DONE (development), not owner accepted. Commits `bc7a79a3`, `88ee0c1a`, plus the verification commit
      that follows them. Each page has `since`; derived `state` IN_PROGRESS / RESTORED_MORE_PAGES / RESTORED
      (edition 1 counts via `GREAT_STORYBOOK_RESTORED`; `complete` stays strict); `GREAT_STORYBOOK_RESTORED_V2`;
      follow-up quest `restore-the-great-storybook-pathfinders-more` (no second seal); new Pathfinders write
      both changes; no migration; reads write nothing. Verified: vitest 223 tests in 15 files (great-storybook,
      storybookApi, castleTale, content-export, quests) all pass after correcting two export counts; tsc clean;
      Django 22 passed (test_great_storybook, _concurrency, _editions) and 18 passed (test_castle_storybook);
      content:export, golden:generate, content:check, golden:check clean.
- [x] **SC-POSTMERGE** Django verification after merging `origin/feature/interactive-platforms`
      (`99c5d90f`). Run on `50aaba30` plus `a0fb835c` (default local PostgreSQL port 5432; the pytest
      probe had kept 5442, so an earlier run skipped every `postgres` test). With
      `POSTGRES_PORT=5432 LAI_REQUIRE_POSTGRES=1`: `apps/regions apps/avatars apps/assets` plus the
      four `quests/tests/test_great_storybook*.py`, `npcs/tests/test_castle_quill_seed.py`,
      `game_sessions/tests/test_castle_storybook.py` and `test_castle_rooms.py`: **518 passed, 0
      skipped** (16 min 49 s). Nothing to fix.
- [x] **SC-SEC-01** World-change integrity (section B of `docs/regions/prep/storybook_integrity_prep.md`;
      audit and fixes in `docs/security/WORLD_CHANGE_INTEGRITY.md`). DONE (development), not owner
      accepted. From `origin/wip/world-change-security` (`4e253ace`), reviewed and finished. The generic
      `POST world-changes/` refuses a protected key (page keys, quest/discovery/story keys, castle rooms,
      `GREAT_STORYBOOK_RESTORED*`) without a completed producing session that reached the producing
      step; the quest `PUT` refuses a claim the server cannot prove (it paid `QUEST_COMPLETED` rewards
      and the seal on client lists alone); pages match `(location, key)`; `world_change_keys` drops a
      misplaced protected key; the client write locks the child row. Audit of other adventures: step
      runner, region play, castle rooms, discoveries and story chapters are server-graded (no change).
      Fixed while merging: the edition-1 seal check compared a key with `(location, key)` pairs (2
      edition tests fail without the fix); one stale quest test assertion. Added
      `clientWorldChangeKeys.test.ts`. Tests: Django `apps/progression apps/quests` +
      `education/test_director.py`, `game_sessions/test_discoveries*.py`, `test_castle_storybook.py`,
      `test_castle_rooms.py`: 206 passed + the corrected file 13 passed, 0 skipped
      (`POSTGRES_PORT=5432 LAI_REQUIRE_POSTGRES=1`); Vitest `clientWorldChangeKeys.test.ts` 2 passed.
      Residual risks (in the doc): non-page adventure keys stay client-postable; EXPLORE/HELP_NPC/DELIVER
      quest objectives still trust the client; the client's offline page fallback matches key only.
- [x] **SC-JMP** Jumping inside every primary castle adventure (contract `docs/regions/prep/jumping_prep.md`;
      inventory `storykeeper_castle_jumping_inventory.md`). DONE (development), not owner accepted. From
      `origin/wip/sc-jmp-castle-jumping` (`fae5bbc3`), reviewed and verified; merge `c81ee466`, into the
      feature branch `7afcc039`. Shared platforms runtime only: story stones (Tale; Sprouts get flat
      markers in `quills-picture-story`), painted pads (Painted Words A and B, bank words only), library
      book, pattern and rod stones (Secret Door chapters 1 and 2), the Storybook page pathway, two
      Observatory stones. Tops 0.5 m or less, static; a pad needs a 0.7 s stand and submits through the
      session's own `submitAnswer` (the engine grades); every pad answer is on the HUD card in the same
      words. Behaviour change: Pathfinders now play the Painted Words in the Studio room (castle-tale
      claims the wall) instead of the card route. Tests: Vitest island-map, great-storybook, adventures,
      worlds 208 files, 2517 passed on the work branch; after merging with SC-SEC-01, island-map/three and
      great-storybook 149 files, 1905 passed; `tsc --noEmit` app and node clean. Owner acceptance: play
      each adventure once by jumping and once without, and check Sprouts see flat markers.
- [x] **SC-JMP-01, SC-JMP-02** Shared movement and collisions in every castle room (2026-11-18, branch
      `feature/storykeeper-castle-completion`). DONE (development) for the shared runtime on this branch, not
      owner accepted. `castleEngineProfile.ts` is the castle's one statement of what it asks of the shared engine
      (movement, indoor camera, flat floors, no jumpable walls, position-only recovery); the manifest reads it,
      values unchanged. `castleMovementAudit.engine.test.ts` (12 tests, mutation-checked): every room in both
      worlds, sprint and jump into walls, jump apex, every open doorway both ways with and without a jump, the
      third-person camera, recovery, animation states. No castle movement or physics code. Re-run on the Game
      Engine Core when it exists. Audit: `docs/regions/storykeeper_castle_engine_integration.md`.
- [x] **SC-JMP-18** Age-band movement (same branch). DONE (development): `CASTLE_MOVEMENT_BY_BAND`, checked
      against the band manifests (Sprouts flat markers, tops at most 0.5 m, no hazards, timers or moving
      surfaces, card equivalence, pad dwell). No new setting. Owner: Sprouts playtest (SC-R11-02).
- [x] **SC-JMP-09** Jumping in the existing five adventures: DONE (development) by SC-JMP above; Trello was stale.
- [~] **SC-JMP-06** Movement tutorial. PREPARED: `castleMovementTutorial.ts`, a pure, optional, skippable,
  timer-free reducer over engine events (7 tests). Not shown anywhere: placement (no courtyard exists; Entry
  Hall proposed) and assisted mode (spec and ADR) need the owner.
- [~] **SC-JMP-08** Story fragments and progression. PREPARED: `great-storybook/castleScoringSources.ts`
  names the castle's records as typed, idempotent, points-free events for GE-100 (18 tests); fragments are
  the existing pages. Fragment currency stays a proposal.
- [~] **SC-JMP-20** Movement acceptance. Unit part done: the audit above, `castleEngineProfile.test.ts` (16),
  `castleSaveContract.test.ts` (7, every persisted castle id). Browser and device acceptance stay owner
  (SC-R12-01). SC-JMP-04, 05 wait on the engine core (Agent 4); SC-JMP-07, 10 to 17 on owner briefs;
  SC-JMP-19 on LAI-0805.
- [x] **SC-R12-AUDIT** Storykeeper Castle final development audit (2026-11-19, branch
      `feature/storykeeper-castle-completion`). DONE (development), not owner accepted. SC-R05 to SC-R12
      were re-audited against the source (`docs/regions/storykeeper_castle_engine_integration.md` section 10).
      Fixed in `5946204f`: choices now light the room only after the server saves them; one answer in
      flight at a time; error panels offer a way back. 6 new tests, mutation-checked. Django, on an
      isolated PostgreSQL 16 run: 1277 passed, 2 failed (neither castle code), 0 skipped. The Firepeak
      migration-leaf test is already fixed on integration (`e5561b66`). `DELETE /scoring/` was audited by
      the scoring lead and added to `CHILD_WRITE_ROUTES` (re-run: 37 passed). Owner gates are unchanged.
- [x] **SC-R12-RECONCILE** Castle reconciled with `main` @ `aa8adb33` (LAI 02, 2026-11-23, branch
      `docs/SC-R12-storykeeper-main-reconcile`). Everything above is in `main` (castle head `df376878`, GE-090
      step 20c, PR #44), and so are GE-090-D1 and D2. Two castle defects were open on `main` at that point: no castle
      sound (region manifest 404) and Quill's prompt in third-person view. GE-090-D7 (Agent 5, PR #63)
      fixed both and was merged at `1b0a50a3`, after which `sound_prep.md` was updated to match.
- [x] **SC-R12-HANDOFF** (LAI 02, 2026-11-23, `main` `1b0a50a3`; Development Complete, not owner
      accepted). SC-R12 per-criterion reconciliation (integration doc section 12) and the 16-area owner
      playthrough (acceptance guide 4.5). Corrected sound prep, release notes and audio status, and one
      stale Quill collider comment. No castle code defect found. Evidence is in the integration doc,
      section 12.1. Evidence: Django on PostgreSQL 18.7, 1949 passed, 0 failed; Vitest 1365 of 1366
      (`noAmplify` load timeout, passes alone); typecheck, content and golden clean. Owner QA checklist:
      acceptance guide section 4.4. Closure sequence: integration doc section 11.5.
- [x] **GE-072** Storykeeper Castle on the Game Engine Core (2026-11-19, branch `feature/storykeeper-castle-completion`,
      owner-assigned). DONE (development) for the stage the bridge contract allows; not merged, not owner accepted.
      Merged `core/gameengine` at the baseline `fc5c71cf` (`09adcc15`) and `cbe43a8e` (`15fef5db`), no rebase.
      Castle location definition (`runtime/locations/storykeeperCastle.location.ts`, parity-tested), castle imports
      on `@lai/game-engine` (guard test), v1 claims for answers, adventure completion and rooms
      (`castleGameplayClaims.ts`); `castleScoringSources.ts` retired, record catalog in `castleRecords.ts`. Body
      footprint reconciliation: first Observatory star stone dropped, rack move named in baselines, audit tests
      the body. Evidence: Vitest 245 files, 3102 passed; typecheck clean; engine:validate, content, golden, adr,
      docs checks pass; makemigrations --check no changes (PostgreSQL down: Django tests not run). Deferred:
      nothing engine-side: bridge checkpoints moved at `e5f4cf41` (core `6f07b5b0`), host discovery and NPC claims come
      from core (GE-067) through the castle's visit binding. Open: regions migration renumbering after Firepeak. Plan and evidence:
      `docs/regions/storykeeper_castle_engine_integration.md` sections 8 and 9.
- [x] **SC-R05-01** Keeper Quill reconcile (branch `work/sc-r05` from `c81ee466`, commit `93067018`). DONE (development),
      not owner accepted. `quill_content.py` gains the SC-R04 lines it lacked: `storybook-restored`
      (`WORLD_CHANGE GREAT_STORYBOOK_RESTORED`, once, priority 40) and `the-damaged-book` (premise:
      `RETURN_VISIT` and book not restored, once, priority 15), word for word with the client nodes
      `quill-storybook-restored` and `quill-the-damaged-book`. `LEGACY_LINES` plus
      `test_castle_npc_mirror.py` read `islandNpcs.ts` and fail if either side changes alone (the
      existing `test_contract_mirror.py` mirrors only the vocabulary, so the mirror is a new file).
      Seed stays create-only: a rerun on an existing database adds the two dialogues only.
      **Owner TODO:** the commissioned `npc-quill` GLB swap (same id and clip names); no asset committed.
- [x] **SC-R05-02** Ember visits the castle. DONE (development), not owner accepted. One
      `ember-dragon` character (no second identity), new `ember_content.py` + `seed_npc_ember`
      (create-only, `--publish`), one Place-level placement `castle-ember` beside the Story Hall hearth
      (`EMBER_CASTLE_SPOT` 2.1, -4.9), sort order 20 so Quill stays the first placement, spawn
      conditions `WORLD_CHANGE DRAGON_OF_EMBER_MOUNTAIN_COMPLETE`, `WORLD_CHANGE GREAT_STORYBOOK_RESTORED`
      (place `storykeeper-castle`) and `RETURN_VISIT` (has met her). Castle-only lines per band plus a
      fallback, `END` choices only, variant on the sanctuary's `npc-pip` stand-in. Client catalog and
      sanctuary unchanged. Deviations from the prep: no sanctuary Django placement (it would hand the
      sanctuary's Ember to the NPC Manager with no sanctuary dialogue there); `GREAT_STORYBOOK_RESTORED`
      instead of three per-band `QUEST_STATUS` conditions (conditions are AND-only, and every band's
      quest writes the change); `meet-ember-dragon` is not added to the castle interaction list
      (interaction ids are island-unique, and the managed Ember is talked to through the NPC host).
- [x] **SC-R05-03** Professor Orion (owner approved). DONE (development), not owner accepted. Client
      `NpcDefinition` `professor-orion`, manifest NPC (stand-in `npc-professor-ticktock`), collider,
      `talk-to-professor-orion` interaction (hidden from the legacy Phaser card view, ADR-020),
      castle handover, `homeIsland` pack id; Django `orion_content.py` + `seed_npc_orion` (create-only,
      `--publish`, shared `castle_seed.py`), age-band first meetings and telescope lines (Sprout,
      Pathfinder word for word with the client, Explorer), star counting that is always praised.
      **Deviations to confirm:** (1) the prep's spot (9.1, 5.9) is where SC-JMP's second star stone
      stands, so the stone moved 0.25 m west (8.95 to 8.7) and Orion stands at (9.5, 5.8) with a 0.24 m
      half collider; (2) adding one NPC took the provisional draw-call estimate to 301, so the orrery's
      4 cm brass ring was merged into its base (300 again; the budget number was not edited);
      (3) Orion reads world changes (`GREAT_STORYBOOK_RESTORED`, `FIRST_STORY_TOLD`), not Quill's memory
      flags, because NPC memory flags are per NPC. **Owner TODO:** commissioned `npc-professor-orion` GLB.
      Evidence (SC-R05-01 to 03): vitest 33 files, 570 tests passed (castle suites, islandNpcs, packs,
      castleTale, content-export, new `castleSupportingNpcs.test.ts`); `tsc` app and node clean;
      content:export, golden:generate, content:check, golden:check clean; Django `apps/npcs`
      358 passed, 0 skipped (PostgreSQL, `LAI_REQUIRE_POSTGRES=1`). Not run: browser, WebGL, e2e, lint, format, full suites.
- [x] **SC-R06-01** Castle sound cues through the shared Sound Manager (doc
      `docs/audio/STORYKEEPER_CASTLE_AUDIO.md`, contract `docs/regions/prep/sound_prep.md`). DONE
      (development), not owner accepted, branch `work/sc-r06`. `castleSounds.ts` (cue ids, a bed and
      priority for every `CastleRoomId`, positional cues, fallbacks), `castleSoundCues.ts` (castle moment
      sink), `useCastleAudio.ts` mounted by `CastleTaleCompanion` (scope `castle`, manifest
      `storykeeper-castle`, room bed crossfade 1500 ms from `currentRoomId()`, door cue, explore and
      story music, Storybook open and close, page restored, quest start and complete, NPC greet on any
      `NpcApproached`, shared jump, land and platform cues), `useCastleAnswerCues.ts` (right and retry
      from the server grade, hint when the server's hint level rises). Shared `sfx.learning.*` and
      `sfx.quest.complete` reused, not duplicated. Django `apps/audio/castle_cues.py`,
      `manage.py seed_castle_sound` (reuses the Treasure Rush seed; never publishes). Missing audio is
      silent; no asset committed (18 assets listed in the doc).
- [x] **SC-R06-02** Mute and volume respected; Sprouts: no retry sound, reduced intensity as a session
      default only when no mix is saved (`PreferenceSync.applySessionDefault`, new read-only `saved`
      field on the child audio settings GET); Sound controls in the castle guide. DONE (development),
      not owner accepted.
- [x] **SC-R06-03** Narration through the existing Django speech pipeline (Polly, owner's choice; fake
      provider in tests). `useCastleSpeech`: one utterance at a time, no-repeat guard, `speakWord`
      (`castle-word-<word>`, "Hear" buttons in the Studio) and `speakPage` (`castle-page-<id>`, on page
      restore); any failure keeps the caption. `manage.py seed_castle_speech_lines` (idempotent, never
      overwrites staff edits) with Vitest and pytest parity against the word bank and
      `great_storybook_pages.json`. No AI utterances. DONE (development), not owner accepted.
      Consent: gated exactly like Keeper Quill's authored lines (`LAI_SPEECH_PROVIDER`, line and voice
      `enabled`, voice mute and volume, child scoping; `ai_enabled` gates AI speech only). No parent
      voice consent setting exists and none was invented. **Owner acceptance item: parent voice
      consent review.** Also for the owner: listen in a browser once assets exist.
      Tests (SC-R06-01 to 03): Vitest castleTale, audio, api/audio, great-storybook, region-play
      64 files, 893 passed; `tsc --noEmit` app and node clean; pytest `apps/audio apps/speech`
      363 passed, 1 skipped (the opt-in live AWS smoke), 1 failed only from the machine's expired AWS SSO token (`test_presigned_urls_use_the_regional_host`, 20 passed with dummy AWS env; storage untouched) (PostgreSQL, `LAI_REQUIRE_POSTGRES=1`).
      **Merged** at `02569de2` (SC-R06 commit `9430b529`). Merged-tree evidence: Vitest island-map/three,
      audio, api/audio, great-storybook, npc, region-play 231 files, 3053 passed; `tsc` app clean; Django
      `apps/audio apps/speech` 364 passed, 1 skipped (opt-in live smoke), 0 failed, with dummy AWS keys
      and `AWS_PROFILE` unset (the S3 and Polly client tests read the machine's AWS config otherwise).
- [x] **SC-R07-01** Castle artifacts as catalog items and reward rules. DONE (development), not owner
      accepted. Three new `KEEPSAKE` items in `islandItems.ts` (`painted-words-brush`,
      `three-clues-lens`, `secret-door-key`), the `castle-keepsakes` set (6 items, no completion prize),
      rules `reward-painted-words-brush` (ADVENTURE_COMPLETED `the-painted-words`),
      `reward-three-clues-lens` (WORLD_CHANGE `SECRET_DOOR_CLUES_COLLECTED`, `castle-secret-passage`),
      `reward-secret-door-key` (WORLD_CHANGE `THE_CASTLES_SECRET_DOOR_COMPLETE`, `castle-secret-passage`),
      keys confirmed in `great_storybook_pages.json`. Exported through `content:export`, loaded by
      `load_content`; no migration. Django had no server path paying WORLD_CHANGE rules, so a new
      `inventory.services.grant_world_change_rewards` pays them only for a protected key at its
      registered place, called by the graded adventure WORLD_CHANGE step (grants folded into the
      completion rewards of the same request) and by story completion; never by the generic POST
      (`docs/security/WORLD_CHANGE_INTEGRITY.md`). Residual: earlier Secret Door finishers get no
      key without an approved backfill. (WS-E: `manage.py backfill_castle_keepsakes` now exists, dry run by default; owner runs it).
- [x] **SC-R07-02** Trophy Room pedestals display owned artifacts. DONE (development), not owner
      accepted. `BOUND_ITEMS` = `CASTLE_KEEPSAKE_IDS` (all six bound; the Seal was unbound before).
      Trophy room manifest: one primitive mesh per keepsake gated `ITEM_OWNED`. **Deviation to
      confirm:** the six gold plates were removed (a bare pedestal is the empty state), because four
      more treasures would have taken the draw-call estimate from 300 to 304; now 298, budget number
      untouched. New `artifactPedestal.ts` (imports `three` only): pure `nextPedestalState`,
      `fitToPedestal` scale normalisation, `pedestalPose` (reduced motion is static), primitive
      fallback on asset error or timeout, dispose, grants nothing. It is not wired into the runtime yet:
      no keepsake GLB exists (ADR-028); wiring is the art follow-up.
- [x] **SC-R07-03** Hall of Heroes. DONE (development), not owner accepted. Client composition, no
      endpoint (justified: every input is already read by the castle): pure `hallOfHeroes()` from the
      Storybook progress, owned keepsakes and story-ending world changes; `HallOfHeroesSection` in the
      castle guide is the accessible text list (no buttons, no chat text, "ready" wording when empty).
      Gallery story plates in 3D are **deferred**: the original rooms' scenery pool is at 159 of 160 and
      the draw estimate at 298 of 300 (owner: raise the budget or merge decor).
- [x] **SC-R07-04** Rank titles. DONE (development), not owner accepted. Pure `rankFor()` and
      `shownRank()` in `great-storybook/castleRanks.ts`, four titles (Story Explorer, Page Keeper, Castle
      Pathfinder, Master Storykeeper; thresholds 0, 0.34, 0.67, 1), validated, never stored, timed or
      compared; `CASTLE_RANKS.enabled = false`. Shown on the page tracker and in the Hall only when on.
      Config lives in TypeScript content, not `rewards.json` (deviation: no export schema change for
      something never stored). **OWNER ACCEPTANCE ITEM:** keep or drop ranks; four titles (prep) or the
      roadmap's five; whether "Castle Pathfinder" is confusing next to the Pathfinders age band.
      Evidence (SC-R07-01 to 04): vitest 50 files, 749 tests passed (castleTrophies, artifactPedestal,
      storykeeperCastle* incl. budgets (estimate 298 of 300) and parity, castleRoomsContract,
      castlePlatforms*, castleSupportingNpcs, castleRebootContracts, castleTale, great-storybook,
      rewards, content-export, worlds, clientWorldChangeKeys); `tsc` app and node clean; root
      content:export, golden:generate, content:check (exit 0), golden:check (exit 0); Django 179
      passed, 0 skipped (PostgreSQL, `LAI_REQUIRE_POSTGRES=1`: apps/inventory incl. the new
      `test_castle_keepsakes.py` 12 with `makemigrations --check`, catalog importer and export,
      protected world changes, answers API, castle storybook, Great Storybook quests), plus
      `test_child_state_api.py` 20 passed. Not run: browser, WebGL, e2e, lint, format, full suites.
      **SC-R07 merged** at `57b0725d` (SC-R07 commit `1083148f`). Merged-tree evidence: Vitest island-map/three,
      great-storybook, rewards, content-export, audio, npc, worlds 229 files, 3021 passed; `tsc` app clean;
      content:check and golden:check clean; Django `apps/inventory apps/progression apps/quests apps/catalog` + `game_sessions/test_answers_api.py`, `test_castle_storybook.py`: 432 passed, 0 skipped.
- [x] **Post-merge Django baseline re-run (2026-11-18, fresh machine, at `53f783ba`).** `apps/regions apps/avatars
apps/assets` plus every Django test file naming the castle or the Storybook (29 files across ai, quests,
      progression, npcs, audio, game_sessions, speech, inventory): 892 passed, 1 failed (PostgreSQL,
      `LAI_REQUIRE_POSTGRES=1`, dummy AWS keys, `AWS_PROFILE` unset). The failure was a stale fixture, not a
      regression: `test_adventure_launch.py::test_a_secret_place_is_hidden_until_its_world_change_exists`
      wrote `THE_CASTLES_SECRET_DOOR_COMPLETE` at `storykeeper-castle`, which the world-change security work
      now correctly treats as a misplaced (forged) protected key. The test now asserts the forged copy keeps
      the Writing Room hidden and the copy at `castle-secret-passage` reveals it; the file passes 27 of 27.
- [x] **SC-R10-01** Three.js Writing Room with chapter 3 parity (contract `docs/regions/prep/writing_room_prep.md`;
      branch `work/sc-r10`, commit `7c18219f`). DONE (development), not owner accepted.
      `CASTLE_WRITING_ROOM_MANIFEST` (`three/runtime/manifests/castleWritingRoom.ts`, constants in
      `three/castleWritingRoomRegion.ts`) is registered in `SOURCE_LOCATION_MANIFESTS` and served at the generic
      `explore/castle-writing-room` route, with a "Try the 3D room (preview)" link on the location page. It
      imports the shared `CASTLE_WRITING_ROOM_INTERACTIONS` by identity, so ids, messages and requirements
      cannot drift. Same unlock key `THE_CASTLES_SECRET_DOOR_COMPLETE`, enforced by new optional
      `entryRequirements` and `copy.locked` manifest fields (fail closed; a manifest without them behaves as
      before). One appended checkpoint `castle-writing-room:entry`. Two optional 0.3 m reading steps on the
      shared platforms runtime, never required, nothing gated on them, none for Sprouts. Records nothing,
      places no NPC, adds no write action. Phaser route and files unchanged and still the default. Content
      export and golden digest regenerated for the new checkpoint. **Deviations to confirm:** (1) the generic
      view had no unlock gate, so `entryRequirements` was added to the shared runtime; (2) checkpoint id
      `castle-writing-room:entry` (the repo's `region:name` pattern); (3) wall height 3 m, not 3.2 m;
      (4) link text "Try the 3D room (preview)" (the page already uses "(new!)" for the Phaser link).
      **Owner decisions (safe readings taken):** no write-your-story action; no NPC placed (`islandNpcs.ts`
      schedules one in the afternoon; neither renderer places it); no new band gate (Sprouts via LAI-2303).
- [x] **SC-R10-02** Parity tests against the Phaser Writing Room. DONE (development), not owner accepted.
      `castleWritingRoomParity.test.tsx` (17) ports every `CastleWritingRoomWorldView.test.tsx` assertion to
      `ThreeLocationWorldView` with the real manifest and adds fail-closed, no-world-change, shared unlock key
      (`CASTLE_EXITS`, `locations.ts`, Phaser view, manifest), Phaser files present and Phaser route still
      default. Evidence on the branch: typecheck clean; manifest 12, engine 7, parity 17; manifests plus the
      Phaser view 27 files, 443 passed; discovery, content-export (checkpoint count 30 to 31), golden,
      validator, view, location and castle contract runs pass. **Merged** at `8408737b`. Merged-tree
      evidence: Vitest manifests, Phaser Writing Room view, discovery, content-export, IslandLocationPage
      35 files, 581 passed; `tsc` clean; content:check and golden:check exit 0. Not run: browser, WebGL,
      e2e, lint, format, full suites. Visual validation stays an owner step.
- [x] **SC-final-B** Writing Room as a working educational destination (branch `work/final-b`; contract
      `docs/regions/prep/writing_room_prep.md`, "Implementation note (SC-final-B)"). DONE (development), not
      owner accepted. (1) Write-your-story by band (the age-correct mapping: Sprouts tap a picture, a character
      and a word; Pathfinders build 2 or 3 sentences from word tiles; Explorers pick a starter and type a short
      paragraph), saved as an ordinary `StoryArtifact` through three per-band adventure templates at
      `castle-writing-room` and `POST children/{id}/story-artifacts/written/`; Sprout and Pathfinder text is composed
      by the server from authored options, an Explorer paragraph is screened by the existing deterministic input
      checks and refused kindly (nothing stored or logged), no AI feedback, authored encouragement only, no reward.
      (2) Keeper Quill placed in the 3D room, talking through the existing `NpcConversation`, one authored line.
      (3) Sprouts: flat markers, large targets, narrated prompts. (4) The room no longer waits on
      `THE_CASTLES_SECRET_DOOR_COMPLETE` (arithmetic): `locations.ts`, the export, Django `place_unlocked`, the
      Phaser view and the 3D manifest agree; holders keep the library bookshelf door, key and keepsake.
      (5) `castleExitsNoArithmetic` extended. (6) `entryRequirements` documented in
      `docs/engine/03_GENERIC_3D_WORLD_RUNTIME.md` with validation and view tests. Deferred: an in-castle
      always-open door (castle manifest baseline and the 300 draw-call budget, owner decision), mounting the NPC
      Manager host in the room.
- [ ] **SC-R10-03** Retire the Phaser castle and Writing Room. GATED on ADR-020's conditions, LAI-2303 and
      owner approval. The route switch (`AppRoutes.tsx` `world/castle-writing-room`) is untouched.
- [x] **SC-R08-01** Ambient return-visit events (contract `docs/regions/prep/ai_director_prep.md`; branch
      `work/sc-r08-09`, commit `56e73a20`). DONE (development), not owner accepted. Deterministic catalog
      `great-storybook/castleEvents.ts` mirrored by `lai/apps/regions/castle_events.json` (drift test, the
      `great_storybook_pages.json` pattern), pure `eligibleEvents`/`defaultEvent` in TS with the Python port
      `castle_events.py`, golden vectors `tests/golden/castle-events.json` (16 cases each, both languages).
      Repetition is by visit count, never by time; events grant nothing; every room and band has a fallback;
      lines within `MAX_SPOKEN_LENGTH_BY_AGE_BAND`. **Deviations to confirm (ADR-065, Proposed):** (1) JSON
      mirror instead of content export, `load_content` and admin (`castle_rooms.py` has no revision model);
      promoting it to an ADR-047 revisioned model is an owner decision; (2) conditions are the real
      `apps.npcs.conditions` vocabulary (`ALWAYS`, `WORLD_CHANGE`, `QUEST_STATUS`, `RELATIONSHIP_AT_LEAST`),
      not the contract's `QUEST_COMPLETED`/`MEMORY_FLAG`; (3) the castle is a Place with no Django region
      session, so the client sends an opaque `visitId` per castle opening and `CastleVisitState` counts a
      visit when it changes (a client can advance its own counter; it only changes which authored line is
      shown); (4) display counter in new child-owned `CastleEventShown` (deletion cascades).
- [x] **SC-R09-01** Castle Director route. DONE (development), not owner accepted.
      `POST /api/v1/children/<id>/castle/director/` (`RouteName.CASTLE_DIRECTOR` = `generateCastleDirector`,
      migrations `ai/0006`, `regions/0007`). Closed request body (`roomId`, `visitId`); the server recomputes
      the eligible set from the child's rows; the model sees only ids, one-word tags, band and room;
      `validate_castle_choice` requires an exact id from that set and closed shape; the child always sees the
      authored line; every `run_turn` failure path, REDIRECT/STOP (plus SafetyEvent), `ai_enabled=False` (no
      model call) and an empty set return the deterministic default as `FALLBACK`; another parent's child is
      404; the only write is the display counter; audit rows hold no event text or child data. Client
      `api/play/castleDirectorApi.ts` and `useCastleDirector.ts` (any error computes the same default
      locally), and one quiet ambient line in `CastleGuide` (judgement call on minimal wiring; no 3D cue).
      Tests: `test_castle_director.py` 71 with the fake provider.
- [x] **SC-R09-02** Quill flavour through `npc_hint`. DONE (development, service layer only), not owner
      accepted. `apps/npcs/castle_flavour.py` builds an `NpcHintContext` from the active Quill release; the
      authored event line is base text and fallback. `test_castle_flavour.py` 14 (over-length, URL,
      personal information, reward claim, em dash, secrecy, no-model-call cases, no state writes). **Open:**
      not surfaced to any client (owner: a second model call from the Director response, or a client
      surface). Evidence on the branch: `apps/ai` 494 plus fix, `test_prompts.py` + director 76; regions,
      npcs, castle game_sessions, core, child deletion, golden 1110; Vitest 19, 168 and 199; typecheck,
      golden:check, content:check, adr:check clean. **Merged** at `4228e898`. Merged-tree evidence: Django
      `apps/ai apps/regions apps/npcs` + castle rooms, castle storybook, adventure launch, child deletion,
      `tests/golden`: 1435 passed, 0 failed (PostgreSQL, `LAI_REQUIRE_POSTGRES=1`), `makemigrations --check`
      no changes; Vitest great-storybook, castleTale, api/play, golden, castleHudEquivalence 37 files, 393
      passed; `tsc` clean; content:check, golden:check, adr:check exit 0.
- [x] **SC-R11 engineering part** (contract `docs/regions/prep/quality_prep.md`; branch `work/sc-r11`, commits
      `d896e1aa`, `3c1abcb4`, `1b810ec5`, `8983d888`). DONE (development), not owner accepted. Local-only
      engine diagnostics `three/runtime/diagnostics/` (frame stats ring buffer, `renderer.info` snapshot,
      load timeline `mount`/`assetsSettled`/`firstWalkableFrame`, lifecycle counts), on only under
      `vite dev` or `?lai-diag=1`, a console table on dispose and `window.__laiDiag`; records only the region
      id and sends nothing (tested). Dispose now calls `forceContextLoss?.()` and empties `mixers`; tests for
      created equals released and a late `loadModel` after dispose. Configurable
      `ThreeLocationManifest.wallHeight` (default `WALL_HEIGHT` 3) threaded through wall colliders, lamps,
      ceiling slabs and surfaces, wall faces, cornices, secret seal and the library beam; shipped castle output
      unchanged at 3 (JSON hash identical before and after); 4 m tests; **no room switched to 4 m**. Tests for
      HUD tab order and names, Tab/Escape never trapped, touch clamp, Sprouts need no aim in
      `quills-picture-story`, every narrated page and word has visible text, and exits never behind
      arithmetic (Writing Room included). `docs/PILOT_READINESS.md` 5b and acceptance A-14/A-20 have blank
      result tables; no measurements invented. **Deviations:** `?lai-diag=1` also works in a release build
      (profiling needs one; inert without the flag); the factory-wrapped bodies in `storykeeperCastle.ts`,
      `storykeeperCastleVisuals.ts`, `greatLibrary.ts` and the new tests are unformatted (`prettier --write`
      at merge readiness). **Owner decisions:** `assetLoader.trim` (not built); live reduced-motion change
      (read at mount; A-10 stays manual); the optional Writing Room is unlocked by the Explorer secret-door
      arc, whose chapter 1 has a `number-input` step (exits and routes are never gated); kit-piece scaling
      still gates any 4 m room. **Merged** at `f846389a`, plus `2bafcae6` (the scene asset index snapshot,
      export `locationAssets` 6 to 7 and golden digest the SC-R10 merge had missed). Merged-tree evidence:
      Vitest `island-map/three` 156 files, 1999 passed; content-export, golden, discovery 8 files, 134
      passed; `tsc` clean; content:check, golden:check exit 0; Django `apps/assets` + catalog import/export
      343 passed.
- [ ] **SC-R11-01, SC-R11-02** Owner gates: real-tablet profiling of a release build with `?lai-diag=1`
      (fill PILOT_READINESS 5b) and the Sprouts playtest. **SC-R11-03** fixes from both: waits on them.
- [x] **SC-R08-02** Two more hidden discoveries (depends: SC-R03-05, SC-R03-06, SC-R08-01; branch
      `work/sc-r08-secrets`, commit `e1c4733d`). DONE (development), not owner accepted.
      `castle-chamber-star` (a brighter star in the mural, north wall) and `castle-chamber-mouse-door` (a
      mouse-sized door low on the east wall), both inside the Secret Chamber and gated on the tapestry nook
      (`DISCOVERY_PRESENT castle-tapestry-stair`); walk-up `DISCOVER` interactions in `castleChamber.ts`,
      zones and wall spots in `storykeeperCastleRegion.ts`, never listed (`hiddenInteractionIds`). Added to
      `islandDiscoveries.ts` and the `homeIsland` registry and exported; Django accepts, persists and replays
      them idempotently (ADR-051) with no code change; an unknown id is still 404. They grant only the
      discovery record and a world change (`CASTLE_CHAMBER_STAR_FOUND`, `CASTLE_CHAMBER_MOUSE_DOOR_FOUND`,
      protected as discovery keys): no item, reward or quest. All bands by approach, no aim. No new
      Storybook page; no page set or completion changed. Two decor boxes: draw-call estimate 298 to **300 of
      300** (no budget number raised); chamber scenery well under its 24. **Owner:** raise the draw budget or
      merge decor before any more castle scenery (chamber platforms were skipped for this reason).
- [x] **SC-R08-03** Secret Chamber content (depends: SC-R08-01, -02). DONE (development), not owner
      accepted. Observation only: five `secret-chamber` ambient events (`chamber-crystals-hum`,
      `chamber-mural-listens`, `chamber-star-twinkles`, `chamber-mouse-door-glows`,
      `chamber-finds-remembered`), the last three conditioned on the finds through `WORLD_CHANGE` only; no
      NPC, no question, existing cues; the chamber stays secret as SC-R03-05 made it. JSON mirror and golden
      vectors regenerated. No learning objective, answer validation, reward or curriculum. **Owner
      proposals, not built:** a graded puzzle at the sealed round door, a second hidden Storybook page, a
      reward for a find. Evidence (SC-R08-02/03) on the branch: Vitest 198 files, 2531 passed after three
      in-scope assertion updates; Django 220 + 162 passed; typecheck, content and golden checks clean.
      **Merged** at `ad5a482e`. Merged-tree evidence: Vitest `island-map/three`, great-storybook, discovery,
      worlds, rewards, content-export, golden, api/play, worldObjects 198 files, 2529 passed; `tsc` clean;
      content:check, golden:check, adr:check exit 0; Django chamber finds, discoveries, castle rooms,
      adventure launch, `apps/progression apps/regions`, castle director, castle flavour, `tests/golden`:
      715 passed, 0 failed (PostgreSQL, `LAI_REQUIRE_POSTGRES=1`). Not run: browser, WebGL, e2e, lint,
      format, full suites. Owner browser check: the star glint and mouse door visuals.
- [ ] **SC-R12-01** Browser acceptance pass (owner): checklist in `docs/regions/storykeeper_castle_acceptance.md`
      section 4 (O-1 to O-19, D-1, D-2, decisions 4.3). Not started; owner only.
- [ ] **SC-R12-02** Release notes, implementation status, retirement decisions. PREP DONE (draft):
      `docs/regions/storykeeper_castle_release_notes.md` (draft, not released), `docs/IMPLEMENTATION_STATUS.md`
      section of 2026-11-18. Final once SC-R12-01 and the owner decisions close.
- [ ] **SC-R12 gates** Previously listed: Gated items: new supporting NPC model, narration voice consent, Phaser
      retirement (SC-R10-03, ADR-020, LAI-2303), owner playtest and real-tablet profiling (SC-R11, the SC-11
      gate).

# Serverless Background Processing (`docs/processing/`, ADR-061 amended by ADR-064)

One processing path (ADR-064, `docs/processing/CANONICAL_PATH.md`): `apps.jobs`, the ADR-055
queues, the zip Lambda workers and `jobs_consume_results`. PR #40 (`feature/serverless-processing`),
PR #41 (`feature/serverless-processing-wave2`) and `feature/serverless-processing-wave3` are not
merged and are kept as implementation references; their compatible parts are re-landed on
`feature/serverless-processing-canonical` (developer-complete 2026-11-17, owner review pending,
not merged, not deployed). Trello cards LAI-LAMBDA-001 to 013.

**2027-01-01 correction (LAI-13 Owner QA reconciliation follow-up):** every "not merged" note
below this line is stale. PR #71 "Lambda processing reconciled with main (LAI-LAMBDA-001-014)"
(`f0de1087`) merged 2026-11-24 and LAI-LAMBDA-001 to 014 are on `main`. "Not deployed" stays
accurate: nothing here has been deployed to AWS. See `docs/status/oqa-shards/lai-13.md` and
`docs/status/2026-12-20-owner-qa-reconciliation.md` for current per-card classification and
outstanding owner QA.

- [x] **LAI-LAMBDA-001** Shared processing library and job contracts (ADR-061). Re-landed on
      `feature/serverless-processing-canonical`: `processing/lai_processing` from PR #40, re-landed
      with the Wave 2/3 review fixes, plus a comment in `core/limits.py`; tests in
      `tests/processing/`. Pending owner review, not merged
- [x] **LAI-LAMBDA-002** GLB validator and metadata extractor (`asset.glb_validator`,
      `asset.validate_model`, parity with `lai/apps/assets/validation.py`). Re-landed and vendored
      into the jobs worker zip (`lambda/build.py`). Pending owner review, not merged, not deployed
- [x] **LAI-LAMBDA-003** Local worker and runtime adapters. **Superseded by ADR-064:** the existing
      zip worker (`lambda/jobs_worker`, `core/contract.py`) runs the contract kinds;
      `lai_processing_runtime`, the ECR image and `Dockerfile.lambda` are not taken
- [x] **LAI-LAMBDA-004** Django job records. Done through `apps.jobs` (no second model):
      `asset.validate_model` and `reference.checksum` kinds, `idempotency_key` and
      `subject_outcome` (migration `jobs.0003_contract_kinds`), handler `apps.assets.processing`.
      Pending owner review, not merged, no live migration
- [x] **LAI-LAMBDA-005** Processing infrastructure. **Superseded by ADR-064:** no new
      infrastructure; the media queue and worker `lai-<env>-jobs-media` are reused.
      `LaiProcessing-<env>`, its queues, bucket, ECR and `deploy-processing.yml` are not taken.
      `s3:ListBucket` for the media role: decided 2026-11-17; `ListAssetBucket` in the
      repository, not deployed
- [x] **LAI-LAMBDA-006** Upload and completion integration. Developer-complete on
      `feature/serverless-processing-canonical`: `LAI_ASSET_ASYNC_VALIDATION` (default `off`), a
      flag-on GLB upload stored `DRAFT` with its job in one transaction, `apply(job)` moves it to
      `VALIDATED` or `REJECTED`. Evidence: `test_async_upload.py`,
      `test_model_validation_results.py`, `scripts/processing/local-demo.sh`. Pending owner review,
      not merged, not deployed
- [x] **LAI-LAMBDA-007** Asset Library validation results and release gates. Developer-complete on
      `feature/serverless-processing-canonical`: Django Admin "Background validation" section and
      "Validate in background" action; publication gate `processing_required` (rollback and make
      default not gated; no automatic publication). Evidence: `test_publication_gate.py`,
      `test_admin_validation.py`. Pending owner review, not merged, not deployed
- [x] **LAI-LAMBDA-008** Audio validation (`asset.process_audio`), phase 1: header inspection.
      Developer-complete on `feature/serverless-processing-wave4`: processor
      `asset.audio_inspector` (standard library, worker zip), handler `apps.audio.inspection`
      (results stay on the job), "Inspect audio in background" on Audio files and Sound cues
      (`audio.inspect_audiofile`), migration `jobs.0004_wave4_inspection_kinds`. Evidence:
      `test_processing_audio_inspector.py`, `test_audio_inspection.py`,
      `scripts/processing/local-demo.sh`. Not merged, not deployed. Transcoding moved to 008b.
      2026-11-17: upload Ogg checksum gap fixed (`ogg_crc`)
- [ ] **LAI-LAMBDA-008b** Audio transcoding and loudness normalisation (008 phase 2; FFmpeg).
      Owner-approved 2026-11-18 (ADR-067). **Developer-complete on `feature/serverless-processing-completion`, not merged, not
      deployed:** LGPL FFmpeg layer build, `lai_native` runner and audio processor, `audio_worker`,
      Sound Manager actions, derived artifacts. Evidence: `tests/processing_native`,
      `tests/lambda/test_audio_worker.py`, `lai/apps/audio/tests/test_audio_transcoding.py`, real
      x86 FFmpeg tests and local demo. Open: arm64 layer, sizing, live acceptance (011)
- [x] **LAI-LAMBDA-009** NPC animation inspection and mapping assistance
      (`asset.analyze_animation`, zip). Developer-complete on `feature/serverless-processing-wave4`:
      processor `asset.animation_inspector`, handler `apps.npcs.animation_inspection`, "Inspect
      animations in background" on NPC model variants with a suggestion-only mapping helper;
      never writes `animation_map`, never changes a published version. Evidence:
      `test_processing_animation_inspection.py`, `test_animation_inspection.py`,
      `scripts/processing/local-demo.sh`. Not merged, not deployed
- [ ] **LAI-LAMBDA-010** GLB optimisation, Meshopt then KTX2 (`asset.optimize`). Owner-approved
      2026-11-18 (ADR-070). **Developer-complete on `feature/serverless-processing-completion`, not merged, not deployed, controls off:**
      validators (1.2.0) and publication gate, optimize processor, worker and Admin actions,
      shared KTX2 loader for every game loader, measured x86 benchmarks. Open: arm64 gltfpack and
      optimize zip (blocks enabling), browser and tablet acceptance, production runtime (O1)
- [ ] **LAI-LAMBDA-011** Live AWS end-to-end, failure, performance and cost acceptance (depends:
      006, 007 merged; owner deployment approval). Runbook
      `docs/processing/LAI-LAMBDA-011-dev-acceptance.md` (core, derived artifacts, native
      workloads, staff preview tiers). Not executed. Open
- [ ] **LAI-LAMBDA-012** Production rollout, observability and rollback. Infrastructure code
      owner-approved 2026-11-18 (ADR-071) and developer-complete on `feature/serverless-processing-completion` (committed prod config
      off, release workflow gated off, manifest, rollback plan, alarms). Production deployment
      NOT authorized and NOT done. Open
- [ ] **LAI-LAMBDA-013** Asset thumbnail generation and image conversion (parent; open until both
      children close; server-side GLB rendering is deferred and does not block it):
  - [ ] **LAI-LAMBDA-013a** Image conversion (`asset.convert_image`, separate Pillow function,
        ADR-068). Developer-complete on `feature/serverless-processing-completion`: convert, resize, thumbnails, privacy stripping,
        Asset Library actions, derived artifacts. Not merged, not deployed
  - [ ] **LAI-LAMBDA-013b** Staff browser GLB thumbnail capture (ADR-069). Developer-complete on
        `feature/serverless-processing-completion`; browser acceptance NOT run (manual checklist `GLB_THUMBNAIL_CAPTURE.md`)
  - [ ] **LAI-LAMBDA-014** Shared derived artifacts (Option C, ADR-066). Developer-complete on
        `feature/serverless-processing-completion`: model, verified recording, create-only writes, review, promotion, retention, release
        check. Not merged, not deployed
