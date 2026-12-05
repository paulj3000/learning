## LAI-07 #331: Firepeak and North Pole audio inventories match `main` (2026-12-04, `fix/331-audio-inventory-stale`, `main` `85eb24d8`, `bc37052f` merged in); NOT merged

- `FIREPEAK_AUDIO_INVENTORY.md`: `puzzleComplete` and `restoration` are raised now
  (`puzzleSolveCues`), so the 2026-11-24 defect note is replaced.
- `north_pole_cues.py`: `sfx.north_pole.fragment` and `sfx.north_pole.star_restored` are
  `wired=True`, because the client plays them; the test's `WIRED` set is updated.
- `NORTH_POLE_AUDIO_INVENTORY.md` records that both are raised more broadly than designed: the
  fragment shimmer plays on every item pickup, and the star cue on every COLLECT_OBJECT solve.
  Narrowing them is a runtime change for LAI 03; there is no audio yet, so nothing is audible.
- Tests: audio `test_north_pole_cues`, `test_firepeak_cues` and `test_library_report`, 44
  passed on PostgreSQL 18. `make docs-check` passed.
