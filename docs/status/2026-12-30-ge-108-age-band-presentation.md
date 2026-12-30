# GE-108 / #211: age-band scoring presentation and one parent dashboard (ADR-099 D2, D5)

- **Branch:** `feature/GE-108-age-band-presentation`. **Owner:** LAI-12. **Status:** Development
  Complete pending LAI-14 review. Not Owner QA, not accepted, not merged, not deployed.
- **Scope:** frontend only. No backend, schema, setting or flag change. The engine stays off by
  default (`LAI_SCORING_ENABLED`), and this changes nothing while it is off.

## What changed

- `presentation.ts`: `starsText` and `childAwardLine` by age band. Sprouts: pictures only, no
  digit visible or spoken. Pathfinders: "2 of 3", read aloud. Explorers: stars and achievements.
  An unknown or missing band is a Sprout.
- Child surfaces (`AdventureResults`, `ProgressionSummary`, `ScoreNotification`) show stars (and
  Explorers' existing keepsakes and trophies) only. They never show XP, a level, a coin count,
  Learning Points, a total, a rank, a personal best or a "next level".
- `ParentProgressionPanel`: one panel. Learning Points, stars, mastery by subject, adventures,
  and (when the nickname is given) the existing learning insights panel. Learning Points are
  described as "a record of practice, not a measure of how well a skill is mastered". XP, level
  and coins are not shown (not activated).
- `noGating.test.ts`: only the two display surfaces import the scoring feature, and they read
  no totals, level or currency, so nothing can be gated by score.
- Reduced motion (existing `prefersReducedMotion` on toasts) and screen-reader text (every star
  row has a spoken label; Sprouts' has no digits) are covered by tests.

## Replay and farming (existing server behavior, not changed here)

Awards are keyed per source (`v1|kind|ref|currency|group`) once per child on the server
(`ledger_award_once`), and the client sends no amounts. Replaying an adventure earns nothing a
second time, and the replay stays playable. Covered by the existing `apps/scoring` ledger and
reconcile tests, not by this change.

## Tests run

- `vitest run src/features/scoring src/routes`: 24 files, 259 passed at the time; scoring folder
  alone 62 passed after the last change. `tsc -b` clean. `prettier` clean on the
  changed files. `eslint` could not run here (no flat config found, ESLint 9 error), so it was not run.
- Mutants, each failing tests: `childAwardLine` not restricted to stars (2 failed), Sprout shown
  "N of M" (3 failed), Pathfinders shown the keepsake shelf (1 failed).

## Not run

No browser, Playwright, tablet or phone checks (this session has no browser), full vitest suite,
or backend suite. Exact viewport checks for LAI-13 and the manager are in the PR description and
go on the Owner QA checklist.
