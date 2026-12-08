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
7. **Unsaved work** (LAI-NAV-16g, owner decision 16g option B, 2026-12-08). An activity that
   holds work leaving would lose calls `useRegisterUnsavedWork({ dirty, title, body, keepLabel,
   leaveLabel, save? })`. While `dirty`, the engine shows one warning in the activity's words on
   every standard exit, every ordinary in-app link (including in-world portals, which are links),
   and the browser's own prompt on a reload or tab close. "Keep" (focused first, and Escape) stays;
   "Leave" goes to the place first chosen (so 16b still holds); an optional "finish first" action
   runs and then goes, or keeps the child here if it fails. It replaces the mid-encounter confirm,
   so there is never a second dialog. Privacy (LAI 08): memory only, nothing sent, no browser
   storage, no draft in logs; cleared on a child switch and when the island unmounts. A sign-out or
   session-expiry redirect is never blocked (it is a router redirect, not a click), and
   `bypassUnsavedWorkWarnings()` drops every warning for a hard redirect. Known limit: the browser
   Back button is not intercepted, because the app uses `BrowserRouter` (blocking it needs a data
   router, a separate change). Persistent drafts are a P2 card and not built.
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
