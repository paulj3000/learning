## ASSET-PARITY-01 TypeScript and Django bundled asset registry parity (2026-12-12, `feature/ASSET-PARITY-01-registry-parity` from `main` `8c888709`, master card ENG-V1-00), NOT merged

Status: Development Complete is pending integration (LAI 13, Asset Engine Core Lead). Not
owner-accepted, and no owner QA has been performed. Item 11 of the LAI 13 asset engine audit (single
source of truth between TypeScript and Django: partial). It builds on LAI-CORE-T246 and T247 and
adds no second registry.

- **What:** `lai/apps/catalog/tests/test_bundled_asset_parity.py` (new, tests only). The chain
  `ASSET_MANIFEST` → `content/exported/assets.json` → `load_content` → `catalog.ContentAsset` is
  now checked end to end in the unit tests, without Node:
  - the committed export names exactly the TypeScript registry's ids and urls (`content:check`
    covers this only at merge readiness);
  - every exported asset imports with the same origin, kind, `bundled_path`, clips, low-detail
    twin and LOD distance;
  - every bundled file exists under `react/public`.
- **Not changed:** no production code, schema, export or importer.
- **Finding:** there is no drift today. All 114 ids, urls and imported facts match.
- **Checks run (by path, own test database `POSTGRES_DB=lai_lai13`, 2026-12-12):**
  - `pytest apps/catalog/tests/test_bundled_asset_parity.py apps/catalog/tests/test_importer.py`:
    26 passed.
  - A mutation check: changing one manifest url made three tests fail (url mismatch, missing
    file, parser spot check); reverted.
  - `ruff check` and `ruff format`: clean.
- **Deferred to merge readiness:** the full suite and lint gates.
