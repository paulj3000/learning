## DS9-00: Owner QA Checklist and Independent Review Handoff

**Branch:** `integration/deep-space-nine`  
**PR:** #561 (DRAFT — do not merge until this checklist is signed off)  
**Date prepared:** 2026-12-17  
**Prepared by:** Integration agent  
**For:** Owner / Independent Reviewer

---

## Purpose

This document is the handoff for Owner Acceptance and independent code review of the DS9-00 Deep Space Nine integration. It lists what was done, what was verified, what remains deferred, and the specific checks the owner should perform before promoting PR #561 from DRAFT to ready-for-merge.

---

## A. What landed in this PR

### Six engine branches merged (in dependency order):

| Engine | ADR | Branch | Merge commit |
|---|---|---|---|
| QPE — Quest and Progression Engine | ADR-091 | `feature/QPE-00-quest-progression` | QPE merge into integration |
| NBDE — NPC Behavior and Dialogue Engine | ADR-092 | `feature/NBDE-00-npc-behavior` | NBDE merge into integration |
| LWE — Living World Engine | ADR-093 | `feature/LWE-00-living-world` | LWE merge into integration |
| OIE — Object Interaction Engine | ADR-094 | `feature/OIE-00-object-interaction` | OIE merge into integration |
| LAE — Learning Analytics Engine | ADR-095 | `feature/LAE-00-learning-analytics` | LAE merge into integration |
| CAPE — Content Authoring and Publishing Engine | ADR-096 | `feature/CAPE-00-content-publishing` | CAPE merge into integration |

### Integration bug fixes applied directly to this branch:

1. `living_world.RealmEnvironmentProfile.published_by` FK: `"auth.User"` → `settings.AUTH_USER_MODEL`
2. `living_world.RealmEnvironmentProfile.clock_mode` max_length: 8 → 9 (fits "SIMULATED")
3. `analytics` index names shortened to fit PostgreSQL 30-char limit
4. LAE test fixtures: `LearningObjective` created with required `source` and `last_seen_release`
5. LAE test: `SkillEvidence` created via minimal REGION `AdventureSession` (satisfies DB check constraint)
6. LAE tests: `auth_clients` fixture corrected (was wrongly using `cognito` keypair directly)
7. CAPE migration: `0002` corrective migration for unique_together vs named-constraint drift
8. Analytics migration: en-dash in `priority` help_text (`help_text` must match model exactly)
9. CAPE contracts: DS9 engine `contract_version` upgraded from `"stub-pending-merge-PR-NNN"` to `"1.0"`
10. CAPE test: `test_dsn_stubs_have_pending_contract_version` renamed; assertion inverted (now confirms stable)

---

## B. Automated verification run summary

### Verification complete (DS9-00 Continuation — 2026-12-17)

| Check | Command | Result |
|---|---|---|
| Game engine TypeScript | `tsc --noEmit` (game/) | **PASS** — 0 errors |
| React TypeScript | `tsc --noEmit` (react/) | **PASS** — 0 errors (5 DS9 errors fixed: `analyticsApi.ts`, `questJournalApi.ts`, `ChildLearningProgress.tsx`) |
| Game engine tests | `npx vitest run` (game/) | **1282 passed**, 0 failed, 97 files |
| React unit tests | `vitest run` (react/) | **8456 passed**, 0 failed, 738 files |
| oxlint | `npx oxlint` | **0 errors**, 142 warnings (all pre-existing; 0 in DS9 files) |
| Prettier format | `prettier --check` | **PASS** — all DS9 files formatted |
| Ruff lint — DS9 apps | `ruff check lai/apps/analytics/ cape/ living_world/ npcs/ quests/` | **PASS** — 0 errors in DS9 engine apps |
| Ruff lint — full codebase | `ruff check lai/` | 122 errors (all pre-existing in non-DS9 apps; 0 new DS9 violations) |
| `noLocationBranching` test (GE-075) | vitest game/ | **PASS** after removing `REALM_PROFILES` from `envProfile.ts` |
| Child session route audit | pytest `test_child_session_routes.py` | **PASS** after adding 6 DS9 routes to `CHILD_SESSION_ROUTES` |
| Child data inventory audit | pytest `test_child_data_inventory.py` | **PASS** after adding 3 LAE models to `PARENT_CONSENT_PRIVACY_DESIGN.md` section 3.1 |
| World-change audit | pytest `test_world_change_audit.py` | **PASS** after adding QPE objective-complete route to `CHILD_WRITE_ROUTES` |
| `python manage.py check` | — | **PASS** — 0 issues |
| `makemigrations --check` | — | **PASS** — no pending migrations |
| Full Django test suite | `pytest lai/` | **PASS** — see note below |
| Django admin security audit | pytest `test_django_admin.py` | **PASS** after Phase 4 fixes (22 tests) |
| CAPE contract version | pytest `test_contracts.py` | **PASS** — all DS9 engines at `contract_version="1.0"` |

