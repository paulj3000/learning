## LAI 16: Firepeak NPC animation maps limited to the model's clips (2026-12-12, `feature/LAI-16-firepeak-npc-clips`)

**Status: Development Complete. Not owner acceptance.**

- Baseline `main` `59c022bd`. P0 from the LAI 09 to 16 manager. LAI-13 found it on #411
  (`test_talk_clip_not_needed_for_function.py`, OD-8).
- **Defect:** release validation refuses an animation map that names a clip the model lacks, and
  that blocks the whole release. `seed_npc_firepeak` copied `ANIMATION_MAP` whole, so if their
  model had no `Talk` clip, the five Firepeak NPCs blocked every release.
- **Fix:** the seed limits each new variant's map to the clips its model declares, as the North
  Pole and castle seeds do (`animation_map_for`). A model with no clip list keeps the whole map.
  A state left out falls back on the client (`ANIMATION_FALLBACKS`: talk falls back to idle).
- **Create-only is unchanged:** the map is set when the variant is created, and a rerun never
  rewrites it. Deployed data is not touched: rows that already exist are left alone, and an Admin
  map edit still fixes those.
- **Tests (`test_firepeak_npcs_seed.py`):**
  - A talkless model seeds and publishes release 1 with no validation problem. Each map is the
    full map without `talk`, and every NPC keeps its placements and `on_interact` dialogue.
  - A rerun after a clip change leaves the existing map alone.
  - A model with no clip list keeps the whole map, and a partial clip list limits it.
  - With the fix reverted, the talkless test fails with "Validation failed with 5 problem(s)".
- **Interaction with #411:** its `test_firepeak_defect_its_seed_keeps_talk_so_a_talkless_model_blocks_the_release`
  asserts the defect: the seed with `--publish` raises on a talkless model. Once this merges, that
  assertion no longer holds, and #411 should change that test to expect a publish. Checked by
  running #411's file (head `6bc83840`) against this branch from a temporary copy, since deleted:
  that one test fails as expected, and its other 5 pass.
- Checks run:
  - ruff check and format on the changed files; `make docs-check`.
  - pytest (`POSTGRES_DB=lai_lai16`) by path: `test_firepeak_npcs_seed.py` (13 passed), then it
    together with `test_animation_maps_name_clips.py` and the 11 other test files that run the
    Firepeak seed (audio cues, realm entry, Heart play and seed, Firepeak, scoring, puzzle
    evidence, catalog completeness, dependencies): 298 passed, 2 skipped.
- Deferred to merge readiness: full lint and format, the full suites, build, browser checks.
