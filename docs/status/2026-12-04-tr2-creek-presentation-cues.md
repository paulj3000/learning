# Creek presentation cues: logs, crates, the coconut and Snappy's splash

Status: Development Complete (not merged, not owner accepted).
Branch: `feature/tr2-creek-presentation-cues` from `origin/main` (`dd5c425a`). Agent: LAI 01.
Trello: TR2-02 (#288), TR2-07 (#293). Follow-up from the PR #243 review, agreed with LAI 07.

## Change

This is adventure audio wiring only, over engine presentation events the bridge already forwards
(#181). There are no new events and no engine change.

`audio/presentationCues.ts` is a pure listener. A region maps the moments it has:

| Event | Creek cue |
|---|---|
| `RollerTelegraphed` | `sfx.hazard.log_warn` (the warning is heard as well as seen) |
| `RollerStarted` | `sfx.hazard.log_roll` |
| `BreakableBroken` | `sfx.crate.break` |
| `AbilityGained` | `sfx.powerup.gain` |
| `AbilityEnded`, `LEFT_ZONES` only | `sfx.powerup.end` (never after a recovery) |

Snappy's splash: a region may add cues to a moment for one puzzle (`puzzleMomentSounds`). The
number stones' solve (`cc-number-stones`) adds `sfx.snappy.splash` to `puzzleComplete`. To make
that possible, the companion now passes the `puzzleId` with the solve cues. The sound plays
without a position.

Other regions map nothing, so they are unchanged (tested).

`sfx.snappy.yawn` stays declared and is never played, because no existing event fits (agreed
with LAI 07).

The cue registry's `wired` flags are unchanged. `wired=True` makes a cue required for Treasure
Rush's audio readiness. The Creek cues already played (doubloon, bells, splash) are optional, and
these new ones stay optional too.

Every cue is silent until its file is published (TR2-07, an owner step). LAI 07's listening pass
covers `log_roll` (a doubtful file) and `powerup.end` (it must not sound like failing).

## Results

- `presentationCues.test.ts`: the events map to the cues in order, a RECOVERED end is silent,
  unsubscribing works, the cove and Firepeak stay silent, and the splash plays only for the stones.
- Vitest, `src/features/region-play` plus `RegionPlayCompanion.test.tsx` and
  `AreaPuzzleLayerChoice.test.tsx`: 575 passed.
- Engine boundary test: 40 passed.
- Typecheck is clean. Prettier is clean. oxlint shows only an existing warning in
  `RegionPlayCompanion.tsx` (line 909, unchanged).
