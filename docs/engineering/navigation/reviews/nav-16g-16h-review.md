# Navigation Engine review: LAI-NAV-16g shared unsaved-work guard and 16h central blocker

- **Reviewer:** LAI 12 (Navigation Engine architecture and contract review, owner decision 16h,
  2026-12-08). Coordination and reporting: LAI-17. Privacy review: LAI 08. Integration: LAI 05.
- **Cards:** NAV-ENGINE-REV-01 (this pass), LAI-NAV-16g (work under review). Pass 2
  (NAV-ENGINE-REV-02, delta `d21cc0bf..<16h head>`) gets its own section below when it runs.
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

## Pass 2 (16h delta)

Reserved for NAV-ENGINE-REV-02 (`d21cc0bf..<16h head>`).
