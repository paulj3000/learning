## ASSET-LIC-07: generated vegetation replaces the Quaternius nature pack (2026-12-12, `feature/ASSET-LIC-07-generated-vegetation`)

**Status: Development Complete. Draft, not merged; the owner decides.** Not owner acceptance.

- Requested by the manager on 2026-12-12, from owner decision OD-18: replace the 10 Quaternius
  nature-pack models (licence audit C2, #407) with verifiable assets, without changing gameplay.
  Baseline `main` `0fc9950b`.
- **Choice: our own generated geometry,** not another third-party pack. It needs no evidence
  archive and no download.
- **Change:**
  - `scripts/generate-world-assets.ts` writes 10 new models: `foliage-bush-small`, `-medium`,
    `-large`; `foliage-flower-yellow`, `-blue`, `-pink`, `-purple`; `foliage-grass-short`,
    `-medium`, `-tall`. They are in `ASSET_MANIFEST` as original kit pieces.
  - Each has the height of the model it replaces and fits the footprint radius the cove spaces
    it by.
  - `treasure_cove_vegetation.py` names the new ids with the same radii. The ids sort in the same
    order within each category, so the seeded draw is unchanged.
  - `treasure_cove_layout.json`: all **138 placements are identical apart from the asset id**
    (checked field by field), and the rest of the layout is unchanged. `LAYOUT_VERSION` 10 to 11,
    so the seed refreshes an existing region.
  - The 10 Quaternius ids go on `licences.QUARANTINED`. Nothing is deleted: the pack
    declarations stay.
  - Regenerated: `content/exported/{assets,manifest}.json` and `tests/golden/director-content.json`
    (digest only).
  - Generator check: re-running it and formatting with prettier leaves all 112 existing generated
    files byte-identical. Only the 10 new files are added.
- **Gameplay and collision:** vegetation has no colliders (unchanged), and placements are
  identical.
- **Visible change for children:** before, the vegetation appeared only where the Quaternius
  versions were published in a local library; deployed environments showed none. Now the
  generated plants are bundled, so the cove shows its bushes, flowers and grass everywhere. They
  are low-poly, flat-coloured generated shapes, not textured models. Low render quality still
  thins them (`decorDensity`).
- **Tests:**
  - New `react/src/features/island-map/three/assets/coveVegetation.test.ts`: heights, footprints
    (read from the Python radii), the generator stamp, no textures, sort order, and no Quaternius
    id in the manifest.
  - New in `test_treasure_cove_layout.py`: the vegetation ids are bundled, original and not
    quarantined, and the pack is quarantined.
  - Nav validators: `navigationGraphValidation.test.ts` and `crossRealmNavigation.test.ts`
    (Treasure Cove): 23 passed.
  - vitest by path: `island-map`, `region-play`, `content-export` and `test/crossRealm`: 325 files,
    3,687 passed. `npm run typecheck`: 0.
  - Django by path (`POSTGRES_DB=lai_lai13`): the cove layout, scene asset registry, model packs,
    licence gate, feather quarantine, bundled parity, environment catalog and dependencies tests:
    191 passed. Then `apps/regions`, `apps/game_sessions`, `apps/catalog` and `apps/assets` in
    full: 3,418 passed.
- **OD-24 (owner, 2026-12-13): the 10 to 11 upgrade keeps child progress.** New
  `lai/apps/game_sessions/tests/test_treasure_cove_layout_upgrade.py` starts from a region as version 10
  left it. A child plays half the adventure through the play API, and then the seed upgrades the
  region mid-session. The tests check:
  - the opened chests, items, quest progress, world changes, puzzle and challenge attempts and
    skill evidence are unchanged row for row;
  - the chests and puzzle states the child is shown are unchanged;
  - the same session, a returning session and a finished adventure all keep working, and the quest
    completes;
  - only the vegetation ids change, once, and the API serves them as deliverable.
  - Results: 5 passed. With the cove stage, layout and adventure tests: 84 passed. Nav validators,
    cove engine and vegetation tests re-run: 4 files, 51 passed.
- **Conflict to watch:** #414's `test_release_evidence` counts 2 flagged declared rows. With this
  quarantine there are 12, so whichever of #414 or this PR merges second updates that number.
- Deferred to merge readiness: full lint, the full suites, browser and visual checks (a look at the
  cove on a tablet).
