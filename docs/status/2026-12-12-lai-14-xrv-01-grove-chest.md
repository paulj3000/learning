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

### OD-14: boulder 1 off the flower trail (owner decision 2026-12-12)

The owner directed moving boulder 1 minimally, only as far as walking clearance needs
(`docs/engineering/owner-decisions-2026-12-12-four-engine.md`, OD-14). It is carried in this PR
because boulder 1 lives here; `main` `59c022bd` (which includes the #391 hook-timeout fix, `9cf5e369`) merged in
with a normal merge.

- **Finding:** at (-27.4, 16.4) the boulder's collider (x -28.0..-26.8, z 15.8..17.0) cut 0.38 m
  across the flower trail's leg (-25.5, 15) to (-27.5, 17.2): 0.0 m clearance from the trail line.
  A child following the flowers had to step round it.
- **Minimum move:** the walk grid keeps a child's centre 0.39 m from a solid (player radius 0.35,
  skin 0.02, wall clearance 0.02, `game/src/navigation/walkGrid.ts`). The shortest move that gives
  that is square off the trail, south-west, 0.78 m; rounded to (-28.0, 15.85), a 0.81 m move that
  leaves 0.43 m. Moving due south would need 1.15 m and due west 1.05 m.
- **Before and after:** boulder 1 position (-27.4, 16.4) to (-28.0, 15.85); collider
  x -28.0..-26.8, z 15.8..17.0 to x -28.6..-27.4, z 15.25..16.45. Boulders 0 and 2, the bushes,
  the chest, the trail, the vegetation and every other placement are unchanged. Boulder 1 now
  partly overlaps boulder 0 (the two rocks read as one pile framing the opening); the hiding
  place's way in is wider than before, since boulder 1 moved away from bush #0.
- **`LAYOUT_VERSION`** 11 to 12; snapshot regenerated (`python -m apps.regions.treasure_cove_layout`):
  only boulder 1's position and collider change.
- **Regression test:** `test_a_child_can_walk_every_path_past_every_solid` checks every collider
  and prop collider stays 0.39 m from every path, the flower trail included. It fails at the old
  position (0.0 m) and passes now; boulder 1 is the only solid within 0.6 m of a path.
- **Tests (by path, after the merge):** pytest (`POSTGRES_DB=lai_lai14`), the 20 test files that
  use the cove seed or layout: 463 passed. Vitest: `src/test/crossRealm` (navigation validator,
  checkpoint and completion) 35 passed; the 38 frontend files that load the cove layout fixtures:
  610 passed. ruff clean.
- **Owner QA:** follow the flower trail to the hidden chest on foot and by tap-to-walk without
  steering round a rock, and check the boulders still look natural (TC-W2).

### Progress survives the layout upgrade (2026-12-13)

- Main `66d91987` merged in (normal merge). Retested by path: the cove layout, stages content,
  scene asset registry and adventure pytest files, 110 passed; Vitest `src/test/crossRealm`,
  35 passed.
- New `lai/apps/game_sessions/tests/test_treasure_cove_boulder_upgrade.py` (4 tests, passed).
  It sets a region to version 10's layout, with the boulders where version 10 had them, and
  plays half the adventure through the play API. Then the seed upgrades the region to
  `LAYOUT_VERSION`, and the tests check:
  - only the boulders change, once;
  - progress rows (quests, items, rules, world changes, attempts and evidence) are unchanged;
  - what the child is shown reads the same;
  - the same session, a returning child and a finished adventure all still work.
- **Version clash with #417 (ASSET-LIC-07):** it also takes `LAYOUT_VERSION` 11, and its upgrade
  test asserts `LAYOUT_VERSION == 11` and "only the vegetation ids change". Whichever PR merges
  second renumbers its version and adjusts that assertion. Both layout changes are independent:
  #417 touches vegetation ids, this PR touches the boulders.

### Main `0dcc4d5b` merged, after #417 (2026-12-13)

- #417 merged first (`7749f7c8`) and took `LAYOUT_VERSION` 11 for the generated vegetation ids.
  The merge conflict was only the version line. This PR is now **version 12** (boulders off the
  hiding place, and boulder 1 off the flower trail). A deployed cove reaches version 12 from 10
  (if #417 was never deployed) or from 11, and the seed replaces the whole seed-owned layout
  either way. The snapshot was regenerated and shows no change beyond the merge.
- `test_treasure_cove_boulder_upgrade.py` now runs each test from version 10 (old boulders, old
  plant ids) and from version 11 (old boulders, #417's plant ids): 8 cases. Beyond the boulders,
  only version 10's plant ids change.
- #417's `test_treasure_cove_layout_upgrade.py` asserted `LAYOUT_VERSION == 11`. It now asserts
  `>= 11` and that the upgraded region is at `LAYOUT_VERSION`, a two-line change. Its version 10
  is still built from today's layout, so its "only the vegetation ids change" check is
  unchanged. Reported to LAI-13, its owner.
- **Tests (by path, after the merge):**
  - pytest (`POSTGRES_DB=lai_lai14`): `lai/apps/regions/tests` plus the cove layout, both
    upgrade tests and the stages tests, 1100 passed.
  - Vitest: `src/test/crossRealm`, `treasureCoveLayout.engine.test.ts` and
    `coveVegetation.test.ts`, 63 passed.
  - ruff clean.

### Main `93867f03` merged, after #386, #410 and #432 (2026-12-13)

- One conflict, in `react/src/test/crossRealm/crossRealmNavigation.test.ts`, at the card
  constants. Main (GE-NAV-VAL-01, LAI-11) reworded the `ENG_V1_00` comment and removed 66 entries
  the validator now judges. This PR removes the `chest:cove-grove-chest` known finding, which the
  boulder move fixes, together with its `LAI_14_XRV_01` card constant. The resolution keeps main's
  comment and main's remaining findings, and drops only the grove-chest entry and its constant:
  the file now differs from main by that removal alone.
- The layout snapshot was regenerated (`python -m apps.regions.treasure_cove_layout`) and is
  unchanged. Nothing else conflicted, and no other generated file is in this PR's diff.
- **Tests (by path, after the merge):**
  - Vitest: `src/test/crossRealm` (4 files) 100 passed; `treasureCoveLayout.engine.test.ts` and
    `coveVegetation.test.ts` 28 passed.
  - pytest (`POSTGRES_DB=lai_lai14`): both cove upgrade tests and `test_treasure_cove_layout.py`,
    60 passed; `lai/apps/game_sessions` and `lai/apps/regions`, 1840 passed.