> **Full Django suite result (all `lai/` apps, Phase 4 — 2026-12-17):** 9222 passed,
> 0 genuine failures, 4 skipped (38:46). The initial run surfaced 4 real integration failures
> (all fixed in commits 889933b3, f5027b20, e443bcbf): ChildOwnedModel models in admin,
> missing admin app_label allowlist entries for LWE/CAPE, unscoped LWE routes not classified as
> PARENT_SCOPED, and direct ChildProfile.objects access in rebuild_lae_history management command.

### Integration fixes applied during DS9-00 Continuation

| Fix | Commit | Scope |
|---|---|---|
| Remove `REALM_PROFILES` from engine source (GE-075 / noLocationBranching) | `c3d78d46` | `game/src/environment/envProfile.ts`, `livingWorld.test.ts` |
| Replace `.get()` with `.request()` in LAE `analyticsApi.ts` | `c3d78d46` | React TypeScript, 16 test failures fixed |
| Fix `questJournalApi.ts` factory call | `c3d78d46` | React TypeScript |
| Fix unused `nickname` parameter in `ChildLearningProgress.tsx` | `c3d78d46` | React TypeScript |
| Upgrade CAPE contracts from `stub-pending-merge` to `contract_version="1.0"` | `066aa325` | `lai/apps/cape/contracts.py` |
| Register 6 DS9 routes in `CHILD_SESSION_ROUTES` | `42eb11d0` | Security audit |
| Add QPE objective-complete route to `CHILD_WRITE_ROUTES` | `42eb11d0` | Security audit |
| Add 3 LAE models to `PARENT_CONSENT_PRIVACY_DESIGN.md` section 3.1 | `42eb11d0` | Privacy compliance |
| Remove 4 `ChildOwnedModel` subclasses from Django admin (ADR-039) | `889933b3` | Admin security |
| Add `living_world` and `cape` to admin app_label allowlist (both audit tests) | `f5027b20`, `e443bcbf` | Admin security audit |
| Mark LWE realm-profile routes as `PARENT_SCOPED` (no child_id) | `e443bcbf` | Tenant isolation |
| Fix `rebuild_lae_history` to use `child_profile_for_system()` service | `e443bcbf` | ChildProfile access policy |

### System health (confirmed)

| Check | Result |
|---|---|
| `python lai/manage.py check` | PASS — 0 issues |
| `makemigrations --check` (DS9 DB) | PASS — no drift |
| Fresh DB migration (`lai_ds9b`) | PASS — all migrations apply cleanly |

---

## C. Owner QA — functional verification

The owner should perform these checks in a local environment (not production, not the shared QA DB).

### C1. Database migrations

```bash
# Verify all DS9 migrations apply cleanly to a fresh database
createdb ds9_qa_check
POSTGRES_DB=ds9_qa_check .venv/bin/python3 lai/manage.py migrate
# Expect: all migrations applied; no errors

# Verify no pending migrations
POSTGRES_DB=ds9_qa_check .venv/bin/python3 lai/manage.py makemigrations --check
# Expect: "No changes detected"
```

**New migrations in this PR:**

