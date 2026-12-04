# Area puzzles: one touch is one move (no surprise practice after a solved stage)

Status: Development Complete (not integrated, not owner accepted).
Branch: `fix/tr2-area-touch-once` from `origin/main` (`d17b530f`). Found by LAI 01 while
rewriting the Treasure Cove browser quest for GitHub #198.

## Defect (on `main`, Treasure Cove and every Area with choose-answer or order stages)

In Treasure Cove's stage 1, the child walks to the right waymarker and checks the answer. The
server opens the landing chest, and the reward ("You found ...") shows. After the child closes
it, a **Practice** panel for the same stage opens unasked, with a new question. This is a quiz
interruption that nobody asked for, after every choose-answer or order stage solved by touching
an object.

The same cause also briefly cleared a wrong answer's "Not quite" while the server refreshed.

## Cause

- `RegionPlayCompanion` rebuilt the touched object's `event` on every render.
- `AreaPuzzleLayer` treats a new event as a new touch, which is a move in the puzzle.
- After an answer, the server's refresh re-renders the companion while the touch is still held,
  so the layer replayed the touch:
  - it chose the touched option again (resetting the result);
  - once the stage was solved (and `active` cleared for the reward), it reopened the stage as
    practice.

## Change

`RegionPlayCompanion` memoizes the Area event per claim (`claimedInteraction`), so it changes only
when the child touches something. The layer, the grading and the requests are unchanged; nothing
extra is sent. #196 (`selectOption` keeps "Not quite" for a real re-touch after closing) is a
separate case, and the two fixes complement each other.

## Tests

- New `RegionPlayCompanion.test.tsx` cases, using the cove map stage from the seed snapshot
  (Pathfinder):
  - the right sign, the reward closed, no dialog and no Practice panel, one solve;
  - a wrong sign keeps "Not quite" through the refresh.

  Both fail on `main` and pass with the change.
- Vitest `regionPlay/` and `region-play/`: 65 files, 793 passed.
- Typecheck, oxlint and prettier are clean. oxlint shows one warning on an existing, unchanged
  line.

Deferred to integration: LAI 05's browser rerun. The rewritten cove quest spec
(`fix/tr2-cove-acceptance-quest`, #198) walks the five stages and covers this in the browser.
