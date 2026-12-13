# LAI-NAV-16-FU: Keep returns to full screen (P3-2) and Leave follows the first held move (P3-6)

- **Agent:** LAI 04 (Game Engine Core)
- **Branch:** `feature/LAI-NAV-16-FU-keep-fullscreen`, worktree `learning-worktrees/nav16fu`
- **Base:** #323 at `6fa64c24` (which contains #313 at `8d14a062`); #313 and #323 are unchanged
- **Card:** https://trello.com/c/2XaTwNaV (LAI 12 REV-06 findings P3-2 and P3-6)
- **Status:** Development Complete (targeted tests). Not merged, not deployed, no owner acceptance.

## Owner decision P3-2, option A (2026-12-08)

When the child chooses Keep on a guarded dialog (the unsaved-work warning, or "Keep playing" on
#310's mid-encounter confirm), the stage goes back into full screen if the dialog had taken the
child out of it.

- `leaveFullscreenForDialog` now returns the element it took out of full screen. The provider
  keeps it only while that dialog is open.
- Keep calls `returnToFullscreen(element)` inside the click handler, so it runs during the tap,
  before the dialog closes.
- Leave, a successful or failed "finish first", navigation, a bypass (sign-out, expiry) and a
  child switch drop it: none of them re-enter.
- Escape takes the same path; if the browser does not allow re-entry from that key, the refusal is
  swallowed and the child stays in the normal view.
- A refused or throwing `requestFullscreen` is quiet: no error shown.
- The sign-out and expiry bypass, the epoch and the blocker are unchanged.

## P3-6 (fix first)

Back, then Forward, while the warning was open made Leave follow the Forward: the held-move handle
called the router's latest `proceed`. The warning now keeps the move it first asked about, and
Leave calls that move's own `proceed` (React Router keeps each move's target and distance with
it). A later Back or Forward while the warning is open is held by the router but does not change
the answer; Keep releases whatever the router holds.

## Tests

- `historyGuard.test.tsx`: Back then Forward, then Leave lands on the Back's page (fails without
  the fix); Back then Forward, then Keep stays and the next Back still works.
- `unsavedWork.test.tsx`, "Keep goes back into full screen" (9 tests): Keep re-enters (warning and
  mid-encounter confirm); Leave does not; a successful or failed "finish first" does not; a
  refusal is swallowed; Escape with a refusing browser stays in the normal view; a dialog opened
  outside full screen never enters it; a bypass and a child switch never re-enter. Four fail with
  re-entry disabled.
- Added for LAI 08: sign-out or expiry unmounting the island while the full-screen-left dialog is
  open, then a stray Escape, never re-enters; a held Back from full screen then sign-out resets the
  move and never re-enters; a held Back from full screen then Keep resets the move, keeps the child
  and re-enters exactly once.
- Counts are in the PR and the completion message.

Deferred to merge readiness: full suites, root lint and format, build, Playwright and a real
browser check of full screen (jsdom stubs the Fullscreen API).
