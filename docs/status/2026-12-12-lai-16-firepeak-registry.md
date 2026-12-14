## LAI 16: Firepeak asset definitions declared once (2026-12-12, `feature/LAI-16-firepeak-registry`)

**Status: Development Complete. Not owner acceptance.**

- Baseline `main` `7da07f8f`. Queue item 4 (registry adoption, one realm per PR), after Crocodile
  Creek (#374, merged).
- Problem: `firepeak_heart_layout.ASSET_DEFS` restated two models that
  `firepeak_seed.FIREPEAK_ASSETS` owns: `firepeak-volcano-main` and
  `firepeak-crystal-pedestal`. The kinds agreed, but whichever seed ran first wrote the row. With
  the Heart first, Firepeak's volcano and pedestal got the Heart's tag (`firepeak-heart`) and
  description. The seed test allowed for this with `>= len(ASSET_DEFS) - 2`.
- Change:
  - `firepeak_seed.asset_rows()` gives Firepeak's row fields, now used by its own seed.
  - `firepeak_heart_seed.seed_asset_rows()`: a Firepeak model that the Heart's scene or
    placements name gets Firepeak's row. The Heart's own 27 models come from `ASSET_DEFS`, which no
    longer lists the two shared ids.
  - The snapshot's `assets` list is built from the same rows. It is unchanged: the same 29 ids, in
    the same order, with the same kinds.
- Tests:
  - `test_firepeak_heart_layout.py`: placements resolve against the Heart's models plus
    Firepeak's. A new test checks that no Heart model restates a Firepeak definition.
  - `test_firepeak_heart_seed.py`: a new unit test checks that a reused Firepeak model takes
    Firepeak's row. The database test now expects exactly `len(ASSET_DEFS)` Heart-tagged rows, and
    checks that the volcano and pedestal keep Firepeak's tag and description after a Heart-only
    seed.
  - Putting the volcano back in the Heart's table fails both new tests, as it should.
- Existing databases keep whatever rows they already have; nothing is migrated.
- Checks run:
  - `POSTGRES_DB=lai_lai16 pytest` by path on `test_firepeak_heart_seed.py`,
    `test_firepeak_heart_layout.py`, `test_firepeak.py` and `test_scene_asset_registry.py`: 191
    passed.
  - Vitest by path on `firepeakHeartRegion.test.ts`, `heartAdventureDefinition.test.ts` and
    `assetResolutionContract.test.ts`: 40 passed.
  - `ruff check` and `ruff format --check` on the changed files, and `make docs-check`.
- Deferred to merge readiness: full lint and format, the full suites, build and browser checks.
