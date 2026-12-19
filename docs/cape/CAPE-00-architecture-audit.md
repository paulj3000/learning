# CAPE-00 Architecture Audit

**Ticket:** CAPE-01
**Date:** 2026-12-17
**Baseline SHA:** 5f871cecc0bcdf1df52123c32c6511723c847ef4
**Branch:** feature/CAPE-00-content-authoring-publishing-engine

---

## 1. Summary

The existing codebase has a substantial, well-designed content authoring foundation. CAPE builds
a coordination layer on top rather than duplicating any of it.

---

## 2. Existing capabilities (confirmed in code)

### 2.1 Core content revision system (catalog app)

**Status: Fully built (ADR-047, LAI-0810).**

| Component | Location | Notes |
|---|---|---|
| `ContentRevision` model | `catalog/models.py` | UUID PK, kind, content_type/object_id, record_key, body JSON, status, origin, session pinning |
| Lifecycle states | `RevisionStatus` | DRAFT, SUBMITTED, REJECTED, PUBLISHED, SUPERSEDED, DISCARDED |
| `Authorable` mixin | `catalog/models.py` | authority (EXPORT/DJANGO), published_revision FK |
| Authoring service | `catalog/authoring.py` | create_draft, update_draft, submit, reject, withdraw, publish, rollback, body_for |
| Permissions | `catalog.authoring` | edit_content_draft, publish_content, edit_content_json |
| Admin UI | `catalog/authoring_admin.py` | JSON draft editor, preview, rollback, withdraw, discard |
| Import | `catalog/importer.py` | authority-aware, respects DJANGO-owned records |
| Export | `export_content` command | published revisions in export format |
| Session pinning | `authoring.body_for(session, row)` | active sessions get the revision they started with |
| Records service | `catalog/records.py` | per-kind field derivation, same code for import and admin publish |

**Applied to:** World, Location, Adventure, AdventureStep, Quest, Story, NpcDefinition,
ItemDefinition, CollectibleSet, RewardRule, LearningObjective.

**Registered kinds:** island, place, adventure, adventure-step, quest, story, npc, item,
collectible-set, reward-rule, learning-objective (from catalog); area-copy, area-puzzle,
castle-event (from regions); challenge-spec (from education).

### 2.2 Question Studio

**Status: Fully built (ADR-046).**

Own lifecycle: DRAFT / NEEDS_REVIEW / APPROVED / REJECTED / PUBLISHED (`ReviewStatus`).
Models: `GenerationBatch`, `Question`, `QuestionRevision`, `QuestionPool`, `ValidationFinding`,
`ReviewEvent`. Full approval/rejection/publication workflow in `workflow.py`.

### 2.3 NPC Manager

**Status: Fully built (ADR-054).**

Own lifecycle: NpcPersona (DRAFT/APPROVED), NpcRelease (DRAFT/ACTIVE/RETIRED).
Models: NpcCharacter, NpcModelVariant, NpcBehaviorProfile, NpcPlacement, NpcDialogue,
NpcDialogueNode, NpcDialogueChoice. Full admin interface.

### 2.4 Asset Manager

**Status: Fully built (ADR-035, ADR-045).**

AssetVersion with UNPUBLISHED/PUBLISHED/RETIRED lifecycle, licence provenance, sha256 validation,
ImmutableVersion guard. Full admin. Catalog usage tracking for shipped scenes.

### 2.5 Regions / 3D Areas

**Status: Partial — layout is seed-only (ADR-047 H, LAI-0805 open).**

WorldRegion with ContentStatus (DRAFT/PUBLISHED/RETIRED), AreaPuzzle with revision parameters,
AdventureLaunchPoint with status. area-copy, area-puzzle, castle-event kinds registered.
Object placement (positions, spawn points) remains seed-authored.

### 2.6 Scoring

**Status: Functional.**

ScoringPolicy with version + status (DRAFT/APPROVED/ACTIVE/RETIRED), ImmutablePolicy guard.

---

## 3. Missing functionality CAPE must add

