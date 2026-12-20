# CAE-01 status (LAI-09), feature/CAE-01-character-infrastructure

Baseline `f9c676b9`. Not merged, not deployed, no Owner QA. Contracts: `docs/cae/CAE-CONTRACTS.md`.

## Slice 1: Rig Registry (CAE-02 card)

- New app `lai/apps/characters` (flag `LAI_CAE_ENABLED`, default off): `Rig`, `RigVersion` (immutable once approved: save and delete guard, content hash, typed validation report), `vocabulary.py` (one state, socket, slot and colour table), `rigs.py` (spec validation reusing the 17 semantic joints, ancestry rule, clip coverage).
- Migration `characters/0001_initial` (no cross-app dependency). `makemigrations --check`: clean.
- Tests run (own DB `lai_cae01`): `apps/characters` 47 passed after the LAI-14 fixes; with `apps/avatars`, `assets/tests/test_rig_validation.py` and `apps/cape` at `-n 2`: 218 passed. LAI-14 independently ran reverse and forward migration on c52c2a8d (clean).
- Not run: reverse migration, NGE modes M0 to M3, full suite, lint, browser.
- Not yet done: appearances and parts, selection and APIs, CAPE registration, NPC and avatar references, unlock adapter, Admin (LAI-11 owns the admin classes).

## Slice 2 (CAE-03 and CAE-04 cards): appearances, selection, unlocks, API

- Models: `AppearanceDefinition`, `AppearancePart`, `Outfit`, `ChildAvatarSelection` (a `ChildOwnedModel`, one row per child, erased with the child). Statuses are CAPE's values (DB check constraints). Nullable `appearance` references on `avatars.PlayerAvatar` and `npcs.NpcModelVariant` (back-compat: empty means today's whole model).
- Reader: `characters/selection.py` offers a part only if the part is PUBLISHED, fits an APPROVED rig version whose stored hash still matches (tampered row refused), its asset resolves to a published version, and its unlock rule is met. The child's identity must be AVAILABLE.
- Unlock adapter `characters/unlocks.py` is the only reader of inventory and quest state: `apps.inventory.services.owned_item_ids(child)` (rule `ITEM`, the item key) and completed `apps.quests.models.QuestProgress` rows by `quest__slug` (rule `QUEST`). It never grants.
- API (flag `LAI_CAE_ENABLED`, off is 404; parent bearer token only; another family's child is 404): `GET /api/v1/children/<id>/avatar/options/`, `PUT` and `DELETE /api/v1/children/<id>/avatar/selection/`. Two lines added to the audited `CHILD_WRITE_ROUTES` list.
- Migration leaves: `characters` 0001 to 0003; `avatars` 0003_playeravatar_appearance on top of 0002_seed_identities; `npcs` 0002_npcmodelvariant_appearance on top of 0001_npc_manager_foundation (the baseline leaves).
- Tests run (own DB `lai_cae01`): `apps/characters`, `apps/avatars`, `apps/npcs`, `apps/cape`, `progression/tests/test_world_change_audit.py`, `users/tests/test_tenant_isolation.py` at `-n 3`: 839 passed. `ruff check .` clean, `ruff format` clean for the touched apps, `makemigrations --check` clean. Migrations run forward, backward (`characters zero`) and forward again on a real database: clean. Import-direction test: the scanner is tested on a synthetic tree first, then on scoring, progression, inventory and quests.
- Not run: NGE modes M0 to M3 (the NGE flags are not on the DS9 baseline, so the flag matrix is a follow-up once the baselines combine), full suites, browser. Not done: CAPE kind registration, `avatars/dependencies.py` extension, Django Admin classes (LAI-11), seasonal gating, extending `GET /avatar/` with the resolved appearance.

## Slice 2 follow-ups (LAI-14 review of 53193502)

- Fixed: the two avatar routes are in `DENIED_TO_CHILD_SESSIONS`; the flag check now runs after authentication, so a child session gets 401 with the flag on or off. New pinned test `users/tests/test_child_session_cae_routes.py` (3 methods x 2 routes x flag on and off).
- CAPE: engine `cae` (contract `cae.v0`) registers kinds `rig-version` (not child-facing), `appearance-definition`, `appearance-part` and `outfit`; stable ids are `cae/<kind>/<key>`. CAPE owns publication; nothing here edits a status.
- Asset retirement guard (#246): `characters/dependencies.py` is an AUTHORITATIVE usage provider. A PUBLISHED part or a PUBLISHED appearance's base model blocks retiring its asset or served version; drafts are reported, archived is historical. The assets policy test pins the new source.
- `GET /api/v1/children/<id>/avatar/` now carries an `appearance` entry (rig, base model ref, one entry per chosen part with its asset ref, colour and socket) only when `LAI_CAE_ENABLED` is on and a composed appearance is published; otherwise the answer is unchanged. Tests: retired part drops out, flag off unchanged, whole model served when none exists.
- Tests run (own DB): characters, avatars, cape, assets check-classes at `-n 3`: 279 passed; child-session suites, tenant isolation and characters: 261 passed; `apps/assets` whole suite with characters: 1944 passed before the check-class test was updated. `ruff check .` clean.
- Not run: NGE modes M0 to M3, full suites, reverse migration of avatars 0003 and npcs 0002 with rows present (LAI-14 will run it).
