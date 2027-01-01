# My Living Island: Phase 1 contracts (MLI-02 and MLI-03)

- **Status:** Proposed contract for the Phase 1 build; owner authorized MLI-02 to MLI-08 on 2026-12-31 (reported by the manager; decisions D1 to D4, D7 to D9, D11 to D15 approved as recommended). D5, D6 and D10 are still open and are not decided here.
- **Owner:** Project owner (author: LAI-10)
- **Baseline:** `origin/integration/my-living-island` at main 722e48f1. Design: [ARCHITECTURE_AUDIT.md](ARCHITECTURE_AUDIT.md) (draft PR #675). Decisions: [OWNER_DECISIONS.md](OWNER_DECISIONS.md).

Stable interfaces so LAI-11 (scene and navigation), LAI-12 (eligibility and slice content) and LAI-14 can build in parallel. Client types live in `react/src/features/my-island/snapshotTypes.ts` and must change together with this file.

## 1. Flags (default ON in code since 2026-12-31)

Owner decision, 2026-12-31: "go ahead and turn on MLI as LAI has not been launched". The default is
now ON in code. This changes the code default only. It does not change any GitHub or Actions
variable, any AWS or deployed environment, and it does not enable any other flag (`LAI_CAE_ENABLED`,
NGE, child sign-in). Setting the flag to `false` restores the earlier behaviour exactly.

| Flag | Where | On (default) | Explicitly off |
|---|---|---|---|
| `LAI_MY_ISLAND_ENABLED` | `lai/config/settings/base.py`, `env_bool(..., True)`; set `LAI_MY_ISLAND_ENABLED=false` to turn off. No other settings module may hard-code it (tripwire in the DS9 independence test) | Island routes are live | Every island route answers 404 after authentication; the seed command is a no-op |
| `VITE_LAI_MY_ISLAND_ENABLED` | build time (`react/src/features/my-island/config.ts`, the one reader); ON unless the exact string `false` (manager's reading of the owner's 2026-12-31 "turn on MLI": both flags; the owner can correct it). A plain Node script with no `import.meta.env` (asset generator, content export) reads OFF, so committed content does not depend on the flag. Unit tests run with it off unless a test names it | Entry, manifest registration and extension present | No link, no manifest registration, no extension; routes and the world graph unchanged. Roll back with a rebuild using `VITE_LAI_MY_ISLAND_ENABLED=false` |

Server code reads the flag with `getattr(settings, "LAI_MY_ISLAND_ENABLED", False)`; the setting is
always defined, so the default lives in `base.py` only.

The placeholder lighthouse model is served but never rendered to a child until the production model
replaces it (D5). Turning the flag on does not change that. Island data still needs
`manage.py seed_my_island --apply` (local only); with no published template a route answers 404.

Both states are tested: the existing flag-off tests set the flag explicitly to `False` and keep
their identity assertions, and `test_default_settings_have_the_routes_live` covers the shipped default.

## 2. Stable identifiers

- **Template:** `templateId = "my-island"`, integer `templateVersion` starting at 1. Scene region id `my-island` through the generic `/island/:childId/explore/:regionId` route. Spawn id `spawn-dock`; exit id `exit-home` (the existing standard exit "Back to Welcome Harbor", D-NAV-16; no new route).
- **Slot ids (fixed, never renamed or reused):** `lighthouse`, `library`, `botanical-garden`, `invention-workshop`, `museum`. One occupant per slot.
- **Variant key:** lowercase kebab-case, unique within a slot. **Definition id:** `<slot-id>.<variant-key>`. Each slot has exactly one default variant (`default`).
- **Lighthouse variants (pending D5):** `default`, `variant-a`, `variant-b`. These are keys, not looks; the colourways and the model are an owner decision.
- **Asset reference:** `{kind: "asset", assetId}` for a published, licence-confirmed `ContentAsset`, or `{kind: "pending", pendingReason: "D5_LIGHTHOUSE_ASSET"}`. A pending reference carries no asset id, no stand-in model and no placeholder GLB. The client draws the calm undeveloped marker for it. Definitions, seeds and tests use the pending reference until the owner answers D5.

## 3. Definition shape (MLI-02)

`IslandImprovementDefinition`: `slot_id`, `variant_key`, `definition_id`, `asset_ref`, `is_default`, `eligibility` (below), `status` (draft, published, retired), `version`, `retirement_fallback` (a variant key in the same slot). `IslandTemplate`: `template_id`, `template_version`, `scene_region_id`, `spawn_id`, `exit_id`, `slot_ids`, `status`.

Publish validation (rejects, with a test each): unknown slot; more than one default per slot; an `asset` reference that is not a published, licence-confirmed asset; a rule that reads a client-writable key; a retirement fallback outside the slot.

**Eligibility rule (closed set):** a list of conditions, all required.
- `{kind: "world_change", locationSlug, changeKey}`: the exact pair is in `world_change_pairs(child)` and the key is protected or server-only.
- `{kind: "quest_completed", questSlug}`: `QuestProgress` for the quest is COMPLETED for the child.
- **Fail closed:** an unknown condition kind, a malformed rule, a missing field or an empty list on a slot that has a rule evaluates to not eligible and never raises; a snapshot is never a 500. A slot with no rule at all is definition-only and always `undeveloped`.
- The lighthouse Phase 1 rule requires both: `world_change(pirate-builder-bay, TREASURE_COVE_QUEST_COMPLETE)` and `quest_completed(pips-missing-treasure)` (D1). The other four slots are definitions only: no rule, so always `undeveloped`.

## 4. Snapshot (schema version 1, MLI-03)

```json
{
  "schemaVersion": 1,
  "template": {"templateId": "my-island", "templateVersion": 1, "sceneRegionId": "my-island",
               "spawnId": "spawn-dock", "exitId": "exit-home"},
  "slots": [
    {"slotId": "lighthouse", "state": "ready", "chosen": null, "revision": 0,
     "options": [{"variantKey": "default", "definitionId": "lighthouse.default",
                  "assetRef": {"kind": "pending", "pendingReason": "D5_LIGHTHOUSE_ASSET"},
                  "isDefault": true}]},
    {"slotId": "library", "state": "undeveloped", "chosen": null, "options": [], "revision": 0}
  ]
}
```

Always five slots in the fixed order. No parent metric, skill datum, quest id, raw key, child id or asset licence data appears in a child snapshot. `options` lists every published variant of the slot (for the lighthouse: `default`, `variant-a`, `variant-b`, all with the pending asset reference until D5), so the child can already pick any of them in QA05 to QA07; the client draws the calm marker for a pending reference. The `ready` cue (a brighter plate, no animation or timer) is presentation only and is not part of the snapshot. State rules: `undeveloped` when eligibility is not met; `ready` when eligible and no selection row; `built` when a selection row exists and its variant is still published and eligible (a retired variant resolves to its fallback; an ineligible slot reads `undeveloped`). After a reset the slot stays `built` with the default look.

## 5. Routes (all under `children/<child_id>/island/`, child-scoped, flag-gated)

| Route | Who | Behaviour | Errors |
|---|---|---|---|
| `GET island/` | parent or child session | The snapshot | 404: flag off, foreign or unknown child (identical body) |
| `PUT island/slots/<slot_id>/` | child session (if allowed, D12/D15) or parent | Body `{variantKey, expectedRevision}`; idempotent; bumps `revision` once per change | 400 `unknown_slot`, `unknown_variant`; 403 `child_change_not_allowed`; 409 `not_eligible` or `stale_revision` (the 409 body carries the current snapshot) |
| `POST island/appearance/reset/` | same | Sets every built slot to its default variant; keeps rows; never touches `WorldChange`, `QuestProgress`, stars, mastery or inventory | as above |

Every island route is on `CHILD_SESSION_ROUTES` or `DENIED_TO_CHILD_SESSIONS`. The body never carries a child id, asset id, transform, quest or mastery value. The island never writes `WorldChange` (D2).

## 6. Erasure and deletion (D6 open: one switch)

Child deletion cascades the selection row. For source erasure the rule is one function, `selection_survives_source_erasure(child, slot)`, in one module (`personal_island/erasure_rule.py`), called from the read projection and the write path. Default behaviour until the owner answers D6: eligibility is re-derived on every read, so an ineligible slot reads `undeveloped` and no copy of the source exists. Whether a surviving selection row is deleted on ineligibility or kept is that single switch. Nothing in the island changes deletion paths, and no PR that touches deletion merges before D6 is answered.

## 7. Not in these contracts

New currency, XP, levels, streaks, a second ledger, scoring or progression changes, AI or AWS calls, uploads, arbitrary placement, free text. LWE, OIE, NBDE, CAE, CAPE and QPE are not dependencies. No ADR number is used or reserved here (D10 open).

## 8. Where the eligibility pair lives (one copy)

The Treasure Cove pair is **data on the lighthouse definition**, not code: `eligibility = [{"kind": "world_change", "locationSlug": "pirate-builder-bay", "changeKey": "TREASURE_COVE_QUEST_COMPLETE"}, {"kind": "quest_completed", "questSlug": "pips-missing-treasure"}]` (the one stored JSON shape, exactly as section 3 writes it; the seed writes exactly this). The seed writes it once. MLI-04 evaluates only what the definition holds, and MLI-07's tests read the definition rather than repeating the strings. The publish validator cross-checks every referenced pair against the existing registry: the key must be in the protected set (`progression/protected_changes.registry()`) at that location with a server producer, and the quest slug must exist in the content export. The quest's `ageBands` are SPROUT, PATHFINDER, EXPLORER (reported by LAI-12; MLI-04 verifies with a service test per band).

## 9. Security checklist and open questions from LAI-13

LAI-13's review checklist for MLI-03, 04, 05 and 08 is adopted as the acceptance list for those tickets: `ChildScopedAPIView` on every route; allowlist pin test updated in the same PR; sibling and stranger 404 indistinguishable; 401/403 cases; explicit serializer allowlist and a leak test over the child snapshot (forbidden keys: mastery, learning_points, score, evidence); forged inputs rejected and eligibility recomputed at write time; DB-level idempotency and a two-thread concurrency test on real PostgreSQL; retired content never 500s; reset never touches earned records; the D15 switch is parent-only, audited and takes effect on live sessions; flag off answers 404 for every route; no child id or asset name in logs; throttle sized on real request counts; no deployed migration or backfill; cascade on child and account deletion.

Answers (LAI-10, on main 722e48f1):
- (a) Island state is a new `personal_island` app whose model extends `ChildOwnedModel` (child FK `CASCADE`), so it is deleted with the child and the account; there is no second child key and no store outside the cascade.
- (b) Eligibility is derived on read. Nothing is stored about the source.
- (c) The snapshot is a **new** route (`GET island/`, D13), not an extension of an existing serializer. It is added to `CHILD_SESSION_ROUTES` with the pin test in the same PR.
- (d) `revision` is an integer per `(child, slot)` selection row, 0 before the first choice, incremented once per accepted change; a PUT with a different `expectedRevision` returns 409 with the current snapshot; the same body repeated at the current revision is a no-op.
- (e) The Phase 1 child snapshot carries no evidence text. A later parent portfolio (MLI-10) that could include child free text is parent-only, on a route outside the child allowlist, and never part of a child projection.

## 10. Rules settled from LAI-13's design review (MLI-03/04/05 build to these)

1. **Retry is idempotent.** If the stored variant already equals the requested `variantKey`, `PUT` returns 200 with the current snapshot whatever `expectedRevision` says (a lost response and a retry must not 409), **but only after eligibility has been checked first**: a child whose source was erased gets 409 `not_eligible`, never a 200. Otherwise a stale `expectedRevision` is 409 `stale_revision`. Test: PUT, drop the response, PUT again: 200, one row, revision bumped once.
2. **Fallback chain.** `retirement_fallback` must be a published variant of the same slot and not itself retired; a fallback chain or cycle, retiring a variant that is another variant's fallback, and leaving a slot without a published default are all rejected at publish. Reads never raise on a retired or missing id.
3. **No enumeration.** A draft, retired, other-slot or nonexistent `variantKey` all answer the same 400 `unknown_variant` (same body).
4. **Reset and PUT share one lock order.** Both take `select_for_update` on the child's selection rows ordered by `slot_id`. Reset bumps `revision` once per slot that actually changes and is a no-op (no bump) on a slot already at default. Two-thread tests for PUT against PUT and for reset against PUT, on real PostgreSQL.
5. **D15 switch (child cosmetic changes).** A child-owned row (`ChildOwnedModel`, CASCADE) `ChildIslandSettings.child_may_change` default False, plus a child-owned audit row (parent, child, old, new, time, no free text). The parent-only route `PUT island/settings/` is in `DENIED_TO_CHILD_SESSIONS` (outside the child allowlist), needs recent authentication when it turns the switch on, and is read from the database **at write time**, never from the session or snapshot, so turning it off blocks an already signed-in child on the next request (live child session test).
6. **Throttle.** A new scope `my_island`, not `child_account`. Counts: opening the island is **one** request (the snapshot); a change is **one** request that returns the new snapshot; reset is one. Rate sized at 120 per minute per child (the owner or LAI-13 may change it); no other request is needed to render the island.
7. **Eligibility at write time.** `PUT` recomputes eligibility inside the same transaction as the write, never trusting a prior GET, and every read is filtered by the child's foreign key (not by quest slug alone). Test: child B has the pair, child A does not, A's PUT is 409 `not_eligible`.
8. **Snapshot allowlist.** An explicit serializer field list (no model dump). `assetRef.assetId` is allowed only because the asset resolver still enforces the child and licence checks when the client fetches the model. `pendingReason` is a fixed enum. A leak test walks the snapshot for forbidden keys (mastery, learning_points, score, evidence, licence, quest ids).
9. **Erasure is tested.** `erasure_rule.py` is pinned by tests for each of the owner's D6 cases (erase removes only that child's row, replay and reset and scoring-only reset remove nothing, a withdrawn asset removes nothing, reads never delete, a later completion shows ready); nothing else copies the source (no stored eligibility result). Deleting a child leaves no row in any `personal_island` table. The seed command is local-only, dry-run by default, and refuses a non-local database host.

