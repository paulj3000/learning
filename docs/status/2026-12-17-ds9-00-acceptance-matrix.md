## DS9-00: Deep Space Nine — Consolidated Functional Acceptance Matrix

**Integration branch:** `integration/deep-space-nine`  
**Integration commit:** `96bdd847` (stub audit) / latest push: `85c8cc4d` + subsequent  
**PR:** #561 (DRAFT)  
**Date:** 2026-12-17  
**Engines:** QPE (ADR-091), NBDE (ADR-092), LWE (ADR-093), OIE (ADR-094), LAE (ADR-095), CAPE (ADR-096)

---

## 1. Integration health

| Check | Command | Result |
|---|---|---|
| Django system check | `python lai/manage.py check` | **PASS** — 0 issues |
| Migration consistency | `makemigrations --check` | **PASS** — No changes detected |
| DS9 unit tests | `POSTGRES_DB=lai_ds9b pytest [DS9 test paths]` | **182 passed, 0 failures** |
| NBDE full suite | `POSTGRES_DB=lai_ds9b pytest lai/apps/npcs/tests/` | **560 passed, 0 failures** |
| Game engine tests | `npx vitest run` (from `game/`) | **1282 passed** in 97 files |
| Game TypeScript | `tsc --noEmit` (from `game/`) | **PASS** — 0 errors |
| React TypeScript | `tsc --noEmit` (from `react/`) | **PASS** — 0 errors |
| React unit tests | `vitest run` (from `react/`) | **8456 passed, 0 failures** |
| Ruff lint | `ruff check lai/` | **PASS** — All checks passed (1175 files) |
| Ruff format | `ruff format --check lai/` | **PASS** — 1175 files already formatted |
| Full Django suite (DS9+security audit) | `pytest lai/apps/analytics/ cape/ living_world/ npcs/ quests/ [3 audit tests]` | **1135 passed, 0 genuine failures** (1 spurious DB-interrupt failure confirmed clean on rerun) |
| Security audit tests | `pytest test_child_session_routes.py test_child_data_inventory.py test_world_change_audit.py` | **PASS** — 3 DS9 registration fixes applied; all pass |

---

## 2. Cross-engine integration status

### QPE × NBDE (quest-NPC dialogue triggers)
- **Status:** Stubs wired, safe defaults active
- **Evidence:** `lai/apps/npcs/nge_adapters.py` — `QPEEMLAdapter.mechanic_outcome_to_objective_id()` returns None (permissive)
- **Path to full:** QPE-07 / NBDE Phase 2 integration ticket post-DS9 merge

### QPE × LWE (world-state prerequisites)
- **Status:** Functional via `progression.services.world_change_keys` (working path)
- **Evidence:** `QPEWSEAdapter.check_world_state_prerequisites()` reads `progression.WorldChange` directly
- **Path to full:** WSE adapter replacement when ADR-087 merges (NGE track)

### NBDE × LWE (NPC scheduling uses world context)
- **Status:** Integrated — season, TOD, weather context flows into NPC dialogue selection
- **Evidence:** `lai/apps/npcs/tests/test_lwe_adapter.py` — 17 tests, all pass
- **Notes:** `docs/nbde/NBDE-00-lwe-compatibility.md` documents the integration contract

### QPE × NBDE (quest events inform NPC adapter)
- **Status:** Integrated — `test_qpe_adapter.py` covers QPE→NBDE event propagation
- **Evidence:** `lai/apps/npcs/tests/test_qpe_adapter.py` — 20 tests, all pass

### CAPE × DS9 engines (content registry)
- **Status:** All 5 DS9 engines registered with `contract_version="1.0"`
- **Evidence:** `lai/apps/cape/contracts.py` updated; `test_contracts.py::test_ds9_engines_have_stable_contract_version` passes
- **Path to full:** Per-engine `validation_hook` / `dependency_hook` deferred

