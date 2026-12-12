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

## Corrections for LAI 12's review (owner accepted, 2026-12-08)

B2 `stay()` beside `go()`; B3 the bypass is a flag set by sign-out and expiry and re-armed on
sign-in (no wipe); B4 one `isAuthPath` in `destinations/safePath.ts`; B5 and M1 an epoch on every
async continuation; M2 moves within the page pass; N1 `useGuardedNavigate` (adopted in
`WorldActionPanel`); N2 several registrations documented; N3 children keyed by child; N4
`role="status"` while saving, `aria-busy`, inert background; N5 cookie spy. B1 (the history
predicate `shouldBlockHistoryPop`) is defined and tested here; 16h wires it. Tests:
`unsavedWork.test.tsx` 29, `AuthContext.test.tsx` +2. Gate: 15 files, 304 passed, then the
unsaved-work file 29/29; typecheck clean. Expiry is tested through `AuthContext`; re-test with
#285 is now merged: its real expiry path (`reportSessionExpired` to `signOut`) is tested and sets the bypass first.

## REV-02 (LAI 12, pass 2): M3 fixed

- **M3 (blocking):** the exit's dialogs render beside the island, outside any full-screen element,
  and the island is inert behind them, so a full-screen 3D stage showed a frozen game and no
  dialog (#310's mid-encounter confirm included). The shared provider now ends full screen
  (`dialogFullscreen.ts`) before either dialog is painted. `inert` follows "a dialog is open", so
  every close path clears it. The dialog stays inside the child-keyed provider, and the sign-out
  and expiry bypass is unchanged.
- **Tests:** a new "full-screen 3D stage" describe in `unsavedWork.test.tsx` (8 tests): both
  dialogs end full screen and are reachable, focused and not inert; a refusing browser still gets
  the warning; nothing leaves full screen without a dialog; inert is cleared on Keep, Escape, Leave
  and a failed save. Three of them fail with the fix removed.
- **Recorded, not fixed (non-blocking):** NAV-08's own sign-in path list (LAI 08's follow-up after
  merge); warnings stay off if Cognito sign-out throws. Both are on the follow-up card.

## NAV-ENGINE-REV follow-ups (LAI 12, 2026-12-12): open #313 findings corrected

LAI 12 (Navigation Engine Core Lead) pushed this commit to the branch as an ordinary commit, with
no force-push, after LAI 04's session was archived (agent manager LAI 09–16, ENG-V1-00).

- **B4:** `safeRedirect.ts` (NAV-08) now uses the shared `isAuthPath`, so there is one list of
  account pages. Its own `AUTH_PAGES` copy is gone, and the `safePath.ts` comment now says what is
  true.
- **B3 (b):** `signOut` re-reads the session in `finally`. If Cognito's sign-out throws and the
  parent is still signed in, the guards are re-armed.
- **B3 (a):** "finish first" and an exit's save flush do not navigate when a sign-out or expiry
  begins while they run (the guards become bypassed), even before the island unmounts. An exit
  that starts while the guards are already bypassed still works, as before.
- **M1:** when "finish first" starts, focus moves to Keep, because the Save button disables itself.
  Escape during a save is now tested.
- **Tests:** `unsavedWork.test.tsx` +3, `AuthContext.test.tsx` +1. All 4 fail with the source
  changes removed. `npx vitest run src/features/portal/exit src/features/auth
  src/features/portal/destinations`: 20 files, 290 passed. `tsc -p tsconfig.app.json`: clean.
- **Still open (non-blocking):** N1 (in-world `navigate()` calls), N2 and N5 test nits, and the
  integrated NAV-08 expiry test (gap 4).

## 2026-12-12: main 7da07f8f merged; LAI-15's pinned defect test flipped (LAI 12)

- Merged `main` `7da07f8f` as a normal merge (`25cf772f`), no conflicts. It brings LAI-15's #363.
- #363 pinned "the session ending mid-exit leaves the parent on sign-in, remembering their page"
  (`navigationNegativePaths.test.tsx`) as `it.fails`. This branch's epoch and sign-out-bypass
  guard in `IslandExitContext.leaveNow` fixes it, so it is now `it`.
- Tests (by path, local): `src/features/portal/exit/` 6 files, 88 passed. `tsc --noEmit` clean.
