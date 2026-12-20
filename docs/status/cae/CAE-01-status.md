# CAE-01 status (LAI-09), feature/CAE-01-character-infrastructure

Baseline `f9c676b9`. Not merged, not deployed, no Owner QA. Contracts: `docs/cae/CAE-CONTRACTS.md`.

## Slice 1: Rig Registry (CAE-02 card)

- New app `lai/apps/characters` (flag `LAI_CAE_ENABLED`, default off): `Rig`, `RigVersion` (immutable once approved: save and delete guard, content hash, typed validation report), `vocabulary.py` (one state, socket, slot and colour table), `rigs.py` (spec validation reusing the 17 semantic joints, ancestry rule, clip coverage).
- Migration `characters/0001_initial` (no cross-app dependency). `makemigrations --check`: clean.
- Tests run (own DB `lai_cae01`): `apps/characters` 47 passed after the LAI-14 fixes; with `apps/avatars`, `assets/tests/test_rig_validation.py` and `apps/cape` at `-n 2`: 218 passed. LAI-14 independently ran reverse and forward migration on c52c2a8d (clean).
- Not run: reverse migration, NGE modes M0 to M3, full suite, lint, browser.
- Not yet done: appearances and parts, selection and APIs, CAPE registration, NPC and avatar references, unlock adapter, Admin (LAI-11 owns the admin classes).
