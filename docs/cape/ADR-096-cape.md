# ADR-096: Content Authoring and Publishing Engine (CAPE)

**Status:** Proposed
**Branch:** `feature/CAPE-00-content-authoring-publishing-engine`
**Date:** 2026-12-17

---

## Context

Learning Adventure Island already has a substantial per-app content authoring system (ADR-047,
LAI-0810): `ContentRevision` with DRAFT/SUBMITTED/PUBLISHED/SUPERSEDED/DISCARDED lifecycle,
per-kind `Kind` registration in `apps.catalog.authoring`, admin draft editors, session version
pinning, and authority-aware import. The NPC Manager, Question Studio, Asset Manager, and Scoring
engine all have their own independent authoring lifecycles.

As Deep Space Nine engines (QPE, NBDE, LWE, OIE, LAE) are added, the content ecosystem spans
many apps with no unified view, no cross-engine dependency tracking, no batch publication, and no
central administrative workspace.

The strategic goal is to enable authorized content creators to build and maintain educational
adventures using existing engine capabilities with minimal custom application code per adventure.

---

## Decision

CAPE (`apps.cape`) is a new Django app providing a **coordination layer** over the existing
per-app authoring systems. It does not replace any existing authoring system.

### What CAPE owns

- **Centralized content registry** (`ContentRegistryEntry`) — a unified index of every
  authorable item across all registered engines, so a workspace view can list all content in one
  place. This is an index; each per-app model remains authoritative.
- **Engine registration contracts** (`contracts.py`) — any app registers its authorable
  content types with CAPE via `register_engine()`, enabling CAPE to enumerate all content types,
  delegate per-engine validation hooks, and wire cross-engine dependency discovery.
- **Content dependency graph** (`ContentDependencyEdge`) — explicit cross-engine dependency
  edges (adventure → NPC, NPC → sound cue, quest → challenge-spec). Supplements per-app
  asset-usage tracking with higher-level content relationships. Provides impact analysis before
  publication or archival, cycle detection, and topological publication ordering.
- **Publication batches** (`PublicationBatch` / `PublicationBatchItem`) — a set of
  `ContentRevision` records published together with shared audit. Enables dependency-aware
  publication so an adventure and all its NPC, puzzle and reward revisions can be published
  atomically from the CAPE workspace.
- **Preview sessions** (`PreviewSession`) — time-bounded, isolated staff preview mode. Draft
  content in a preview session is visible only to the session's staff user and never surfaces in
  child gameplay APIs or learning analytics.
- **Centralized validation service** — delegates to per-kind validators from
  `catalog.authoring.validate()` and to engine-registered validation hooks; aggregates results
  into a structured `ValidationResult` with errors (block publication), warnings (require review)
  and informational findings.
- **Admin workspace** — unified Django Admin views for the registry, batches, preview sessions
  and dependency graph. The existing per-app authoring admins continue to exist for per-kind
  editing; CAPE provides the cross-engine coordination view.
- **Management commands** — `cape_refresh_registry` and `cape_validate_drafts` for maintenance
  and CI validation.

### What CAPE does not own

- The `ContentRevision` lifecycle (DRAFT → SUBMITTED → PUBLISHED etc.) — owned by `catalog.authoring`
- Per-kind validation logic — owned by each app's `Kind` registration
- NPC runtime behavior — owned by NPC Manager / NBDE
- Quest execution and progression — owned by `apps.quests` / QPE
- Asset storage and versioning — owned by `apps.assets`
- Sound playback and cue management — owned by `apps.audio`
- Educational grading — owned by `apps.education` / EML
- Adaptive learning decisions — owned by the Adaptive Learning Engine
- Learning analytics aggregation — owned by LAE

---

## Content registry

`ContentRegistryEntry` has a globally unique `stable_id` in the format
`"<engine_id>/<kind>/<record_key>"` — for example `"catalog/adventure/pirate-builder-bay"`.

Entries are updated whenever a revision is published (via explicit call or `cape_refresh_registry`).
An entry's `publication_status` reflects the aggregate state: NOT_STARTED, DRAFT, IN_REVIEW,
APPROVED, PUBLISHED, or ARCHIVED.

The registry is never the source of truth for content data. The per-app models remain authoritative.

---

## Cross-engine contracts

Built-in engines registered at startup: `catalog`, `regions`, `education`, `question_studio`,
`assets`, `audio`, `npcs`, `scoring`.

DSN engine stubs registered as `contract_version="stub-pending-DSN"` for QPE, NBDE, LWE, OIE,
and LAE pending merge of PRs #555–559 (ADR-091, ADR-092, ADR-093, ADR-094, ADR-095 respectively).
The stubs allow CAPE to reference DSN engine content types and provide cross-engine dependency
stubs before the actual engine modules land.

---

## Security and tenant isolation

- CAPE admin views require existing `catalog.edit_content_draft` and `catalog.publish_content`
  permissions.
- `PreviewSession` is scoped to the staff user who started it; active sessions are isolated per
  user and time-bounded.
- Draft content in CAPE never surfaces through child gameplay APIs — it must be explicitly
  published through the authoring workflow.
- CAPE never stores child progress, educational evidence, rewards or player world state.
- Publication batches record `created_by` and `published_by` for full audit.

---

## Existing capabilities preserved

| Capability | Where | CAPE relationship |
|---|---|---|
| ContentRevision lifecycle | `catalog.authoring` | Used by CAPE, not replaced |
| Per-kind validation | `catalog.authoring.validate()` | Delegated to by CAPE validator |
| Session version pinning | `catalog.authoring.body_for()` | Unchanged |
| Import/export | `load_content`, `export_content` | CAPE `refresh_registry` syncs the index |
| NPC authoring | `npcs.admin_*` | NPC engine registered in CAPE contracts |
| Question Studio | `question_studio.workflow` | Registered in CAPE contracts |
| Asset Manager | `assets.admin` | Registered in CAPE contracts |
| Admin draft editors | `catalog.authoring_admin` | Per-kind; CAPE provides cross-engine workspace |

---

## Rejected alternatives

**A. Build a full CMS platform.** Rejected: introduces a competing content management system with
its own data models, contradicting ADR-047 and ADR-033. CAPE coordinates, not replaces.

**B. Add coordination fields directly to ContentRevision.** Rejected: ContentRevision is
intentionally narrow (per-record versioning); batch coordination and cross-engine registry belong
in a separate coordination app.

**C. Per-engine registry tables.** Rejected: duplicates the registry concept across every engine.
CAPE's single generic `ContentRegistryEntry` with `engine_id`/`kind`/`stable_id` avoids per-engine
schema fragmentation.

---

## Consequences

**Positive:**
- Unified workspace for content authors across all engines.
- Dependency-aware publication prevents publishing an adventure without its NPC and asset dependencies.
- Impact analysis before archiving or modifying content.
- Batch publication transactions with per-item failure isolation.
- Isolated preview sessions keep draft content away from child sessions.
- Management commands for CI validation of draft content.

**Negative:**
- Added complexity of a coordination app on top of existing authoring systems.
- Registry entries can become stale if `cape_refresh_registry` is not run after changes.
- Cross-engine dependency edges require explicit registration; not auto-discovered.

---

## References

- ADR-047: Django Admin is the authoritative content authoring system
- ADR-033: One Django backbone
- ADR-019: Backend is Django + DRF
- ADR-091: QPE, ADR-092: NBDE, ADR-093: LWE, ADR-094: OIE, ADR-095: LAE (DSN engine boundaries)
- docs/platform/DJANGO_CONTENT_AUTHORING.md
- docs/cape/CAPE-00-architecture-audit.md
