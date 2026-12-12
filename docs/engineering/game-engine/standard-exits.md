# Standard exits (Navigation Engine, LAI-NAV-16)

- **Status:** In development on `fix/LAI-NAV-16-standard-exits`; not merged, not owner accepted
- **Owner:** Project owner
- **Last reviewed:** 2026-12-08
- **Related decisions:** owner decisions D-NAV-16, D-NAV-16a, D-NAV-16b (option A), the door rule and
  icons (2026-12-08); D1 and D1-R (2026-12-06); GE-077 (#130); AP-03, AP-04
- **Related tickets:** LAI-NAV-16 (P0), LAI-NAV-04 (#296, merged)
- **Canonical sources:** `react/src/features/portal/destinations/standardExits.ts`,
  `react/src/features/portal/exit/StandardExitControls.tsx`

## What the child sees

Every child-mode page shows the same row of exits, in the same place (the top bar, and inside the
3D stage in full screen), with the same words and pictures:

| Kind | Words | Picture | Where it goes |
|---|---|---|---|
| Step back | "Back to <place>" | curved arrow | The previous location **within the current adventure** |
| Realm | "Back to <Realm>" | left arrow | The Realm's main destination (its hub), from a separate place inside the Realm |
| Harbor | "Back to Welcome Harbor" | anchor | The 3D harbor from a 3D scene; the Welcome Harbor page from any other page |
| Leave | "Leave island" | boat | The Realms selection page (`/island/:id/realms`) |

Each kind has one purpose. An exit that leads where another one already does, or to the page the
child is on, is not shown.

## Rules

1. **One resolver.** `standardExits({ childId, pathname, carriedReturn, overlay })` decides every
   exit from the current page's path and the destination registry. No realm passes its own target,
   so a new realm or destination gets the exits with no code.
2. **Step back** (Q-16c): a destination's registered return when that is a 3D scene or a Place
   (the Writing Room to the castle, the creek to the cove, the Heart to the volcano); an adventure
   launched from a 3D scene back to that scene, else to its Place page; a Place activity (the
   Writing Room's writing page) back to its 3D room. An overlay (a castle story panel) may register
   its own step back (`useRegisterPreviousExit`), which closes the panel and never navigates. The
   page the child came from (`?returnTo`, D1-R) is never an exit of its own.
3. **Realm** (D-NAV-16a and the owner's hub rule, 2026-12-08): derived from each destination's
   relationship to its Realm, for every Realm present and future. A Realm's main destination is
   the registry row marked `realmHub` (North Pole Village), else the Realm's own walkable hub page
   (`/worlds/:slug`, Creature Care Cove). In the hub itself there is no "Back to <Realm>"; in a
   separate adventure, building, zone or place inside the Realm, "Back to <Realm>" leads to the
   hub. The home Realm's hub is Welcome Harbor, so the harbor exit covers it. A Realm preview page
   (`/realms/:slug`) is a browsing page and never a Realm exit. No Realm is configured by hand.
4. **Harbor** (D-NAV-16b, option A): from a 3D scene, the 3D harbor (`explore/welcome-harbor`),
   with no 2D page between two 3D places (GE-077); from any other page, the Welcome Harbor page
   (`/island/:id`, D1). The child lands at their saved harbor checkpoint, else the dock; every
   harbor checkpoint is on open ground with the bridge broken or mended (tested).
5. **In-world portals** (the door rule): a walkable door or path to the harbor stays in the
   scene, and resolves through the same function as the button (`harborHref`), so they can never
   disagree. A scene adds a link of its own only for an authored target the standard set does not
   cover, such as the "Prefer not to walk in 3D?" Place page (R6).
6. **Leaving keeps progress** (LAI 06). Every exit goes through the island's one exit
   (`IslandExitProvider`): pending saves are flushed with a bounded wait that never traps the child,
   a plain two-button confirm appears only mid-encounter, and nothing is completed, abandoned or
   paused. No exit waits for an activity to be finished.
7. **Unsaved work** (LAI-NAV-16g, owner decision 16g option B; corrected for LAI 12's review,
   2026-12-08). An activity that holds work leaving would lose calls `useRegisterUnsavedWork({
   dirty, title, body, keepLabel, leaveLabel, save?, savingLabel? })`. While `dirty`, the engine
   shows one warning in the activity's words before: every standard exit; every ordinary in-app
   link (anchors, including anchor portals); every move made in code through
   `useGuardedNavigate` (adventure starts and walk-in doors; plain `navigate()` is not guarded, so
   in-world code uses the hook); and the browser's own prompt on a reload or tab close.
   - The warning holds `{ go, stay }`; exactly one runs, once. Keep, Escape, a failed "finish
     first", a child switch and unmount all run `stay`. "Leave" runs `go` to the place first
     chosen (16b kept).
   - Every async continuation (the exit's save flush, "finish first") checks an epoch that moves
     on whenever the warning closes, the child changes or the island unmounts, so a late save
     never navigates: not after Keep, not away from sign-in, not into another child's island.
   - Never guarded: account pages (`isAuthPath` in `destinations/safePath.ts`, shared with the
     link guard and 16h), moves within the page (the skip link), new tabs, other sites.
   - Sign-out and an expired session turn the guards off (`bypassUnsavedWorkWarnings`, called by
     `AuthContext`); signing in turns them on again. Nothing is wiped and it is never permanent.
   - Children are keyed by child, so no activity state (a draft included) crosses profiles. The
     page behind the warning is inert, and "finish first" is announced (`role="status"`).
   - Full screen (LAI 12 M3): the exit's dialogs (this warning and the mid-encounter confirm)
     render beside the island, so the provider ends full screen before either is painted; a
     full-screen 3D stage never shows a frozen game with no dialog. `inert` follows "a dialog is
     open", so every close path (Keep, Leave, Escape, a failed save, unmount) clears it.
     Owner decision P3-2 (option A, 2026-12-08): Keep (and "Keep playing" on the mid-encounter
     confirm) returns the stage to full screen, inside the tap, only when the provider itself left
     full screen for that dialog. Leave, a save, a failed save, navigation, a bypass and a child
     switch never re-enter; Escape tries, and a browser refusal leaves the normal view quietly.
   - Privacy (LAI 08): memory only, nothing sent, no browser storage, no draft in logs.
   - Browser Back and Forward (LAI-NAV-16h, owner decision 16h option B): the app runs on a data
     router (`createBrowserRouter`, one catch-all route rendering `AppRoutes` unchanged), and the
     island's one `useBlocker` holds a Back or Forward only when `shouldBlockHistoryPop` says so (a
     POP, while dirty, not bypassed, not to an account page, not within the page). The same warning
     opens; Keep, Escape and a failed save reset the move; Leave and a successful save proceed.
     Another Back or Forward while that warning is open keeps the one dialog (and a running save),
     and Leave still follows the move first asked about (P3-6); a move the
     router lets go of first closes the warning without replaying it (REV-02). A route error shows
     the app's own error page (`AppErrorPage`), never the router's developer screen.
     Pushes and replaces are never held, so sign-out, expiry and every redirect pass. No history
     entries of our own: no loops, no duplicates; a move held when the island unmounts is reset.
     Under a non-data router (`MemoryRouter` in tests) the blocker is simply not mounted.
   - Moves made in code (`useGuardedNavigate`) are checked with `isSafeInAppPath` like links.
   - Persistent drafts are a P2 card and are not built.
8. **Safe paths** (LAI 08). Every href is built by `portalPath` (encoded) or checked by
   `safeReturnPath`; never the referrer, `history.back()` or router state. A tampered `?returnTo`
   falls back to the registered default.

## Per realm (for the owner's check)

| Destination | Exits shown |
|---|---|
| Welcome Harbor page | Leave island |
| 3D Welcome Harbor | Leave island (the harbor exit would lead to itself) |
| Pirate Builder Bay, Treasure Cove, Storykeeper Castle, Wonderwild Forest, Firepeak Volcano, Clockwork Harbor, Dragon's Sanctuary, Fossil Ridge Camp (3D) | Back to Welcome Harbor (3D), Leave island |
| Crocodile Creek | Back to Treasure Cove, Back to Welcome Harbor, Leave island |
| The Writing Room | Back to Storykeeper Castle, Back to Welcome Harbor, Leave island |
| Heart of Firepeak | Back to Firepeak Volcano, Back to Welcome Harbor, Leave island |
| North Pole Village (the North Pole hub) | Back to Welcome Harbor, Leave island |
| A place inside North Pole (for example an adventure there) | One way back to North Pole Village, Back to Welcome Harbor, Leave island |
| Creature Care Cove hub (`/worlds/creature-care-cove`) | Back to Welcome Harbor, Leave island |
| Creature Care Cove Places | Back to Creature Care Cove (its hub), Back to Welcome Harbor, Leave island |
| An adventure | Back to <Place or launch scene>, Back to Welcome Harbor, Leave island |
| Realms pages | Back to Welcome Harbor |

## Acceptance criteria

1. From every 3D scene except the harbor walk, "Back to Welcome Harbor" lands in the 3D harbor at
   a safe checkpoint, with no 2D page in between.
2. From every app page it lands on `/island/:id`.
3. The label, icon and position are the same in both contexts.
4. Each scene has exactly one harbor control; an in-world harbor path resolves to the same target.
5. Progress is kept on every exit (LAI 06 E1 to E7).
6. Every band, desktop and touch; regression tests for both contexts.
7. Home-realm destinations show no realm exit; a Realm's hub shows none; a place inside a Realm
   leads back to its hub; no page shows two exits to one target.
8. A future Realm gets all of this from its registry rows alone (tested with a synthetic Realm).
9. Unsaved work (16g): the warning shows only when dirty, on standard exits, links, portals and
   reload; leave reaches the chosen place; no network call and no storage write (tested with spies);
   forced expiry is never blocked; a child switch clears it.
