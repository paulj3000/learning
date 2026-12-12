## LAI 16: Bouncing Coconut regression tests for OD-13 (2026-12-12, `feature/LAI-16-coconut-regression`)

**Status: Development Complete. Not owner acceptance.**

- Baseline `main` `59c022bd`. Owner Decision Directive OD-13 (2026-12-12): the Bouncing Coconut's
  scenery prop classification (pack row kind `prop`, placed as SCENERY, #374) is conditionally
  approved if its gameplay is unchanged. Regression tests are required.
- Tests only, no production change. The tests are a new `OD-13` block in
  `react/src/features/region-play/crocodileCreekRegion.test.ts`. It runs on the scene the Django
  seed writes (`crocodile_creek_scene.json`), through the real manifest builder and engine bridge:
  - **Classification:** the asset row is `prop`, the placement is SCENERY, and there is no server
    pickup.
  - **Collection works:** walking onto it emits `CollectiblePickedUp` once and hides the drawn
    coconut.
  - **Ability granted:** `AbilityGained { bouncing-coconut }` and a 2.2 m jump in the canopy.
    Leaving the canopy gives `AbilityEnded { LEFT_ZONES }`, and after the engine's fixed 0.5 s
    fade the normal jump is back.
  - **Looks right:** the brown 0.5 m ROCK stand-in now, and the `tr2-bouncing-coconut` model at
    the same size once published.
  - **Progression preserved:** the coconut is not in any puzzle, interaction or server pickup.
    Picking it up moves no checkpoint and sends nobody back.
  - **Independent of classification:** with the row served as `collectible` instead of `prop`,
    the engine bridge config and the drawn coconut are identical.
- The test host also records `setJumpHeightOverride` and can pass a scene and `entityRoot`. The
  existing creek tests are unchanged and pass.
- Already covered on the server, and run again:
  - `test_the_coconut_works_in_the_canopy_only_and_reaches_the_nest`: only reachable in the
    canopy, and the high nest is not a required platform.
  - `test_crocodile_creek_assets.py`: the pack row and the placement kind agree, and a pack
    import keeps the row.
- Vacuity checks, each reverted afterwards:
  - With the ability granted by another pickup, the grant test fails.
  - With the coconut placed as a COLLECTIBLE server pickup, the classification, look and
    progression tests fail.
- Checks run:
  - Vitest `crocodileCreekRegion.test.ts`: 22 passed.
  - `tsc -b`: clean.
  - pytest (`POSTGRES_DB=lai_lai16`) `test_crocodile_creek_layout.py`,
    `test_crocodile_creek_assets.py` and `test_model_packs.py`: 91 passed.
- Deferred to merge readiness: full lint and format, the full suites, build, browser and WebGL
  checks.
