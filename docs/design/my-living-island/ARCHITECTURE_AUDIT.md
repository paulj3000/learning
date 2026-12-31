# My Living Island: architecture and reuse audit (MLI-01)

- **Status:** Proposed design for owner review. Read-only audit; no code, migration, flag or content changed. Not approved; MLI-02 to MLI-08 are not authorized until the owner approves this document.
- **Owner:** Project owner (author: LAI-10; independent review: LAI-14)
- **Audited baseline:** `origin/main` **722e48f1** (2026-12-31). Every `file:line` below is on that commit unless it says otherwise.
- **Source specification:** [SPECIFICATION.md](SPECIFICATION.md) (owner supplied 2026-12-31, status Proposal). Section numbers below refer to it.
- **Companion:** [OWNER_DECISIONS.md](OWNER_DECISIONS.md). Ticket: Trello MLI-01 (card #597). Status file: `docs/status/2026-12-31-mli-01-architecture-audit.md`.

Method: three read-only code audits (backend, 3D host and assets, Trello and GitHub overlap), each run with `git show` and `git grep` against `origin/main`, plus a direct re-check by the author of the `WorldChange` model, `record_world_change` and `world_change_keys` (`lai/apps/progression/models.py:27-56`, `services.py:11-62`). No test, browser, database, AWS or paid call was run. Items I did not read are marked **UNVERIFIED**. Where the specification only proposes a mapping, this document says whether main supports it.

## 1. Summary and recommendation

1. **The Phase 1 slice is feasible with no new engine and no second ledger.** Eligibility is derived at read time from rows that already exist; the only new persisted data is one child-owned row per cosmetic slot choice.
2. **Treasure Cove has a clean trusted source**: `WorldChange(pirate-builder-bay, TREASURE_COVE_QUEST_COMPLETE)` plus `QuestProgress(pips-missing-treasure) = COMPLETED`, written once, idempotently, by `refresh_quest` (section 3.1). Pirate's Leap has no equivalent single record. Which adventure counts is an owner decision (D1).
3. **The real gate is D5.** There is no lighthouse model on main (no GLB, no ledger row; `tr2-lighthouse` is only a requirement). Phase 1 is blocked on one real, ledgered, owner-confirmed lighthouse asset or an owner-approved procedural substitute (D5). Nobody but the owner confirms a licence.
4. **Nothing in Phase 1 depends on an unadopted engine.** QPE has no live caller of its cross-realm read; LWE, OIE, NBDE, CAE and CAPE stay optional. Fixed daytime is the Phase 1 lighting (spec section 7, fallback).
5. **Two new things need an owner decision before MLI-02**: a new ADR number (reserve it in the main registry first) and a privacy-inventory row for the new child-owned model. The D6 erasure tombstone remains an open owner and legal decision and touches any new child-island data (section 9).
6. **Recommended minimum**: one new Django app `personal_island`, one child-owned selection model, code-seeded and admin-editable status-guarded definitions, one snapshot read route, one slot write route, one reset route, a flag-gated link (not a destination row), a bundled source manifest with five fixed anchors, and a view extension that mounts the chosen asset at each anchor.

## 2. What exists on main and what it gives us

| Need | Existing capability (main 722e48f1) | Verdict |
|---|---|---|
| Verified accomplishment, durable | `WorldChange`: child-owned (`ChildOwnedModel`, `core/models.py:18-49`), unique `(child, location_slug, change_key)` (`models.py:44-46`), non-empty key check (`:47`), `save()` raises `AppendOnly` on edit (`:53-56`) | Reuse as read-only input |
| Trusted idempotent writer | `record_world_change` is `get_or_create` in `transaction.atomic()`; refuses another child's session (`progression/services.py:11-45`) | Reuse; the island never calls it |
| Read for eligibility | `world_change_pairs` (`services.py:48-50`) and `world_change_keys` (`:53-61`, drops a protected key at the wrong location via `is_misplaced`) | Reuse; use the **pair**, because the Cove key lives at `pirate-builder-bay` |
| Forgery resistance | `client_changes.py:145-200` and `protected_changes.py:1-62`: quest, discovery, castle-room and region-play keys can never be client-written; quest completion keys are SERVER_ONLY (`protected_changes.py:119-123`) | Reuse; island keys must never be client-writable |
| Quest completion record | `QuestProgress` (`quests/models.py:21-45`): one row per child and quest, `completed_at` iff COMPLETED | Reuse as corroboration (see 3.1) |
| Persisted cosmetic choice pattern | `characters.ChildAvatarSelection` (`characters/models.py:448-464`) | Copy the pattern |
| Status-guarded published definitions | `characters.AppearanceDefinition` (`characters/models.py:290`), `avatars.PlayerAvatar` (`avatars/models.py:25-110`); seed `characters/management/commands/seed_cae_reference.py` | Copy the pattern (D3) |
| Versioned revisions | `catalog.ContentRevision` (`catalog/models.py:142`, ADR-047) | Optional; only if rollback and session pinning are wanted |
| Child scoping and 404 across families | `ChildScopedAPIView` (`users/scoping.py:36-84`) | Reuse |
| Child session allowlist | `CHILD_SESSION_ROUTES` (`users/child_session.py:52-130`) and drift test (`users/tests/test_child_session_routes.py:28-31`) | Every island route is listed or denied |
| Erasure by child deletion | `users/deletion.py:33-63` cascades every `ChildOwnedModel` | A new child-owned model is deleted for free |
| 3D host for a new location | `LOCATION_WORLD_ROUTE = /island/:childId/explore/:regionId` (`react/src/features/island-map/three/runtime/locationWorldPath.ts:10`; mounted `AppRoutes.tsx:~308`); `ThreeLocationManifest` plain JSON (`runtime/locationManifest.ts`); `createLocationEngine` (`createLocationEngine.ts:582`) | Reuse |
| World-change visibility binding | `requirements: WORLD_CHANGE_PRESENT {changeKey}` on scenery, colliders, interactions (`locationManifest.ts:100-518`, `worldObjects.ts:8-27`); snapshot load `ThreeLocationWorldView.tsx:~255-305` | Reuse for gating; **not enough alone** (see 6.2) |
| Navigation | Static `DESTINATIONS` (`portal/destinations/destinations.ts:22-37,108+`), cached `worldGraph()` (`worldGraph.ts:~66`), tests that pin node counts and Django seed parity (`worldGraph.test.ts:54-74`) | Do not add a row (D7) |

## 3. Eligibility: the source, the proof and the gap

### 3.1 Treasure Cove source (verified with LAI-12 and the backend audit)

- Quest `pips-missing-treasure` (`regions/pips_treasure_seed.py:47`). On completion `content/exported/quests.json:~805-811` records `TREASURE_COVE_QUEST_COMPLETE`, type UNLOCK, **location `pirate-builder-bay`** (not a Cove slug; `quests.json:809`, `treasure_cove_layout.py:121`).
- The only trusted writer is `refresh_quest` (`quests/services.py:~205-245`): it locks the progress row, runs the engine, saves status and `completed_at`, then calls `record_world_change` (`:238-245`), all inside one transaction. Entry points are `game_sessions/play.py:971` and `CompleteObjectiveView` (`quests/views.py:189-223`).
- Idempotent: a replay returns the existing row (`get_or_create`); the badge is granted once per child.
- Not client-forgeable: the key is in the content export's quest set, therefore SERVER_ONLY (`protected_changes.py:119-123`). LAI-12 read the registry docstrings but did not trace this exact key; the backend audit did read `:119-123`. I treat it as verified by reading, **not by running a test**.
- Other Cove keys (chest, pickup, puzzle: `play.py:457,520,960`) are stage progress, not completion.
- Pirate's Leap (`pirates_leap_seed.py:44-51`) has a journal note and no completion world change, so it has no single clean key. Not a Phase 1 source.
- **Nothing lighthouse-like exists in Treasure Cove or Pirate's Leap.** The Clockwork Harbor lighthouse (`light-the-harbor`, `lighthouseLit`, `clockworkHarborQuests.ts:98-106`; protected key `CLOCKWORK_LIGHTHOUSE_FIXED`, `protected_changes.py:55-56`, owner OD-41) is a different thing. It must not be reused as the island lighthouse key.

### 3.2 Proposed rule

An improvement definition carries an **eligibility reference**, a small closed set of rule kinds evaluated by one pure server function:

- `world_change`: `(location_slug, change_key)` present in `world_change_pairs(child)`.
- `quest_completed`: `QuestProgress` for `quest_slug` is COMPLETED for this child.
- A definition may require both (the Cove lighthouse requires both; a mismatch means "not eligible", never a repair).

Rules never read client-writable keys. Unprotected `WorldChange` keys are client-writable today (`client_changes.py:145-200`); the island must therefore only reference protected or server-only keys, and a definition publish check must reject any other key (MLI-02 acceptance).

### 3.3 Prior progress, no backfill

Eligibility is evaluated on every snapshot read from rows that already exist. A child who finished the Cove quest last month sees the lighthouse site as ready on first visit with no replay and no migration. We store no "unlocked" row, so there is nothing to backfill, nothing to resurrect after an erasure of the source, and no second source of truth. The older write backfills (`bridge_backfill.py`, `inventory/backfill.py`) are the pattern to avoid. Any deployed data change stays a separate owner decision (spec 6.1).

### 3.4 What not to depend on

`QuestProgressionEngine.get_cross_realm_quest_state` (`quests/qpe_service.py:381`) has no non-test caller (backend audit grep). QPE-13b (#594) is Blocked on QPE-09 runtime adoption. MLI-04 reads the records directly through the new rule function and records QPE as a **future** consumer, so the island adds no QPE dependency. Engine merges do not prove runtime adoption or Owner QA.

## 4. Data model

Reuse first (spec 11): there is no existing model for a per-child island choice, and `WorldState` (`progression/models.py:59-68`) is a parent-clearable exploration record (`views.py:163-165`), so appearance does not belong there.

| Entity | Home | Persisted? | Notes |
|---|---|---|---|
| Island template (one version) | `personal_island.IslandTemplate` | Definition table, status-guarded | Scene manifest id, version, five fixed slot keys, safe spawn and exit ids |
| Improvement definition | `personal_island.IslandImprovementDefinition` | Definition table, status-guarded | `slot_key`, `variant_key`, `asset_id`, `asset_version_pin` (nullable), eligibility reference, `is_default`, `status`, `version`, retirement fallback |
| Child choice | `personal_island.ChildIslandSelection(ChildOwnedModel)` | **Yes, the only child data** | `child`, `slot_key`, `variant_key`, `definition_version`, `revision` (int), `updated_at`. Unique `(child, slot_key)` |
| Unlocked / built | none | **No** | Derived from eligibility on read |
| Snapshot | service projection | No | Versioned JSON; no table |
| Portfolio | later (MLI-10) | No | Out of Phase 1 |

Semantics:
- A selection row exists only after the child confirms a choice. **State after reset (pinned):** the slot is `built` with the default look, not `ready`; the child's confirmation is kept. A site with an eligible improvement and no row shows the "ready to build" marker; the row's existence records the child's own act, and it is the one fact that cannot be derived.
- **Cosmetic reset sets `variant_key` to the default variant and bumps `revision`; it does not delete the row and never touches `WorldChange`, `QuestProgress`, stars, mastery or inventory.** Earned status therefore survives reset by construction (QA10).
- On read every selection is re-validated against current eligibility and published definitions. If the source disappears (erasure) or the variant is retired, the response falls back to the undeveloped marker or the default variant. **Known limit (LAI-14 review):** the selection row survives source erasure, so if eligibility later returns (the child replays and earns it again) the old choice reappears. Options for D4/D6: delete the child's selection rows when the source is erased, or accept the reappearance as the child's own earlier choice. I recommend deleting selection rows for a slot whenever it is evaluated as ineligible on a write path, and treating a read-only fallback as display only.
- Concurrency: `PUT` carries `expected_revision`; a stale value returns 409 with the current snapshot. The write runs under `select_for_update` on the `(child, slot_key)` row (or `get_or_create` for the first write; the unique constraint decides races, as `record_world_change` does). Repeating the same body is a no-op that returns the same state (idempotent).
- Single occupancy is structural: one row per slot.
- Migrations: one new app, one initial migration (tables above). No migration to an existing app. Latest existing numbers are unchanged (progression 0002, quests 0001, characters 0006, regions 0012, users 0012).

## 5. API (child-scoped, flag-gated, deny by default)

All routes are under `children/<child_id>/island/` (names proposed; MLI-03 fixes them):

| Route | Method | Who | Purpose |
|---|---|---|---|
| `island/` | GET | parent, or child session | Versioned snapshot: template version, spawn and exit, per slot: state (`undeveloped`, `ready`, `built`), chosen variant, safe asset ids, `revision`. No parent metrics, no skill data, no raw keys |
| `island/slots/<slot_key>/` | PUT | child session or parent | Choose an eligible variant. Body `{variant_key, expected_revision}`. Validates ownership, publication, slot, variant belongs to slot, eligibility; 409 on stale; idempotent |
| `island/appearance/reset/` | POST | child session or parent | Reset every slot to its default variant; keeps earned status |
| Parent portfolio | GET | **parent only** | Phase 2 (MLI-10); deliberately absent from `CHILD_SESSION_ROUTES`, as the CAE parent switch is (`child_session.py:56-60`) |

Rules, each with a test: `ChildScopedAPIView` 404 for foreign or unknown child with identical bodies (`scoping.py:60-68`); the three child routes are added to `CHILD_SESSION_ROUTES` (the drift test fails otherwise); server flag off returns 404 after authentication (the `_CaeView` pattern, `characters/views.py:41-52`); the body never carries a child id, asset id, transform, quest or mastery value (the tenant regex at `test_tenant_isolation.py:455-460` applies); unknown `variant_key` is a 400 with a safe message; a child session may change cosmetics only if the parent switch allows it (D12, pattern `customization.child_may_change`).

No client route may write `WorldChange`. The island never records a world change (D2 alternative rejected: it would create a second ledger and a forgeable key).

## 6. Client and 3D host

### 6.1 Entry and flag-off safety

`DESTINATIONS` is static and `worldGraph()` is cached; tests pin node counts, one hub per realm and parity with Django seeds (`worldGraph.test.ts:54-74`, `standardExits.test.ts:162,215`). Adding a row would change them with the flag off. **Recommended:** keep "My Island" out of `DESTINATIONS`; render a link in `IslandExplorer` (`react/src/features/island/IslandExplorer.tsx`, route `/island/:childId`) only when `VITE_LAI_MY_ISLAND_ENABLED === 'true'` (exact string, as `lweConfig.ts:10-14` and `caeConfig.ts:15-19`). The destination then resolves through `LOCATION_WORLD_ROUTE` with region id `my-island` and does not touch `AppRoutes.tsx`, and flag-off route and graph tests stay byte-identical. Exit is the standard exit to the child home (`standardExits.ts`, `safePath.ts:54`).

### 6.2 Scene

- A **bundled source manifest** `my-island` (JSON, deterministic): cottage, dock, plaza, garden, safe spawn, one exit, walkable paths, `movement.jump.enabled: false` (no required jump; `jumping-standard.md:63`), five slot anchors as named scenery, a calm undeveloped marker at each.
- A **view extension** `my-island` appended to `SOURCE_WORLD_EXTENSIONS` (`extensions/index.ts:35`) **only when the build flag is true** (the `livingWorldBindings(LWE_ENABLED, ...)` pattern, `pirateBuilderBay.ts:427`). It fetches the snapshot and mounts the chosen published asset at each anchor. This is the one place per-child content enters the scene. Manifest `requirements` bind only to world-change keys, which cannot express a cosmetic choice, so they are not used for appearance.
- Source-manifest tests iterate `SOURCE_LOCATION_MANIFESTS` (`arrival.test.ts:6-17,108`, `portalGate.test.ts:108`); the manifest must be registered flag-conditionally or those tests need a flag-aware expectation. This is a known risk (R3).
- Accessibility: every landmark is reachable on foot (`manifestWalkability.ts`, reachability tests), large tappable prompts via `interactionAssist`, reduced motion honoured (`createLocationEngine.ts:448`), age-band movement via `platformingByBand` (none required), no timers.
- Interaction: Phase 1 uses `interactionAssist` plus `focusPrompt()` (`manifestBindings.ts:~70-90`). OIE (`SIGN`, `BUILD_TARGET`, `GENERIC`; `interactableRegistry.ts:53-70`) is an optional later swap; open draft #642 is UNVERIFIED and not a dependency.
- Lighting: fixed daytime. LWE can be added later by one binding line when `VITE_LAI_LWE_ENABLED` is adopted; `environment.variants[].requirements` can later light the lighthouse (`clockworkHarbor.ts:~269-278`). Not Phase 1.
- Disposal on exit and a calm failure path when the snapshot is unknown or the flag is off (the existing `dependsOnWorldChanges` pattern fails calmly, `ThreeLocationWorldView.tsx:~799`).

## 7. Assets and provenance

- Storage and serving exist: `ContentAsset` (`catalog/models.py:530`), `AssetVersion` (`assets/models.py:102`, statuses DRAFT, VALIDATED, REJECTED, PUBLISHED, RETIRED; published versions immutable `:236-251`), scenes reference an asset by id (`regionAssets.ts:~20-40`), bundled fallback ids in `assets/manifest.ts`.
- Publish gate (owner D-H1, `docs/ASSET_LICENCES.md`): no version publishes without complete provenance and a confirmation by a person the owner chose (`licence_audit.publish_problem`, `licences.publish_refusal`).
- Budgets are advisory warnings (owner OD-1): 2 MiB per model, 10,000 triangles per prop (`assets/budgets.py:1-35`).
- **State today: no lighthouse, cottage, dock, library, garden or museum GLB is in the repo or ledger.** Only six GLBs exist (`content/models/npc-pip-pirate.glb`, quarantined, plus five in `react/public/models`). `tr2-lighthouse` appears only as a requirement (`docs/TREASURE_RUSH_2_ASSET_REQUIREMENTS.md:84`, `docs/ASSET_REALM_MANIFESTS.md:102`). The Clockwork lighthouse is a primitive built from kit ids (`clockworkHarbor.ts:287-303`); its ledger text "Generated kit, CC0" (`ASSET_REALM_MANIFESTS.md:105`) was not verified and I do not confirm it.
- ADR-098 limited-use assets (Ada, Bo, cae-reference-clips, cae-hat-captain) are local only and cannot carry a landmark (`assets/limited_use.py:1-45`). `npc-pip-pirate` is quarantined.
- **Five landmark definitions** means five slot rows with a default variant and an undeveloped marker each, plus real variants only for the lighthouse (three colourways of one model, for example; D5). The other four are definition-only in Phase 1 (spec 5.1). Each variant needs: a `ContentAsset` (kind `kit-piece` or `prop`, category `building`), provenance row, evidence, owner licence confirmation, collision profile (`docs/ASSET_COLLISION_PROFILES.md`), and the size check.
- The existing "Dark Lighthouse" variants (`darkLighthouseAdventures.ts:63,143,223`) are learning variants of an adventure, not visual models; they cannot supply "appearance variants".

## 8. Feature flags

| Flag | Where | Default | Behaviour off |
|---|---|---|---|
| `LAI_MY_ISLAND_ENABLED` (proposed) | `config/settings/base.py`, `env_bool(..., False)`, read with `getattr(settings, ..., False)` | off | Island routes return 404 after authentication; seed command is a no-op; added to `OFF_FLAGS` in `core/tests/test_ds9_production_independence.py:~30-48`; no non-base settings module may enable it |
| `VITE_LAI_MY_ISLAND_ENABLED` (proposed) | build time, exact `'true'` | off | No link, no manifest registration, no extension; existing routes and the world graph are unchanged |

Server and client flags can disagree mid-rollout; the client tolerates a 404 snapshot calmly. Production activation is out of scope; local QA only unless the owner separately authorizes (spec 14.2).

## 9. Security, privacy and accessibility

- **Isolation:** one `ChildOwnedModel`, `ChildScopedAPIView`, identical 404 for foreign and unknown child, child session pinned to its own child (`scoping.py:66-68`). Tenant tests extend `test_tenant_isolation.py`, `test_route_isolation_sweep.py`, `test_system_child_access.py`.
- **No parent metrics in a child session:** the child snapshot carries state, variant and asset ids only. Portfolio and any skill data are parent-only routes absent from `CHILD_SESSION_ROUTES`.
- **Registries a new child model must join:** a row in `docs/platform/PARENT_CONSENT_PRIVACY_DESIGN.md` section 3 (`users/tests/test_child_data_inventory.py:1-30`), the backbone guard (`core/tests/test_backbone.py`), and the admin test (`core/tests/test_django_admin.py:171`).
- **Deletion:** child deletion cascades the selection row (`users/deletion.py:33-63`). No parent-facing route deletes `WorldChange` rows (backend audit; UNVERIFIED beyond what it read) and `WorldChange` immutability is model-level only (`QuerySet.update` and `delete` are not blocked). Only scoring has a tombstone (`scoring/erasure.py`, `scoring/ledger.py:240-252`).
- **Open privacy question (owner and legal):** MLI-03/04 say "reuse existing deletion paths", but the D6 erasure tombstone (hashed set retained) is undecided. Because eligibility is derived on every read, an erased source removes eligibility without any island action, and the island keeps no copy of the source. If D6 retains a hashed set, island code must read the same post-erasure view as scoring does. The island adds no new data category beyond a variant key per slot. I recommend the owner decide D6 before MLI-03 starts (D6 in OWNER_DECISIONS).
- **Children:** no free text, no uploads, no arbitrary transforms; logs carry no child identifiers or names (CLAUDE.md section 13).
- **Accessibility and age bands:** the Phase 1 island is calm at every stage (undeveloped sites are inviting, never "missing"); no timers, streaks or loss; every site reachable without a jump; narration for the caretaker line; Sprouts get the picture-first prompt. The authored caretaker line must avoid em dashes.

## 10. ADR, flags and governance

- The registry's last row is **ADR-099** (`docs/DECISIONS.md:5961` area; header says "Next free identifier number: 100"). Any new ADR (suggested title: "My Living Island: per-child island preferences over derived eligibility") needs its `Reserved` row on `main` first by the registry-only procedure in `docs/engineering/multi-agent-workflow.md:102-118`. **I have not created or reserved a number**; that waits for owner approval (D10).
- ADR-091 to ADR-099 are **Proposed**, none accepted (registry rows at `DECISIONS.md:116-124`; ADR-092 is shown Reserved on main until #668). The design **depends on none of them to function**. It must respect: ADR-099 (no currency, XP or levels, Proposed), ADR-098 (reference assets cannot ship), ADR-093 (LWE does not own persistent world records), ADR-094 (OIE opt-in), ADR-097/096 (CAE and CAPE optional). It builds on accepted ADR-005 (persistent world consequences), ADR-033 (one backbone, no second progress model) and ADR-047 (Django authoritative content).
- ADR-033 test: the new app adds a **preference** table and **definition** tables, not a catalog, content loader, child-owned progress base or progress model. This is the argument the ADR must record.
- The DS9 independence guard (`test_ds9_production_independence.py`) forbids importing unfinished engines from outside their packages except reviewed edges; the island imports none.

## 11. Effort (ranges, conditional, not commitments)

Assumes accepted contracts, one licensed lighthouse asset available, about three implementation agents plus independent review, and no integration blockers. Working days are engineering planning units (spec 12). They overlap and must not be summed as calendar days.

| Ticket | Scope | Range (working days) |
|---|---|---|
| MLI-01 | This audit and the owner decisions | 0.5 to 1 |
| MLI-02 | Template and definition models, seed, admin, validator (no client-writable keys, licensed assets only), tests | 1 to 2 |
| MLI-03 | Selection model, snapshot read, authorization, child-session allowlist, privacy row, tenant tests | 1.5 to 3 |
| MLI-04 | Eligibility rule function, read-time evaluation, forgery and replay tests | 1 to 2 |
| MLI-05 | PUT slot, reset, revision and 409, idempotency and concurrency tests | 1 to 2 |
| MLI-06 | Source manifest, view extension, link, walkability, disposal, flag-off regression tests | 2 to 4 |
| MLI-07 | Real vertical slice on a local QA stack, asset published, owner walkthrough support | 1 to 3 (plus asset lead time, unestimated) |
| MLI-08 | Integration, safety and privacy review, CI, QA package | 2 to 4 |
| Sum of the ranges above | Arithmetic only | about 10.5 to 21 |
| Phase 1 elapsed (spec) | With overlap and about three agents | 5 to 10 |

The per-ticket ranges add up to roughly twice the spec's 5 to 10 days. Reaching the spec figure needs the heavy overlap and agent parallelism the spec assumes (MLI-03/04 and MLI-05/06 in parallel); my own planning figure is the ticket sum divided by realistic parallelism, about 7 to 14 elapsed days, and it is only an estimate.

Asset commissioning, licence confirmation, Owner QA scheduling and legal review are outside these ranges.

## 12. Sequence and dependency matrix

```text
MLI-01 approved (owner) + a new ADR number reserved + asset decision D5 + D6 privacy decision
   |
MLI-02 definitions  ----+
   |                    |
MLI-03 snapshot + auth  MLI-04 eligibility (needs 02 contract, reads existing rows)
   |                    |
   +---- MLI-05 selection writes (needs 02, 03, 04)
   |
MLI-06 host + navigation (needs 02, 03 contract; can start from the snapshot schema with a fake)
   |
MLI-07 vertical slice (needs 02 to 06, a published lighthouse asset, a real Cove completion)
   |
MLI-08 integration, safety, privacy, owner QA (needs 01 to 07)
```

| Ticket | Needs | Parallel with |
|---|---|---|
| MLI-02 | MLI-01 approved, D3, D5, ADR number reserved | none |
| MLI-03 | 02 contract, D6 | 04 |
| MLI-04 | 02 contract, D1 | 03 |
| MLI-05 | 02, 03, 04 | 06 |
| MLI-06 | 02 and the 03 snapshot schema, D7 | 05 |
| MLI-07 | 02 to 06, asset published locally | none |
| MLI-08 | 01 to 07 | none |

Not Phase 1: MLI-09 (more demonstrations), MLI-13 (depends on unadopted LWE, OIE, NBDE flags), MLI-14 (reconcile with the SEA seasonal epic). Phase 2 to 5 stay unauthorized.

## 13. Overlap map (no duplicates to create)

| Theme | Existing Trello and GitHub | Relation |
|---|---|---|
| World state | [NGE-WSE] epic #479; #538, #546, #544, #549 merged; #641 merged | Reuse the read port; no new ledger or checkpoint model |
| QPE | [QPE-00] #482, [QPE-13] #500, [QPE-13b] #594 (Blocked); #555, #643 merged; #554, #660 open | Future consumer; do not depend |
| LWE | [LWE-00] #484; #557, #644 merged (flag off) | Phase 3 only |
| NBDE and OIE | [NBDE-15] #518; #556 merged; #664, #665, #668 open; OIE #558 merged, #642 open | Optional; caretaker is Phase 3 |
| CAE and CAPE | CAE cards #571 to #584, AP-08 #77; #597 merged (flag off); CAPE #560 | CAE-03 and CAE-04 are avatar only; reuse their selection and publishing patterns, no parallel registry |
| Navigation | NAV-ENGINE-02 #386, LAI-NAV-04 #375, LAI-NAV-00 #371, Welcome Harbor P0 #264; #296, #310, #359, #629 | Do not touch the hub; no destination row (D7) |
| Treasure Cove | #221, #567 (TC11); #205, #543 to #545 merged | The reference realm; do not change its quest logic |
| Lighthouse | #474 and related merged; Dark Lighthouse adventures | Distinct key namespace; never reuse `CLOCKWORK_LIGHTHOUSE_FIXED` |
| Seasons | SEA-02, 03, 04, 06, 07, AP-12 | MLI-14 must reconcile; SEA-07 permanent rewards overlaps MLI-09 and MLI-11 intent |
| Collection | #260 (AP-07), #616, #620 | Scoring is out of scope |
| Existing "my island" | none (`worlds/packs/homeIsland.ts` is the shared home world, not per child) | No duplicate exists |
| ALE and DAD | [NGE-DAD] #480; #539, #545, #548 merged | Read only, Phase 4 |
| Production readiness | #589; #632, #663 open | MLI is not a production blocker and must not displace it |

The overlap search read only the first result page for CAE, SEA and "my island"; it is not exhaustive (noted as a gap). No new Trello card is required by this audit: MLI-01 to MLI-17 already exist.

## 14. Treasure Cove to lighthouse: the Phase 1 demonstration

Target: a local QA stack on one exact SHA with both flags on, a fresh parent and two children (A, B), the real backend, no fake data written into the database by hand.

1. Parent signs in; child A enters the child home; `My Island` appears only because the build flag is on.
2. A enters the island, hears the caretaker line, walks cottage, dock and plaza on foot, and sees the lighthouse site as calm and undeveloped (snapshot slot state `undeveloped`).
3. A leaves by the standard exit and enters Treasure Cove through the existing navigation.
4. A plays Pip's Missing Treasure (`pips-missing-treasure`) to the "return-to-pip" TALK_TO objective; `refresh_quest` records `QuestProgress` COMPLETED and the world change in one transaction.
5. A returns to My Island; the snapshot now reports the lighthouse slot `ready` (derived; no island write happened).
6. A previews and confirms one of the approved variants; `PUT island/slots/lighthouse/` writes one selection row.
7. The lighthouse appears at the fixed site; A walks to it.
8. Refresh, sign out and in, and a second supported device: the same lighthouse and variant return.
9. Replay: A replays the Cove quest and repeats the confirmation: exactly one `WorldChange`, one selection row, one badge, one lighthouse; a repeated PUT is a no-op.
10. Child B (a sibling) sees an undeveloped site and cannot read or write A's slot (404); A resets appearance: the lighthouse stays, its variant returns to the default, and `WorldChange`, `QuestProgress` and stars are untouched.

Preconditions the author could not satisfy in this audit: no dev DB `lai_lai10` exists, `manage.py seed_*` has not been run, and a real Cove playthrough has not been executed. The demonstration is a design, not a result.

## 15. QA plan (MLI-QA01 to 12)

The owner supplied the walkthrough (spec 14.1); the table maps each item to automated evidence and the owner step. Nothing is marked passed. Only the owner passes Owner QA.

| ID | Automated evidence to write (MLI-08) | Owner step |
|---|---|---|
| QA01 flag off | Route tests with both flags off: 404 for island routes, no link, world graph and standard-exit tests unchanged | Direct route denied; realms unchanged |
| QA02 first visit | Snapshot for a child with no progress: all slots `undeveloped`; manifest and walkability tests | Starter island and introduction |
| QA03 movement and exit | `manifestWalkability`, reachability, exit tests; reduced motion | Desktop and touch walk, exit |
| QA04 unavailable site | Eligibility negative tests: forged, wrong-location key, other child | Site not falsely granted |
| QA05 cross-realm | Service test through the real quest path; (browser/e2e at merge readiness only) | Real Cove completion, return |
| QA06 personalization | PUT validation: unknown variant, wrong slot, unpublished, ineligible | Pick and confirm |
| QA07 persistence | Snapshot after relogin; cross-device is owner-only | Refresh, relogin, second device |
| QA08 replay | Idempotent PUT; replay of the quest; concurrent writes (409) | Replay and re-confirm |
| QA09 siblings | Tenant isolation, identical 404 bodies, route sweep | Switch profiles |
| QA10 reset | Reset test asserts `WorldChange`, `QuestProgress`, stars unchanged | Reset, check kept |
| QA11 regression | Existing scoring, quest, navigation and replay suites unchanged | Another realm |
| QA12 device and fallback | Disposal, low-performance and reduced-motion tests; asset budget report | Desktop and touch |

Backend negative cases listed by the spec (forgery, unrelated family, concurrency, retired content, deletion) each get a named test. Cadence follows `docs/TESTING_STRATEGY.md`: unit tests by path while developing, full gates only at authorized merge readiness. Which of the 17 acceptance criteria and QA01 to 12 were previously inferred: none now. The owner's specification answers them, and the earlier inference from MLI-08's phrase list matched it (checked against spec 14 and 14.1).

## 16. Risks and gaps

| # | Risk or gap | Mitigation |
|---|---|---|
| R1 | No licensed lighthouse asset exists | D5; Phase 1 cannot show anything real without it |
| R2 | Unprotected `WorldChange` keys are client-writable; `QuerySet.update`/`delete` not blocked | Island rules read only protected or server-only keys; definition validator enforces it |
| R3 | `DESTINATIONS`, `worldGraph()` and source-manifest tests would change with the flag off | Link in `IslandExplorer`, flag-conditional manifest and extension, flag-aware tests (D7) |
| R4 | D6 erasure tombstone undecided | Decide before MLI-03; derived eligibility avoids retained copies |
| R5 | Protected-key registry is `lru_cache(1)` over `read_export()` (`protected_changes.py:130`) | No new island key is needed; if one is, it is SERVER_ONLY and added with the registry change |
| R6 | Whether the Cove quest is available to each age band is UNVERIFIED (not read) | Verified in MLI-04 by reading the quest's band rules in `content/exported/quests.json` and `quests/services.py` and a service test per band (Sprouts, Pathfinders, Explorers) that creates a child of each band and attempts the completion path; the island never hides the site by band, only the improvement's eligibility |
| R7 | OIE types are a closed union; #642 open | Use `interactionAssist` in Phase 1 |
| R8 | CAPE `validation_hook` and `dependency_hook` are not wired | Use the status-guarded table pattern now; register with CAPE later |
| R9 | Overlap search incomplete (CAE, SEA, "my island" pages) | Recheck before MLI-02 |
| R10 | UNVERIFIED: `SkillProgress` fields, a `GuardedStatus` to `ContentRevision` link, child data export, the Clockwork lighthouse location slug, full tenant checklist, #642 contents, NBDE detail | Read in MLI-02/03 before coding |
| R11 | Hosted environments: nothing here authorizes deploy, live AWS, purchase, or flag activation | Local QA only |

## 17. Changes this audit proposes and does not make

Nothing in this PR changes code, settings, migrations, content, registry rows or assets. It adds this document, the owner decision list, the owner-supplied specification (copied unchanged from the manager's branch commit a5a69993, so it travels with the audit on the integration branch), and one status file.
