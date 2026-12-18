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

### Unit tests (confirmed by integration agent)

| Suite | Tests | Result |
|---|---|---|
| DS9 Django (QPE+NBDE+LWE+OIE+LAE+CAPE) | 182 | PASS |
| Game engine (vitest) | 1282 | PASS |
| NBDE integration tests | 37 | PASS (via full-suite agent) |

### Checks in progress at time of handoff (agent-run)

| Check | Agent | Status at handoff |
|---|---|---|
| Ruff lint (`ruff check lai/`) | django-full-suite | Running |
| Ruff format (`ruff format --check lai/`) | django-full-suite | Running |
| Full Django test suite | django-full-suite | Running |
| Migration check (`makemigrations --check`) | django-full-suite | Running |
| React TypeScript (`tsc --noEmit`) | frontend-checks | Running |
| React unit tests (vitest) | frontend-checks | Running |
| ESLint | frontend-checks | Running |
| Prettier | frontend-checks | Running |

> **Owner action:** Confirm that the full-suite agent and frontend-checks agent completed with zero failures. Results are written to `docs/status/2026-12-17-ds9-00-integration.md`. If either agent reported failures, they must be fixed and re-run before marking PR #561 ready.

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
- [ ] `Quest` list and detail views work
- [ ] `NPCProfile` admin works; dialogue lines and schedules visible
- [ ] `ContentItem` and `PublicationBatch` inlines work
- [ ] `LearningHistoryEntry` read-only admin view works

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
