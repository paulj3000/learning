## LAI-2205 follow-up: the sanctuary walk link (2026-11-29, `fix/LAI-2205-sanctuary-link-unlock`, from `0f54ae49`); Development Complete, merged to `main` in #155 (`1ca683f5`, 2026-11-29), NOT owner accepted

- Owner request of 2026-11-29 (relayed by the owner's PR review session; Trello #266): hide the
  "Try exploring the sanctuary (new!)" link until Dragon's Sanctuary is unlocked, using the same
  unlock check as the card page and the manifest's `entryRequirements`, and drop "(new!)".
- Finding: `main` already hides it. `IslandLocationPage` returns the "not discovered yet" screen
  for any location whose `unlockRequirement` is unmet (`isLocationUnlocked`), before any walk
  link renders, and that is the same `ISLAND_LOCATIONS` requirement the 3D manifest's
  `entryRequirements` reads. The follow-up flagged in #125 was mistaken.
- Changed: the link text is now "Try exploring the sanctuary" (`react/src/routes/IslandLocationPage.tsx`).
- Tests: two new `IslandLocationPage.test.tsx` cases pin the behaviour: no link and the calm
  locked line before `DRAGON_OF_EMBER_MOUNTAIN_COMPLETE`; the link to
  `/island/:childId/explore/dragons-sanctuary`, without "(new!)", after it. 30 passed; typecheck
  and oxlint clean; docs-check passed. Deferred to merge readiness: Playwright and browser.
