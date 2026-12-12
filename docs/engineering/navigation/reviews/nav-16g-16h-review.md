# Navigation Engine review: LAI-NAV-16g shared unsaved-work guard and 16h central blocker

- **Reviewer:** LAI 12 (Navigation Engine architecture and contract review, owner decision 16h,
  2026-12-08). Coordination and reporting: LAI-17. Privacy review: LAI 08. Integration: LAI 05.
- **Cards:** NAV-ENGINE-REV-01 (pass 1), NAV-ENGINE-REV-02 (pass 2 of #313 and the 16h review of
  #323, both below), NAV-ENGINE-REV-06 (pass 3 re-check of both, at the end), LAI-NAV-16g and
  LAI-NAV-16h (work under review).
- **Method:** read-only. Only `git show`, `git diff` and `git log`/`git grep` against the shared
  commits; the reviewed branches were not checked out or edited. No tests were run against them.
- **Status:** review findings only. Not a merge approval and not owner acceptance.

---

## Pass 1 (#313 @ d21cc0bf)

**Under review:** #313, `feature/LAI-NAV-16g-unsaved-work` @ `d21cc0bf`, stacked on #310
(`fix/LAI-NAV-16-standard-exits` @ `9deb6040`). Diff `9deb6040..d21cc0bf`, two commits
(`d93257cf` shared leave warning, `d21cc0bf` focus trap), 7 files, +662/-3.

File references below are paths at `d21cc0bf` unless marked otherwise. Abbreviations:
`ctx` = `react/src/features/portal/exit/IslandExitContext.tsx`, `uw` =
`react/src/features/portal/exit/unsavedWork.ts`, `dlg` =
`react/src/features/portal/exit/UnsavedWorkConfirm.tsx`, `test` =
`react/src/features/portal/exit/unsavedWork.test.tsx`.

### Summary

The design is right for 16h: activities declare only `dirty` plus words, and the engine owns when
to warn and where the child goes. The registry is a synchronous, in-memory pull (`dirty()`), which
is exactly what a `useBlocker` predicate needs. Privacy (no storage, no transmission) and the #310
exits hold. **The interface needs five changes before 16h builds on it** (B1 to B5 below). The main
ones: the warning has no "stay" callback, so it cannot reset a blocked POP; `bypassUnsavedWorkWarnings`
destroys registrations instead of acting as a scoped flag; and there is no shared auth-route rule.
Two defects in #313 itself should be fixed before it merges (M1, M2).

### 1. Fit for 16h (priority question): **CONCERN, fits with required interface changes**

The 16h target: one central `useBlocker` that blocks only `historyAction === 'POP'` while dirty,
always allows auth routes, and never blocks sign-out, forced expiry (`reportSessionExpired`,
LAI-NAV-08) or security redirects. React Router is `^7.18.2` (`react/package.json:42`), so
`useBlocker` is available once `App.tsx:1,13` moves to `createBrowserRouter`. A router supports
only one active blocker at a time.

| Aspect | Verdict | Evidence | What 16h needs |
| --- | --- | --- | --- |
| Reading the dirty state | **Pass** | `uw:44-48,74-80`: `dirty()` is synchronous, side-effect free and reads the latest values (`ctx:296-306`, `latest` ref). | A `useBlocker` predicate can call `unsaved.dirty()` directly. Keep it synchronous; never `await` in the predicate. |
| Where the blocker lives | **Concern** | The registry is private to `IslandExitProvider` (`ctx:97`); the only global view is the module-private `liveRegistries` (`uw:50`). The provider is mounted once per island page by `IslandLayout` (`react/src/features/island/IslandLayout.tsx:46`). | **B1.** Put the single `useBlocker` inside `IslandExitProvider` (it already owns the registry and the dialog, and there is one provider per page, so there is one blocker). Do not put a second blocker at the router root. Export the decision as a pure function (see B1) so it is unit-testable without a router. |
| Dialog outcome wiring | **Fail (for 16h)** | Warning state is `{ work, go() }` (`ctx:98`). Keep, Escape and save failure all just `setWarning(null)` (`ctx:216,234`); unmount and child switch also just clear it (`ctx:103`). | **B2.** Change to `{ work, go(): void, stay(): void }`. `stay` must run on Keep, Escape, save failure, unmount and child switch (for a blocked POP it is `blocker.reset()`; for links and exits it is a no-op). `go` for a POP is `blocker.proceed()`. Without this a blocked POP stays in the `blocked` state after "Keep". |
| Labels and `save?` | **Pass** | `uw:14-28`; defaults `uw:36-41`. The same prompt works for POP. | None. The POP warning reuses `UnsavedWorkConfirm` unchanged. |
| `bypassUnsavedWorkWarnings` scope and reset | **Fail (for 16h)** | `uw:58-60` calls `registry.clear()`, which deletes every registration. Activities never re-register, because `useRegisterUnsavedWork` re-registers only when `registerUnsavedWork` changes, and it is stable (`ctx:198,306`). There is no reset. It is a module-level side effect with no caller today (only `uw:58` and `index.ts:20`). | **B3.** Make bypass a **flag**, not a deletion: for example `beginForcedExit(): () => void` (or `bypass` plus `rearm`, mirroring `rearmSessionExpiry`, LAI-NAV-08 `react/src/api/sessionExpiry.ts:51` @ `18808473`). Every guard (the click guard `ctx:156`, `beforeunload` `ctx:173`, the blocker predicate and the exit path `ctx:139`) checks it first. Registrations stay intact, so an aborted hard redirect does not silently leave dirty work unprotected. Engage it automatically from `onSessionExpired` and `signOut` once NAV-08 merges, so callers cannot forget. |
| Auth routes always allowed | **Fail (missing)** | No shared auth-route rule exists. Auth paths are only literal routes: `/sign-up`, `/sign-in`, `/confirm`, `/forgot-password` (`react/src/app/AppRoutes.tsx:122,130,137,138`). The click guard does not exempt them either (`ctx:162`). | **B4.** Add one exported `isAuthPath(pathname)` next to the route table (or in `features/auth`, shared with the NAV-08 post-sign-in redirect), and use it in the blocker predicate **and** the click guard. A POP back to `/sign-in` while dirty must pass. |
| Sign-out, expiry and security redirects | **Pass today, concern for 16h** | These are router redirects: `RequireParent.tsx:24` `<Navigate to="/sign-in" replace>`; sign-out is a button, not a link (`react/src/components/UserMenu.tsx:96-102`), so the click guard never sees it. They are PUSH/REPLACE, so a POP-only predicate never blocks them. | The predicate must test `historyAction === 'POP'` first, so REPLACE redirects can never be blocked even if the island is still mounted. See also B5 for the async race. |
| Async continuations after the island is gone | **Fail** | Save then go: `ctx:222-234` calls `go()` after `await work.save.run()` with no mounted or generation check. `leaveNow` navigates after `await coordinator.saveAll` (`ctx:108-130`; that part is pre-existing from #310). `useNavigate` still navigates after unmount. | **B5.** Add a generation token (bumped on unmount, child switch and bypass) and drop `go()`/`proceed()` when it is stale. Otherwise an expiry during a pending save leaves `/sign-in` for the child's chosen page, or calls `history.go` for a POP. It also overwrites the NAV-08 remembered page. |
| Multiple registrations | **Concern** | `dirty()` returns only the most recently registered dirty entry (`uw:74-80`); the prompt offers that entry's `save` only. | Non-blocking for 16h (only the Writing Room adopts it). Document "one dirty owner per page", or aggregate: warn if any is dirty, offer `save` only when exactly one is dirty. The blocker predicate should use "any dirty", which `dirty() !== null` already gives. |

**Recommended predicate shape for 16h (B1):**

```ts
// Pure and synchronous; unit-tested without a router.
export function shouldBlockHistoryPop(args: {
  historyAction: 'POP' | 'PUSH' | 'REPLACE';
  currentPath: string;
  nextPath: string;
  dirty: boolean;
  bypassed: boolean;
}): boolean {
  if (args.bypassed || !args.dirty) return false;
  if (args.historyAction !== 'POP') return false;      // LAI 08: POP only
  if (isAuthPath(args.nextPath)) return false;          // LAI 08: auth always allowed
  return stripHash(args.nextPath) !== stripHash(args.currentPath); // no prompt for hash moves
}
```

### 2. #310 standard exits preserved: **PASS**

- The diff does not touch `standardExits.ts`, `harborTarget.ts`, `destinations.ts` or
  `StandardExitControls.tsx` (`git diff --stat 9deb6040..d21cc0bf` lists none of them).
- `realmHub` (`react/src/features/portal/destinations/destinations.ts:84,117,231`), `realmHubHref`
  (`.../standardExits.ts:259`) and the shared `harborHref` (`.../harborTarget.ts:16`, re-exported at
  `.../standardExits.ts:35`) are unchanged. GE-077 3D-to-3D is documented at
  `.../harborTarget.ts:3` and `.../standardExits.ts:54`.
- The warning keeps the chosen destination: `requestLeave` sets `destinationRef` before it checks
  for dirty work (`ctx:136-141`), and "Leave" calls the same `leaveNow`. Test `test:123` asserts
  that "Leave" from a scene reaches the 3D harbor (16b).

### 3. No autosave, storage or transmission of drafts: **PASS** (one note)

- The registry holds read closures only (`uw:62-86`); the policy is stated at `uw:7-10`. No
  `fetch`, storage, IndexedDB, cookie or logging call appears in the diff.
- Every test asserts no `fetch`, no `Storage.prototype.setItem` (local and session) and no
  `indexedDB.open` (`test:85-99`).
- Note: the optional `save.run` closure belongs to the activity and can capture the draft. It is
  held in memory only and dropped on unmount (`uw:92`). This is acceptable, but it should stay the
  activity's own save path, never an engine autosave. The spies do not cover `document.cookie` or
  the Cache API; adding them is cheap.

### 4. Sign-out, expiry and security redirects never blocked: **PASS today, CONCERN going forward**

- Today no hard redirect exists in `react/src`: `git grep` at `d21cc0bf` finds no
  `location.assign`, `location.replace`, `location.reload` or `location.href =`. So
  `bypassUnsavedWorkWarnings` has no caller, and none is missing.
- In-app sign-out (`UserMenu.tsx:101`) and the parent guard (`RequireParent.tsx:24`) are router
  redirects. They unmount the island, which clears the registry (`ctx:99-105`, `uw:89-95`).
  Test `test:230` covers this with a stand-in `<Navigate>`.
- Concerns:
  - LAI-NAV-08 (`reportSessionExpired`) is **not** in #313's base (`18808473` is not an ancestor
    of `d21cc0bf`). The test simulates expiry with a hand-made `Navigate` (`test:230-259`), not
    the real `AuthContext` `onSessionExpired` to `signOut` to `RequireParent` path. Re-test after
    NAV-08 merges.
  - Async `go()` after expiry (B5).
  - The bypass is destructive and never reset (B3).

### 5. No history loops or trapping: **CONCERN**

- Pass: nothing dirty means no prompt (`ctx:158-159,174`; `test:103,194`). New tab, modified
  click, download and external links pass (`uw:102-115`; `test:187`). The same page passes
  (`uw:115`). Refresh and tab close use only the browser's own prompt (`ctx:171-180`). "Leave" is
  always available, so the child is never trapped. The guard never calls `history.back()` or
  pushes entries.
- **M2 (defect):** hash-only links prompt. `guardedLinkPath` compares `pathname+search+hash`
  (`uw:114-115`), so the global skip link `href="#main-content"` (`react/src/app/App.tsx:14`) opens
  "Leave your story?" for a keyboard user while they write. "Leave" then `navigate`s to the same
  page. Fix: return null when only the hash differs.
- Concern: programmatic navigations bypass the guard. In-world actions call `navigate()` directly
  (for example `react/src/features/island-map/three/runtime/WorldActionPanel.tsx:168`,
  `.../CastleWritingRoomWorldView.tsx:308`, `.../regionPlay/RegionPlayCompanion.tsx:674`).
  `standard-exits.md:60` says "in-world portals, which are links", which holds only for anchor
  portals. Under LAI 08's POP-only rule, 16h will not cover these PUSHes either. Recommend an
  engine-owned `useGuardedNavigate()` / `requestNavigate(path)` that routes through the same
  warning. Do not widen the blocker to PUSH, because that would catch auth REPLACE redirects.
- Concern: a child switch through a route-param change keeps the same `IslandExitProvider` and
  activity mounted (`/island/:childId/...` routes reuse elements), but `trackRegistry`'s cleanup
  clears the registrations (`ctx:99-105`) and the activity never re-registers (`ctx:306`). If an
  activity survives a child switch, its dirty work is silently unguarded. `test:270` rerenders a
  different tree, so it does not cover this. Fix: key the provider (or `IslandLayout` children) by
  `childId`, or re-register on `childId`.

### 6. One central, reusable guard: **PASS** (fit note)

- One provider (`IslandLayout.tsx:46`), one document-level click guard (`ctx:153-168`), one
  `beforeunload` (`ctx:171-180`) and one dialog. No activity-specific router code. Activities call
  only `useRegisterUnsavedWork` (`ctx:296`). The warning replaces the mid-encounter confirm rather
  than adding a second dialog (`ctx:139-146`; `test:205`).
- Fit with `@lai/game-engine/navigation` (`game/src/navigation/`) and NAV-ENGINE-02: the registry
  (`uw:62-86`) and the proposed `shouldBlockHistoryPop` are DOM-free and React-free, so they can
  move into the engine package when NAV-ENGINE-02 lands its exit and destination resolvers.
  `guardedLinkPath` (DOM) and the React hook/dialog stay in `portal/exit`. The resolvers should
  return a path; the "may I leave?" gate stays one function the UI calls before acting on any
  resolved exit, so resolvers never reimplement it. Not required for 16h.
- Minor: `liveRegistries` is a module singleton (`uw:50`). It leaks across tests if a provider is
  not unmounted. B3's flag design should live next to it with a test-reset helper.

### 7. Accessibility and child-facing copy: **CONCERN**

- Pass: `role="dialog"`, `aria-modal`, `aria-labelledby`/`aria-describedby` (`dlg:57-61`), so the
  title and body are read aloud on open. Focus starts on Keep (`dlg:26`); Escape keeps
  (`dlg:33-37`); Tab is trapped (`dlg:39-52`); focus is restored (`dlg:28`). The buttons are large
  `size="lg" block` (`dlg:73,90`), so they are touch operable. The diff contains no em dashes
  (`grep -c` gives 0). The default copy (`uw:36-41`) is plain and does not shame or pressure.
- **M1 (defect):** Keep during an in-flight save navigates the child away anyway. While `busy`,
  only Save and Leave are disabled (`dlg:81,90`). Keep and Escape still call `onKeep`, which closes
  the dialog, then the pending save resolves and calls `go()` (`ctx:225-231`). This is the opposite
  of what the child chose. Fix: disable Keep and ignore Escape while busy, or have `stay()` cancel
  the pending `go` (B5's generation token does this).
- Concern: while busy there is no spoken status (no `aria-live`/`aria-busy`). The Save button
  disables itself while focused (`dlg:81-84`), so focus can fall to `body` and leave the trap. Add
  `aria-busy` and keep focus on a live element.
- Concern: the background is not made `inert`. `aria-modal` alone is not honoured by every screen
  reader (for example iOS VoiceOver), so swipe navigation can reach the page behind.

### 8. Test coverage gaps: **CONCERN**

The 15 tests (`test:103-288`) cover the happy paths well. Missing in #313:

1. A hash-only link and the skip link do not prompt (M2).
2. Keep or Escape during an in-flight save stays on the page (M1).
3. A save that resolves after unmount (expiry during save) does not navigate (B5).
4. A real NAV-08 expiry path (`reportSessionExpired` to `signOut` to `RequireParent`) while dirty
   and while the prompt is open, once NAV-08 is in the base.
5. Bypass then continued use: after an aborted hard redirect, or after re-arm, the work is guarded
   again (B3).
6. A child switch by route-param change with the activity still mounted (section 5).
7. Two registrations: which words and `save` are used, and that "any dirty" warns.
8. An auth-route link click while dirty passes (B4).
9. Programmatic `navigate()` from an in-world action: document today's gap with a test, or cover
   it with `useGuardedNavigate`.

Needed by 16h. These need `createMemoryRouter` + `RouterProvider`, because `useBlocker` does not
work under `MemoryRouter`. The `renderIsland` helper (`test:63-75`) must be ported, and the
existing 15 tests should run unchanged on the data router.

10. POP (Back) while dirty: prompt shows; the URL and history length are unchanged; Keep (`reset`)
    stays; Leave (`proceed`) lands on the previous entry; Save then proceed.
11. Forward (POP with delta +1) while dirty behaves the same.
12. POP while clean: no prompt, navigates.
13. POP to an auth route (`/sign-in`) while dirty: no prompt.
14. PUSH and REPLACE while dirty are never blocked by the blocker (sign-out `<Navigate replace>`).
15. Expiry while a POP is blocked and the prompt is open: lands on `/sign-in`, the dialog is gone,
    and no late `proceed`/`history.go` fires.
16. Repeated Back presses while the prompt is open: one dialog, no history drift, no loop.
17. Bypass flag set: POP while dirty passes.
18. Only one blocker is registered (no "only one blocker" warning), including during overlay
    transitions.
19. `beforeunload` behaviour is unchanged on the data router.

### Blocking versus non-blocking

**Blocking before 16h builds on the interface** (land in #313 or as the first 16h commit):

- **B1** Single `useBlocker` inside `IslandExitProvider`, deciding through a pure, exported
  `shouldBlockHistoryPop` (POP only, dirty only, not bypassed, not an auth path, not hash-only).
- **B2** Warning state `{ work, go, stay }`; `stay` runs on Keep, Escape, save failure, unmount and
  child switch.
- **B3** `bypassUnsavedWorkWarnings` becomes a scoped, resettable flag checked by every guard, not
  a registry wipe; engage it from expiry and sign-out.
- **B4** One shared `isAuthPath`, used by the blocker and the click guard.
- **B5** A generation or mounted guard on every async `go()`/`proceed()` (save path `ctx:222-234`,
  and `leaveNow` `ctx:108-130`).

**Fix before #313 merges** (small, self-contained):

- **M1** Keep and Escape during an in-flight save must not end in navigation.
- **M2** Hash-only links (the skip link) must not prompt.

**Non-blocking** (track for follow-up):

- N1 `useGuardedNavigate` for programmatic in-world navigation, and correct the
  `standard-exits.md:60` wording.
- N2 Define multiple-registration semantics.
- N3 Child switch by param change (key by `childId`).
- N4 `aria-busy`/live status while saving, focus kept on a live element, and an `inert` background.
- N5 Cookie and Cache API spies in the privacy assertions.
- N6 Move the registry and predicate into `@lai/game-engine/navigation` with NAV-ENGINE-02.
- N7 After 16h, update `standard-exits.md:67-69` ("Back is not intercepted") and the status file's
  deferred list.

### Guidance for 16h

1. Swap `BrowserRouter` for `createBrowserRouter` at `App.tsx` with a single splat route that
   renders `AppRoutes`. Keep `AuthProvider` outside the router as today. Do not add any Writing
   Room-specific routes or code.
2. Call `useBlocker(shouldBlock)` once, inside `IslandExitProvider`. `shouldBlock` reads
   `unsaved.dirty()` and the bypass flag synchronously and delegates to `shouldBlockHistoryPop`.
   No other component calls `useBlocker`.
3. When `blocker.state === 'blocked'`, open the existing `UnsavedWorkConfirm` with
   `go = blocker.proceed` and `stay = blocker.reset`. Never call `history.back()`/`go()` yourself.
4. The predicate order is: bypassed, then clean, then not POP, then auth path, then hash-only. Each
   check returns "allow". PUSH and REPLACE are never blocked, so sign-out, expiry and security
   redirects pass by construction.
5. Wire the bypass flag to NAV-08's `onSessionExpired` and to `signOut` before the redirect, and
   re-arm it on sign-in.
6. Guard every async continuation with the generation token, so nothing proceeds or navigates
   after unmount, a child switch or a bypass.
7. Port the tests to `createMemoryRouter`, keep all 15 existing cases, and add cases 10 to 19
   above. Keep the no-`fetch`/no-storage `afterEach` assertions.
8. Leave PUSH guarding to the click guard (and a later `useGuardedNavigate`). Do not widen the
   blocker beyond POP; that is LAI 08's requirement.

---

## Pass 2: #313 @ 3885ba18

**Under review:** #313, `feature/LAI-NAV-16g-unsaved-work` @ `3885ba18`, base #310
(`fix/LAI-NAV-16-standard-exits` @ `b564c075`). Reviewed two ways:

- the fixes, `d21cc0bf..3885ba18`: `097720ce` (child-switch re-registration, finish-first
  contract, cookie spy), `f418b842` (corrections for B2 to B5, M1, M2, N1 to N5), and the merge
  `3885ba18` (#310 with main `942dcf2f`, which brings #285 LAI-NAV-08 and #286);
- the whole change against #310, `b564c075..3885ba18`: 11 files, +1238/-7.

**Method:** read-only, as in pass 1 (`git show`, `git diff`, `git log`, `git grep`). No tests were
run: the branches may not be checked out, and `react/node_modules` is empty in this worktree. The
author's 535/535 and LAI 08's 323 are their own results, not re-run here.

Abbreviations, all at `3885ba18`: `ctx` = `react/src/features/portal/exit/IslandExitContext.tsx`,
`uw` = `.../portal/exit/unsavedWork.ts`, `dlg` = `.../portal/exit/UnsavedWorkConfirm.tsx`,
`test` = `.../portal/exit/unsavedWork.test.tsx`, `sp` = `.../portal/destinations/safePath.ts`,
`auth` = `react/src/features/auth/AuthContext.tsx`, `authT` = `.../auth/AuthContext.test.tsx`.

### Summary

Every pass-1 blocker (B1 to B5) and both merge fixes (M1, M2) are fixed and tested. B3 and B4 each
leave a small non-blocking gap. The fixes add one new defect, which I should have caught in pass 1:
the `inert` wrapper (my N4) freezes the 3D stage when a dialog opens in full screen, because the
dialog renders outside the full-screen element (**M3**). That is a small fix, but it changes
#310's existing mid-encounter confirm, so it should land before #313 merges.

### Pass-1 findings: verification

| Item | Verdict | Evidence at `3885ba18` | Notes |
| --- | --- | --- | --- |
| **B1** one blocker, pure predicate | **Fixed** | `shouldBlockHistoryPop` is pure and exported (`uw:132-156`). In order: bypassed, clean, not POP, auth page, same `pathname`+`search`. `git grep useBlocker 3885ba18 -- react/src` finds nothing, so #313 leaves no second guard. Unit test `test:562-580`. | The blocker itself is in #323 (see 16h). |
| **B2** `stay()` beside `go()` | **Fixed** | Warning state is `{ work, go, stay }` (`ctx:106-108`), wrapped so exactly one runs, once (`ctx:135-147`). Keep and Escape call `closeWarning('stay')` (`ctx:303`; Escape via `dlg:35-38`). A failed save stays (`ctx:319-321`). Unmount and child switch call `stay()` (`ctx:123-134`). | `openWarning` replacing an open warning drops the old one without `stay` (`ctx:143-144`). Harmless for links; it matters for a held Back (16h H-N2). |
| **B3** resettable bypass flag | **Fixed** (2 nits) | Module flag, nothing wiped (`uw:60-80`). `dirty()` returns null while bypassed (`uw:95`), so every guard honours it: exits `ctx:188`, `requestNavigate` `ctx:209`, click guard `ctx:224`, `beforeunload` `ctx:240` and the 16h predicate. Set **before** `signOut` on expiry (`auth:142-145`), first thing in `signOut` (`auth:156-157`), and on any unauthenticated read (`auth:113-114`). Re-armed on the next authenticated read, that is the next sign-in (`auth:102-103`). Tests: `authT` (+59 lines, three cases, including `reportSessionExpired` asserting the flag inside the `signOut` mock) and `test:453`. | (a) The bypass does not bump the epoch (pass 1 asked for that). A "finish first" that resolves between the bypass and the unmount can still `navigate` (a PUSH, so allowed). Low impact: the activity's own save meets the same expired session. (b) If `cognitoAuth().signOut()` throws, `refresh()` never runs (`auth:158-159`) and the re-arm returned by `uw:68-72` is unused. The guards stay off on a still-signed-in page until the next authenticated read. Fix: `try { ... } finally { await refresh(); }`. |
| **B4** shared `isAuthPath` | **Fixed for the guards; not shared with NAV-08** | `AUTH_PATHS`/`isAuthPath` (`sp:69-86`): pathname only, case-insensitive, trailing slashes ignored. Used by the click guard (`uw:126`), the predicate (`uw:151`) and `requestNavigate` (`ctx:210`). Tests `test:345`, `test:582-600`. | NAV-08's `features/auth/safeRedirect.ts:24-29` (on main) still keeps its own `AUTH_PAGES`/`isAuthPage` with the same four paths. The comment at `sp:70` ("shared with LAI 08's #285") is not true yet. Non-blocking: make `safeRedirect` call `isAuthPath`, so there is one list. |
| **B5** nothing navigates late | **Fixed** | `epoch` (`ctx:111-116`) is bumped on open (`ctx:143`), close (`ctx:119`), mount, child change and unmount (`ctx:124,127`). `leaveNow` checks it after `saveAll` (`ctx:154-162`), and "finish first" checks it after `run()` (`ctx:311-321`). Tests `test:381` (expiry during an exit's save flush) and `test:415` (sign-out and child change during "finish first"). | See B3 (a) for the bypass window. |
| **M1** Keep during a save; spoken status; inert | **Fixed** (1 part open) | Keep or Escape during a save moves the epoch on, so the save's result is ignored (`ctx:309-321`; test `test:358`). `role="status"` is always present and reads `savingLabel` (`dlg:75-78`); `aria-busy` is set (`dlg:64`). Background `inert` (`ctx:286-290`; test `test:372`). | Still open: the focused Save button disables itself (`dlg:84-92`), so focus falls to `body`. Move focus to Keep when the save starts. Escape during a save is not tested (only Keep). **The inert wrapper causes M3 (below).** |
| **M2** hash-only links | **Fixed** | `guardedLinkPath` lets a link through when `pathname` and `search` match (`uw:127-128`). Test `test:333` (skip link). | |

**Pass-1 concerns and non-blocking items:**

| Item | Verdict | Evidence |
| --- | --- | --- |
| N1 guarded navigation from code | **Partly done** | `useGuardedNavigate` (`ctx:398-411`) and `requestNavigate` (`ctx:202-217`) exist, but only `WorldActionPanel.tsx:151` uses them. Ten in-world `navigate()` calls remain unguarded at `f9658e7b`: `BoltsWorkshopWorldView.tsx:300`, `CastleWritingRoomWorldView.tsx:308`, `DragonsSanctuaryWorldView.tsx:306`, `FossilRidgeCampWorldView.tsx:300`, `IslandWorldView.tsx:287`, `PirateBuilderBayWorldView.tsx:294`, `StorykeeperCastleWorldView.tsx:299`, `WonderwildForestWorldView.tsx:291`, `AdaptiveAdventureEntranceOverlay.tsx:123` and `RegionPlayCompanion.tsx:674` (adventure starts). The new `standard-exits.md` rule 7 says in-world code uses the hook. Non-blocking while no activity adopts the registry (none does at `f9658e7b`). The Writing Room adoption must migrate the call sites in its own views. Also, `StartAdventureButton` starts the session before the guard (`WorldActionPanel.tsx:167-174`). On Keep, the session has already started and the button stays on "Starting..." (`setStarting(false)` runs only on error). |
| N2 several registrations | **Done** | Documented (`uw:52-55`). `test:465` covers one dirty entry only; "the latest dirty entry supplies the words" with two dirty entries is untested (nit). |
| N3 child switch by route parameter | **Done** | The children are keyed by `childId` (`ctx:287`), and the activity re-registers on `childId` (`ctx:390-395`). Tests `test:315`, `test:523`. |
| N4 a11y while saving | **Mostly done** | As in M1. Focus on disable is open. |
| N5 privacy spies | **Mostly done** | A cookie setter spy was added (`test:110-119`). No Cache API spy, although `uw:10` claims "no Cache API" (nit). |
| N6 move to `@lai/game-engine` | Not done | As expected; tracked with NAV-ENGINE-02. |
| N7 docs after 16h | Done in #323 | `standard-exits.md` rule 7 at `f9658e7b`. |

### New finding in the corrected #313

**M3 (fix before #313 merges): a dialog in full screen freezes the 3D stage.**

- **The cause.** `ctx:286-290` makes the whole island `inert` while either dialog is open. Both
  dialogs render as siblings of that wrapper (`ctx:293-327`). `WorldStage` puts
  `stageRef.parentElement` into full screen (`react/src/features/island-map/three/WorldStage.tsx:48,90-98`),
  and that element is inside the wrapper. In full screen the browser paints only the full-screen
  element's subtree. The dialog is therefore invisible, and the stage the child can see is now
  inert.
- **How a child gets there.** Through the full-screen exits slot (`WorldStage.tsx:104-110`) while
  an encounter is open (`coordinator.needsConfirm()`, `ctx:193-195`, #310's `LeaveIslandConfirm`).
  Later also with unsaved work, and under 16h with a held Back in full screen (mouse back button or
  Alt+Left).
- **What the child sees.** A frozen game and no question. Only leaving full screen shows the
  dialog: Esc on a desktop, and something different on each tablet.
- **What changed.** The invisible confirm in full screen already existed in #310. `inert` turns
  "nothing happens" into "the game is frozen".
- **Fix.** Leave full screen when a dialog opens. `WorldStage` already calls
  `document.exitFullscreen()` on unmount (`WorldStage.tsx:55-58`). Alternatively, portal the
  dialogs into `document.fullscreenElement ?? document.body`. Add a test either way.

### Other areas of #313's changed area

- **#310 exits, GE-077 and `harborHref`: Pass.** `b564c075..3885ba18` does not touch
  `standardExits.ts`, `harborTarget.ts`, `destinations.ts`, `StandardExitControls.tsx` or
  `LeaveIslandConfirm.tsx`. `leaveNow`'s own-page check comes from #310 (`b564c075` `ctx:103-106`,
  now `ctx:168-176`) and is unchanged apart from the B5 epoch check. "Leave" still reaches the place
  first chosen, including the 3D harbor (16b; `test:148`).
- **Expiry and sign-out with NAV-08 on main: Pass, with B3 nits.** `3885ba18` contains `c4b574a4`
  (#285). The bypass is set before `signOut` on expiry and is re-armed on the next sign-in (B3
  row). The NAV-08 remembered page (`RequireParent` `state.from`) is not overwritten, because
  nothing navigates after unmount (B5). There is still no single test that runs the real
  `AuthProvider`, `reportSessionExpired`, `RequireParent` and a dirty island together. The parts are
  tested separately (`authT` and `test:255,381,415`). Non-blocking.
- **No draft storage or transmission: Pass.** The registry holds read closures only
  (`uw:82-106`). No `fetch`, storage, IndexedDB or cookie call appears in the change. Every test
  asserts no `fetch`, `setItem`, `indexedDB.open` or cookie write (`test:105-125`). The policy is
  stated at `uw:9-12` and `uw:25-31` ("finish first" may call only the activity's existing explicit
  submit).
- **Copy and accessibility: Pass, apart from M3 and focus on disable.** There are no em dashes in
  `d21cc0bf..f9658e7b` across the portal, auth, app and docs paths (count 0). The defaults read
  aloud plainly: "Leave without saving?", "What you made here is not saved yet.", "Keep going",
  "Saving..." (`uw:43-48`, `dlg:5`). Focus starts on Keep, Tab is trapped, and Escape keeps the
  work (`dlg:26-55`).

### The 9 #313 test gaps from pass 1

| # | Gap | Status |
| --- | --- | --- |
| 1 | Hash-only link and skip link | Covered, `test:333` |
| 2 | Keep or Escape during a save | Keep covered (`test:358`); Escape not |
| 3 | Save resolving after unmount | Covered, `test:381`, `test:415` |
| 4 | Real NAV-08 expiry path | Partly: `authT` (flag order with `reportSessionExpired`) plus a stand-in `<Navigate>` on the island side; no integrated test |
| 5 | Bypass, then guarded again | Covered, `test:453` (re-arm); an aborted sign-out (B3 b) is not tested |
| 6 | Child switch by route parameter | Covered, `test:315`, `test:523` |
| 7 | Two registrations | Partly, `test:465` (only one dirty entry) |
| 8 | Auth-route link while dirty | Covered, `test:345` |
| 9 | Programmatic navigation | Covered for the hook, `test:481`, `test:501` (see N1 for the call sites not using it) |

### Blocking versus non-blocking (#313)

**Blocking before #313 merges:**

- **M3** A dialog opened in full screen must be visible and must not leave an inert, frozen
  stage. Leave full screen, or portal the dialog into the full-screen element. Add a test.

**Non-blocking (follow-up, or fold in if cheap):**

- B3 (a) bump the epoch on bypass; (b) re-arm or `refresh()` in `finally` when Cognito sign-out
  throws.
- B4 have `safeRedirect.ts` use `isAuthPath`, and correct the `sp:70` comment.
- M1 move focus to Keep when "finish first" starts; test Escape during a save.
- N1 migrate the ten remaining in-world `navigate()` calls before any of those views registers
  unsaved work. Run `StartAdventureButton`'s guard before `resumeOrStartSession`.
- N2 two-dirty test; N5 Cache API spy; gap 4 integrated NAV-08 test.

### Verdict (#313 @ 3885ba18)

**Changes requested (one small item).** B1 to B5, M1 and M2 are fixed, with file and test evidence
above. Once M3 is fixed and tested, #313 is acceptable from the Navigation Engine side. This is not
a merge approval and not owner acceptance.

---

## 16h: #323 @ f9658e7b

**Under review:** #323, `feature/LAI-NAV-16h-history-guard` @ `f9658e7b`, stacked on #313
`3885ba18`. One commit, 6 files, +429/-10: `react/src/app/App.tsx`, `IslandExitContext.tsx`, the
new `historyGuard.test.tsx`, +1 case in `unsavedWork.test.tsx`, `standard-exits.md` and a status
file.

Abbreviations, all at `f9658e7b`: `app` = `react/src/app/App.tsx`, `ctx` =
`react/src/features/portal/exit/IslandExitContext.tsx`, `uw` = `.../portal/exit/unsavedWork.ts`
(unchanged from `3885ba18`), `hg` = `.../portal/exit/historyGuard.test.tsx`.

### Summary

The blocker design is what pass 1 asked for: one `useBlocker`, a pure synchronous predicate, POP
only, `proceed`/`reset` wired to `go`/`stay`, and reset on unmount. The route tree is preserved
exactly. **One blocking defect is in the router migration:** the catch-all route has no
`errorElement`, so a render error in any page now shows React Router's built-in developer error
screen to the child, not the app's friendly fallback (**H-B1**). The predicate's edge cases and
tests are mostly good. Five non-blocking hardening items follow.

### Author's claims: verification

| Claim | Verdict | Evidence |
| --- | --- | --- |
| `createBrowserRouter`, one catch-all route rendering `AppRoutes` unchanged | **True** | `app:28-30`. `git diff 3885ba18..f9658e7b -- react/src/app/AppRoutes.tsx` is empty. The skip link and `ChildAudioPreferencesSync` moved verbatim into `AppRoot` (`app:10-20`). |
| One `useBlocker`, in the provider, using `shouldBlockHistoryPop` | **True** | It is the only `useBlocker` in `react/src` (`ctx:367`). It lives in `HistoryBlocker` (`ctx:360-393`), rendered by the provider only under a data router (`ctx:205,305`), and decides with `shouldBlockHistoryPop` plus synchronous `dirty`/`bypassed` reads (`ctx:367-372`). |
| POP only, only while dirty, never when bypassed, on auth pages or within the page | **True** | `uw:149-155`. |
| Keep, Escape and a failed save reset; Leave and a successful save proceed | **True** | `openWarning(work, held.proceed, held.reset)` (`ctx:214`), then B2's wiring (`ctx:303,316,320` at `3885ba18`). Tests `hg:113`, `hg:128`, `hg:162`. |
| Pushes and replaces are never held | **True** | `uw:150`. Tests `hg:177` (REPLACE) and `hg:212` (PUSH while dirty). |
| No history entries of its own | **True by design; one test is vacuous** | The router undoes the POP and `proceed` replays it; the guard never calls `history.*`. `hg:128` shows it (Forward after Leave reaches the room). `hg:223` asserts `window.history.length`, which `createMemoryRouter` never touches, so that assertion proves nothing. |
| Held move reset on unmount | **True** | `ctx:386-391`, plus the provider's cleanup `stay()` (`3885ba18` `ctx:128`). Test `hg:193`. |
| `requestNavigate` requires `isSafeInAppPath` | **True** | `ctx:227`. Test: `unsavedWork.test.tsx` "a move made in code to an unsafe path is not followed". |
| 16 `createMemoryRouter` tests | **True** | `hg:104-270`, 16 cases, using a data-router helper (`hg:68-79`). |
| 3695/3695 across 331 files | **Not verified** | Not re-run (read-only review, no `node_modules` here). LAI 05 owns the full run. |

### Router migration: every route preserved

- **Route tree: Pass.** `AppRoutes` is unchanged, and the one route is `path: '*'`, so every
  existing `<Route>`, `<Navigate>`, guard (`RequireParent`, `RequireGuest`, `RequireAdmin`) and lazy
  route matches as before. The providers (`ErrorBoundary`, `AuthProvider`,
  `DjangoAccountProvider`) stay outside the router, as before (`app:36-41`). The router is created
  once per mounted app (`app:34`).
- **Loaders and actions:** there were none before and there are none after. Pass.
- **`basename`:** there was none before and there is none after (no `basename` in `react/src`;
  Vite's default base). Pass.
- **Scroll restoration:** there was no `ScrollRestoration` before and there is none after, so
  behaviour is unchanged. Pass.
- **Relative paths under the new `*` parent:** `git grep` finds no relative `to=` or `navigate('x')`
  outside tests. `ChildAudioPreferencesSync` uses an absolute `useMatch('/island/:childId/*')`
  (`react/src/audio/preferences/ChildAudioPreferencesSync.tsx:15`), which the splat parent does not
  affect. Pass.
- **`errorElement`: Fail (H-B1).** See below.

**H-B1 (blocking): render errors no longer reach the app's friendly fallback.**

- **The cause.** `app:28-30` defines the only route with no `errorElement` or `ErrorBoundary`. A
  data router puts its own error boundary around the root route. With no `errorElement`, it shows
  its built-in default screen ("Unexpected Application Error!", the error message and a stack
  trace) for any error thrown while rendering a route.
- **Before.** Under `BrowserRouter` (`3885ba18:react/src/app/App.tsx`), such errors reached
  `ErrorBoundary` (`react/src/app/ErrorBoundary.tsx:22-29`: "Something went wrong. Please refresh
  the page. If this keeps happening, tell a grown-up."). That boundary (`app:36`) now catches only
  errors outside the router.
- **Concrete case.** A lazily loaded 3D route chunk (`AppRoutes.tsx:52-60`) fails to load after a
  deploy. The child sees a developer error with a module URL.
- **Not tested.** `App.test.tsx` only renders the landing page and the skip link.
- **Caveat.** This follows React Router's documented data-router behaviour. It was not run here,
  because `react/node_modules` is empty.
- **Fix.** Give the catch-all route an `errorElement` (or `ErrorBoundary`) that renders the same
  friendly fallback and logs as `componentDidCatch` does (share the markup). Add a test: a route
  element that throws shows "Something went wrong", not the router's default.

### `useBlocker` behaviour and predicate edge cases

The rule order is right (bypass, clean, not POP, auth, same page), and the predicate is synchronous
with no `await` and no side effects. Edge cases:

- **H-N1 (non-blocking): a warning can outlive its blocker and replay a stale move.**
  - React Router sets every blocker back to idle when any navigation completes. The open warning
    still holds the old `proceed`, and "Leave" would then replay `history.go(delta)` from wherever
    the app now is.
  - This needs a navigation that completes while the warning is open and the island stays
    mounted. `inert` stops clicks, but not `window` key listeners. An unguarded in-world
    `navigate()` (#313 N1 list) driven by the keyboard is the plausible path.
  - Fix: when `blocker.state` leaves `blocked` while `reported.current` is set (`ctx:375-383`),
    close the open warning with `stay`. Alternatively, make `go` a no-op unless the blocker is
    still `blocked`.
- **H-N2 (non-blocking): a second Back during "finish first" leaves the dialog stuck.**
  - A second held Back calls `openWarning` again (`ctx:214`), which bumps the epoch (`ctx:143` at
    `3885ba18`). The pending save's success is then ignored.
  - `UnsavedWorkConfirm` is the same instance, so its `busy` stays true (`dlg:24`), with Save and
    Leave disabled. Only Keep works, and the child's successful save does not take them anywhere.
  - The comment at `ctx:373` ("updates the same warning") holds only when no save is running.
    Replacing the warning also skips the old warning's `stay`, which breaks "exactly one runs".
  - Fix: while a held-move warning is open, `reset()` any new held move straight away, or key
    the dialog per warning.
- **H-N3 (nit): a trailing slash or a case difference counts as another page** (`uw:152-154`).
  `/island/a/x` to `/island/a/x/` prompts. Normalise both locations the way `isAuthPath` does.
- **H-N4 (note for adopters): a POP to the same path with a different `search` is held.** An
  activity that keeps its steps in the query would hear "Leave your story?" between its own steps.
  Document this in `standard-exits.md` rule 7, or compare `pathname` only.
- **H-N5 (nit): unmount resets twice.** The provider's cleanup `stay()` resets the blocker
  (`3885ba18` `ctx:128`). `HistoryBlocker`'s cleanup then calls `reset()` again on a stale blocker
  object (`ctx:386-391`). This is harmless, but one owner is enough.
- **Untested:** Back after the skip link while dirty. The skip link adds a browser history entry
  the router did not create. Same-page moves are not held anyway, but a test for "skip link, then
  Back twice while dirty" would pin the behaviour.
- **`UNSAFE_DataRouterContext` (`ctx:11,205`):** an unstable API, used only to skip the blocker
  under `MemoryRouter`. Acceptable; note it for router upgrades.

### `requestNavigate` and `isSafeInAppPath`

**Pass, with one nit.**

- **What holds.** `requestNavigate` rejects anything that is not a safe in-app path before doing
  anything else (`ctx:227`), the same primitive the link guard (`3885ba18` `ctx:228`) and NAV-08
  use. Unsafe input is ignored, so the child stays where they are. The new test covers `//evil`
  and an absolute URL.
- **Nit.** Outside an island, `useGuardedNavigate` still falls back to plain `navigate(path)`
  without the check (`ctx:471`). The new `standard-exits.md` rule 7 line ("Moves made in code
  (`useGuardedNavigate`) are checked with `isSafeInAppPath`") is therefore only true inside an
  island. Add the check to the fallback, or reword the doc.
- **Low risk.** Every caller passes app-built paths.
- **Side effect.** A rejected path leaves `StartAdventureButton` on "Starting..." (see #313 N1).

### #310 exits, GE-077 and `harborHref` under the data router

**Pass.**

- **Files untouched.** The 16h diff does not touch `standardExits.ts`, `harborTarget.ts`,
  `destinations.ts`, `StandardExitControls.tsx` or `LeaveIslandConfirm.tsx`.
- **Exits are pushes.** They go through `requestLeave` and then `leaveNow`, so the blocker never
  holds them (`uw:150`). They still show the unsaved-work warning first (`hg:263`).
- **`harborHref`.** It still flows through `requestLeave({ href })` into the unchanged own-page
  check (`3885ba18` `ctx:168-176`), so the GE-077 3D-to-3D harbor target is kept.
- **Nit.** The 16b harbor case (`unsavedWork.test.tsx:148`) runs on `MemoryRouter` only. One
  data-router run of it would close the loop.

### Privacy and accessibility

- **Privacy: Pass.** No storage or network code was added. `hg:86-101` asserts no `fetch` and no
  `setItem` on every case. Unlike `unsavedWork.test.tsx`, it has no IndexedDB or cookie spies
  (nit).
- **Accessibility: Pass, apart from M3.** A held Back reuses the same dialog: focus on Keep,
  trapped Tab, Escape keeps, spoken status. #313's M3 also applies to a held Back in full screen.

### Test coverage of 16h cases 10 to 19

| # | Case | Status |
| --- | --- | --- |
| 10 | Back while dirty: prompt, URL unchanged, Keep stays, Leave one back, Save then go | Covered, `hg:113`, `hg:128`, `hg:162`. `hg:223`'s `window.history.length` check is vacuous under `createMemoryRouter`. |
| 11 | Forward while dirty | Covered, `hg:142` |
| 12 | Back while clean | Covered, `hg:104` |
| 13 | Back to `/sign-in` while dirty | Covered, `hg:205` |
| 14 | PUSH and REPLACE never held | Covered, `hg:177` (REPLACE), `hg:212` (PUSH). `hg:177`'s name ("links, exits, `<Navigate>` and direct entry") claims more than its single REPLACE. |
| 15 | Expiry while a Back is held | Partly, `hg:193`: a stand-in `<Navigate>`, not `AuthProvider` with `reportSessionExpired`. It shows history is not stuck, but does not assert that no late `proceed` fires. |
| 16 | Repeated Back: one dialog, no drift | Partly, `hg:152`: one dialog is asserted, but the landing is asserted only as "not the room" (`hg:159`), which also passes after a two-entry jump to `/home`. Assert `castle(A)`. |
| 17 | Bypass lets Back through | Covered, `hg:234` |
| 18 | Only one blocker | Partly, `hg:243`: a `console.warn` spy with a single provider. Moving between two island pages (one provider unmounts as the next mounts) is not covered. |
| 19 | `beforeunload` on the data router | Covered, `hg:252` |

Also missing: H-B1 (a throwing route shows the friendly fallback), M3 (full screen), H-N1 (the
blocker reset by a completed navigation while the warning is open), H-N2 (a second Back during
"finish first") and a hash-only or skip-link POP on the data router (only the unit case
`unsavedWork.test.tsx:599` at `f9658e7b` covers "same page").

### Interaction with the other P0 PRs (#289, #311)

- **#289 @ `60299f40`.** It contains #310 at `9deb6040`, not `b564c075`. A tree diff of
  `b564c075` against `60299f40` over `portal/exit`, `island/IslandLayout.tsx`, `app/`,
  `features/auth`, `safePath.ts` and `WorldActionPanel.tsx` is empty. #289 adds no new
  `navigate()` calls.
- **#311.** The ticket gives no head. I checked both candidate branches containing #310:
  - `origin/fix/LAI-NAV-03b-card-entry` @ `7c7f1217` has no changes in those areas beyond
    `60299f40`.
  - `origin/fix/LAI-NAV-16-lai01-exits` @ `7b528f97` changes only `treasureRushExits.test.ts` there.
- **Text conflicts.** None expected: #313 and #323 change `IslandExitContext.tsx`, `App.tsx`,
  `AuthContext.tsx`, `safePath.ts` and `WorldActionPanel.tsx`, and neither PR edits these.
- **Behaviour changes for their exits.**
  1. #313's keyed `display: contents` wrapper remounts everything under the island on a child
     switch, which is intended.
  2. Its `inert` applies to the existing mid-encounter confirm, so M3 affects #289's and #311's
     3D pages in full screen.
  3. Their exits are pushes and are never held by the 16h blocker.
  4. H-B1 changes what any of their pages shows on a render error.

### Blocking versus non-blocking (#323)

**Blocking before #323 merges:**

- **H-B1** An `errorElement`/`ErrorBoundary` on the catch-all route, rendering the app's friendly
  fallback, with a test.
- #313's **M3** (it lands through the stack; a held Back in full screen hits it too).

**Non-blocking:**

- H-N1 close the warning when its blocker stops being `blocked`.
- H-N2 a second held Back during "finish first".
- H-N3 normalise a trailing slash and case in the same-page check.
- H-N4 document query-step behaviour for adopters.
- H-N5 a single reset owner.
- `useGuardedNavigate` fallback safety check, or doc wording.
- Tests: assert the landing in `hg:152`; remove or replace the vacuous `hg:223` length check; run
  case 15 with the real `AuthProvider` and `reportSessionExpired`; cover case 18 across two island
  pages; add a skip-link POP case; add IndexedDB and cookie spies; run 16b on the data router.

### Verdict (#323 @ f9658e7b)

**Changes requested.** The history guard itself meets the owner's 16h decision and LAI 08's
POP-only rule: one blocker, a pure predicate, no history entries of its own, and no hold on
sign-out, expiry or redirects. Every route is preserved. Fix H-B1 (and M3 on #313); then #323 is
acceptable from the Navigation Engine side. This is not a merge approval and not owner acceptance.

---

## Pass 3: re-check (#313 @ 8d14a062, #323 @ 6fa64c24)

**Card:** NAV-ENGINE-REV-06. **Under review:**

- **#313**, `feature/LAI-NAV-16g-unsaved-work` @ `8d14a062`. Delta `3885ba18..8d14a062`: one
  commit, 5 files, +170/-5 (`IslandExitContext.tsx`, new `dialogFullscreen.ts`,
  `unsavedWork.test.tsx`, `standard-exits.md`, the 16g status file).
- **#323**, `feature/LAI-NAV-16h-history-guard` @ `6fa64c24`. `f9658e7b..6fa64c24` is the merge
  `8333bcee` (of `8d14a062`) plus the commit `6fa64c24` (7 files, +242/-23: `App.tsx`,
  `ErrorBoundary.tsx`, new `routeError.test.tsx`, `IslandExitContext.tsx`,
  `historyGuard.test.tsx`, `standard-exits.md`, the 16h status file).

**Method:** read-only, as in passes 1 and 2 (`git show`, `git diff`, `git log`, `git grep`). The
reviewed branches were not checked out and **no tests were run**. Every "fails without the fix"
statement below comes from reading each test against the pre-fix code, not from a run. The
author's counts (portal/exit 80/80, historyGuard 18/18) are theirs. LAI 05 owns the full run.

Abbreviations: `ctx313` = `react/src/features/portal/exit/IslandExitContext.tsx` @ `8d14a062`;
`ctx` = the same file @ `6fa64c24`; `fs` = `.../portal/exit/dialogFullscreen.ts`; `uwt` =
`.../portal/exit/unsavedWork.test.tsx` (the same at both heads, because `6fa64c24` does not touch
it); `hg` = `.../portal/exit/historyGuard.test.tsx` @ `6fa64c24`; `app` = `react/src/app/App.tsx` @
`6fa64c24`; `eb` = `react/src/app/ErrorBoundary.tsx` @ `6fa64c24`; `rt` =
`react/src/app/routeError.test.tsx` @ `6fa64c24`; `ws` =
`react/src/features/island-map/three/WorldStage.tsx` (unchanged in both deltas).

### Summary

The two blocking items from REV-02 are fixed, and each has tests that fail without the fix.

- **M3 (#313).** The shared provider ends full screen in a layout effect whenever any of its
  dialogs opens. `inert` now follows the same `dialogOpen` flag.
- **H-B1 (#323).** The catch-all route now has an `errorElement` that renders the shared
  child-safe page and shows nothing from the error.
- **Also fixed in #323.** The follow-up fixes (a) the stale held-move replay (REV-02 H-N1), (b)
  the second Back during "finish first" (H-N2) and (c) the history-stack tests.

Nothing else in either delta changes an earlier finding. Five nits are new; none is blocking.

### M3: full screen ends before every exit dialog (#313 @ `8d14a062`)

| Check | Verdict | Evidence |
| --- | --- | --- |
| One trigger covers every exit dialog | **Pass** | `dialogOpen = warning !== null \|\| confirming` (`ctx313:264`; `ctx:321`), and `useLayoutEffect(() => { if (dialogOpen) leaveFullscreenForDialog(); }, [dialogOpen])` (`ctx313:265-267`; `ctx:322-324`). The provider renders only two dialogs: `LeaveIslandConfirm` when `confirming` (`ctx:362-368`) and `UnsavedWorkConfirm` when `warning` (`ctx:369-396`). `git grep 'role="dialog"'` under `portal/` finds only these two. |
| Unsaved-work warning, every way it opens | **Pass** | Every way in goes through `openWarning`, which sets `warning`: an exit (`ctx:194`), a move made in code (`ctx:273`), a link click (`ctx:290`) and, in #323, a held Back or Forward (`ctx:238`). |
| Leave Island and #310's mid-encounter confirm | **Pass** | Both are `LeaveIslandConfirm`, opened by `setConfirming(true)` (`ctx313:196`; `ctx:198`). It is the shared provider's guard, not a page's (test `uwt:616`). |
| "Before it is painted" | **Pass** | A layout effect runs after the DOM commit and before the browser paints, so `exitFullscreen()` is requested before the frame that holds the dialog. Leaving full screen is itself asynchronous, so the dialog appears once the browser has left full screen; it is never shown inside a frozen full-screen stage. |
| `inert` released | **Pass** | `inert={dialogOpen ? true : undefined}` (`ctx313:299`; `ctx:359`). Every close path clears `warning` or `confirming`: `closeWarning` (`ctx:121-126`), unmount and child switch (`ctx:127-138`), `onStay` (`ctx:366`), `leaveNow` (`ctx:156`), and in #323 `onHistoryReleased` (`ctx:251-257`). Tests: `uwt:668-688` (Keep, Escape, Leave, failed "finish first"), `uwt:596` (Keep after full screen). |
| Safe without full screen | **Pass** | `fs:6` returns when `!doc.fullscreenElement` or `exitFullscreen` is not a function. `fs:7` swallows a rejection, so the dialog still opens. The helper matches how the stage enters full screen: `ws:14-16,90-98` uses only the unprefixed API, gated on `document.fullscreenEnabled`, so no prefixed (`webkit`) full-screen state can be missed. Tests: `uwt:637` (refused), `uwt:652` (not in full screen, and nothing ends full screen while no dialog is open). As far as I know jsdom has no Fullscreen API, so the rest of the suite runs the "missing" path. |
| Focus moves into the dialog | **Pass** | `UnsavedWorkConfirm` focuses Keep on mount (`dlg:26-30` @ `6fa64c24`), and `LeaveIslandConfirm` focuses Stay (`LeaveIslandConfirm.tsx:27-33`). Neither component changed. In full screen, `uwt:596` asserts that Keep has focus and that the dialog is not inside `[inert]`. |
| Tests fail without the fix | **Pass (by reading)** | The new describe block (`uwt:562-689`) has 8 tests. `uwt:596`, `uwt:616` and `uwt:637` assert that `exitFullscreen` was called, so they fail without the layout effect. `uwt:652` and the four `uwt:668` cases also pass on `3885ba18`, because `inert` existed there (`ctx:286-290` @ `3885ba18`). That gives the author's "3 of 8 fail without the fix". |
| Portal alternative rejected | **Agree** | A portal into `document.fullscreenElement` would put the dialog inside the island's `inert` wrapper (the stage is a descendant of it, `ws:48`), so the dialog would be unusable. Ending full screen is the simpler and correct choice. |

**M3: fixed.** New non-blocking notes:

- **P3-1 (nit).** If a browser rejects `exitFullscreen()` while an element is full screen, the
  dialog stays hidden behind it and the stage is inert. That is the old M3 symptom. `uwt:637` only
  checks that the dialog is in the DOM. The spec rejects only when nothing is full screen or the
  document is not active, and `fs:6` checks the first, so I see no real path to this. Record it;
  no change needed.
- **P3-2 (product note).** After Keep, the child is no longer in full screen and has to press
  "Full screen" again. This is the expected cost of the fix. Tell the owner, but it is not a
  defect.
- **P3-3 (nit).** The full-screen test for the mid-encounter confirm (`uwt:616`) does not assert
  focus on Stay, or that `inert` is cleared on Stay. The `uwt:668` cases exercise
  `UnsavedWorkConfirm` only. The code path is shared (`dialogOpen` includes `confirming`), so the
  risk is low.
- **P3-4 (nit).** No data-router test holds a Back while in full screen. That path is covered by
  construction, since `onHistoryHeld` calls `openWarning`, which sets `warning` (`ctx:238`).

### H-B1: route errors show the child-safe page (#323 @ `6fa64c24`)

| Check | Verdict | Evidence |
| --- | --- | --- |
| A render error in any route shows the child-safe page | **Pass** | The only route is `{ path: '*', element: root, errorElement: <RouteErrorPage /> }` (`app:43-45`). `createAppRouter` uses it (`app:33-35`). Every page is rendered under this one route by `AppRoutes`, so the route's error boundary covers every page. |
| No message, stack or error data in the DOM | **Pass** | `RouteErrorPage` reads `useRouteError()` only to `console.error` it in an effect (`app:47-54`), and renders `<AppErrorPage />` with no props. `AppErrorPage` (`eb:16-24`) is static: a heading, the existing sentence, and `<a href="/">Go to the start</a>`. A plain anchor triggers a full page load, so the child leaves the broken router state; it is not the browser Back. Test `rt:22` asserts the absence of the message, "Unexpected Application Error", stack-like text and any `<pre>`. |
| A lazy-chunk load failure is covered | **Pass (by construction; not tested directly)** | The 3D pages are `React.lazy` (`AppRoutes.tsx:52-110` @ `6fa64c24`) inside `<Suspense>` (`AppRoutes.tsx:207-303`). `git grep` finds no other error boundary in `react/src` (only `eb` and `app`). A rejected `lazy` import is thrown during render inside the route element, so the route's error boundary renders `errorElement`. `rt:22` uses a synchronous throw with a chunk-like message, not a real rejected `lazy()`. That is nit **P3-5**: a `lazy(() => Promise.reject(...))` route case would close it. |
| The outer ErrorBoundary still covers errors outside the router | **Pass** | `App` still wraps `AuthProvider`, `DjangoAccountProvider` and `RouterProvider` in `<ErrorBoundary>` (`app:56-68`). `componentDidCatch` still logs to the console only (`eb:33-35`), and `render` now returns the same `AppErrorPage` (`eb:37-43`), so the two fallbacks cannot drift apart. The outer page's new `<a href="/">` works without a router. |
| Tests fail without the fix | **Pass (by reading)** | Without the `errorElement`, `rt:22` and `rt:39` would get React Router's default screen (no "Something went wrong" heading and no "Go to the start" link, and the message would be shown), and `rt:48` asserts that `router.routes[0].errorElement` is set on the real `createAppRouter()`. All three fail. |

**H-B1: fixed.**

### Follow-up fixes (a) to (c) (#323 @ `6fa64c24`)

| Item | Verdict | Evidence |
| --- | --- | --- |
| **(a)** stale held-move replay (REV-02 H-N1) | **Fixed** | `heldRef` records the held move the open warning answers (`ctx:213,232`), and `take()` clears it before acting (`ctx:233-237`), so it acts once. When the router lets go of a reported move (`blocked` to `unblocked` without us), `HistoryBlocker` calls `onReleased` (`ctx:439`), which closes the warning without running `go` or `stay` and bumps the epoch, so a running "finish first" result is ignored (`ctx:251-257`). The second line of defence: `proceed` and `reset` act only while `latest.current.state === 'blocked'` (`ctx:446-451`). Our own Keep or Leave does not misfire `onReleased`: `take()` has already cleared `heldRef`, so it returns at `ctx:252`, and a proceed passes through `proceeding`, not `unblocked`. Test `hg:284`: the warning stays mounted on the same provider (the Draft only unmounts), so on `f9658e7b` the dialog would stay open and the `waitFor` would fail. |
| **(b)** second Back during "finish first" (REV-02 H-N2) | **Fixed** | A held move that arrives while a held-move warning is open only replaces `heldRef` (`ctx:221-226`). It does not call `openWarning`, so the epoch is not bumped and the running save still completes into `go`, which acts on the latest held move. A held move that arrives while a link, exit or code warning is open is reset at once (`ctx:227-229`), so it is never queued. That reset passes the `onReleased` check harmlessly (`heldRef` is null). `latest` is updated in an effect declared before the reporting effect (`ctx:430-433`), so the synchronous `reset()` at `ctx:228` sees the new blocker. Test `hg:297`: on `f9658e7b` the second `openWarning` bumped the epoch, so the save result was ignored and the dialog stayed busy. The test now fails there and passes here, landing exactly on `castle(A)`. |
| **(c)** history tests that can fail | **Fixed** | `hg:224-244` replaces the vacuous `window.history.length` check with a full walk of the stack after the work is cleared: Back to the castle, Back to `/home`, Forward, Forward, and Forward at the end. A duplicated or padded entry would land one of those steps on the wrong page. `hg:152-161` now asserts exactly `castle(A)` after a repeated Back, not just "not the room". |

Notes on (a) and (b):

- **P3-6 (note).** With (b), the answer applies to the latest held move. A Back followed by a
  Forward while the dialog is open makes Leave go Forward. This is consistent and documented in
  `standard-exits.md` rule 7 at `6fa64c24`. Acceptable.
- **H-N5 (single reset owner) is in effect resolved.** Both unmount resets are now guarded by
  `state === 'blocked'` (`ctx:446-451,456`). The second call can still see a stale blocker object,
  as before, but it is harmless.

### Nothing else in the deltas affects REV-02

- **The merge `8333bcee` added nothing of its own.** It had a text conflict in
  `IslandExitContext.tsx`. Its delta over `f9658e7b` is the same 5 files and +170/-5, and the
  `+`/`-` lines of `git diff f9658e7b 8333bcee` and `git diff 3885ba18 8d14a062` are
  byte-identical (same checksum). The resolution added nothing.
- **Files the earlier passes relied on are untouched.** Neither delta changes `unsavedWork.ts`
  (`shouldBlockHistoryPop`, `guardedLinkPath`, the bypass flag), `safePath.ts`, `AuthContext.tsx`,
  `AppRoutes.tsx`, `UnsavedWorkConfirm.tsx`, `LeaveIslandConfirm.tsx`, `standardExits.ts`,
  `harborTarget.ts`, `destinations.ts` or `StandardExitControls.tsx`. So the earlier verdicts
  still stand: B1 to B5, M1, M2, the POP-only rule, auth paths, sign-out and expiry, #310 exits,
  GE-077 and `harborHref`.
- **The other provider changes are behaviour-neutral.** In #313 the only change apart from M3 is
  that the `inert` expression became `dialogOpen`, which is the same condition. In #323, LAI 08's
  cosmetic note moved the `latest` ref update into an effect (`ctx:430-433`).
- **Privacy.** No storage or network code was added in either delta. The `uwt` and `hg` privacy
  `afterEach` assertions are unchanged. The route error goes to the console only.
- **Copy and docs.** There are no em dashes in either delta (count 0). The new copy, "Something
  went wrong" and "Go to the start", is plain. `standard-exits.md` rule 7 is updated for M3,
  (a), (b) and H-B1.

### Remaining non-blocking items

This review cannot read the Trello follow-up card (https://trello.com/c/2XaTwNaV); LAI-17 should
confirm it lists the items below. The status files at both heads record the same open items:

- 16g: NAV-08's own auth-path list, and the guards staying off if Cognito sign-out throws.
- 16h: 10 of 11 in-world `navigate()` calls are unguarded, and 4 of the test cases 10 to 19 are
  only partly covered.

From the Navigation Engine side, none of these is blocking:

- Carried from REV-02:
  - B3 (a) and (b).
  - B4: `safeRedirect.ts` should use `isAuthPath`.
  - M1: focus when "finish first" disables Save, and an Escape-during-save test.
  - N1: migrate the in-world `navigate()` calls before any of those views registers unsaved work,
    and fix `StartAdventureButton` ordering.
  - N2 and N5 test nits.
  - H-N3: trailing slash and case in the same-page check.
  - H-N4: document query-step moves.
  - The `useGuardedNavigate` fallback safety check.
  - Test cases 15, 18, a skip-link POP, `hg` IndexedDB and cookie spies, and 16b on the data
    router.
- New in this pass: P3-1 to P3-6 above.

### Verdict (#313 @ 8d14a062)

**Acceptable from the Navigation Engine side.** M3 is fixed on every exit-dialog path, `inert` is
released on every close path, the exit is safe without full screen, and focus moves into the
dialog. Three of the eight new tests fail without the fix (by reading). Every other REV-02 finding
is unchanged. This is not a merge approval and not owner acceptance.

### Verdict (#323 @ 6fa64c24)

**Acceptable from the Navigation Engine side.** H-B1 is fixed: the route `errorElement` renders
the shared child-safe page with no error data, a lazy-chunk failure is covered by construction,
the outer `ErrorBoundary` is intact, and three tests fail without the fix. Fixes (a), (b) and (c)
work as described, and their tests can fail. M3 arrives through the clean merge of `8d14a062`. This
is not a merge approval and not owner acceptance.

---

## Writing Room adoption: #325 @ d0d206f8

**Card:** NAV-ENGINE-REV-09 (https://trello.com/c/aKlp0waO). **Under review:** draft #325 (LAI 02),
`feature/LAI-NAV-16g-writing-room` @ `d0d206f8`. Stack: #313 (`8d14a062`), then #323 (`6fa64c24`),
then #325. The PR is also stacked on #312 (`0b598557`, the castle Writing Room).

**Method:**
- **Reading:** `git show`, `git diff`, `git log`, `git merge-tree` and `git show --remerge-diff`
  against the shared commits.
- **Worktree:** I also made a throwaway detached worktree at `d0d206f8`, with `node_modules`
  symlinked from the main checkout. I removed it afterwards. Nothing was pushed or posted.
- **Tests:** I ran only targeted Vitest files by path in `react/`, at the head and on the head
  merged with `origin/main` `8c888709` (the merge was clean).
- **Mutations:** to check whether the tests depend on the adoption, I changed single lines in the
  throwaway copy, ran the tests, and reverted each change (listed under section 7).
- **Not run:** full suites, lint, build, Playwright and browser/WebGL. Those are LAI 05's
  merge-readiness gates.
- **Card base:** the card names main `942dcf2f` as the clean-merge base. I checked against the
  newer `8c888709`.

**#313 has moved on.** #313 is now at `86fefabb` (LAI 12's follow-ups: one shared `isAuthPath`,
sign-out re-reads in `finally`, no late move after a bypass, focus to Keep while saving).
- #325 does not contain `86fefabb`, and `git merge-tree d0d206f8 86fefabb` reports a **content
  conflict in `IslandExitContext.tsx`**, the #323 history-guard hunks.
- Before integration, `86fefabb` must reach #323 and then #325 (resolved in #323 first). The
  Writing Room tests must be re-run on the result.
- This review is of `d0d206f8`. Two `86fefabb` fixes matter directly to the Writing Room: focus
  while "finish first" runs, and no late move after a sign-out during a shelve (see 3 and 4).

Abbreviations: `wra` = `react/src/features/writing-room/WritingRoomActivity.tsx`, `wwp` =
`react/src/routes/WritingRoomWritePage.tsx`, `wlw` = `.../writing-room/WritingRoomLeaveWarning.test.tsx`,
`wrh` = `.../writing-room/WritingRoomHistory.test.tsx`, `wwpt` = `react/src/routes/WritingRoomWritePage.test.tsx`,
`ctx` = `react/src/features/portal/exit/IslandExitContext.tsx`, `uw` = `.../portal/exit/unsavedWork.ts`,
`dlg` = `.../portal/exit/UnsavedWorkConfirm.tsx`. All at `d0d206f8`.

### Summary

The adoption is small and uses only the shared interface: one `useRegisterUnsavedWork` call
(`wra:144-161`) and a child-keyed mount (`wwp:53-57`). The Writing Room has no router, history or
`beforeunload` code of its own. Dirty state, the shelve path, failure handling and privacy are
correct. The adoption tests fail when the registration is removed: 17 of the 25 tests in
`wlw`/`wrh`. **No blocking findings.**

There are six non-blocking items:
- the Pathfinder shelve gate is untested (W-N1);
- the copy is inaccurate while the page's own save is in flight (W-N2);
- the shelve gate is copied from the render code (W-N3);
- `wrh` has thinner privacy spies (W-N4);
- no test holds a Forward while the story is unsaved (W-N5);
- the status file is stale (W-N6).

### 0. Separating #312 from the adoption

The 9 non-merge commits in `6fa64c24..d0d206f8` split in two:

| Part | Commits | Files | Notes |
| --- | --- | --- | --- |
| **#312's own (LAI-NAV-02)** | `916fe479`, `d7bae7b4`, `70e4ecbf`, `6bd27b2a`, `eb776631` (all ancestors of `0b598557`) | castle layout/manifests/castleTale, `AdventureRunner`, `AdventureStepCard`, `placeEntry`, `RealmExplorerPage`, content export and golden digest, e2e specs, and in the Writing Room: the removed "Not now" / "Back to the Writing Room" / "Back to the map" links, the `noStep` line, and the `wra` `WritingRoomActivity.test` "standard exits" cases | Not reviewed here beyond its effect on the Writing Room. It replaces each screen's own way back with the standard "Back to the Writing Room" exit (D-NAV-16). |
| **16g/16h adoption (LAI 02)** | `2aba9859`, `6136ef97`, `7902f55a`, `d0d206f8` | `wra` (+86/-1: the registration, `save` returning `boolean`, the shared `pathfinderSent`, and the label and copy constants), `wwp` (+4/-1: key and profile-id guard), `wlw`, `wrh`, `wwpt`, the 16g status file | Reviewed below. |
| Merges | `0c1039ae` (#323), `ee2efd13` and `f92243d0` (#313), `62028401` and `0b598557` (#312), and inherited merges | None of their own | `git show --remerge-diff` is empty for every merge except `5d9b3e9c` (inside #312: `manifest.json`, `RealmExplorerPage.test.tsx`, `director-content.json` conflict resolutions). No merge adds Writing Room or `portal/exit` content. |

**#312 note (non-blocking, not the adoption):** the finished-story screen keeps its own "Back to
the Writing Room" link (`wra:239`), next to the top bar's standard exit to the same place. The
comment says this is intentional: it is the activity's "done" step. It is outside the
`castleStandardExits.test.ts` "no two exits to one target" check, which looks only at the standard
set. Acceptable as a completion step; flag it to the D-NAV-16 owner if one standard exit is meant
strictly.

### 1. Only the shared interface: **PASS**

| Check | Verdict | Evidence |
| --- | --- | --- |
| Registers through `useRegisterUnsavedWork` | **Pass** | `wra:4` imports it from `../portal/exit`, and `wra:144-161` passes `dirty`, the owner's `title`, `body`, `keepLabel` and `leaveLabel` (`wra:82-87`), `savingLabel`, and an optional `save { label, run }`. The hook is the shared one (`ctx:514-527`). It re-registers on child switch and reads the latest values through a ref. |
| No `useBlocker`, `beforeunload` or history code | **Pass** | `grep -E "useBlocker\|beforeunload\|history\.\|useNavigate\|navigate\("` over `features/writing-room/*.tsx` (not tests) and `wwp` finds nothing. Back/Forward reaches the Writing Room only through #323's central blocker in `IslandExitProvider`. |
| No second exit implementation | **Pass** | The adoption adds no link or button that leaves the page. The exits are the standard set from `IslandLayout` (`StandardExitControls`). The warning's choices are #313's single `UnsavedWorkConfirm`, opened by the provider for exits, links, code moves and held POPs alike. The Writing Room renders no dialog of its own. |

### 2. Dirty state: **PASS**

| Check | Verdict | Evidence |
| --- | --- | --- |
| Set only for unsaved story content | **Pass** | `draftDirty = phase !== 'saved' && (any pick non-empty \|\| paragraph.trim() !== '')` (`wra:119-121`). The intro screen, an untouched book and whitespace-only text are clean. A Pathfinder who clears a sentence ("Start this sentence again") with nothing else picked is clean again. A Sprout's tapped picture or an Explorer's chosen starter counts as content, which is the owner's 16g rule ("picked or typed anything"). |
| Cleared after a successful save or shelve | **Pass** | `save` sets `phase` to `'saved'` on success (`wra:188-190`), so `draftDirty` is false. This holds whether the page button or the warning's shelve sent it, because both call the same `save`. Test `wlw` "after the story is on the shelf, leaving asks nothing" fails if the `phase !== 'saved'` term is removed (mutation, 1 failure). |
| Cleared on unmount | **Pass** | The hook's effect cleanup unregisters (`ctx:523-526`, `uw:90-92`). The provider also clears the registry on child switch (`ctx:127-138`) and keys its content by `childId` (`ctx:359`). The write page keys the activity by child and renders it only once the profile matches the URL (`wwp:53-57`). |
| No false prompt on a clean Back | **Pass** | `wrh:122` "a clean story: Back goes at once". `wrh:149` also checks that after a clean Back and Forward a new draft is still guarded, so no registration is lost across a clean POP. |
| Stays dirty while a save is in flight | **Pass (with W-N2)** | During `'saving'` the draft is still dirty, which is the safe direction: if the save fails, the work is still there. The copy at that moment can be untrue (W-N2). |

### 3. Save and failure handling: **PASS**

| Check | Verdict | Evidence |
| --- | --- | --- |
| `save.run` uses the existing server save and validation | **Pass** | `run` calls the same `save(picks, paragraph)` as the page buttons (`wra:152-157`), which is `deps.startSession`, then `deps.saveStory` with `partsFor(...)` (`wra:173-200`). `save` is only refactored to return `boolean`. There is no new endpoint, payload or client-side transform. Pathfinders send only complete sentences, from the shared `pathfinderSent` (`wra:108-111`, used by both "I am finished" at `wra:348` and the warning). Server refusals still go through `isWrittenStoryRefused` (`wra:194-197`). |
| Offered only when the child's own button is | **Pass (code), gap in tests** | `shelfRequest` is null unless `phase === 'writing'` and the band's own button would be shown and enabled: Pathfinder at `wra:127-136` (mirrors `wra:349,409`), Explorer at `wra:138-141` (mirrors `wra:486`). Sprouts get none, because their last picture shelves the story. Explorer gating is tested (`wlw:187`; it fails if the gate is removed). **The Pathfinder gate is not (W-N1).** |
| A failed save keeps the child with the work | **Pass** | `run` throws on `false` (`wra:154-156`). The provider closes the dialog with `stay` (`ctx:385-389`) and never shows the thrown text. The page shows its own authored line (`wra:194-198`, `role="alert"`). Tests `wlw` "a failed shelve keeps the child here..." and `wrh:172` check that the draft text is intact, the line appears and there is no move. |
| Late result after Keep, Escape or leaving is ignored (M1 epoch) | **Pass** | The provider records `epoch` before `run` and acts only if it is unchanged (`ctx:380-389`). Keep, Escape, unmount and child switch bump it. `wlw` "Keep Writing while it is going on the shelf: no move when the shelve finishes" holds the save, presses Keep, then resolves it: no move, and the story is shelved, so the page shows the finished story. An Escape during the shelve is not tested separately (carried M1 note). |
| Late move after a sign-out during the shelve | **Concern, fixed in `86fefabb`** | At `d0d206f8` a sign-out normally unmounts the island and bumps the epoch, but `86fefabb`'s B3 (a) also refuses `go` if the bypass began during the save. That fix is not in #325 yet (see the header). |
| Focus while "finish first" runs | **Concern, fixed in `86fefabb`** | At `d0d206f8` the focused shelve button disables itself (`dlg:84-92`), so focus falls to `body`. `86fefabb` moves focus to Keep. #325 picks this up on the merge. |

### 4. Privacy: **PASS**

| Check | Verdict | Evidence |
| --- | --- | --- |
| No storage or network for draft text, except the explicit save | **Pass** | The draft lives only in component state (`wra:97-102`). `grep` finds no `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`, `fetch` or logging in the Writing Room source or `wwp`. The only network is the injected `deps` save, which the child triggers (button or the warning's shelve). Every `wlw` test asserts no `fetch`, `Storage.setItem`, `indexedDB.open` or cookie write (`wlw:83-112`). `wrh` asserts `fetch` and `setItem` only (W-N4). |
| Dropped on child switch | **Pass** | The activity is keyed by child and gated on `childProfile.id === childId` (`wwp:53-57`), and the provider clears and re-keys (`ctx:127-138,359`). `wwpt` types a draft, switches child, and checks that the next child sees a fresh book with no text. It fails if both the key and the id guard are removed (mutation). With only the key removed it still passes, because the id guard alone unmounts the activity while the new profile loads. So the two are redundant, and that is fine. |
| Dropped on sign-out and expiry | **Pass** | `RequireParent` wraps the route (`AppRoutes.tsx:376-382`). A redirect is a REPLACE, never held by the POP-only blocker, and it unmounts the island and the draft. `wrh:197` (sign-out lands on sign-in at once, no warning) and `wrh:205` (with the bypass that AuthContext sets, Back is never held). Both use a stand-in `<Navigate>`, not the real `AuthContext`, which #313's `AuthContext.test.tsx` covers. |

### 5. Behaviour under #313 and #323: **PASS**

| Check | Verdict | Evidence |
| --- | --- | --- |
| Back and Forward while dirty are held | **Pass (Back tested; Forward by construction)** | `wrh:130` checks that Back shows the warning, and that Keep and Escape leave the URL and stack unchanged. `wrh:159` checks that Leave goes back exactly one entry, `wrh:186` that a successful shelve goes back one entry, and `wrh:172` that a failed shelve stays. A held Forward is the same POP path in #323 (`historyGuard.test.tsx`), but no Writing Room test holds one (W-N5). |
| M3 (full screen ended before the dialog) | **N/A for the write page, pass by construction** | The write page is a 2D React page with no `WorldStage` (`grep WorldStage` in `wwp` and `wra` finds nothing). The 3D Writing Room (`CastleWritingRoomWorldView`) registers no unsaved work, so no warning can open over a full-screen stage. If that ever changes, #313's `dialogOpen` layout effect already covers it. |
| H-B1 (route error page) | **Pass by construction** | The route is under the single catch-all with `errorElement: <RouteErrorPage />` (`react/src/app/App.tsx:44`). `WritingRoomWritePage` is imported eagerly (`AppRoutes.tsx:28`), so no lazy chunk is involved. There is no Writing Room-specific test, and none is needed. |
| #310 exits | **Pass** | Write page exits: "Back to the Writing Room" goes to `explore/castle-writing-room` (previous), then harbor and leave (`castleStandardExits.test.ts:39-47`, from #312). A dirty draft routes each exit through `requestLeave` into the one warning, and Leave goes to the place first chosen (`wlw` "Leave Without Saving goes to the place first chosen"). In-app links are covered by the click guard (`wlw` "an in-app link warns too"). |
| GE-077 | **Pass** | The write page is not a 3D scene, so its harbor is the Welcome Harbor page (`harborTarget.ts:11-17`; `castleStandardExits.test.ts:46` expects `/island/<child>`). The 3D Writing Room keeps the 3D harbor. `harborHref`, `realmHub` and `standardExits.ts` are untouched by the adoption commits. |

### 6. Accessibility and child-facing copy: **PASS**

- The words are the owner's 16g text (`wra:82-87`): "Your story isn't on the shelf yet!", "If you
  leave now, your unfinished story will be lost.", "Keep Writing", "Leave Without Saving", and
  "Putting your story on the shelf...".
  - They are plain and readable aloud, with no shame or pressure.
  - "Keep Writing" comes first and has focus (`dlg:26-30`, unchanged).
- No em dashes: `wlw` "uses plain words with no em dashes" checks every warning string. The only
  `+` lines in the delta that contain an em dash are three `not.toMatch(/—/)` assertions.
- The dialog semantics are #313's: `role="dialog"`, `aria-modal`, labelled and described
  (`dlg:60-64`), Escape keeps the work (`dlg:35-37`), focus returns on close, and the background
  is `inert`. `savingLabel` is read out through `role="status"` (`dlg:76-77`). Escape is tested
  for the Writing Room (`wlw` "Escape keeps the whole draft", `wrh:130`).
- The failure and refusal lines stay authored and never repeat the child's text (`wra:193-198`).
- Note (product, non-blocking): for Sprouts (voice-first), the warning is not narrated. The
  Writing Room has a `useSpeech` "Hear it" pattern, but the shared dialog has none. If the owner
  wants it, this is a #313 follow-up, not a #325 defect.

### 7. Test gaps and dependence on the adoption

**Dependence on the adoption.** Removing the registration (`useRegisterUnsavedWork(` replaced by a
no-op) makes:
- `wlw` fail 12 of 17;
- `wrh` fail 5 of 8.

The 8 that still pass are the negative or neutral cases: clean Back, sign-out, bypass, shelved
story, em dashes and similar. They pass either way, by design. `WritingRoomActivity.test.tsx`
(14) is #312's and does not depend on the adoption.

**The other mutations:**

| Change | Result |
| --- | --- |
| `phase !== 'saved'` removed | 1 failure (`wlw`) |
| Explorer shelve gate removed | 1 failure (`wlw:187`) |
| Pathfinder shelve gate removed (`return finishShown ? … : null` changed to always return the request) | **0 failures (W-N1)** |
| `wwp` key and id guard both removed | `wwpt` 1 of 1 fails |
| `wwp` key only removed | `wwpt` passes (the guard is enough) |

**Gaps:**

- **W-N1 (non-blocking, test gap): the Pathfinder shelve gate is untested.**
  - The defect it would let through: with the gate removed, the warning offers "Put it on the
    shelf" for a Pathfinder with one tile or one sentence, and sends fewer sentences than "I am
    finished" allows. The page's own rule is `canFinishSentences`, `PATHFINDER_MIN_SENTENCES`.
  - Fix: add a `wlw` case. Draft a Pathfinder with an incomplete sentence (or fewer than the
    minimum complete), press Back or an exit, and assert that the dialog has no shelve button.
- **W-N2 (non-blocking): the copy while the page's own save is in flight.**
  - While `phase === 'saving'` (`wra:126` returns null), the warning offers Keep/Leave and says the
    story "will be lost". After Leave, the save already sent can still land on the shelf.
  - Fix: while `'saving'`, use a body that fits, for example "Your story is going on the shelf.",
    via a phase-dependent `body`. Keep it dirty, then add a test.
- **W-N3 (non-blocking): the gate is copied from the render code.**
  - `wra:127-136` repeats `afterThis || (complete && isLast)` (`wra:349,409`), and `wra:138-141`
    repeats `wra:486`.
  - Fix: compute one `shelfRequest` and let the Pathfinder and Explorer buttons render and act
    from it. This also removes the need for W-N1's twin test.
- **W-N4 (non-blocking): `wrh` privacy spies.**
  - `wrh:105-117` checks only `fetch` and `setItem`.
  - Fix: add the `wlw` IndexedDB and cookie spies (`wlw:85-111`), or move them into a shared test
    helper. This is the Writing Room side of the pass-3 "hg IndexedDB and cookie spies" item.
- **W-N5 (non-blocking): Forward while dirty is not held in a Writing Room test.**
  - Fix: one `wrh` case. Use `initialEntries: [ROOM, WRITE, X]` with `initialIndex: 1`, draft, call
    `router.navigate(1)`, and expect the warning. Then press Keep and check the URL is unchanged.
- **W-N6 (non-blocking, docs): the status file is stale.**
  - `docs/status/2026-12-08-lai-nav-16g-writing-room.md:8` says there is no re-review of
    `f418b842` and that the PR waits for it. REV-02 and REV-06 (passes 2 and 3) have since
    cleared #313 and #323.
  - Fix: point to pass 3 and this section. Also record that `86fefabb` must be merged in first.
- **Carried (informational):** `CastleWritingRoomWorldView.tsx:308` still calls `navigate()`
  directly (N1). That view registers no unsaved work, so the draft is not exposed. Migrate it to
  `useGuardedNavigate` before it ever registers work.

**Author's claims:**

| Claim | Result |
| --- | --- |
| Registers through the hook, with no router code | Verified (1). |
| "Shelve" uses only the existing save and validation | Verified (3). |
| No storage or network for an unfinished story, with spies in every test | Verified, but `wrh`'s spies are partial (W-N4). |
| Switching child drops the draft | Verified (4). |
| `wrh` covers the six Back/Forward items plus a clean Back | Verified for Back. Forward is not held in a test (W-N5). |
| "Writing Room source unchanged since `ee2efd13`" | Verified: no `wra`/`wwp` change after `6136ef97`. |
| 38 files, 528 passed | Not re-run. That is the author's wider gated set; my counts are below. |

### Tests run (exact)

All in `react/`, at `d0d206f8`:

- `npx vitest run src/features/writing-room src/routes/WritingRoomWritePage.test.tsx src/features/portal/exit`
  gave **12 files, 152 passed, 0 failed**.
  - The same command on `d0d206f8` merged with `origin/main` `8c888709` (clean merge) also gave
    **12 files, 152 passed**.
- Per file at the head:

  | File | Result |
  | --- | --- |
  | `WritingRoomLeaveWarning.test.tsx` | 17/17 |
  | `WritingRoomHistory.test.tsx` | 8/8 |
  | `WritingRoomWritePage.test.tsx` | 1/1 |
  | `WritingRoomActivity.test.tsx` | 14/14 |

  The whole `writing-room` folder plus `wwpt` gives 6 files, 53 passed.
- `npx tsc --noEmit -p tsconfig.app.json` exited **0** at the head.
- Mutation runs: as listed in section 7, each reverted with `git checkout` afterwards.
- From my first pass, on the merged tree: #312's castle, destinations, adventures and
  RealmExplorer tests gave 13 of 14 files and 250 passed.
  - `castleOptimisation.test.ts` did not load, with
    `Denied ID .../three/examples/jsm/libs/basis/basis_transcoder.js?url`. The same error stopped
    the other `runtime/manifests` engine and parity suites in an earlier, wider run.
  - This comes from Vite's `fs.allow` and the symlinked `node_modules` in the throwaway worktree,
    not from the PR. Those suites are **not verified here**, and LAI 05 should cover them.

### Verdict (#325 @ d0d206f8)

**Acceptable from the Navigation Engine side.**
- The Writing Room adopts 16g and 16h only through `useRegisterUnsavedWork`, with no guard,
  blocker or exit of its own.
- Dirty state is accurate.
- The shelve uses the child's own save, and failure and late results are handled.
- No draft is stored or sent.
- The draft is dropped on child switch, sign-out and expiry.
- Back while dirty prompts once through the central guard.
- #310 exits and GE-077 are kept.
- The copy is plain, with no em dashes.

W-N1 to W-N6 are recommended follow-ups. Before integration, `86fefabb` must be merged through
#323 into #325 (a conflict in `IslandExitContext.tsx`), and the Writing Room tests re-run. This is
not merge approval and not owner acceptance.

---

## Pass 4: #328 @ 7ffb4557 (P3-2 option A, P3-6)

**Card:** NAV-ENGINE-REV-10. **Under review:** draft **#328** (LAI 04),
`feature/LAI-NAV-16-FU-keep-fullscreen` @ `7ffb4557`, stacked on #323 @ `6fa64c24` (which
contains #313 @ `8d14a062`). Delta `6fa64c24..7ffb4557`, two commits (`1afdf4c8` the fix,
`7ffb4557` the LAI 08 tests), 6 files, +481/-12: `IslandExitContext.tsx`, `dialogFullscreen.ts`,
`historyGuard.test.tsx`, `unsavedWork.test.tsx`, `standard-exits.md` and the new status file.

**Owner decision P3-2, option A (2026-12-08, relayed by the Manager):** after Keep, the shared guard
goes back into full screen if it left full screen for that dialog. A refusal fails quietly. It
never re-enters on Leave, a bypass or a child switch.

**Method:** unlike passes 1 to 3, this pass ran tests. The code was read with `git show`,
`git diff` and `git log`. `7ffb4557` with `origin/main` `8c888709` merged (clean) was then
checked out in a throwaway detached worktree, and its targeted tests were run, along with two
mutation runs (below). Nothing was committed or pushed, and the worktree was removed afterwards.

Abbreviations: `ctx` = `react/src/features/portal/exit/IslandExitContext.tsx` @ `7ffb4557`; `fs` =
`.../portal/exit/dialogFullscreen.ts` @ `7ffb4557`; `uwc` = `.../portal/exit/UnsavedWorkConfirm.tsx`;
`lic` = `.../portal/exit/LeaveIslandConfirm.tsx`; `ws` =
`react/src/features/island-map/three/WorldStage.tsx`; `rr` =
`node_modules/react-router/dist/development/chunk-62JRHF6Z.mjs` (React Router 7.18.2).

### Summary

Option A is implemented exactly. `fs:6-11` now returns the element it took out of full screen. The
provider keeps that element only while the dialog is open (`ctx:330-344`). Keep calls
`returnToFullscreen` synchronously inside its click handler (`ctx:346-350`, `ctx:392-404`). Every
other close path drops the element, and a refusal or a missing API is silent (`fs:19-27`). P3-6 is
fixed: a later held move no longer replaces the one the warning answers (`ctx:222-229`), and Leave
calls that move's own `proceed` (`ctx:480-484`). Nothing outside `portal/exit` changes, and M3,
H-B1 and REV-06 (a) to (c) still hold. The new tests fail without each fix (mutation runs). No
blocking items. #313 has since moved to `86fefabb`, and #328 needs that merge before integration
(one trivial import conflict, checked below).

### P3-2 option A: Keep returns to full screen

| Check | Verdict | Evidence |
| --- | --- | --- |
| Re-entry only after Keep (Escape included, since it is the same handler) | **Pass** | `keepFullscreen` has two callers: `onStay` (`ctx:392-395`) and `onKeep` (`ctx:401-404`). Escape reaches them through `lic:36-38` and `uwc:35-37`. |
| Only when this dialog left full screen | **Pass** | The ref is set only from the return value of `leaveFullscreenForDialog()` (`ctx:336-337`). `fs:8` returns null when nothing is full screen. Test "a dialog opened outside full screen never enters it". |
| Never on Leave, save, navigation, bypass, child switch or unmount | **Pass** | The ref is cleared when `dialogOpen` goes false (`ctx:331-334`) and on the `[childId]` cleanup, which also runs on unmount (`ctx:339-344`). A failed save closes with `closeWarning('stay')` directly (`ctx:421`), not through Keep. The bypass is checked in `keepFullscreen` (`ctx:349`). Tests: Leave, a successful and a failed "finish first", bypass, child switch, and LAI 08's unmount and stray-Escape cases. |
| Inside the user gesture | **Pass (jsdom); real browser deferred** | The call runs synchronously before any state update, with no `await` or effect in between (`ctx:392-404`, `fs:19-27`). |
| A refusal or a missing API is silent | **Pass** | `fs:21` (no `requestFullscreen`), `fs:23` (rejection caught), `fs:22-26` (synchronous throw caught), `fs:8` (no `exitFullscreen`). |
| The same element the stage used | **Pass** | `ws:91-97` puts `stageRef.current.parentElement` into full screen. The provider records `document.fullscreenElement` (`fs:7`), which is that element. A disconnected element is skipped (`fs:20`). The test asserts the request is made on the stage. |
| No loop or trap; focus | **Pass** | On a double Keep, the ref is cleared before the call (`ctx:347-348`) and `take()` returns null on the second close. A second dialog while one is open does not re-run the effect, because `dialogOpen` stays true. Each new dialog leaves full screen again (M3). Escape and the browser's own control always leave full screen. Focus returns to the element focused before the warning (`uwc:28-30`), which is inside the stage. |

### P3-6: Leave follows the first held move

| Check | Verdict | Evidence |
| --- | --- | --- |
| The answer applies to the move recorded when the warning opened | **Pass** | While a held-move warning is open, a later held move returns early (`ctx:222-229`), so `heldRef` keeps the first move. `HistoryBlocker` captures each blocker as `own`, and `proceed` calls `own.proceed()` (`ctx:480-484`). |
| The first move's `proceed` is still valid after a newer move is held | **Pass (by reading `rr`)** | Each blocked POP's `proceed` closes over its own `delta` (`rr:1614-1636`). The router restores the URL after each blocked POP, so the delta is relative to the same page. Setting the blocker to `proceeding` makes `shouldBlockNavigation` let the replay through (`rr:3191-3193`). `proceed` still acts only while the router reports `blocked`. |
| Keep and stale replays | **Pass** | `reset` releases whatever the router holds now (`latest.current.reset()`). A move the router lets go of still closes the warning without replaying it (REV-06 (a), `onReleased`, `ctx:471`). |
| REV-06 (b) not reopened | **Pass** | A second Back during "finish first" still does not bump the epoch. The save still completes into `go`, which now acts on the first move. Test `hg` "second Back during finish first" passes. |

### Regressions and boundaries

| Check | Verdict | Evidence |
| --- | --- | --- |
| M3 | **Holds** | The layout effect still leaves full screen whenever a dialog opens (`ctx:331-338`), and `inert` still follows `dialogOpen` (`ctx:385`). |
| H-B1 | **Holds** | `App.tsx` and `ErrorBoundary.tsx` are not in the delta. `routeError.test.tsx` passes 3/3. |
| REV-06 (c) | **Holds** | The history-walk tests pass (`historyGuard.test.tsx` 22/22). |
| Nothing outside `portal/exit` | **Pass** | `git diff --stat 6fa64c24 7ffb4557`: the only code files are in `portal/exit`. The rest is `standard-exits.md` and the status file. `shouldBlockHistoryPop`, `unsavedWork.ts`, `safePath.ts` and `AuthContext.tsx` are unchanged, so auth transitions are never held. |

### Tests (run in this pass)

Run in the `7ffb4557` + `origin/main` `8c888709` tree:

- `npx vitest run src/features/portal/exit/ src/app/routeError.test.tsx src/features/auth/AuthContext.test.tsx`:
  **8 files, 130 passed** (`unsavedWork` 48, `historyGuard` 22, `IslandExitContext` 8,
  `StandardExitControls` 10, `adventureRoutes` 15, `exitCoordinator` 10, `routeError` 3,
  `AuthContext` 14). `npx tsc --noEmit -p tsconfig.app.json`: clean.
- **Mutation, P3-6.** With the old `heldRef.current = held` and `latest.current.proceed()` restored,
  `historyGuard.test.tsx` gives **1 failed / 21 passed**: "Back then Forward with the warning open:
  Leave follows the first move".
- **Mutation, P3-2.** With the `returnToFullscreen` call removed, `unsavedWork` and `historyGuard`
  give **5 failed / 65 passed**: 4 in "Keep goes back into full screen", plus "Keep on the held
  Back ... full screen returns once".
- **With `86fefabb` merged in** (see below): `portal/exit`, `routeError`, `features/auth` and
  `portal/destinations` give **23 files, 346 passed**, and typecheck is clean.

### #313 at `86fefabb`: merge needed before integration

#313 is now at `86fefabb` (LAI 12 follow-ups: one auth-path list, sign-out re-reads in `finally`,
no late move after a bypass, focus on Keep while saving). It is not in #328. Merging it into
`7ffb4557` gives one textual conflict, in the `./unsavedWork` import list of `ctx`: keep both
`shouldBlockHistoryPop` and `unsavedWorkBypassed`. There is no semantic clash. `86fefabb`'s "bypass
during save, close as stay" path calls `closeWarning('stay')`, not Keep, so it never re-enters full
screen. #328 must take that merge (through #323) before integration, and the targeted tests must be
re-run.

### Non-blocking notes

- **P4-1 (real browser, LAI 05).** jsdom stubs the Fullscreen API. Only a real browser can show:
  - Keep's transient activation;
  - that Escape is refused (the HTML spec does not count Escape as activation) with no visible error;
  - that a hardware or Android Back while in full screen leaves full screen itself, so there is
    nothing to restore.

  Check these on Chrome desktop, Safari iPad and Chrome Android.
- **P4-2 (nit).** Escape-Keep calls `requestFullscreen` with no activation. The rejection is
  swallowed, but browsers may still log a console warning. Optionally, skip re-entry when Keep comes
  from a key.
- **P4-3 (nit).** `exitFullscreen()` is asynchronous. A Keep that lands before it settles sees
  `fullscreenElement` still set (`fs:20`) and does nothing, so the child ends in the normal view.
  The dialog is behind the stage until the exit settles, so only a keyboard Escape can hit this. It
  fails safe.
- **P4-4 (upstream).** If a second Back or Forward arrives before the router's own URL-restore POP,
  the router takes it as that restore (`rr:1600-1604`). The P3-6 tests use `createMemoryRouter`,
  whose `go` is synchronous, so they cannot show this. Add a fast double-Back and Back-Forward
  check to LAI 05's browser pass. No code change asked.
- **P4-5 (this document).** Pass 3's P3-6 note ("Acceptable", latest-move semantics) is superseded
  by this pass: owner direction made Leave follow the first held move.

### Verdict (#328 @ 7ffb4557)

**Acceptable from the Navigation Engine side.** Owner option A is implemented exactly: re-entry
only after Keep, only into the element this dialog left, inside the gesture, and silent on refusal.
There is no loop and no trap. P3-6 is fixed without reopening REV-06 (a) or (b). There is no
regression to M3, H-B1 or REV-06 (c), and nothing changes outside `portal/exit`. The tests fail
without each fix. Conditions:

- the `86fefabb` merge before integration;
- LAI 05's real-browser checks (P4-1, P4-4).

This is not a merge approval and not owner acceptance.