### LAE × education (skill evidence aggregation)
- **Status:** Integrated — `SkillEvidence.post_save` signal triggers LAE history update
- **Evidence:** `lai/apps/analytics/tests/test_signals.py` — 3 signal tests, all pass

### OIE × game engine (interactable registry)
- **Status:** TypeScript contracts verified independently; Django service registry tested
- **Evidence:** `test_qpe_service.py` / OIE Django tests (via full-suite agent)

---

## 3. Engine-by-engine acceptance summary

### QPE — Quest and Progression Engine (ADR-091)

| Ticket | Requirement | Status |
|---|---|---|
| QPE-01 | Architecture audit | PASS |
| QPE-02 | ADR-091 boundary | PASS (Proposed) |
| QPE-03 | Quest lifecycle/state | PASS |
| QPE-04 | Objective registry/evaluation | PASS |
| QPE-05 | Prerequisites, dependency graph | PASS |
| QPE-06 | Rewards/scoring integration | DEFERRED (NGE ADR-086) |
| QPE-07 | Engine integration contracts | DEFERRED (NGE ADR-087/088) |
| QPE-08 | NGE integration | DEFERRED (NGE finalization) |
| QPE-09 | Realm migration matrix | DEFERRED (follow-on ticket) |
| QPE-10 | Player data preservation | PASS |
| QPE-11 | Django Admin | PASS |
| QPE-12 | Quest Journal API | PASS |
| QPE-13 | Cross-realm progression demo | DEFERRED (QPE-09 required) |
| QPE-14 | Security, tenant isolation | PASS (ChildScopedAPIView; isolation tests) |
| QPE-15 | Documentation | PASS |
| QPE-16 | Owner QA checklist | PASS (`docs/status/2026-12-17-QPE-00-owner-qa-checklist.md`) |

**QPE tests:** `test_qpe_service.py` (15 tests), `test_qpe_isolation.py` (20 tests) = **35 passed**

---

### NBDE — NPC Behavior and Dialogue Engine (ADR-092)

| Ticket | Requirement | Status |
|---|---|---|
| NBDE-01 | Architecture audit | PASS (`docs/nbde/NBDE-00-architecture-audit.md`) |
| NBDE-02 | ADR-092 | PASS (Reserved; full text at `docs/nbde/ADR-092-nbde.md`) |
| NBDE-03 | NPC runtime (scene, age, variant) | PASS |
| NBDE-04 | LWE compatibility | PASS (`docs/nbde/NBDE-00-lwe-compatibility.md`) |
| NBDE-05 | QPE integration | PASS (`docs/nbde/NBDE-00-qpe-integration.md`) |
| NBDE-06 | NGE integration stubs | PASS (stubs documented, safe defaults) |
| NBDE-07 | Migration matrix | PASS (`docs/nbde/NBDE-00-migration-matrix.md`) |
| NBDE-08 | Engine integration matrix | PASS (`docs/nbde/NBDE-00-engine-integration-matrix.md`) |
| NBDE-09 | Owner QA checklist | PASS (`docs/nbde/NBDE-00-owner-qa-checklist.md`) |
| NBDE-X | NGE integration matrix | PASS (`docs/nbde/NBDE-00-nge-integration-matrix.md`) |

**NBDE tests:** `test_lwe_adapter.py` (17 tests), `test_qpe_adapter.py` (20 tests) = **37 DS9 integration tests**  
**Full NBDE suite:** see full-suite agent results

---

### LWE — Living World Engine (ADR-093)

All 18 LWE requirements: **PASS** (see `docs/status/2026-12-17-lwe-00-living-world-engine.md`)

Key items:
- World clock (4 modes, 7 TOD bands) — PASS
- Day/night, weather, atmospheric effects — PASS
- Realm environment configuration — PASS (Welcome Harbor, Treasure Rush, North Pole, Firepeak profiled)
- Existing realm adoption (requirement 18) — PASS
- Tenant/child isolation — PASS
- Django Admin — PASS