| Item | Priority | Status |
|---|---|---|
| Centralized content registry (unified view across all engines) | Critical | CAPE-03 ✅ implemented |
| Engine registration contracts for DSN engines | Critical | CAPE-02 ✅ implemented (stubs) |
| Cross-engine dependency graph | High | CAPE-24 ✅ implemented |
| Publication batches (dependency-aware) | High | CAPE-28 ✅ implemented |
| Preview sessions (isolated staff preview) | High | CAPE-25 ✅ implemented |
| Centralized validation service | High | CAPE-23 ✅ implemented |
| Admin workspace (unified dashboard) | High | CAPE-33 ✅ implemented |
| Management commands | Medium | CAPE-03 ✅ implemented |
| Adventure template system | Medium | CAPE-07 ⬜ deferred — requires owner decision on template schema |
| Stories content adoption (stories.json → Django) | Medium | CAPE-32 ⬜ deferred — LAI-0815 |
| WorldRegion object placement authoring | Low | CAPE-08 ⬜ blocked by LAI-0805 |
| QPE/NBDE/LWE/OIE/LAE full contract wiring | Low | CAPE-09–17 ⬜ blocked by DSN engine merges |

---

## 4. Existing content adoption matrix

| Realm / Content | Existing authoring | CAPE coordination | Status |
|---|---|---|---|
| Learning Adventure Island (World) | catalog admin | ContentRegistryEntry via refresh | Adopted |
| Creature Care Cove (World) | catalog admin | ContentRegistryEntry via refresh | Adopted |
| North Pole (World) | catalog admin | ContentRegistryEntry via refresh | Adopted |
| Places (17 Locations) | catalog admin | ContentRegistryEntry via refresh | Adopted |
| Adventures (38+) | catalog admin | ContentRegistryEntry via refresh | Adopted |
| Quests (7+) | catalog admin | ContentRegistryEntry via refresh | Adopted |
| NPCs (6+) | catalog admin + NPC Manager | Registered in contracts | Adopted |
| Stories | catalog admin (body not structured) | story kind registered | Partial |
| Challenge Specs | education admin | challenge-spec kind registered | Adopted |
| Questions | Question Studio | Registered in contracts | Adopted |
| Assets | Asset Manager | content-asset kind registered | Adopted |
| Sound Cues | Sound Manager | sound-cue/sound-release kinds registered | Adopted |
| AreaPuzzles | regions admin | area-puzzle kind registered | Adopted |
| CastleEvents | regions admin | castle-event kind registered | Adopted |
| Scoring Policies | scoring admin | scoring-policy kind registered | Adopted |
| QPE quest templates | DSN branch (unmerged) | qpe stub in contracts | Pending PR #555 |
| NBDE dialogue graphs | DSN branch (unmerged) | nbde stub in contracts | Pending PR #556 |
| LWE environment profiles | DSN branch (unmerged) | lwe stub in contracts | Pending PR #557 |
| OIE interactable configs | DSN branch (unmerged) | oie stub in contracts | Pending PR #558 |
| LAE analytics mappings | DSN branch (unmerged) | lae stub in contracts | Pending PR #559 |

---

## 5. Cross-engine integration status

| Engine | ADR | PR | CAPE status |
|---|---|---|---|
| Catalog authoring | ADR-047 | on main | Full integration |
| Regions / 3D Areas | ADR-047 | on main | Full integration |
| Education / EML | ADR-082 | PR #342 | Registered; EML Phase 1 pending merge |
| NPC Manager | ADR-054 | on main | Registered |
| Asset Manager | ADR-035 | on main | Registered |
| Sound Manager | ADR-050 | PR pending | Registered |
| Question Studio | ADR-046 | on main | Registered |
| QPE | ADR-091 | PR #555 | Stub contracts |
| NBDE | ADR-092 | PR #556 | Stub contracts |
| LWE | ADR-093 | PR #557 | Stub contracts |
| OIE | ADR-094 | PR #558 | Stub contracts |
| LAE | ADR-095 | PR #559 | Stub contracts |

---

## 6. Security findings

- No child data is stored in any CAPE model.
- All CAPE admin views require existing catalog permissions.
- PreviewSession is user-scoped and time-bounded.
- Publication batches have full created_by / published_by audit.
- Draft content cannot reach child gameplay APIs through CAPE.

---

## 7. Performance considerations

- `ContentRegistryEntry` has indexes on engine_id+kind, publication_status, stable_id.
- `ContentDependencyEdge` has indexes on from and to sides.
- `cape_refresh_registry` traverses all ContentRevisions — expensive on large catalogs; run on
  demand or via CI, not on every request.
- Batch publication loops are sequential per item with individual transactions; a failed item
  does not roll back successful ones.
- No N+1 queries in service methods (uses `select_related` where needed).
