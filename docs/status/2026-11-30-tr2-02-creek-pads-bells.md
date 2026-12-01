# TR2-02 Crocodile Creek v3: pads by bouncing, bells by a head bump

- **Ticket:** GitHub #136 (TR2-02), Trello #288; engine ER-01 (#134)
- **Agent:** LAI 01 (Treasure Rush)
- **Branch:** `feature/tr2-creek-increment-3` from `main` d17b530f
- **Status:** Development Complete (pending review and LAI 05 integration). Not owner-accepted.
- **Date:** 2026-11-30

## What changed

- Layout version 3 (`crocodile_creek_layout.py`, `CREEK_VERSION = 3`):
  - a spring drum under each pattern pad, as `gameplay.targets` `BOUNCE`;
  - a hanging coconut in front of each bell, as `BUMP`;
  - a mark on each drum, in `answerMarks`;
  - the ravine zone message names the drums.
- The snapshot is regenerated.
- The puzzle layer answers from `PlayerBouncedFrom` and `PlayerBumpedHead` as it does from `PlayerLandedOn`, sending `commitMethod` `BOUNCE` or `BUMP`.
  - A repeated bounce on the pad just answered sends nothing.
  - A wrong pad pick keeps its mark.
- Docs: `docs/regions/crocodile-creek.md` gains a "Version 3" section.

## Dependencies

- PR #164 (LAI 04) forwards head bumps from the live controller to the bridge. Until it merges, a bump is silent and the bells keep the action button.
- No Django content, rule or reward change. Submissions keep the panel's shape (LAI 06 informed).

## Tests run

- Django on PostgreSQL 18: `test_crocodile_creek_layout.py` and `test_crocodile_creek_play.py`, 35 passed (5 new v3 tests). The wider `-k crocodile` run before the final fix was 44 passed and 1 failed; the failure was the test's own limit key, since fixed.
- Vitest, `src/features/region-play` and the `regionPlay` extension: 796 passed, plus 1 later test (below). This includes:
  - 4 new layer tests for bounce and bump;
  - 1 new `landOn` test;
  - 1 new bridge test: a jump onto a drum bounces and chooses its pad, while walking the ledge chooses nothing.

## Deferred

- The bump end to end on the live bridge waits for #164.
- Browser and WebGL QA, and the owner playtest.

## Later additions

- At LAI 06's request, a Vitest test that a part-built order survives a splash and recovery. `AreaPuzzleLayerLanding.test.tsx` now has 12 passing tests.

## Fix: an answer bounced while another was being checked (LAI 05's acceptance, observation c)

Seen once in the browser: after a wrong pad, the right pad by BOUNCE sent nothing. The layer's busy
guard was reset by the next render, before the app's own busy flag arrived, so a bounce during the
first answer's check changed the pick; the app refused that second solve ("a double tap sends
nothing"), and the first answer's wrong result was then recorded on the new pick. A later bounce
on the right pad looked like a repeat of the pad just answered wrong and was ignored.
Now a landing, bounce or bump answer in flight blocks the next one until it settles (a ref no
render resets, cleared in `finally`), and the drum's next bounce counts. Nothing is graded
differently. Test: `AreaPuzzleLayerLanding.test.tsx` "a bounce while an answer is being checked is
dropped; the next arrival sends it", failing before the change. Region-play: 65 files, 799 passed.
