## LAI 16: Crocodile Creek asset rows from the registry (2026-12-12, `feature/LAI-16-creek-registry`)

**Status: Development Complete. Not owner acceptance.**

- Baseline `main` `8c888709`. Queue item 4 (move hard-coded asset references to registry lookups,
  one realm per PR), Crocodile Creek first, as the adoption report (PR #347) recommends.
- Problem: `crocodile_creek_layout.ASSET_DEFS` listed six models that a creek model pack delivers
  (`tr2-doubloon`, `tr2-pattern-pad`, `tr2-coconut-bell`, `tr2-bouncing-coconut`, `tr2-nest-gem`,
  `tr2-ravine-rock`). The seed created them as "not delivered yet" props, which caused a conflict
  whichever ran first:
  - Seed first: the pack import refused `tr2-doubloon` (pack kind `collectible`) with
    `asset_kind_conflict`, so its model never imported. The other five kept the stale "not
    delivered" description, because an import keeps an existing definition.
  - Pack import first: `tr2-bouncing-coconut` was a `collectible`, but the creek places it as
    SCENERY, which takes only a kit piece or a prop. The placement failed `full_clean`, so
    `publish_crocodile_creek` refused.
- Change:
  - `model_packs.definition_fields(pack, model)`: the fields an import gives a new definition,
    now used by the import itself. `model_packs.pack_models(group)` maps a group's models by id.
  - `crocodile_creek_seed.seed_asset_rows()`: placed models that a `tr2-creek` pack delivers get
    the pack's definition. The remaining four stand-ins come from `ASSET_DEFS`, which now holds
    only `tr2-number-post`, `tr2-snappy`, `tr2-stone-mark` and `tr2-gate-curtain`. The snapshot's
    `assets` list is built from the same rows. It holds the same ten ids, now sorted, and
    `tr2-doubloon` is a `collectible`.
  - `tr2-bouncing-coconut` takes its pack's kind, `prop`: it is a scenery placement, and the
    engine collectible grants the ability.
  - `STAND_IN_FOR` is unchanged: it is the declared fallback look while a model has no file.
- Existing databases: a database seeded before this change keeps its old rows. Running the pack
  import there still reports `asset_kind_conflict` for `tr2-doubloon`. Fixing that is an
  administrator edit or a re-seed, with no data migration. Not done here (no live or shared
  database touched).
- Tests: `lai/apps/regions/tests/test_crocodile_creek_assets.py`, 7 tests (2 use the database):
  - the stand-in table holds no pack model;
  - every placed model has a seed row or a bundled one;
  - a pack model's row equals its import definition;
  - every row's kind suits its placement kind;
  - the snapshot lists each row with its kind;
  - a pack import after the seed finds no conflict;
  - the old stand-in row is caught.

  Restoring the coconut's `collectible` kind fails the kind test, as it should.
- Checks run:
  - `POSTGRES_DB=lai_lai16 pytest`, by path: the new file, the four existing creek test files,
    `apps/assets/tests/test_model_packs.py` and `test_firepeak_heart_seed.py`. 242 passed. This
    includes the seed-and-publish path in `test_crocodile_creek_play.py`.
  - Vitest by path: `crocodileCreekRegion.test.ts` and `audio/regionAudio.test.ts`, which read
    the snapshot. 29 passed.
  - `ruff check` and `ruff format --check` on the changed Python files, and `make docs-check`.
- Deferred to merge readiness: full lint and format, the full suites, build and browser checks.
- Next in queue item 4: Firepeak (the two ids in both Firepeak tables), then North Pole, then
  Heart of Firepeak.