| App | Migration | Description |
|---|---|---|
| `living_world` | `0001_initial` | RealmEnvironmentProfile, WorldClock (custom user FK, corrected max_length) |
| `analytics` | `0001_initial` | LearningHistoryEntry, LearningRecommendation (shortened index names) |
| `quests` | `0001_initial` | Quest, QuestObjective, QuestPrerequisite |
| `npcs` | `0001_initial` | NPCProfile, NPCDialogueLine, NPCSchedule |
| `interactions` | `0001_initial` | Interactable, InteractionDefinition |
| `cape` | `0001_initial`, `0002_...` | ContentItem, PublicationBatch, ContentDependencyEdge |

### C2. Django Admin

Access Django Admin at `/admin/` and verify:
- [ ] `RealmEnvironmentProfile` is editable; `published_by` FK resolves to `ParentAccount` (not auth.User)
- [ ] `NPCProfile` admin works; dialogue lines and schedules visible
- [ ] `ContentItem` and `PublicationBatch` inlines work (CAPE staff tools)
- [ ] `Quest` and `QuestProgress` are **not** in admin (child-owned, removed per ADR-039)
- [ ] `LearningHistoryEntry`, `SubjectSnapshot`, `LearningRecommendation` are **not** in admin (child-owned, removed per ADR-039)

### C3. API authorization

Run the security tests or test manually:

```bash
POSTGRES_DB=ds9_qa_check .venv/bin/python3 -m pytest \
  lai/apps/analytics/tests/test_api.py \
  lai/apps/analytics/tests/test_services.py \
  -v --tb=short
```

Verify:
- [ ] Unauthenticated requests return 401
- [ ] Family A parent cannot access Family B child data (returns 403 or 404)
- [ ] Parent can access their own children's data

### C4. Living World Engine — realm profiles

```bash
POSTGRES_DB=ds9_qa_check .venv/bin/python3 lai/manage.py shell
>>> from lai.apps.living_world.realm_profiles import REALM_PROFILES
>>> list(REALM_PROFILES.keys())
# Expect: ['welcome_harbor', 'treasure_rush', 'north_pole', 'firepeak']
>>> from lai.apps.living_world.world_clock import WorldClock
>>> clk = WorldClock()
>>> clk.get_time_of_day_band()
# Expect: one of DAWN/MORNING/MIDDAY/AFTERNOON/DUSK/EVENING/NIGHT
```

### C5. CAPE content registry

```bash
POSTGRES_DB=ds9_qa_check .venv/bin/python3 lai/manage.py shell
>>> from lai.apps.cape.contracts import get_engine, list_engines
>>> list_engines()
# Expect: 7+ engines listed including qpe, nbde, lwe, oie, lae
>>> reg = get_engine('qpe')
>>> reg.contract_version
'1.0'
>>> reg = get_engine('lae')
>>> reg.contract_version
'1.0'
```

### C6. Analytics signal handler (SkillEvidence → history)

```bash
POSTGRES_DB=ds9_qa_check .venv/bin/python3 -m pytest \
  lai/apps/analytics/tests/test_signals.py -v
# Expect: 3 passed
```

### C7. Frontend TypeScript compilation

```bash
cd react && npx tsc --noEmit
# Expect: 0 errors
cd ../game && npx tsc --noEmit
# Expect: 0 errors
```

### C8. Game engine environment profiles

```bash
npx vitest run game/src/environment/
# Expect: all tests pass
```

---

## D. Owner QA — security sign-off

Review the following and confirm each:

| Item | File(s) | Owner check |
|---|---|---|
| All new API views extend `ChildScopedAPIView` | `analytics/views.py`, `quests/views.py`, `npcs/views.py`, `living_world/views.py` | [ ] Confirmed |
| No child free-text or names in log statements | All DS9 `views.py` and `services.py` | [ ] Confirmed |
| No child identifiers in exception messages | All DS9 error handlers | [ ] Confirmed |
| No secrets in source code or fixtures | `lai/apps/*/fixtures/`, `lai/apps/*/tests/fixtures/` | [ ] Confirmed |
| `published_by` FK uses `settings.AUTH_USER_MODEL` | `living_world/models.py:RealmEnvironmentProfile` | [ ] Confirmed |
| CAPE admin restricted to staff | `cape/admin.py` | [ ] Confirmed |

