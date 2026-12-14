# LAI-ADV-LIFECYCLE-01b: one adventure entry gate and the entry dialog

**Status:** Development Complete is pending LAI-09's server contract (LAI-ADV-LIFECYCLE-01a): the
client is built and tested against contract v1 with fakes. LAI 12, Navigation Engine. Branch
`feature/LAI-ADV-LIFECYCLE-01b-entry`, baseline `main` `dfdbbb4c`. Not merged, not
owner-accepted. Cards: https://trello.com/c/ZZac6bva (this), https://trello.com/c/6ASLHv4W
(parent).

- **Audit:** every entry route is listed on ZZac6bva. The key finding is that three server start
  paths silently started a new attempt of a completed adventure before the child chose anything.
- **Gate:** `AdventureEntryGate`, `useAdventureEntryGate`, `AdventureEntryDialog`, `entryApi` and
  `adventureEntryHref` in `react/src/features/adventures/lifecycle/`. It is used by AdventurePage,
  StoryChapterRunner and the castle's inline tale and Painted Words.
- **Region launch points:** now only checked (`checkLaunchPoint`, `validateOnly`, LAI-09's #490) and
  never started before the gate.
- **Launchers:** WorldActionPanel, the adaptive adventure entrance and the eight world views only
  navigate now. Their pre-navigation `resumeOrStartSession` is removed. In the Phaser views this is
  a bug fix under ADR-020: it removes a silent replay.
- **Enforcement:** the shared session hooks play only a granted attempt, and a guard test scans
  for bypasses. See `docs/engineering/navigation/adventure-entry.md`.
- **Tests:** new `lifecycle/AdventureEntryGate.test.tsx`, `lifecycle/entryApi.test.ts`,
  `useAdventureSession.lifecycle.test.tsx` and `test/adventureEntryGate.guard.test.ts`. Existing
  tests are updated where they asserted a pre-navigation start. They now assert that it does not
  happen, and which adventure was opened.
- **Open:**
  - LAI-09's endpoints (`entry/`, `start/`, `continue/`, `start-over/` and `play-again/`) must merge
    first or together.
  - Writing Room semantics and Play Again at the Clockwork entrance are product decisions for the
    manager or owner.
  - The narration line ids need Django lines (captions until then).
  - The 3D Continue handoff uses LAI-11's #488 helpers in a follow-up.
