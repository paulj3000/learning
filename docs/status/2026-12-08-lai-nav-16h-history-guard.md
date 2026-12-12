# LAI-NAV-16h: browser Back and Forward with unsaved work

- **Status:** Development Complete on `feature/LAI-NAV-16h-history-guard`, stacked on #313
  (`3885ba18`). Not merged, not owner accepted.
- **Owner decision:** 16h option B (2026-12-08): react-router's own blocking, no new dependency,
  generic (nothing activity-specific).
- **Reviews:** LAI 12 (REV-02 delta via LAI-17), LAI 08 (privacy and auth), LAI 05 (integration).

## What changed

- `react/src/app/App.tsx`: `BrowserRouter` becomes `createBrowserRouter` with one catch-all route
  rendering the unchanged `AppRoutes` (skip link and audio sync included). Providers stay outside
  the router as before. The router is made once per mounted app.
- `portal/exit/IslandExitContext.tsx`: one `useBlocker` (`HistoryBlocker`), mounted only under a
  data router, deciding with `shouldBlockHistoryPop` (#313). A held move opens the existing
  warning with `go = proceed`, `stay = reset`; it is reset if the island unmounts. LAI 08's nit:
  `requestNavigate` also requires `isSafeInAppPath`.
- Docs: `standard-exits.md` rule 7.

## Tests

- `portal/exit/historyGuard.test.tsx` (createMemoryRouter, 16): clean Back and Forward; dirty
  Back with Keep and Escape; Back, Keep, Back, Leave lands one entry back with Forward intact; dirty
  Forward; repeated Back shows one dialog; finish-first failure then success; push and replace
  never held; forced sign-out while dirty lands on sign-in with `state.from` kept; sign-out while a
  Back is held resets it; Back to an account page; child switch with no warning and no draft
  crossing; held Back adds no history; bypass lets Back through; no second-blocker warning;
  `beforeunload` unchanged; link guard unchanged. No `fetch` and no storage writes on every test.
- `unsavedWork.test.tsx` +1 (unsafe code-driven move not followed).
- Gate: portal/exit and app 8 files 93/93; then the broad app regression (app, routes, auth,
  island, portal, parent dashboard, child profile, src/test, components, the 3D view, action panel
  and scene exits) 331 files, 3695 passed; then portal/exit 89/89 after the nit; typecheck clean.

## Deferred

- Browser and tablet runs, e2e and full suites: LAI 05 on the final candidate.

## REV-02 (LAI 12, pass 2): H-B1 and the held-move bugs fixed

- **H-B1 (blocking):** the catch-all route now has an error element (`App.tsx`,
  `appRouteObjects`) that renders the app's own child-safe page (`AppErrorPage`, shared with
  `ErrorBoundary`). Nothing from the error reaches the page (no message, stack, status or route
  error data); the error goes to the console only, as `ErrorBoundary` does. The way out is a plain
  link to `/`, never the browser's Back. `routeError.test.tsx` throws inside a route and checks the
  page, the absent developer screen and message, and the real router's error element; all three
  fail without the fix.
- **(a) stale held move:** the provider tracks the held move its warning answers and clears it
  before acting. If the router lets go of the move first (another navigation, a redirect), the
  warning closes with neither choice run, so Leave can never replay it. `proceed` and `reset` act
  only while the router still holds a move.
- **(b) second Back during "finish first":** a further held Back while the same warning is open
  keeps that one dialog and its running save; its answer applies to the latest held move. A Back
  while another warning is open is released, not queued.
- **(c) tests:** the history-length check (which could not fail under a memory router) is replaced
  by a full walk of the stack with the work cleared, and the repeated-Back test now checks exactly
  one entry back.
- LAI 08's cosmetic note is applied: the blocker ref is updated in an effect, not during render.
- **Recorded, not fixed (non-blocking):** 10 of 11 in-world `navigate()` calls are unguarded (their
  owners' files); 4 of test cases 10 to 19 are only partly covered. Both are on the follow-up card.
