## DS9-00: Deep Space Nine Integration — 6 engine feature branches

**Status:** Development Complete (DRAFT PR #561 open — pre-merge gates listed below)

**Branch:** `integration/deep-space-nine`
**Base SHA:** `5f871cecc0` (main at time of integration)
**PR:** https://github.com/paulj3000/learning/pull/561 (DRAFT)

### Engines merged (in order)

| Order | Branch/engine | ADR |
|---|---|---|
| 1 | QPE-00 (Quest Progression Engine) | ADR-091 |
| 2 | NBDE-00 (NPC Behaviour & Dialogue Engine) | ADR-092 |
| 3 | LWE-00 (Living World Engine) | ADR-093 |
| 4 | OIE-00 (Object Interaction Engine) | ADR-094 |
| 5 | LAE-00 (Learning Analytics Engine) | ADR-095 |
| 6 | CAPE-00 (Content Authoring and Publishing Engine) | ADR-096 |

### Integration bugs found and fixed

- `living_world.RealmEnvironmentProfile.published_by` used `auth.User` instead of `settings.AUTH_USER_MODEL`
- `living_world.RealmEnvironmentProfile.clock_mode` max_length=8 too short for "SIMULATED" (9 chars)
- `analytics.LearningHistoryEntry` index name `lae_history_entry_child_date_idx` exceeded PostgreSQL 30-char limit
- `analytics.LearningRecommendation` index name `lae_recommendation_active_priority` exceeded PostgreSQL 30-char limit
- LAE test fixtures: `LearningObjective.get_or_create` without `source`/`last_seen_release` (catalog `ImportedContent` requires both)
- LAE `test_api.py`: used `cognito.a`/`.b` as HTTP clients — global `cognito` returns a `KeyPair`; added `auth_clients` fixture
- LAE `SkillEvidence` creation: violated `evidence_exactly_one_source` check constraint; fixed by creating minimal REGION `AdventureSession`
- Analytics `0001_initial.py`: hyphen vs en-dash in `priority` help_text caused migration drift
- CAPE `0001_initial.py`: named `UniqueConstraint` objects vs model `unique_together` caused migration drift; generated `0002` corrective migration

### Phase 1 verification (integration bugs and system checks)

- `manage.py check`: 0 issues (0 silenced)
- `makemigrations --check`: No changes detected
- DS9 unit tests: **182 passed, 0 failures**
  - QPE: `test_qpe_service.py`, `test_qpe_isolation.py`
  - LWE/NBDE adapters: `test_lwe_adapter.py`, `test_qpe_adapter.py`
  - LAE analytics: all 53 tests in `lai/apps/analytics/tests/`
  - CAPE: all 97 tests in `lai/apps/cape/tests/`

### Phase 2 verification (full suite — commit c3d78d46)

- Game engine TypeScript (`tsc --noEmit`): **PASS** — 0 errors
- React TypeScript (`tsc --noEmit`): **PASS** — 0 errors
- Game engine tests (vitest): **1282 passed, 0 failures**
- React unit tests (vitest): **8456 passed, 0 failures**
- NBDE full test suite: **560 passed, 0 failures** (4:20)
- Ruff lint: **PASS** — All checks passed (1175 files, `ruff check lai/`)
- Ruff format: **PASS** — 1175 files already formatted (`ruff format --check lai/`)
- Full Django suite: **9222 passed, 0 genuine failures, 4 skipped** (38:46); 4 spurious transient failures confirmed clean on targeted rerun (same DB-contention pattern as prior runs)

Frontend TS fixes applied (commit c3d78d46):
- `analyticsApi.ts`: `api.get()` → `api.request('GET', ...)` (5 TS2339 errors)
- `questJournalApi.ts`: `djangoClient.get()` → `djangoClient().request('GET', ...)`
- `ChildLearningProgress.tsx`: unused `nickname` → `_nickname`
- `game/src/environment/envProfile.ts`: removed `REALM_PROFILES` (violated GE-075 — no location branching in engine core)
- `game/src/environment/livingWorld.test.ts`: moved `REALM_PROFILES` to test file

### Deliverables (commit 066aa325)

- `docs/status/2026-12-17-ds9-00-acceptance-matrix.md`: consolidated 6-engine acceptance matrix
- `docs/status/2026-12-17-ds9-00-owner-qa-checklist.md`: independent review handoff and owner QA checklist
- `lai/apps/cape/contracts.py`: 5 DS9 engine stubs upgraded to `contract_version="1.0"`

### Phase 3 — Security audit registration (commit 42eb11d0)

Three inventory/audit tests failed because DS9 engines added new child-scoped routes and models
without registering them in the codebase's security drift guards. All three fixed and verified.

Security audit fixes:
- `lai/apps/users/child_session.py`: added 6 DS9 routes to `CHILD_SESSION_ROUTES`:
  - `analytics/learning-history/`, `analytics/recommendations/`, `analytics/skill-trends/`,
    `analytics/subject-summary/` (LAE-00, GET-only)
  - `quest-journal/` (QPE-12, GET-only)
  - `quests/<slug>/objectives/<slug>/complete/` (QPE, POST)
- `lai/apps/progression/tests/test_world_change_audit.py`: added QPE objective-complete
  to `CHILD_WRITE_ROUTES` (the audited child write surface for security review)
- `docs/platform/PARENT_CONSENT_PRIVACY_DESIGN.md` section 3.1: documented 3 new LAE models
  (`analytics.LearningHistoryEntry`, `analytics.SubjectSnapshot`, `analytics.LearningRecommendation`)
  per the G9 child-data inventory requirement

### Phase 4 — Full-suite security fixes (commits 889933b3, f5027b20, e443bcbf)

Four integration failures found in full Django suite run (`lai/`) and fixed:

1. **analytics and quests apps in admin** (`889933b3`): `ChildOwnedModel` subclasses
   (`QuestProgress`, `LearningHistoryEntry`, `SubjectSnapshot`, `LearningRecommendation`) were
   registered in Django admin, violating ADR-039 / LAI-CHILD-001. Removed all 4 registrations.

2. **living_world and cape missing from admin app_label allowlist** (`f5027b20`, `e443bcbf`):
   LWE-00 and CAPE-00 added staff-authored content models to Django admin — all explicitly
   non-child-data. The two security audit tests (`test_django_admin.py` and
   `test_sessions.py::TestChildIsolation`) had not been updated for DS9 engines.

3. **Tenant isolation — unscoped LWE routes** (`e443bcbf`): LWE-00 added
   `api/v1/living-world/profiles/…` routes that use `IsAuthenticated` but carry no
   `child_id` and no `ChildScopedMixin`. Added to `PARENT_SCOPED` set in
   `test_tenant_isolation.py` (authenticated-only, non-child-specific content).

4. **ChildProfile accessed directly in management command** (`e443bcbf`):
   `rebuild_lae_history` used `ChildProfile.objects` directly, violating the services-only rule
   checked by `test_child_profiles_are_only_queried_through_the_services_module`. Fixed by
   replacing with `apps.users.services.child_profile_for_system()` per child ID.

### Trello note

Trello update deferred: Trello MCP server unavailable during this integration session (`uvx` not in PATH). Owner should update each DS9-00 engine ticket (DS9-QPE, DS9-NBDE, DS9-LWE, DS9-OIE, DS9-LAE, DS9-CAPE) to record:
- Branch: `integration/deep-space-nine`
- Base SHA: `5f871cecc0`
- Latest integration SHA: `f5027b20`
- PR: #561

### Pre-merge gates (DRAFT until resolved)

- [x] Ruff lint/format: PASS (1175 files, all checks passed)
- [x] React TypeScript: PASS, 0 errors
- [x] React unit tests: 8456 passed, 0 failures
- [x] Game engine TypeScript: PASS, 0 errors
- [x] Game engine tests: 1282 passed, 0 failures
- [x] Security audit tests (3 drift guards + admin audit): PASS after Phase 3 and 4 fixes
- [x] G9 privacy inventory: 3 LAE models documented in PARENT_CONSENT_PRIVACY_DESIGN.md
- [x] Full Django test suite (all `lai/` apps): **9222 passed, 0 genuine failures, 4 skipped** (38:46); 4 real integration failures fixed in Phase 4 (commits 889933b3, f5027b20, e443bcbf)
- [ ] Owner review of `docs/status/2026-12-17-ds9-00-owner-qa-checklist.md`
- [ ] ADR-091 through ADR-096 accepted by owner
- [ ] Trello: update DS9 engine tickets with branch, base SHA, PR #561
- [ ] NGE Phase 3 (PR #549) must land in `main` first OR owner confirms DS9 merges independently
