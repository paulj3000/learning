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
