## LAI 16: North Pole collision specs in the registry (2026-12-12, `feature/LAI-16-north-pole-collision`)

**Status: Development Complete. Not owner acceptance.**

- Baseline `main` `48495717`. Queue item 4 (registry adoption), North Pole: "move the specs to the
  registry" (adoption report, sections 6 and 8).
- North Pole already declares every asset once (`north_pole_assets.ASSETS`), and the seed creates
  its rows from that list, so no rows were duplicated. The open item was the 48 collision specs:
  they were written down but never created as `CollisionProfile` rows, so they reached the game
  only if staff retyped them after each upload.
- Change: the seed now creates, create-only, the asset's default `CollisionProfile` for each spec
  that is sized from the model's bounds and blocks. That is 30 specs: capsule 9, cylinder 7,
  box jumpable 7, box solid 6 and box auto 1 (`north_pole_assets.collision_profile_defaults`).
  - **No gameplay change now:** without a version, `apps.assets.collision.runtime_collision` cannot
    size these profiles and returns None, so the resolver sends no collision and the stand-ins
    play exactly as before. The first published model's bounds size them.
  - **Left to staff, as before (17 specs):**
    - NONE or decorative (11) and walkable (1): these would reach the client at once, with no
      boxes;
    - compound (5): these need staff-authored boxes.
  - **Create-only:** a default profile staff already authored or edited is kept. One that was
    removed is put back on the next seed run, so the manifest's admin steps tell staff to set
    behaviour NONE instead of deleting (LAI-11 review).
  - **Follow-up when the first model is published:** its profile gets a size and starts blocking.
    Rerun the walk-graph and cross-realm walk validation then (LAI-11 review); this is on the
    manifest's checklist.
  - The LAI-13 upload path is untouched. `docs/north-pole/NORTH_POLE_ASSET_MANIFEST.md` now says
    which profiles already exist.
- Tests:
  - `test_north_pole_assets.py`:
    - exactly the 30 sized blocking specs are created, with the spec's shape, behaviour and
      radius;
    - each sends nothing without a version, and boxes once a model has bounds (30 parametrized
      cases).
  - `test_north_pole_seed.py`:
    - each spec is the asset's single default profile, and no other asset has one;
    - a staff-edited default is kept;
    - a removed one is put back once.
  - Letting the walkable bridge through fails both unit checks, as it should.
- Checks run:
  - `POSTGRES_DB=lai_lai16 pytest` by path, 212 passed. Files: `test_north_pole_assets.py`,
    `test_north_pole_seed.py`, `test_realm_entry.py`, `audio/tests/test_north_pole_cues.py`,
    `scoring/tests/test_realms.py`, `npcs/tests/test_north_pole_npcs_seed.py`,
    `test_region_catalog_completeness.py`, `test_environment_catalog.py` and
    `assets/tests/test_collision_profiles.py`.
  - `ruff check` and `ruff format --check` on the changed files, and `make docs-check`.
- Deferred to merge readiness: full lint and format, the full suites, build and browser checks.
