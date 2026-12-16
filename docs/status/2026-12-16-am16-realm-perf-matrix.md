## Per-realm tablet and mobile performance test matrix (2026-12-16, `docs/LAI-AM16-realm-perf-matrix`, base main `5d1653fa`), NOT merged

Status: draft PR for QA-STAB-01 and AM-16 (owner-authorized 2026-12-16, taken over from LAI-14).
**AM-16 is not complete.** Physical-device acceptance is owner QA. No device was measured: every
device cell reads "not measured".

- **The matrix:** `docs/qa/REALM_PERFORMANCE_TEST_MATRIX.md`.
  - **Realms:** 14, checked against code. Nine are bundled source manifests. Five are
    Django-served Areas: Treasure Cove, Crocodile Creek, Heart of Firepeak, Firepeak Volcano and
    North Pole.
  - **Metrics:** eight. Load time, frame rate, memory, texture memory, models and triangles,
    download size, animation, and scene transitions.
  - Each metric is marked static, headless candidate, or manual on device. Each has a
    reproducible procedure, its tools, and the number of runs.
  - **Proposed devices:** for the owner to choose.
  - **Thresholds:** PROPOSED, for the owner to approve. Budgets stay advisory under OD-1.
  - **Existing tooling reused:** `?lai-diag=1`, the quality tiers, the castle budget estimator
    and the NPC performance targets. Software-WebGL timings from the browser suite are never
    judged against a threshold.
- **Static automation:** `scripts/assets/realm_static_budget.py`.
  - Standard library only, and Django-free. It reuses `apps.assets.budgets`, `gltf_prep` and
    `png_tools`.
  - Per realm it reports: bundled model files and bytes, triangles (unique models, instanced
    meshes counted per instance within a file), embedded textures and an estimated GPU memory
    (w x h x 4 x 1.33, labelled an estimate), audio in the repo, and OD-1 advisory warnings.
  - Django-served Areas are partial: their Asset Library bytes are not in the repo.
  - Scene placements are not multiplied. A device's `renderer.info` reading is the authority.
- **Test:** `tests/repo/test_realm_static_budget.py` passed (5 tests, synthetic GLBs, no
  database). The script ran against the repo without writing to it; the results are in section 8.

Deferred to merge readiness: full suites and CI. Device measurements are owner QA.
