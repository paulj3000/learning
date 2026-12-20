## CAPE-00 Content Authoring and Publishing Engine (2026-12-17, `feature/CAPE-00-content-authoring-publishing-engine`, baseline `5f871cecc0bcdf1df52123c32c6511723c847ef4`)

Status: **Development Complete (Core) — DS9 Integration Complete (PR #561).**

All independently executable core requirements are implemented, tested and verified. DS9 engine
branches (QPE, NBDE, LWE, OIE, LAE) are now merged into `integration/deep-space-nine` (PR #561,
commit `96bdd847`). CAPE contracts.py stubs updated to `contract_version="1.0"`.
CAPE-09/10/15/16/17 (DS9 engine integration items) are unblocked at the integration level;
per-engine validation and dependency hooks remain deferred implementation tasks post-merge.
Adventure template schema, DAD configuration, and Navigation Engine authoring require owner
decisions before proceeding.

---

### 36-requirement functional acceptance matrix

| # | Requirement | Status | Evidence |
|---|---|---|---|
| CAPE-01 | Existing content architecture audit | **PASS** | `docs/cape/CAPE-00-architecture-audit.md` |
| CAPE-02 | ADR and public engine contracts | **PASS** | `docs/cape/ADR-096-cape.md`; `contracts.py` registers 13 engines |
| CAPE-03 | Centralized content registry | **PASS** | `ContentRegistryEntry`; `RegistryService`; 8 registry tests |
| CAPE-04 | Content lifecycle management | **PASS** | Reuses `ContentRevision` DRAFT/SUBMITTED/PUBLISHED/SUPERSEDED/DISCARDED from `catalog.authoring`; `RegistryStatus` maps lifecycle states |
| CAPE-05 | Realm authoring | **PARTIAL** | `World`/`Location` registered as `catalog` kinds; existing `authoring_admin.py` provides per-kind editing; no duplicate CAPE UI |
| CAPE-06 | Adventure authoring | **PARTIAL** | `Adventure`/`AdventureStep` registered as `catalog` kinds; existing admin editing; session pinning via `body_for()` preserved |
| CAPE-07 | Reusable adventure templates | **PARTIAL** | `Adventure` with ContentRevision lifecycle is the versioned template; full configurable template schema deferred — owner decision required |
| CAPE-08 | Scene authoring and object placement | **BLOCKED** | Blocked by LAI-0805 (WorldRegion/spatial authoring ADR) |
| CAPE-09 | Quest authoring integration (QPE) | **INTEGRATED** | QPE merged into DS9 integration (PR #561); CAPE registry updated; validation/dependency hooks deferred |
| CAPE-10 | NPC and dialogue authoring (NBDE) | **INTEGRATED** | NBDE merged into DS9 integration (PR #561); CAPE registry updated; validation/dependency hooks deferred |
| CAPE-11 | Educational activity authoring (EML) | **PASS** | `education` registered; `ChallengeSpec` is Authorable with ContentRevision lifecycle; `challenge-spec` kind in contracts |
| CAPE-12 | Educational Mechanics Library configuration | **PASS** | `education` engine registered in contracts; `ChallengeSpec` authoring via catalog admin |
| CAPE-13 | Adaptive Learning configuration | **PARTIAL** | `question_studio` engine registered; `question_studio.adaptive` handles selection at runtime; full DAD-linked configuration deferred — owner decision required |
| CAPE-14 | Dynamic Adventure Director configuration | **PARTIAL** | No dedicated DAD app exists; adventure state engine in `adventures.engine` is deterministic/pure; DAD configuration scope deferred — owner decision required |
| CAPE-15 | Object Interaction Engine (OIE) | **INTEGRATED** | OIE merged into DS9 integration (PR #561); CAPE registry updated; validation/dependency hooks deferred |
| CAPE-16 | Living World Engine (LWE) | **INTEGRATED** | LWE merged into DS9 integration (PR #561); CAPE registry updated; validation/dependency hooks deferred |
| CAPE-17 | Learning Analytics Engine (LAE) | **INTEGRATED** | LAE merged into DS9 integration (PR #561); CAPE registry updated; validation/dependency hooks deferred |
| CAPE-18 | World State and Checkpoint compatibility | **PASS** | `catalog.authoring.body_for(session, row)` and `pin()` preserve session version pinning; CAPE publication never modifies pinned revisions; `open_sessions_using()` prevents retiring content in active sessions |
| CAPE-19 | Navigation Engine integration | **PARTIAL** | `assets/navigation_metadata.py` exists; NavigationMetadata is not Authorable; deferred — requires separate ADR |
| CAPE-20 | Asset Engine integration | **PASS** | `assets` engine registered with `content-asset` kind; `ContentAsset` is Authorable with ContentRevision lifecycle |
| CAPE-21 | Sound Manager integration | **PASS** | `audio` engine registered with `sound-cue` and `sound-release` kinds; existing SoundRelease authoring preserved |
| CAPE-22 | Optional AI-assisted content authoring | **PARTIAL** | `ai` app exists; Bedrock called only through Django; CAPE contracts include the engine; full AI-assisted authoring workflow deferred — owner decision required (not MVP) |
| CAPE-23 | Centralized content validation | **PASS** | `CapeValidationService` with `ValidationResult` (errors/warnings/info); delegates to `catalog.authoring.validate()` and engine hooks; 8 tests |
| CAPE-24 | Content dependency graph | **PASS** | `ContentDependencyEdge`; `DependencyGraph` with impact analysis, cycle detection, topological publication order; 11 tests |
| CAPE-25 | Authorized content preview | **PASS** | `PreviewSession`; `PreviewService` with `get_preview_body_for()` runtime hook; time-bounded, user-scoped, never in child APIs; 13 tests |
| CAPE-26 | Content versioning and comparison | **PASS** | `VersioningService` with `compare_revisions()`, `list_revisions()`, structural `_diff_values()`; wraps catalog.authoring; 8 tests |
| CAPE-27 | Review and approval workflow | **PASS** | `ReviewWorkflowService` wrapping `catalog.authoring` submit/withdraw/reject/reopen/publish; registry sync after each transition; 6 tests |
| CAPE-28 | Centralized publication engine | **PASS** | `PublicationService`: `publish_batch()` (dependency-ordered, idempotent), `publish_bundle_atomic()` (strict atomic), dependency-aware failure skipping; 9+8=17 tests |
| CAPE-29 | Rollback and recovery | **PASS** | `catalog.authoring.rollback()` publishes earlier body as new revision; batch cancel+recovery via new batch; tested in `test_publication_integrity.py` |
| CAPE-30 | Active adventure session compatibility | **PASS** | `catalog.authoring.body_for(session, row)` and `pin()` unmodified; CAPE publication paths call existing `authoring.publish()`; active sessions unaffected |
| CAPE-31 | Content import and export | **PASS** | `ImportExportService`: `rebuild_registry_after_import()`, `export_entries_for_engine()`, `content_adoption_report()`; wraps catalog.importer/export; 7 tests |
| CAPE-32 | Existing realm and adventure adoption | **PARTIAL** | Registry index via `cape_refresh_registry`; content unchanged; full automated adoption pending `load_content` baseline on target environment |
| CAPE-33 | Administrative authoring workspace | **PASS** | Unified Django Admin: `ContentRegistryAdmin`, `PublicationBatchAdmin` (with item inline, validate/publish/cancel actions), `PreviewSessionAdmin`, `ContentDependencyEdgeAdmin` |
| CAPE-34 | Reference demonstrations | **PARTIAL** | `content_adoption_report()` provides engine adoption view; `cape_refresh_registry` and `cape_validate_drafts` commands demonstrate registry and validation; full runtime content demos deferred pending DSN merges |
| CAPE-35 | Security and multi-tenancy | **PASS** | Preview isolation (user-scoped, time-bounded); `edit_content_draft`/`publish_content` permission checks; no child data in CAPE models; full audit records (created_by, published_by, published_at); 13 tests |
| CAPE-36 | Accessibility and performance | **PARTIAL** | Django Admin standard accessibility; DB indexes on all filter fields in models.py; `select_related("revision")` in publication queries; full WCAG audit deferred to merge verification |

---

### Publication integrity verification

| Requirement | Implementation | Test |
|---|---|---|
| Dependency-aware publication | `_get_dependency_order()` uses `DependencyGraph.publication_order()` | `test_dependency_graph_publication_order` |
| Dependent item skipped on dependency failure | `failed_stable_ids` propagation in `publish_batch()` | `test_failed_item_does_not_prevent_independent_items` |
| Atomic publication for dependent bundles | `publish_bundle_atomic()` wraps all items in one `transaction.atomic()` | `test_publish_bundle_atomic_rollback_on_failure` |
| Idempotency | Already-published revisions (`RevisionStatus.PUBLISHED`) skipped in `publish_batch()` | `test_publish_batch_idempotency_skips_published_item` |
| Failed publication recovery | New batch can be created for the same revisions | `test_failed_batch_recovery_via_new_batch` |
| Cache invalidation | Per-item `catalog.authoring.publish()` handles row-level cache invalidation | Delegated to catalog.authoring |
| Rollback | `catalog.authoring.rollback()` publishes earlier body as new revision | Existing catalog tests; documented in CAPE-29 |
| Audit records | `PublicationBatch`: `created_by`, `published_by`, `published_at`; `PublicationBatchItem`: `item_status`, `error_message`, `published_at` | `test_publish_batch_audit_records_published_by` |

---

### Preview isolation verification

| Requirement | Implementation | Evidence |
|---|---|---|
| PreviewSession connects to runtime content retrieval | `PreviewService.get_preview_body_for(preview_session, row)` | `test_get_preview_body_for_draft_in_session_takes_priority` |
| Preview cannot issue gameplay rewards | `get_preview_body_for()` only reads content bodies; no session, progression, or analytics write paths | Service has no write to `SkillProgress`, `AdventureSession`, `SkillEvidence` |
| Preview cannot modify child progression | CAPE models contain no child-owned data; `PreviewSession` is staff-only | `staff_user` fixture (is_staff=True); `TestPreviewSession.test_get_active_session_does_not_return_other_users_session` |
| Preview never surfaces in child gameplay APIs | `get_preview_body_for()` is a staff-only service; child APIs call `catalog.authoring.body_for()` which does not check PreviewSession | Architecture: child APIs do not import `apps.cape.services.preview` |
| Preview generates no learning analytics | Service is read-only; no AI pipeline calls | No Bedrock/Polly calls in preview service |

---

### Existing authoring system integration

| System | Location | CAPE relationship | Evidence |
|---|---|---|---|
| ADR-047 ContentRevision lifecycle | `catalog.authoring` | Reused, not replaced | `ReviewWorkflowService` delegates entirely; `PublicationService` calls `authoring.publish()` |
| Catalog authoring | `catalog.authoring.validate()`, `create_draft()`, etc. | Delegated to by `CapeValidationService` | `services/validation.py:64` |
| Question Studio | `apps.question_studio` | Registered in contracts as `question_studio` engine | `contracts.py:121` |
| NPC Manager | `apps.npcs` | Registered in contracts as `npcs` engine | `contracts.py:153` |
| Asset Manager + license provenance | `apps.assets` | Registered as `assets` engine; `ContentAsset.provenance` field from migration `0011_content_asset_provenance` | `contracts.py:132`; migration dependency |
| Sound Manager | `apps.audio` | Registered as `audio` engine with sound-cue/sound-release kinds | `contracts.py:142` |
| Navigation Engine | `apps.assets.navigation_metadata` | Not Authorable; deferred | CAPE-19 PARTIAL |
| Versioning and rollback | `catalog.authoring.revisions_for()`, `rollback()` | Wrapped by `VersioningService` | `services/versioning.py` |
| Session version pinning | `catalog.authoring.body_for()`, `pin()` | Unchanged; CAPE `get_preview_body_for()` falls back to it | `services/preview.py:135` |

---

### Adventure template audit (CAPE-07)

The existing `Adventure` model (`catalog/models.py:322`) is the adventure template:
- **Versioned**: via `ContentRevision` with Authorable mixin (ADR-047)
- **Importable**: via `load_content` and `catalog.importer`
- **Configurable fields**: `slug`, `title`, `version`, `world`, `location`, `age_bands`, `entry_step_id`, `skill_domain`, `skill_level`
- **Steps**: `AdventureStep` with `step_type`, `objective_ids`, `position`
- **Body JSON**: stored in `ContentRevision.body`; session-pinned via `body_for()`

No new template model is needed. The smallest backward-compatible extension is:
1. Add a `is_template` boolean to `Adventure` (flag adventures that serve as reusable bases)
2. Add a CAPE `clone_adventure_as_draft()` method in `services/versioning.py`

**Owner decision required before implementing**: whether template flagging belongs in the `Adventure` model or as a separate `AdventureTemplate` record.

---

### Test results

**86 unit tests, 86 passed, 0 failed** (`POSTGRES_DB=lai_cape python -m pytest lai/apps/cape/tests/ -v`):

| File | Tests | Coverage |
|---|---|---|
| `test_contracts.py` | 8 | Engine registration, DSN stubs, all_kind_ids |
| `test_dependency_graph.py` | 11 | Edge CRUD, impact analysis, cycle detection, topological sort |
| `test_import_export.py` | 7 | Registry rebuild, engine export, adoption report (CAPE-31) |
| `test_publication.py` | 9 | Batch creation, validate, publish, partial failures |
| `test_publication_integrity.py` | 8 | Atomicity, idempotency, rollback, dependency order, audit records |
| `test_registry.py` | 8 | index_revision, idempotency, list_drafts, list_by_status |
| `test_review_workflow.py` | 6 | submit/reject/withdraw/reopen/publish delegation, registry sync safety (CAPE-27) |
| `test_security.py` | 13 | Preview isolation, session expiry, user scoping, runtime preview hook (CAPE-25, CAPE-35) |
| `test_validation.py` | 8 | ValidationResult properties, service delegation, error cases |
| `test_versioning.py` | 8 | compare_revisions, diff detection, list by version (CAPE-26) |

**Django system check:** 0 issues (`python lai/manage.py check`)
**`npm run adr:check`:** passed (85 decisions, 95 registry rows, 5216 references)

---

### Deferred — pending owner decisions

| Ticket | Requirement | Blocker |
|---|---|---|
| CAPE-09 | QPE validation/dependency hooks | Post-integration implementation task (engines merged) |
| CAPE-10 | NBDE validation/dependency hooks | Post-integration implementation task (engines merged) |
| CAPE-15 | OIE validation/dependency hooks | Post-integration implementation task (engines merged) |
| CAPE-16 | LWE validation/dependency hooks | Post-integration implementation task (engines merged) |
| CAPE-17 | LAE validation/dependency hooks | Post-integration implementation task (engines merged) |
| CAPE-08 | Scene and object placement authoring | LAI-0805 (WorldRegion ADR) open |
| CAPE-07 | Full adventure template schema | Owner decision required |
| CAPE-13 | Adaptive Learning configuration | Owner decision required |
| CAPE-14 | Dynamic Adventure Director configuration | Owner decision required |
| CAPE-19 | Navigation Engine authoring | Separate ADR required |
| CAPE-22 | AI-assisted content authoring | Owner decision required (not MVP) |
| CAPE-34 | Full runtime reference demonstrations | NGE merge required (PR #549) |

---

### Owner QA checklist

1. `python lai/manage.py check` — must report 0 issues
2. `python lai/manage.py migrate` on a clean database — CAPE migration applies cleanly
3. `python lai/manage.py cape_refresh_registry` — reports refreshed entries
4. `python lai/manage.py cape_validate_drafts` — reports validation results per draft
5. Django Admin at `/admin/cape/` — verify ContentRegistryEntry, PublicationBatch, PreviewSession, ContentDependencyEdge accessible to superuser staff with validate/publish/cancel actions
6. `npm run adr:check` — passes (0 errors)
7. `POSTGRES_DB=lai_cape python -m pytest lai/apps/cape/tests/ -v` — 86 tests, 86 passed
8. Verify `publish_bundle_atomic()` rolls back atomically by reviewing `test_publish_bundle_atomic_rollback_on_failure`
9. Verify preview runtime hook `get_preview_body_for()` is accessible only to staff routes (no child API imports `apps.cape.services.preview`)

---

### Outstanding owner decisions

| Decision | Context |
|---|---|
| Adventure template schema | Whether `is_template` flag goes on `Adventure` or as a separate `AdventureTemplate` record |
| Adaptive Learning configuration scope | Whether adaptive difficulty configuration is authored as a CAPE kind or remains runtime-only in `question_studio.adaptive` |
| Dynamic Adventure Director scope | Whether a DAD configuration kind is needed in CAPE or if deterministic `adventures.engine` is sufficient |
| Navigation Engine authoring | Whether `NavigationMetadata` should become Authorable with ContentRevision lifecycle (requires ADR) |
| AI-assisted authoring | Scope and permissions for AI-generated content suggestions via Bedrock in the CAPE workspace |

---

### Trello synchronization

Trello API access unavailable in this session. Complete repository-based manifest below for synchronization.

---

### Full 38-ticket manifest

| Ticket | Title | Status |
|---|---|---|
| CAPE-01 | Existing content architecture audit | Done — `docs/cape/CAPE-00-architecture-audit.md` |
| CAPE-02 | ADR and public engine contracts | Done — `docs/cape/ADR-096-cape.md`, `contracts.py` (13 engines) |
| CAPE-03 | Centralized content registry | Done — `models.py`, `services/registry.py`, 8 tests |
| CAPE-04 | Content lifecycle management | Done — reuses `ContentRevision` lifecycle; `RegistryStatus` maps in models.py |
| CAPE-05 | Realm authoring | Deferred — reuses existing catalog admin (World/Location kinds registered) |
| CAPE-06 | Adventure authoring | Deferred — reuses existing catalog admin (Adventure/AdventureStep registered) |
| CAPE-07 | Reusable adventure templates | Partial — Adventure+ContentRevision is the versioned template; full schema decision deferred |
| CAPE-08 | Scene authoring and object placement | Blocked — LAI-0805 open |
| CAPE-09 | Quest authoring integration (QPE) | Integrated — QPE merged (DS9 PR #561); validation hooks deferred |
| CAPE-10 | NPC and dialogue authoring (NBDE) | Integrated — NBDE merged (DS9 PR #561); validation hooks deferred |
| CAPE-11 | Educational activity authoring (EML) | Done — education engine registered; ChallengeSpec is Authorable |
| CAPE-12 | Educational Mechanics Library configuration | Done — education engine + challenge-spec kind in contracts |
| CAPE-13 | Adaptive Learning configuration | Partial — question_studio registered; adaptive configuration scope deferred |
| CAPE-14 | Dynamic Adventure Director configuration | Partial — no DAD app; scope deferred to owner decision |
| CAPE-15 | Object Interaction Engine (OIE) | Integrated — OIE merged (DS9 PR #561); validation hooks deferred |
| CAPE-16 | Living World Engine (LWE) | Integrated — LWE merged (DS9 PR #561); validation hooks deferred |
| CAPE-17 | Learning Analytics Engine (LAE) | Integrated — LAE merged (DS9 PR #561); validation hooks deferred |
| CAPE-18 | World State and Checkpoint compatibility | Done — body_for()/pin() unmodified; documented |
| CAPE-19 | Navigation Engine integration | Partial — NavigationMetadata not Authorable; deferred |
| CAPE-20 | Asset Engine integration | Done — assets engine registered; ContentAsset is Authorable |
| CAPE-21 | Sound Manager integration | Done — audio engine registered with sound-cue/sound-release kinds |
| CAPE-22 | Optional AI-assisted content authoring | Partial — ai app exists; full workflow deferred to owner decision |
| CAPE-23 | Centralized content validation | Done — `services/validation.py`, ValidationResult, 8 tests |
| CAPE-24 | Content dependency graph | Done — `services/dependency_graph.py`, ContentDependencyEdge, 11 tests |
| CAPE-25 | Authorized content preview | Done — `services/preview.py` with runtime hook `get_preview_body_for()`, 13 tests |
| CAPE-26 | Content versioning and comparison | Done — `services/versioning.py`, VersioningService, 8 tests |
| CAPE-27 | Review and approval workflow | Done — `services/review_workflow.py`, ReviewWorkflowService, 6 tests |
| CAPE-28 | Centralized publication engine | Done — `services/publication.py` with atomic + ordered publish, 9+8=17 tests |
| CAPE-29 | Rollback and recovery | Done — reuses `catalog.authoring.rollback()`; batch cancel+recovery tested |
| CAPE-30 | Active adventure session compatibility | Done — reuses `catalog.authoring.body_for()` session pinning; unmodified |
| CAPE-31 | Content import and export | Done — `services/import_export.py`, ImportExportService, 7 tests |
| CAPE-32 | Existing realm and adventure adoption | Partial — registry index via `cape_refresh_registry`; content itself unchanged |
| CAPE-33 | Administrative authoring workspace | Done — `admin.py` with 4 admin classes and batch actions |
| CAPE-34 | Reference demonstrations | Partial — `content_adoption_report()` and management commands; full demos deferred |
| CAPE-35 | Security and multi-tenancy | Done — preview isolation, permissions, audit records, no child data, 13 tests |
| CAPE-36 | Accessibility and performance | Partial — DB indexes; `select_related` in queries; WCAG audit deferred |
| CAPE-37 | Automated testing | Done — 86 tests, 86 passed, 0 failed |
| CAPE-38 | Documentation and Owner QA checklist | Done — this file; ADR-096; architecture audit |
