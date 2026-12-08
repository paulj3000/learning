# LAI-NAV-16g: leave warning for unsaved work (shared part)

- **Status:** Development Complete on `feature/LAI-NAV-16g-unsaved-work` (from #310 `9deb6040`). Not
  merged, not owner accepted.
- **Owner decision:** 16g option B (leave warning for the initial release), 2026-12-08. Persistent
  drafts (P2) are not authorized and not built.
- **Owners:** LAI 04 (shared engine part); LAI 02 adopts it in the Writing Room. Privacy review: LAI 08.

## What changed

- `react/src/features/portal/exit/unsavedWork.ts` (new): the in-memory registry, default words,
  the link-click rule (`guardedLinkPath`) and `bypassUnsavedWorkWarnings()`.
- `UnsavedWorkConfirm.tsx` (new): the warning dialog, in the activity's words.
- `IslandExitContext.tsx`: `useRegisterUnsavedWork`; the warning on standard exits, on ordinary
  in-app link clicks (portals included) and on `beforeunload`; cleared on child switch and unmount.
- `index.ts`: exports. `docs/engineering/game-engine/standard-exits.md`: rule 7 and criterion 9.

## Tests

`unsavedWork.test.tsx` (15): no warning when clean; activity words and focus; focus trap; keep; leave to the
chosen place (16b); Escape and keyboard; finish-first success and failure; link and portal; new tab
let through; reload prompt only when dirty; one dialog with the mid-encounter confirm; default
words; forced expiry never blocked; hard-redirect bypass; child switch clears. Every test asserts no
`fetch`, no `Storage.setItem` and no IndexedDB use. Gate: `src/features/portal`, IslandLayout and the engine boundary: 13 files, 278
passed; typecheck clean.

## Deferred and risks

- The browser Back button is not intercepted (`BrowserRouter`; needs a data router).
- Browser, tablet and full suites run at merge readiness (LAI 05).
