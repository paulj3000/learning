# FP-P0: Firepeak gameplay progression and map interaction

- Tickets: GitHub #218, #219, #220 (fixed here), #221 (proposal, LAI 04); owner QA #100,
  Trello #256 and #200 (FPV-24). Cards FP-P0-A to FP-P0-D.
- Agent: LAI 03. Branch `fix/firepeak-p0-progression`, worktree
  `/Coding/learning-worktrees/wt-fix-firepeak-p0`, baseline `main` `d17b530f` (the owner's QA SHA).
- PR: #222. Status: Development Complete; merged to `main` in #224 (`919360d8`, 2026-12-04), not owner-accepted.

## Root causes
1. The Heart's map reused the Volcano telescope panel: a volcano picture, places in one
   overlapping, clipped row, and a hard-coded "Tell Professor Ember" button (#218).
2. Every companion re-render replayed the press that opened a puzzle panel: choices snapped back
   to the walked-up target, carried stones dropped, valves turned again (#219).
3. Hint pointed back to the quest giver in puzzle-driven Areas (#220).
The basalt bridge works live; the owner could not reach it because of 1 and 2.

## Evidence
- Vitest (region-play, the regionPlay extension, runtime): 167 files, 1,950 passed.
- pytest on PostgreSQL 18 (test_firepeak, test_firepeak_heart_play, apps/game_sessions):
  543 passed.
- Typecheck passes. Prettier, Ruff and oxlint pass on the changed files.
- Browser acceptance `firepeak.spec.ts`, desktop and tablet: 5 passed. Screenshots in
  `docs/qa/firepeak-p0-2026-12-03/`.

## Remaining
- Puzzle panels can be taller than the stage in a small window (scroll to the finish button);
  shared panel sizing, not changed here.
- World-space guidance (#221) needs LAI 04.
- The other acceptance specs and the full suites were not run (merge gates). LAI 05 should note
  that the e2e Django now also publishes Firepeak.
- Owner retest: `docs/firepeak/FIREPEAK_OWNER_QA.md` section 0.
