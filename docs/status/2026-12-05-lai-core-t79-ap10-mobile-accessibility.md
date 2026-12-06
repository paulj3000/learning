## LAI-CORE-T79 (AP-10): mobile and accessibility acceptance, reconciliation (2026-12-05, branch `feature/lai-16-performance`, baseline `main` `21569647`)

Status: **Blocked (unit tests cannot run).** The audit is done; the one code gap found has no fix
in this branch. The worktree has no installed dependencies (`node_modules` is missing in the
root, `game/` and `react/`), and installing packages is not authorized for this ticket. No code
changed. Browser, real-device and owner QA stay mandatory before merge. Automated tests do not
replace them.

Reconciliation:
- No earlier AP-10 branch exists locally. The only related remote branch is
  `origin/feature/mobile-android-unity`, which covers different work. GitHub PRs were not
  queried (approval needed), so LAI 05 should confirm there is no duplicate AP-10 PR.
- Current AP-10 evidence on `main`: `docs/status/2026-12-04-lai05-e2e-qa-checklist.md` sections 3
  and 4, and the AP-10 row of `2026-12-04-lai05-production-readiness-2027-01-15.md`.

Audit by scope item (source reading only, nothing run):
- **No arithmetic gate on island exit: confirmed.** `IslandLayout.tsx` uses neither "Leave
  island" nor the adult exit with `ParentGate` (owner decision 2026-11-10, AP-04). The only place
  `ParentGate` is used is profile editing in `ChildProfileSummary.tsx`. Tests already cover this:
  `IslandLayout.test.tsx` ("adult exit ... without any question"),
  `castleExitsNoArithmetic.test.ts`, and the browser spec `portal-adult-exit`.
- **Responsive phone, tablet and desktop:** `realm-explorer` (1440, tablet, 390 widths),
  `portal-adult-exit` and `npc-4-a11y` (375x667) handle layout. Real-device play is manual
  (checklist R2, R3, R4).
- **Touch targets:** `realm-explorer` requires controls at least 48 px tall. The 3D stage toolbar
  sets `min-height: 44px` (`WorldStage.module.css`). Touch movement is handled by
  `game/src/input/pointerControls.ts` (`touchDrag`, tap slop) and has unit tests.
- **Reduced motion:** the engine takes `reducedMotion` and a scale (`standardEngine.ts`,
  `host.ts`), with unit tests in camera, movement, components and environment. Browser coverage is
  `realm-explorer` and `npc-4-a11y`.
- **Performance:** the render tier is chosen in `react/src/.../renderQuality.ts`. The engine has
  `rendererStats.ts`. A low-power device check is manual (R5).
- **Three.js return flow:** `portal/exit/exitCoordinator.ts` and `IslandExitContext.tsx` (they
  flush saves, then leave) have unit tests. Browser coverage is `realm-explorer` and
  `treasure-rush` (C4).
- **Keyboard and focus: one gap found (not fixed, blocked).**
  `attachPointerControls` (`game/src/input/pointerControls.ts`) listens for `keydown` on `window`.
  It skips only editable targets (`isEditableTarget`). The host stops these keys reaching it from
  its menus (`GameplayMenus`), dialogs (`GameDialog`) and the full-screen button
  (`WorldStage.tsx`). It does not stop them from `LeaveIslandButton` on the 3D stage or from the
  adult exit in `IslandLayout`. So, with one of those buttons focused during 3D play:
  - **Space** starts a jump and calls `preventDefault` (`SCROLL_KEYS`). In Chromium this cancels
    the button's Space activation, so a keyboard user cannot press "Leave island" with Space.
  - **Enter** activates the button and also fires `onInteract`, so it can open an NPC panel while
    the child is leaving.

  `portal-adult-exit` only presses Enter, so it does not catch this. Suggested fix, in an
  allowed path: in `onKeyDown`, skip Space and Enter (no jump, no interact, no `preventDefault`)
  when `event.target` is a focused interactive control (`button`, `a[href]`, `summary`, or
  `[role=button|link|menuitem|checkbox|radio|switch|tab]`). Movement keys and `E` keep working.
  Unit tests were written for this (Space on a focused button: no jump, not default-prevented;
  Enter on a button, link or `role=button`: no interact; WASD and `E` still work with a button
  focused; Space on the body still jumps). They were removed again because they could not be run.
  Owner or LAI 05 decision needed: approve the fix once dependencies can be used.

Tests: none run. The command that should be used is `npx vitest run src/input/pointerControls.test.ts`
from `game/`. It failed at startup because `vitest` is not installed in the worktree. `npx` tried to
fetch `vitest@5.1.2` into its own cache, which was not the project's version, and the run was
stopped. No project files or lockfiles changed.

Deferred to authorized merge readiness: Playwright `desktop` and `tablet` projects for the specs
listed above, and a new browser check (Space on a focused "Leave island" during 3D play) once the
fix lands. Manual and owner gates: checklist R2 to R7 and A1 to A7 (Safari and Firefox, a real
screen reader, a low-power device, real touch devices).
