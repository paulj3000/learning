## LAI-15 duplicate page exits removed (2026-12-12, `fix/LAI-15-nav-dup-exits`, from `8c888709`); Development Complete, NOT merged, NOT owner accepted

Task 3 of LAI-15 (Navigation Engine integration and migration, master card ENG-V1-00), from the
LAI-15 navigation audit of main `8c888709`. Applies D-NAV-16 (no two exits lead to the same page):
every child-mode page already shows the standard exits in the `IslandLayout` top bar
([standard-exits.md](../engineering/game-engine/standard-exits.md)), so the pages' own links that
led to the same targets were removed.

- **"Back to the map" → `/island/:id`** (same page as "Back to Welcome Harbor", named after a page
  that no longer exists, matrix X3, and a plain link that skipped the exit coordinator's save
  flush): removed from `StoryPage` (not found, load error, not for this age), `TravelDeck` (error
  and dock), `QuestJournal`, `AdventureLibraryPage` (error) and `AdventureLibraryView`.
- **"Back to Realms" → `/realms`** (same page as "Leave island"): removed from all four
  `WorldHubPage` states.
- **Story finished card** keeps its closing call to action, renamed to the standard
  "Back to Welcome Harbor" (`harborHref`, `STANDARD_EXIT_COPY`). It ends an activity with nothing
  unsaved; it is not a standing exit.
- Unused `.backLink` rules removed from the four CSS modules that no longer use them.
- **Left out on purpose:** `AdventureLog.tsx` (open PR #260 changes it); `IslandLocationPage`,
  `AdventureRunner`, `AdventureStepCard`, `RealmDetailPage` (in the open navigation stack); the four
  Phaser world views (bug fixes only, CLAUDE.md section 19). Reported to the manager.
- **Tests (targeted, Vitest `--maxWorkers=2`):** new `StoryPage.test.tsx` (3) and
  `WorldHubPage.test.tsx` (3); new cases in `TravelDeck.test.tsx` and `QuestJournal.test.tsx`;
  `AdventureLibraryView.test.tsx` updated. 8 files, 57 passed. `npm run typecheck` exit 0.
- **Deferred to merge readiness:** full lint and format, the full suites, build, browser checks.
