## NGE WSE: `region_state`, a wse.v0 §5.2 minor (2026-12-17, `feature/wse-region-state`, base `integration/nge-phase3` `7b6ec676`), NOT merged

- Owner: LAI-10 (NGE-WSE epic ZIWCNcs0).
- Requested by LAI-12 for DAD's Treasure Cove hand-off. LAI-14 approved it as a separate function
  and recorded it in #532 (`942b752b`).
- The pull request targets `integration/nge-phase3`.
- No migration, no new dependency, no new route.

### What it adds

`wse.region_state(child, region_id)` gives `{contract, source, schemaVersion, regionId, chests:
[{entityId, open, lockReason}], puzzles: [{puzzleId, solved, locked}]}`, both in authored order.
The puzzles were added at LAI-12's request, with LAI-14's approval (#532 `c436b6e5`).
- `open` is `play.chest_is_open`: a REPLAY activity is never open, because it can always be played
  again.
- `lockReason` is `play.chest_lock`, one of PROGRESS, ITEM or PUZZLE, or null when the chest may be
  opened.
- Puzzles are the published ones only. `solved` is `play.puzzle_is_solved` and `locked` is
  `play.puzzle_is_locked`, on the published body. Pip's stage puzzles are authored as drafts, so
  the seeded cove lists none until an administrator publishes them.
- It is read only and carries no answers, challenge parameters or child data.
- Flag off: FALLBACK with the same values.
- A region that is unknown, unpublished, for another age band, or behind a closed map gives an
  empty list, never an error. This is the region route's own visibility rule, so an open visit
  stays readable.
- It is information for choosing; it never opens, unlocks or writes. DAD imports it only through
  `game_sessions.wse`.

`FakeWse` gains `region_chests` and `region_puzzles`. The vectors (`tests/contracts/wse-v0.json`)
gain five cases:
- a new child on the real cove (8 chests);
- the flag off after the first chest opened (FALLBACK);
- an unknown region (empty lists);
- Pip's published stage puzzles (11) for a new child;
- the flag off after the three map pieces (FALLBACK).
The contract runner can publish the stages (`publishStages`).

ADR-087 gains an addition paragraph.

### Tests run (by path, own database `POSTGRES_DB=lai_lai10`)

See the pull request description for the counts, in M1 and M0.
