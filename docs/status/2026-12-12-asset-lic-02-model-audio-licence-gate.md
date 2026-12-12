## ASSET-LIC-02 report-only licence gate for models and audio (2026-12-12, `feature/ASSET-LIC-02-model-audio-licence-gate`, Trello Xc4iqdAu), NOT merged

Status: Development Complete is pending integration (LAI 13, Asset Engine Core Lead; master card
ENG-V1-00). Not owner-accepted, and no owner QA has been performed. No AWS, no S3, no purchase,
no back-fill.

- **Stacked on two open PRs**, both now LAI 13's:
  - #268 (LAI-ENV-02a image licence audit, head `750eca55`), whose module this extends, as the
    card requires;
  - #307 (ASSET-LIC-01, head `8c3132b4`), for `licences.QUARANTINED`.
  - Both merge cleanly with `main` `8c888709`. This branch should merge after them; until then
    its diff includes theirs.
- **Owner decision D-LIC-3 (2026-12-07):** a report-only gate first. Report only does not
  authorize publishing an unlicensed asset.
- **What changed** (`lai/apps/assets`):
  - `licence_audit.py`:
    - `audit_licences(families=…)` generalises the image audit; `audit_image_licences` is now a
      thin wrapper and behaves as before.
    - `gate_reason` and `gate_problem` add `quarantined`, checked first, to the image reasons.
    - `licence_gate_findings` is the report-only gate.
    - `declared_pack_rows` reports the code-declared packs and quarantined assets, without a
      database.
  - `services.upload_version`: a new model or audio version records `licence_*` **warnings** in
    its validation report. No refusal is added. Publishing is unchanged, and
    `licences.publish_refusal` still refuses quarantined assets.
  - `management/commands/asset_licence_audit.py` (new) has these options: `--family`,
    `--status`, `--in-use-only`, `--declared` and `--json`. It is read only and always exits 0.
  - `tests/test_asset_licence_gate.py` (new, 37 tests).
  - `tests/test_preview.py`: an unlicensed fixture now shows "Passed (1 warning(s))", which is
    the gate's intended effect.
- **Inventory** (`docs/ASSET_LICENSING_REPORT.md` section 5): 63 declared entries, 2 flagged:
  - `feather`: unconfirmed and CC-BY-4.0; held, with replacement approved;
  - `npc-pip-pirate`: quarantined.
  - A test ties the table to the code.
- **Checks run (by path, local PostgreSQL, 2026-12-12):**
  - `pytest apps/assets/tests apps/audio/tests`: 1624 passed and 1 failed (the preview fixture,
    fixed and re-run: `test_preview.py` 40 passed).
  - `pytest apps/assets/tests/test_asset_licence_gate.py apps/assets/tests/test_image_licence_audit.py`:
    59 passed.
  - `pytest apps/npcs/tests apps/avatars/tests apps/regions/tests apps/catalog/tests`: 1831
    passed.
  - `ruff check apps/assets` and `ruff format --check` on the changed files: clean.
  - One run hit "database test_lai already exists" because another session was using the shared
    local PostgreSQL. That is an infrastructure clash, not a test failure; the retry passed.
- **Deferred to merge readiness:** the full suite, lint and format gates, and the EC2 unit-test
  gate.
- **Open:**
  - Running `asset_licence_audit` against a shared environment's database needs an owner-approved
    environment.
  - A blocking gate needs separate owner approval.
