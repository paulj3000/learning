## CAPE-00 Content Authoring and Publishing Engine (2026-12-17, `feature/CAPE-00-content-authoring-publishing-engine`, baseline `5f871cecc0bcdf1df52123c32c6511723c847ef4`)

Status: **Development Complete (Core) — Integration Pending.**

All independently executable core requirements are implemented and tested. Cross-engine
integration with DSN engine branches (QPE PR #555, NBDE PR #556, LWE PR #557, OIE PR #558,
LAE PR #559) is deferred pending those branches' merges.

---

### Implemented

**New app `lai/apps/cape/`:**
- `contracts.py` — engine registration protocol; built-in engines registered (catalog, regions,
  education, question_studio, assets, audio, npcs, scoring); DSN engine stubs (qpe, nbde, lwe,
  oie, lae) registered as pending-merge stubs (CAPE-02).
- `models.py` — `ContentRegistryEntry` (unified content index), `PublicationBatch` / `PublicationBatchItem`
  (batch publication), `PreviewSession` (isolated staff preview), `ContentDependencyEdge`
  (cross-engine dependency graph) (CAPE-03, CAPE-24, CAPE-25, CAPE-28).
- `services/validation.py` — `CapeValidationService` delegating to per-kind `validate()` and
  engine validation hooks; `ValidationResult` with errors/warnings/info (CAPE-23).
- `services/dependency_graph.py` — `DependencyGraph` with add_edge, get_dependencies,
  get_dependents, impact_analysis, cycle detection, topological publication_order (CAPE-24).
- `services/publication.py` — `PublicationService` with create_batch, validate_batch,
  can_publish_batch, publish_batch (per-item failure isolation), add_to_batch, cancel_batch (CAPE-28).
- `services/registry.py` — `RegistryService` with index_revision, get_entry, list_drafts,
  list_by_status, refresh_from_catalog (CAPE-03).
- `services/preview.py` — `PreviewService` with start_preview, end_preview, get_active_session,
  is_draft_visible_in_preview, add_revision_to_session, cleanup_expired_sessions (CAPE-25).
- `admin.py` — Django Admin workspace: ContentRegistryAdmin (registry view, refresh action),
  PublicationBatchAdmin (validate/publish/cancel actions, item inline), PreviewSessionAdmin,
  ContentDependencyEdgeAdmin (CAPE-33).
- `migrations/0001_initial.py` — additive migration creating all CAPE models.
- `management/commands/cape_refresh_registry.py` — `cape_refresh_registry` command.
- `management/commands/cape_validate_drafts.py` — `cape_validate_drafts` command.

**Documentation:**
- `docs/cape/ADR-096-cape.md` — ADR-096 decision text (Proposed).
- `docs/cape/CAPE-00-architecture-audit.md` — architecture audit report.
- `docs/DECISIONS.md` — ADR-096 reserved; ADR-091–095 sibling branch rows added for
  sequential integrity.

**Settings:** `apps.cape` added to `INSTALLED_APPS`.

---

### Test results

54 unit tests run, **54 passed, 0 failed** (POSTGRES_DB=lai_cape):

- `test_contracts.py` — 9 tests: engine registration, DSN stubs, all_kind_ids
- `test_registry.py` — 8 tests: index_revision, idempotency, list_drafts, list_by_status
- `test_validation.py` — 8 tests: ValidationResult properties, service delegation, error cases
- `test_publication.py` — 10 tests: batch creation, validate, publish, partial failures
- `test_security.py` — 10 tests: preview session expiry, draft isolation, user scoping
- `test_dependency_graph.py` — 11 tests: edge CRUD, impact analysis, cycle detection, topo sort
- Django system check: 0 issues
- `npm run adr:check`: passed (85 decisions, 95 registry rows, 5209 references)

---

### Deferred — integration pending

| Requirement | Blocker |
|---|---|
| QPE quest template authoring integration (CAPE-09) | PR #555 unmerged |
| NBDE dialogue graph authoring integration (CAPE-10) | PR #556 unmerged |
| LWE environment profile authoring integration (CAPE-16) | PR #557 unmerged |
| OIE interactable config authoring integration (CAPE-15) | PR #558 unmerged |
| LAE analytics mapping authoring integration (CAPE-17) | PR #559 unmerged |
| Adventure template system (CAPE-07) | Owner decision on template schema required |
| Stories JSON adoption (CAPE-32 / LAI-0815) | Separate owner decision (ADR-039-style) |
| WorldRegion placement authoring (CAPE-08) | LAI-0805 open |
| Reference demonstration runtime execution (CAPE-34) | DSN engine integration required |

---

### Owner QA requirements

1. `python manage.py check` — must report 0 issues.
2. `python manage.py migrate` on a clean database — CAPE migration must apply cleanly.
3. `python manage.py cape_refresh_registry` — must report refreshed entries.
4. `python manage.py cape_validate_drafts` — must report validation results.
5. Django Admin at `/admin/cape/` — verify ContentRegistryEntry, PublicationBatch, PreviewSession,
   ContentDependencyEdge are accessible to superuser staff.
6. Run `npm run adr:check` — must pass with 0 errors.
7. Run 54 CAPE unit tests — must pass: `pytest lai/apps/cape/tests/ -v`.

---

### Ticket manifest

| Ticket | Title | Status |
|---|---|---|
| CAPE-01 | Existing content architecture audit | Done — `docs/cape/CAPE-00-architecture-audit.md` |
| CAPE-02 | ADR and public engine contracts | Done — `docs/cape/ADR-096-cape.md`, `contracts.py` |
| CAPE-03 | Centralized content registry | Done — `models.py`, `services/registry.py` |
| CAPE-04 | Content lifecycle management | Done — reuses existing `ContentRevision` lifecycle; `RegistryStatus` in models.py |
| CAPE-23 | Centralized content validation | Done — `services/validation.py` |
| CAPE-24 | Content dependency graph | Done — `services/dependency_graph.py`, `ContentDependencyEdge` |
| CAPE-25 | Authorized content preview | Done — `services/preview.py`, `PreviewSession` |
| CAPE-28 | Centralized publication engine | Done — `services/publication.py`, `PublicationBatch` |
| CAPE-33 | Administrative authoring workspace | Done — `admin.py` |
| CAPE-37 | Automated testing | Done — 54 tests, all passing |
| CAPE-05 | Realm authoring | Deferred — reuses existing catalog admin |
| CAPE-06 | Adventure authoring | Deferred — reuses existing catalog admin |
| CAPE-07 | Reusable adventure templates | Deferred — owner decision required |
| CAPE-08 | Scene authoring and object placement | Blocked by LAI-0805 |
| CAPE-09 | Quest authoring integration | Blocked by PR #555 |
| CAPE-10 | NPC and dialogue authoring integration | Blocked by PR #556 |
| CAPE-11 | Educational activity authoring | Deferred — reuses Question Studio |
| CAPE-15 | Object Interaction Engine configuration | Blocked by PR #558 |
| CAPE-16 | Living World Engine configuration | Blocked by PR #557 |
| CAPE-17 | Learning Analytics configuration | Blocked by PR #559 |
| CAPE-29 | Rollback and recovery | Done — reuses `catalog.authoring.rollback()` |
| CAPE-30 | Active adventure session compatibility | Done — reuses `catalog.authoring.body_for()` session pinning |
| CAPE-32 | Existing realm and adventure adoption | Partial — registry index via `cape_refresh_registry`; content itself unchanged |
| CAPE-34 | Reference demonstrations | Deferred — DSN integration required for full runtime demos |
| CAPE-35 | Security and multi-tenancy | Done — preview isolation, permission checks |
| CAPE-38 | Documentation and Owner QA checklist | Done — this file |
