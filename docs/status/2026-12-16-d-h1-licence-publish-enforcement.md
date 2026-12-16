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
    licence plus every OD-7 field, with `licenceEvidenceArchive` resolving to an archived file. That is `sourceUrl`, `author`, `licenceId`, `obtainedOn` (a
    past ISO date) and `licenceEvidenceArchive`.
  - **`original`** (made for the project): `author`, `creationRecord` (how it was made) and a
    resolving `licenceEvidenceArchive` holding the ownership or rights record. Only a code pack
    bound to in-repository generator bytes (the environment fixture) needs no archive. An
    `obtainedOn` it records must still be valid.
  - **Every class** also needs a server-recorded licence confirmation (see "Review findings"
    below); typed `licenceStatus` and `ownerConfirmation` confirm nothing.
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
  - `--licence-confirmed` records an operator's statement as a provenance note and confirms
    nothing (review finding below).
  - No form field, command flag or user role (superuser included) skips the gate.
- **Admin upload form:** adds **Date obtained** and **Licence evidence archive**, so an Admin
  upload can record the full OD-7 evidence. "Licence confirmed by" is gone (review finding).
- **Seeds and fixtures:**
  - Every declared, non-quarantined model and sound pack already has complete evidence
    (checked with `declared_pack_rows`).
  - The environment fixture is `original` with an author and a statement of origin, so it still
    publishes.
  - Nothing was weakened. No seed data was changed.
- **Tests:**
  - New `apps/assets/tests/test_licence_publish_enforcement.py` (87 tests after the review
    fix). It covers:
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
    `original` test-suite record and, through a `post_save` receiver connected for the test,
    gives every new version row a test confirmation (`admin_action` by `test-suite`, bound to its
    stored record). `make_version` does the same for the rows it writes. Test only. The
    gate itself is never patched. Tests of missing evidence opt out with
    `no_default_provenance`, and legacy published rows use `published_before_d_h1`.
- **Checks:** run by path on database `lai_lai14_c`, with the counts in the PR:
  - pytest on `apps/assets`, `apps/audio`, `apps/npcs` and `test_scene_asset_registry.py`;
  - pytest on the three other test files that publish (scoring, avatars, realm explorer);
  - `makemigrations --check`;
  - ruff and ruff format on the changed files;
  - `check_engineering_docs.py`.

  No Playwright, no full suite and no AWS.

  After the review fix (one serial run of every path above): **2644 passed**, of which
  `test_licence_publish_enforcement.py` is 87. Mutation checks: removing the confirmation
  requirement from `publish_problem` fails 19 tests (the self-attestation, LAI-09, stale,
  unknown-source and flag tests among them); removing the permission check in
  `services.confirm_licence` fails 4 (publisher, editor, inactive and no user). Both restored.
## Review findings and how each is resolved

- **LAI-13 F1, promotion dropped the evidence:** fixed at `c2a4b14b` (a promoted derivative
  carries its source's provenance). Since the F2 fix it also carries the source's confirmation,
  when the source's is valid and the provenance record is identical (`carriedFrom` names the
  source): same licence, `derivedFrom` recorded. A derivative of an unconfirmed source gets none.
