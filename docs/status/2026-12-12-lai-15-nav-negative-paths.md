## LAI-15 navigation negative-path and smoke tests (2026-12-12, `test/LAI-15-nav-negative-paths`, from `8c888709`); Development Complete, NOT merged, NOT owner accepted

Task 2 of LAI-15 (Navigation Engine integration and migration, master card ENG-V1-00). New test
files only, none in a file the open navigation PRs change. No production code changed.

- **`features/portal/destinations/unpublishedDestinations.test.ts`** (6): a Realm, 3D region or
  Place the client does not know gets only "Back to Welcome Harbor" and "Leave island", once each,
  always inside the child's own island. There is no Realm exit and no step back to the missing
  destination, and from an unknown scene the harbor exit is the 3D harbor. A carried return to an
  unknown scene is never trusted for its label.
- **`features/portal/exit/navigationNegativePaths.test.tsx`** (4 + 1 expected failure):
  - repeated or competing exit requests save once and navigate once, to the first choice;
  - a save that fails because the session ended still lets the child out;
  - an exit target belonging to another child falls back to the Realm Explorer;
  - signing out mid-exit reaches sign-in, with the island gone.
- **Defect found, not fixed here** (the file is in open PRs #313/#323/#328, so the fix belongs there;
  reported to the manager and LAI 12): if Django ends the session while an exit is saving, the
  guard sends the parent to sign in, then the exit's pending `leaveNow` navigates anyway
  (`IslandExitContext.tsx`, after `await coordinator.saveAll`). That pulls the app off sign-in to
  `/island/:id/realms`, and the real `RequireParent` then remembers `/realms` instead of the page
  the parent was on. Pinned as `it.fails`; switch it to `it` once fixed. Suggested fix: skip the
  navigation when the provider has unmounted.
- Already covered elsewhere, not duplicated: `safeReturnPath` tampering (`destinations.test.ts`),
  the exit guard for another child or an external URL (`StandardExitControls.test.tsx`), hanging or
  failing saves (`IslandExitContext.test.tsx`), and the not-found 3D page
  (`ThreeLocationWorldView.test.tsx`). The unknown-Realm hub page is covered in PR #358
  (`WorldHubPage.test.tsx`).
- **Tests (targeted):** Vitest `src/features/portal` 14 files, 242 passed, 1 expected failure;
  `npm run typecheck` exit 0.
- **Environment note:** on this host (Node 26.14), `ThreeLocationWorldView.test.tsx` has 7 failures
  on plain main because Node's built-in `localStorage` overrides jsdom's. CI pins Node 22.
