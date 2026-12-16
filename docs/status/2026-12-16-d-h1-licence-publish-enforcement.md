## D-H1: licence evidence enforced at publish, every family (2026-12-16)

**Status:** Development Complete only, as a draft PR. LAI-14, branch
`feature/D-H1-licence-publish-enforcement`, from `main` `5d1653fa`. Owner decision D-H1, relayed
by the QA-STAB-01 manager on 2026-12-16; it closes gap G6 of the humanoid NPC pipeline review.
Not merge-ready until full CI and an independent peer review. Not owner accepted, not deployed.

- **Rule:** no version of any family (models, images, audio, any other) is published unless its
  provenance passes `licence_audit.publish_problem`. That function is the single definition and
  reuses the existing checks: `gate_reason` (quarantine, then the licence reasons) and
  `evidence_missing` (OD-7).
  - **Third-party licences** (`CC0-1.0`, `OFL-1.1`, `proprietary`): a confirmed, permitted
    licence plus every OD-7 field. That is `sourceUrl`, `author`, `licenceId`, `obtainedOn` (a
    past ISO date) and `licenceEvidenceArchive`.
  - **`original`** (made for the project): a confirmed licence, plus `author` and
    `ownerConfirmation`. An `obtainedOn` it records must still be valid.
  - **Always refused:** CC-BY and anything else not on `PERMITTED`, and quarantined assets.
- **Choke point:** `licences.publish_refusal`, reached from `services.publish_refusal` inside
  `services.publish_version`, and now from `services.republish_version` too (a rollback of a
  retired version). These are the only two writes of `PUBLISHED`, and a test enforces that.
  Every path goes through them:
  - the Admin action **Publish selected versions** and rollback;
  - `import_treasure_rush_environment` and `import_treasure_rush_palm_trees` (`model_packs`);
  - `import_sound_pack`;
  - `seed_environment_fixture`;
  - `add_pip_pirate_variant`.

  `import_assets`, the Amplify object migration and artifact promotion never publish.
- **Refusals are recorded:** each one leaves the version unchanged and raises
  `licence_required`, `licence_evidence_required` or `provenance_required`. The details hold the
  reason and the missing keys. The refusal is also stored in the new
  `AssetVersion.last_publish_refusal` field: code, reason, missing keys, message, time and staff
  user id, no child data. The field is shown read-only in Admin, and its migration
  (`assets/0007`) only adds it.
- **Bypasses removed:**
  - D-3 used to gate images only when they had an image profile. Every family is gated now.
  - A model or audio version without evidence used to publish (D-LIC-3, OD-7 report-only). It is
    refused now.
  - Rollback used to republish without any licence check. It is checked now.
  - `--licence-confirmed` still records the owner's confirmation and nothing more. Publishing
    with it needs complete evidence; only its help text and docstrings changed.
  - No form field, command flag or user role (superuser included) skips the gate.
- **Admin upload form:** adds **Date obtained** and **Licence evidence archive**, so an Admin
  upload can record the full OD-7 evidence.
- **Seeds and fixtures:**
  - Every declared, non-quarantined model and sound pack already has complete evidence
    (checked with `declared_pack_rows`).
  - The environment fixture is `original` with an author and a statement of origin, so it still
    publishes.
  - Nothing was weakened. No seed data was changed.
- **Tests:**
  - New `apps/assets/tests/test_licence_publish_enforcement.py` (49 tests). It covers:
    - each failure class;
    - the recorded reason;
    - drafts, uploads and quarantined assets, which stay allowed;
    - complete evidence publishing in every family;
    - no bypass through Admin (publisher and superuser), a superuser service call, the
      `--licence-confirmed` import, or a sound pack;
    - the environment fixture still publishing;
    - the single writer of `PUBLISHED`.
  - Existing tests that relied on publishing without evidence now give synthetic test evidence.
    An autouse fixture in `lai/conftest.py` gives an upload that names no provenance the
    `original` test-suite record, and `make_version` does the same for the rows it writes. The
    gate itself is never patched. Tests of missing evidence opt out with
    `no_default_provenance`, and legacy published rows use `published_before_d_h1`.
- **Checks:** run by path on database `lai_lai14_c`, with the counts in the PR:
  - pytest on `apps/assets`, `apps/audio`, `apps/npcs` and `test_scene_asset_registry.py`;
  - pytest on the three other test files that publish (scoring, avatars, realm explorer);
  - `makemigrations --check`;
  - ruff and ruff format on the changed files;
  - `check_engineering_docs.py`.

  No Playwright, no full suite and no AWS.
- **Open:**
  - Whether a file made with an external generator counts as `original`. The documented answer
    is no: record the tool's terms as a third-party licence. That needs owner confirmation.
  - Versions published before D-H1 without evidence stay published, and the gate never
    unpublishes. `asset_licence_audit --release-evidence` lists them for back-fill.
