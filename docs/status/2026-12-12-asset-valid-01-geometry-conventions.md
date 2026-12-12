## ASSET-VALID-01 report-only scale, orientation and pivot validation for models (2026-12-12, `feature/ASSET-VALID-01-geometry-conventions` from `main` `8c888709`, master card ENG-V1-00), NOT merged

Status: Development Complete is pending integration (LAI 13, Asset Engine Core Lead). Not
owner-accepted, and no owner QA has been performed. This closes the audit's validation gap (scale,
orientation, origin and bounds: partial). It is report only: nothing is refused.

- **What:** `lai/apps/assets/validation.py` gains `_check_conventions`. It runs on the default
  scene's world-space bounds and checks them against `docs/adventures/asset-standard.md`
  section 5. It adds four warnings:
  - `scale_suspect`: over 100 m or under 0.02 m;
  - `origin_not_at_base`: the base is not at y = 0;
  - `origin_off_centre`: the footprint is off centre;
  - `orientation_suspect`: a character looks like it is lying down, probably from a Z-up export.
- **The thresholds** are module constants. The pivot tolerance is 0.05 m or 10 % of the size on
  that axis, whichever is larger.
- **Effects:**
  - Warnings appear in the version's validation report and on the preview page ("Passed (n
    warning(s))").
  - No upload or publish behaviour changes.
  - Parity with the async processor compares error codes only, so it is unaffected.
- **Tests:**
  - `tests/test_geometry_conventions.py` (new, 16 tests).
  - Two existing tests narrowed. `test_lifecycle.py` now asserts error codes only.
    `test_preview.py` now asserts `startswith("Passed")`, because the shared fixture is centred.
  - `test_preview.py` overlaps #350 (ASSET-LIC-02), which changed the same line. Whichever merges
    second keeps `startswith("Passed")`.
- **Docs:** `docs/processing/GLB_VALIDATION.md` section 4.
- **Checks run (by path, own test database `POSTGRES_DB=lai_lai13`, 2026-12-12):**
  - Before the two test fixes, `pytest apps/assets/tests` failed only those two tests. Their files
    then passed 60.
  - `test_geometry_conventions.py`: 16 passed.
  - `pytest apps/assets apps/npcs apps/avatars apps/regions apps/catalog apps/audio` (tests):
    3407 passed, 0 failed.
- **Deferred to merge readiness:** the full suite and lint gates.
- **Open:** making any of these blocking would need owner approval.