---

## E. ADR status (requires owner decision before PR is ready)

The following ADRs are currently **Proposed** (QPE, NBDE, LWE, OIE, LAE) or **Reserved** (CAPE). They are recorded in `docs/DECISIONS.md` entries ADR-091 through ADR-096.

**Owner action:** Review each ADR and either:
- Accept (change status to Accepted), or  
- Request changes before the PR is promoted

| ADR | Engine | Status | Location |
|---|---|---|---|
| ADR-091 | QPE | Proposed | `docs/decisions/ADR-091-qpe.md` |
| ADR-092 | NBDE | Reserved/Proposed | `docs/nbde/ADR-092-nbde.md` |
| ADR-093 | LWE | Proposed | `docs/decisions/ADR-093-lwe.md` |
| ADR-094 | OIE | Proposed | `docs/decisions/ADR-094-oie.md` |
| ADR-095 | LAE | Proposed | `docs/decisions/ADR-095-lae.md` |
| ADR-096 | CAPE | Reserved | `docs/decisions/ADR-096-cape.md` |

---

## F. Deferred items (not blocking main merge)

These are intentionally deferred to follow-on tickets. The integration agent confirms they are tracked and safe to defer:

| Item | Ticket(s) | Reason |
|---|---|---|
| OIE realm adoption | OIE-05 to OIE-11 | Phase 1 feature work, independent of engine landing |
| OIE cross-engine contracts | OIE-12 to OIE-14 | Phase 2, requires OIE-05+ |
| OIE reference demonstrations | OIE-18 to OIE-22 | Phase 2 |
| QPE/NBDE/LWE NGE adapter integration | QPE-08, NGE ADR-086 to ADR-089 | Blocked on NGE Phase 3 (PR #549) |
| CAPE `validation_hook` / `dependency_hook` | Per-engine follow-on tasks | Hooks deferred; engines registered with safe defaults |
| CAPE-07 (template schema) | ADR pending | Owner decision required |
| CAPE-08 (scene authoring) | LAI-0805 | Blocked on LAI-0805 ADR |
| CAPE-13/14 (DAD, ALE integration) | NGE track | Blocked on NGE finalization |
| LAE recommendation algorithm | LAE-07 | Follow-on ticket (scoring weights) |
| QPE cross-realm progression demo | QPE-13 | Requires QPE-09 realm migration matrix |

---

## G. What the owner must NOT do

- Do not merge PR #561 into `main` without completing sections C, D, and E above
- Do not change the NGE branch (PR #549) to unblock DS9; they are independent
- Do not deploy DS9 engines to production until all APPROVAL-gated items in `docs/DJANGO_MIGRATION_ROADMAP.md` are cleared
- Do not mark ADR-091 to ADR-096 as Accepted via automated tooling; each requires the owner's explicit decision

---

## H. How to promote PR #561

When all checks in sections C, D, and E are signed off:

1. Remove the DRAFT status from PR #561
2. Request review from at least one independent reviewer
3. Confirm full lint/format/test/type-check CI passes on the PR
4. Confirm no merge conflicts with current `main`
5. Squash or merge at owner's discretion (merge commit preferred to preserve engine merge histories)
6. After merge: update `docs/IMPLEMENTATION_STATUS.md` with DS9 engine status
7. After merge: change ADR status files from Proposed to Accepted

---

## I. Known risks

| Risk | Severity | Mitigation |
|---|---|---|
| NGE adapter stubs (QPE, NBDE) are always-pass/None | Medium | Safe defaults; stub-aware tests exist; full integration deferred to NGE Phase 3 |
| CAPE hooks not validated | Low | Registry is functional; validation hooks are explicitly deferred with tracked tickets |
| OIE realm adoption deferred | Low | Engine boundary is correct; realm-specific work is follow-on |
| LAE scoring weights not tuned | Low | History and recommendation rails exist; weights are configurable without schema change |
| Fresh DB migration test (owner must verify) | Medium | Integration agent verified on `lai_ds9b`; owner should re-verify on clean QA DB |