- **LAI-13 F2 / LAI-09 F1, licence confirmation was self-attestation:** an "Asset publishers"
  member could type anything in "Licence confirmed by" and publish. Fixed:
  - Permission `assets.confirm_licence` on `AssetVersion` (migration `assets/0008`, additive).
    `ensure_asset_roles` creates **Asset licence confirmers** holding only it, with no members;
    it is in neither ordinary group, and no migration or command grants it. The owner adds a
    person under **Users > Admin accounts > Groups** (`docs/ASSET_LIBRARY.md` 21.1).
  - Server-recorded confirmation fields: `licence_confirmed_by` (FK, `SET_NULL` like
    `published_by`, with the id kept as text in `licence_confirmation.confirmer` so the record
    survives the account's deletion), `licence_confirmed_at`, `licence_confirmed_via` (closed
    vocabulary `admin_action` | `code_pack`, with a database check constraint and a gate check)
    and `licence_confirmation` (confirmer or pack, SHA-256 of the provenance record and of the
    archive). All four are frozen at publish (`IMMUTABLE_FIELDS`).
  - Writers: `services.confirm_licence(version, user)` (checks the permission itself, refuses
    quarantined, published, retired or rejected versions, non-permitted licences, incomplete
    evidence and an unresolved archive), `services.confirm_licence_declared(version)` (code
    only, no pack or text argument: the pack comes from the code registries and must have an
    owner approval and declare the asset) and `services.carry_licence_confirmation` (promotion).
  - Gate: `licence_audit.publish_problem` requires a valid confirmation (`confirmation_problem`)
    for every licence class; refusal code `licence_unconfirmed`, recorded in
    `last_publish_refusal`. Editing the provenance after confirming makes it stale.
  - Archive: `licence_evidence.archive_check` requires `licenceEvidenceArchive` to be a file
    under `docs/assets/licence-evidence/`, matching the README `### Hashes` table where listed
    (the parser `test_pack_licence_evidence.py` now reuses), and, at publish, the SHA-256
    recorded at confirmation. The Django image now copies that directory (`lai/Dockerfile`,
    `settings.LAI_LICENCE_EVIDENCE_DIR`), so the check runs where staff publish. Limitation: an
    archive outside that directory (an object key) is refused; there is no object-store evidence
    yet. The poly.pizza and Freesound captures are not in the hash table, so for them only
    existence and the confirmation-time SHA-256 are checked.
  - Admin: "Licence confirmed by" is replaced by **Licence note** (stored as `licenceNote`,
    confirms nothing) and **How it was made** (`creationRecord`, `original` evidence); the upload
    no longer writes `licenceStatus`. New action **Confirm licence (owner)**, shown only with the
    permission; the four fields are read-only on the version page.
  - Packs: an owner-approved pack registered in code confirms its versions on import
    (`code_pack`). `--licence-confirmed` no longer confirms or publishes. Declared packs without
    an in-code owner approval: `kenney-survival-campfire` (`campfire`; confirmed in code but no
    `owner_confirmation` recorded) and `dudecon-light-princess-feather` (quarantined). Their
    versions stay `VALIDATED` until the owner confirms them in Admin. No evidence was changed.
  - Versions published before D-H1 are untouched and stay served. A retired one without a
    confirmation cannot be rolled back (its record is frozen); a new version replaces it.
- **LAI-09 H1, a code-pack confirmation was bound to text, not bytes:** `declared_pack_for`
  matched a version to a pack by asset id and the recorded `ownerConfirmation` /
  `creationRecord`, which the Admin upload form can type (the texts are public in code), so a
  probe confirmed arbitrary uploaded bytes through `confirm_licence_declared`. Fixed:
  `licence_audit.declared_bytes_problem` binds the confirmation to the declared file. Sound
  packs: the version's SHA-256 must be the declared `prepared_sha256`. Environment fixture: the
  SHA-256 of the image the module generates. Model packs (prepared bytes are not pinned in code):
  `confirm_licence_declared` refuses them; only `model_packs.import_pack` confirms, through
  `services._confirm_model_pack_import` with the bytes it just prepared and uploaded, recording
  `sha256` (must equal the version's) and `sourceSha256` (must equal the model's
  `known_source_sha256`). The publish gate (`confirmation_problem`) re-checks the binding
  (`pack_bytes_mismatch`; a carried confirmation is checked against its source version).
  Residual: Python code with database access can write any row; no Admin form, view or command
  input reaches the pack path. Tests reproduce the probe for a fixture, a sound and a model asset
  (refused at confirm and publish), a forged or stale code-pack record at publish, and a model
  pack import from an unpinned source; mutation: removing the byte check fails 10 tests.
- **LAI-13 re-review at `8afaf80b`, `original` evidenced nothing on record:** owner decision
  2026-12-15 (relayed by LAI-13): choosing `original` must not by itself satisfy the evidence
  rule. An Admin-path `original` version now needs a hash-checked `licenceEvidenceArchive` (the
  ownership or rights record), at confirm and at publish (`licence_audit.publish_evidence_missing`
  and `needs_archive`, `code_pack` parameter). A code-pack `original` (the environment fixture,
  bound to its generator's bytes) keeps needing none. Tests: no archive refused at confirm and at
  publish, an archive that does not resolve refused, complete evidence publishes in every family,
  the fixture still publishes. Mutation: dropping the archive requirement fails 4 tests.
- **LAI-11, the inert `--licence-confirmed` flag:** removed from
  `import_treasure_rush_environment` (and so `import_treasure_rush_palm_trees`) with its
  `--licence-confirmation` text and the `import_pack` / `ModelPack.provenance` plumbing;
  `ModelPack.licence_confirmed` (the in-code field) is unchanged. A test asserts the
  options are gone.
- **LAI-13 nit 3, the static PUBLISHED guard:** widened to catch a `"PUBLISHED"` literal,
  `.create(... status=...PUBLISHED`, multi-line `update(`, `setattr(..., "status", ...)` and
  `bulk_update`, with a test of each form and of reads that must not match. Still only
  `assets/services.py` matches (2).

- **Open:**
  - Whether a file made with an external generator counts as `original`. The documented answer
    is no: record the tool's terms as a third-party licence. That needs owner confirmation.
  - Versions published before D-H1 without evidence stay published, and the gate never
    unpublishes. `asset_licence_audit --release-evidence` lists them for back-fill.