## 11. Further rules from LAI-14's review of the contract

1. **Pending options are selectable.** Until D5 is answered every lighthouse option carries the pending reference, so QA05 and QA06 can show state changes, the options list and persistence, but **not a real lighthouse model**. A real appearance needs a published, licence-confirmed asset (D5).
2. **Distinct 409 codes** (section 5): `not_eligible` and `stale_revision` are separate `code` values in the error body.
3. **Privacy inventory.** The selection row, the D15 settings row and its audit row are three child-owned tables (`ChildIslandSelection`, `ChildIslandSettings`, `ChildIslandSettingsAudit`). MLI-03/05 add one row each to `docs/platform/PARENT_CONSENT_PRIVACY_DESIGN.md` section 3 (required by `users/tests/test_child_data_inventory.py`) and propose any consent wording; LAI-13 reviews it. The only data are a slot id, a variant key, a revision, a switch value and audit fields (parent, child, old, new, time); no free text.
4. **Definitions are never deleted.** A child's confirmed choice refers to a stable definition id, so a definition is retired (never removed; the admin has no delete). Published and retired content is frozen (edit means retire and add a new variant); publishing and retiring need the dedicated `publish_island_content` permission, not `change`; the database allows one published default per slot.
5. **Read-time asset re-check.** The asset's licence gate runs at publish time only, so the snapshot re-checks at read time that an `asset` reference still has a published default version, and leaves the option out (the slot falls back to the pending marker) if it does not.
6. **D6 (owner, 2026-12-31): erased progress removes the selection.** A selection row records the child's cosmetic choice only (slot id, variant key, revision), never the source of eligibility. When the qualifying progress is permanently erased, the selection is removed and the site returns to undeveloped; erased progress is never restored by reconciliation, and a later genuine completion shows "ready", not the old choice. "Permanently erased" is an explicit event, never a guess from a read: the parent's bulk quest clear (`DELETE children/<id>/quests/`) calls `erasure_rule.remove_unqualified_selections(child)` in the same transaction (hook added by the quests code owner, LAI-12); child deletion cascades every island row. The removal is not flag-gated (a privacy deletion is not switchable), judges a slot by any non-draft definition (retiring variants never deletes), and never deletes on a judgment it cannot make: a missing or malformed rule raises `IslandConfigurationError`, the surrounding transaction rolls back, and a safe log names the slot only. A cosmetic reset, a scoring-only reset, an ordinary replay and a withdrawn asset remove nothing, and a read (the snapshot) never deletes.
7. **The settings audit records its actor.** `ChildIslandSettingsAudit` stores the actor kind (`PARENT`; only a parent can change the switch), the old and new value and the time. No free text.
