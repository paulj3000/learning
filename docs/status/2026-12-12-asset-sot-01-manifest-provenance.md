## ASSET-SOT-01: asset provenance in the manifest, export and Django (2026-12-12)

**Branch:** `feature/ASSET-SOT-01-manifest-provenance`, stacked on #361 (ASSET-PARITY-01).
**Baseline:** `main` `8c888709`. **Master card:** ENG-V1-00. **Not merged.**

Status: Development Complete, pending integration (LAI 13, Asset Engine Core Lead). It has not been
owner-accepted, and no owner QA has been done. It closes audit items 5 and 6 (single source of
truth, licence records).

### What changed
- **`ASSET_MANIFEST`** gains three optional fields: `licence` (an `AssetLicence`, one of the ids that
  Django's `PERMITTED` set allows), `attribution` and `version`.
  - The seven third-party models in the ledger's "Models — shipped to users" table declare
    `CC0-1.0` and a credit: Kenney ×3, Quaternius ×2 and KayKit ×2.
  - Every other entry is unchanged. With no `licence` declared, an entry counts as original
    (ledger rule).
  - No entry declares `version` yet.
- **Content export schema 5.**
  - `schema.ts` adds the optional fields, and `SCHEMA_VERSION` is now 5 (`types.ts`).
  - Django's `export.py` writes 5, and `SUPPORTED_SCHEMA_VERSIONS` is `(2, 3, 4, 5)`.
  - The export and golden files were regenerated with `npm run content:export` and
    `npm run golden:generate`. Nothing was hand-edited.
- **`ContentAsset`** gains `licence`, `attribution` and `manifest_version` (migration
  `catalog/0011`, additive, blank by default). The importer fills them from the export and leaves
  them blank when absent.
- **Tests.**
  - `test_bundled_asset_parity.py` (#361) now carries provenance through the manifest, the export
    and Django. It also checks that every licence is permitted, and that the set of third-party
    entries equals the ledger's shipped models, each with a credit.
  - `test_importer.py` and `test_schema_v4.py` now expect version 5. The v4 scene test pins
    `schema_version=4`.
- **Docs:** `docs/DATA_MODEL.md` has a schema 5 section.

### Checks run
All checks ran by path, with `POSTGRES_DB=lai_lai13`, on 2026-12-12.
- `npm run content:check`: up to date (13 files).
- `npm run golden:check`: up to date (8 files).
- vitest on `content-export`, `island-map/three/assets` and `api/assets`: 341 passed in 24 files.
- `npm run typecheck`: exit 0.
- `pytest apps/catalog/tests/test_bundled_asset_parity.py`: 8 passed.
- `pytest apps/catalog apps/core apps/assets apps/regions apps/game_sessions` (tests): 3421 passed, 0 failed.
- `ruff check apps/catalog`: clean.

### Merge notes
- The migration number `catalog/0011` may collide with another branch's migration. Renumber it if
  that happens.
- Any branch that regenerates the export must merge after this one, or regenerate again.
