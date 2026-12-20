# CC21 (#568): a quiz opens with nothing chosen (2026-12-20)

Owner QA defect, P1, Trello HsqNggYw ("quiz opens with an answer already selected").
Branch `fix/CC21-quiz-no-preselect` from `main` `3ad87984`. Status: **Development Complete**. Not
integrated, not owner accepted, not merged. Manager approved the fix and the change to a pinned
test on 2026-12-20.

## Root cause

`AreaPuzzleLayer.openChoice`
(`react/src/features/island-map/three/extensions/regionPlay/AreaPuzzleLayer.tsx`): a puzzle
interaction carries the touched object's `entityId`. For a choose-answer quiz, opening the panel
applied `selectOption` for that object at once. In Crocodile Creek the answer posts and pads are
the interaction objects, so the action button at a post opened the quiz with that answer already
chosen. `AreaPuzzleLayerChoice.test.tsx` pinned it ("Touching the stone in the scene preselected
its option"). The same shared layer serves Firepeak Heart, North Pole and the Treasure Cove stages.

## Fix

- A touch that **opens** a choose-answer panel selects nothing: the quiz is neutral and Check my
  answer needs a deliberate choice.
- Once the panel is open, touching another answer object (or tapping its button) selects it.
- Unchanged: landing or bouncing on a post commits the answer (`landedOn`); order puzzles (the
  touch is the answer, switch sounds included); server grading; resume of an in-progress choice
  after a wrong answer (reopening the same puzzle keeps it); reopen after a correct answer opens a
  blank next question.

## Tests actually run (Vitest by path; no Playwright, browser or AWS; no Python changed)

- `AreaPuzzleLayerChoice.test.tsx`: 19 passed. New: opens neutral with nothing lit in the scene
  and no submit; a touch while open (or a tap) chooses; next question and replay open neutral.
  Updated on purpose: the preselect pin, and eight tests that now make a deliberate pick.
- `regionPlay/` and `features/region-play/` together: 76 files, 922 passed. `AreaPuzzleLayerCoveChoice`
  and two `RegionPlayCompanion` tests were updated to make a deliberate pick.
- Mutant (restore the preselect): 2 tests fail.
- `npm run typecheck`, `prettier --check` and `oxlint` on the changed files: pass (two existing
  fast-refresh warnings, not from this change).

## Not verified

- Browser behaviour on a device (owner QA: open each Creek quiz by pressing the action button at a
  post, expect nothing chosen, then choose and check).
- Creek v3 pad bounce and bell bump paths, which are unchanged.
