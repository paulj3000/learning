## ASSET-COLLISION-01: shared `ensure_default_collision` helper (2026-12-12, `feature/ASSET-COLLISION-01-default-collision-helper`)

**Status: Development Complete. Not owner acceptance.**

- Baseline `main` `48495717`. This follows up a point in LAI-13's review of #396.
- **The helper.** `apps/assets/collision.py` gets `ensure_default_collision(asset, fields, *, notes, dry_run=False) -> "created" | "kept"`. It is create-only, keeps an existing default, validates with `full_clean` before saving, and writes nothing in a dry run.
- **Adopted in `model_packs._default_collision`,** with no behaviour change:
  - the report entries, the notes text and dry-run handling are the same as before;
  - `CollisionProfile` is no longer imported by `model_packs`.
- **North Pole seed.** It adopts the helper after LAI-16's #396 merges, in a follow-up commit, rather than stacking this PR on #396.
- **Tests.** `lai/apps/assets/tests/test_default_collision_helper.py` has 10 tests.
  - The 2 import-report tests also pass against `main`'s unchanged `model_packs.py`, which shows identical behaviour.
  - Run with `POSTGRES_DB=lai_lai13`: the new file plus `test_gameplay_prop_packs.py`, `test_model_packs.py` and `test_collision_profiles.py` gave 127 passed; `apps/assets` and `apps/regions` gave 2517 passed, 0 failed.
- Checks: `ruff check` and `ruff format --check` on the changed files; `make docs-check`.
- Deferred to merge readiness: full lint, the full suites, build.
- **2026-12-13: North Pole seed adopted.** #396 merged, and `main` `271da50d` is merged in
  (`164c8287`; one import conflict in `model_packs.py`, keeping both imports).
  `north_pole_seed.py` now creates its default collision through `ensure_default_collision`.
  Behaviour is unchanged: still create-only, a staff-authored default is kept, `full_clean` runs
  before the save, and `created` still lists `CollisionProfile <asset_id>` only when one is made.
