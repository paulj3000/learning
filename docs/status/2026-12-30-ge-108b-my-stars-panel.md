# GE-108b / #211: the "My stars" panel (ADR-099 D2)

- **Branch:** `feature/GE-108b-my-stars-panel`, stacked on `feature/GE-108-age-band-presentation`
  (#616). **Owner:** LAI-12. **Status:** Development Complete pending LAI-14 review. Not Owner QA,
  not accepted, not merged, not deployed. Frontend only; no backend, schema, setting or flag change.
- **Why:** LAI-13's viewport checks of #616 found no route rendered the child star row, so D2 could
  not be verified by a person. This is the one place a child can see their stars.

## Behavior

- A "My stars" button sits low on the location page. The child opens it; nothing opens by itself,
  nothing counts down, nothing animates. It closes with the button or Escape.
- It reads the scoring summary fresh each time it opens, and shows the stars for the area being
  played (`scopeKey` is the region id) through `AdventureResults` by age band: Sprout pictures only
  with no digit visible or spoken, Pathfinder "2 of 3" read aloud, Explorer also keepsakes and
  trophies. An area with no stars shows a kind line, with no number.
- It renders nothing, and reads nothing, while scoring is off.
- It never shows XP, a level, coins, Learning Points, totals, a rank, a personal best or another
  area. Nothing is gated by it. Replay earns nothing (server-side, once per source; unchanged).

## Tests run

- `vitest run src/features/scoring src/routes`: 26 files, 271 passed. `tsc -b` clean. Prettier
  clean. 10 new tests in `MyStarsPanel.test.tsx`.
- Mutants, each failing tests: enabled guard removed (1), opens by default (9), shelves for
  Pathfinders (1), area filter removed (1).

## Not run

eslint (config error here), the full vitest suite, backend, and any browser. Viewport checks are in
the PR body for LAI-13.
