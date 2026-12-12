## LAI-14-XRV-01: Treasure Cove grove chest way in (2026-12-12, `fix/LAI-14-XRV-01-grove-chest-gap`, from `main` `48495717`)

Status: Development Complete (draft PR). Not merged, not owner-accepted. Trello `KUKP3z3S`.

- **Finding:** the required stage-2 hidden chest in Palm Tree Grove (`cove-grove-chest` at
  `SPOTS["grove-hidden-chest"]`, -30, 20) is ringed by six hiding bushes, open to the south-east.
  The ring's own opening is 1.10 m between bushes #5 and #0 (their model-derived colliders), so
  the bushes are within the 1 m doorway minimum. Grove boulders 0 and 1 (`GROVE_BOULDERS`, solid
  1.2 m squares) stood in front of that opening and narrowed the ways in to 0.83 m (bush #5 to
  boulder 0) and 0.72 m (boulder 1 to bush #0).
- **Defect or validator limit:** a layout defect. The validator models this flat ground exactly
  (the colliders are solid from the ground up, with no stairs, rides or raised targets), and the
  gaps are measured from the colliders the client builds.
- **Fix (smallest change):** boulders 0 and 1 move 1 m south as a pair, to (-28.6, 15.6) and
  (-27.4, 16.4). They still touch each other and still frame the opening; boulder 2, the bushes,
  the chest, the flower trail and every other placement are unchanged. The way in is now the
  ring's own 1.10 m opening, with at least 1.25 m past each boulder. `LAYOUT_VERSION` goes from
  10 to 11 so the seed refreshes an existing region's layout (seed-owned layout only; admin
  copy and spawn turns are kept, as before). Snapshot regenerated with
  `python -m apps.regions.treasure_cove_layout` from `lai/`: only the two boulders' positions and
  colliders change.
- **Learning steps and collectables:** none moved or removed; the stage-2 chest, its challenge
  and reward rule are untouched.
- **Allowlist:** the `defect` entry for `chest:cove-grove-chest` and its card constant are removed
  from `crossRealmNavigation.test.ts`. The navigation check finds no new finding anywhere.
- **Tests (by path):** pytest (`POSTGRES_DB=lai_lai14`): `test_treasure_cove_layout.py`,
  `test_treasure_cove_stages_content.py`, `test_scene_asset_registry.py`,
  `test_treasure_cove_adventure.py` and every test that seeds Treasure Rush: 462 passed. Vitest:
  `src/test/crossRealm` 27 passed; the 30 frontend test files that load the cove: 523 passed.
  `tsc -b` clean; ruff, oxlint and Prettier clean.
- **Overlap:** open PR #263 (AP-05) edits `treasure_rush_seed.py` (featured area); this PR does
  not touch that file. #391 edits the same test file in another part (the realm hook); both
  apply cleanly in either order.
- **Owner QA:** Treasure Cove step TC-W2 in `docs/qa/ENGINE_BEHAVIOUR_OWNER_QA.md` (#386): walk
  and tap-to-walk to the hidden chest after the flower trail.