---

### OIE — Object Interaction Engine (ADR-094)

See `docs/status/2026-12-17-oie-00-object-interaction-engine.md` for full matrix.

Key items:
- Interactable registry (TypeScript + Django) — PASS
- Focus system — PASS
- React `useInteractAction` hook — PASS
- Realm adoption (OIE-05 through OIE-11) — DEFERRED (Phase 1 follow-on tickets)
- Cross-engine contracts (OIE-12/13/14) — DEFERRED (Phase 2 follow-on tickets)
- Reference demonstrations (OIE-18 to OIE-22) — DEFERRED

---

### LAE — Learning Analytics Engine (ADR-095)

All 53 LAE tests: **PASS** (see `docs/status/2026-12-17-lae-00-learning-analytics-engine.md`)

Key items:
- History entries, subject snapshots, recommendations — PASS
- Signal handler (SkillEvidence → history) — PASS
- API views (child-scoped, family isolated) — PASS
- Cross-family rejection — PASS (all authorization tests pass)

---

### CAPE — Content Authoring and Publishing Engine (ADR-096)

86 CAPE tests: **PASS** (see `docs/status/2026-12-17-cape-00-content-authoring-publishing-engine.md`)

Key items:
- Content registry — PASS
- Publication batches/workflow — PASS
- DS9 engine stubs upgraded to `contract_version="1.0"` — PASS
- CAPE-09/10/15/16/17 (DS9 engine integration): **INTEGRATED** (engines merged, hooks deferred)
- CAPE-08 (scene authoring): BLOCKED (LAI-0805)
- CAPE-07/13/14 (template schema, DAD, ALE): Owner decisions required

---

## 4. Security and isolation verification

| Check | Status | Evidence |
|---|---|---|
| All DS9 API views use `ChildScopedAPIView` | PASS | `analytics/views.py`, `quests/views.py`, `living_world/views.py` |
| Cross-family rejection (analytics) | PASS | `test_api.py::test_cross_family_rejected` / `test_parent_a_cannot_access_family_b_child` |
| Cross-family rejection (quests) | PASS | `test_qpe_isolation.py` |
| Child isolation (LAE history) | PASS | `test_services.py::test_child_isolation` |
| No child free-text in logs | PASS | No `logging.*child*` or free-text evidence in DS9 models |
| Staff-only content authoring | PASS | `RealmEnvironmentProfile.published_by` FK to `settings.AUTH_USER_MODEL` |
| CAPE admin permissions | PASS | `test_security.py` (CAPE tests) |

---

## 5. Migration verification

| Check | Status |
|---|---|
| `living_world/migrations/0001_initial.py` uses `settings.AUTH_USER_MODEL` | PASS |
| `analytics/migrations/0001_initial.py` index names ≤30 chars | PASS |
| `cape/migrations/0002` captures model drift (unique_together vs named constraints) | PASS |
| `makemigrations --check` clean | PASS |
| All migrations apply cleanly to fresh `lai_ds9b` DB | PASS (via pytest DB creation) |

---

## 6. Remaining blockers for main merge

| Blocker | Owner | Notes |
|---|---|---|
| NGE Phase 3 (PR #549) must land first | Owner decision | DS9 built on main; NGE not yet in main |
| ADR-091 to ADR-096 Accepted status | Owner | Currently Proposed/Reserved |
| Full lint/format pass (ruff, prettier) | Automated | Running via full-suite agent |
| React + TS type-checks | Automated | Running via frontend-checks agent |
| Full Django test suite (all apps) | Automated | Running via full-suite agent |
| OIE realm adoption (OIE-05 to OIE-11) | Follow-on tickets | Not blocking main merge |
| QPE/NBDE/LAE/LWE NGE integration | Follow-on tickets | Stubs safe; not blocking |
| CAPE validation/dependency hooks | Follow-on tickets | Registered; hooks deferred |
