## LAI-04 GitHub #221: guidance toward the next activity (2026-12-04, `feature/GE-221-next-activity-guide`, from `main` 919360d8)

Status: Development Complete. Not merged, not owner-accepted. Doc:
[next-activity-guide.md](../engineering/game-engine/next-activity-guide.md).

- **Code:**
  - `runtime/visual/guideMarker.ts`: the marker, pulse, reduced motion and bearing.
  - `engine.guide`: `setTarget`, `pulse` and `bearing`.
  - `GuideArrow.tsx` (+ CSS module).
  - `ThreeLocationWorldView`: the `guide` prop and the arrow, behind the opt-in.
  - `LocationCompanionProps.guide`.
  - `AreaStep.entityId`.
  - `RegionPlayCompanion`: marks and pulses the next step.
  - The manifest's `guidance.nextActivity`, and Django's `scene.guidance.nextActivity`.
- **Opt-in:** no realm turns it on in this change. LAI 03 (Firepeak) and LAI 01 (Treasure Rush)
  set the scene flag in their own seeds.
- **Rules kept:** the engine never decides or grades; the host names the entity. Nothing is
  raycast, there is no collider, and there is no large overlay. The Hint keeps the words.
- **Tests:**
  - 4 marker tests;
  - 2 arrow tests;
  - 2 engine tests;
  - 1 step test;
  - 3 companion tests.
  - Typecheck passes.
- **Not run:** a browser check on Firepeak with the flag on (merge readiness, with LAI 03 and
  LAI 05).

- **2026-12-08, D-NAV-2:** rebased onto `main` `aabbdaa0` (one commit replayed; the earlier merges
  of main dropped). Conflicts in `ThreeLocationWorldView.tsx` and `createLocationEngine.ts` were
  import and dispose lists, resolved by keeping both sides. Backup of the old head:
  `backup/GE-221-next-activity-guide-pre-rebase-2026-12-08` (`2e776722`). Navigation Engine
  reconciliation recorded in `next-activity-guide.md`. Targeted tests (guide specs, region play,
  ThreeLocationWorldView, createLocationEngine, every manifest, engine boundary): 113 files,
  1565 passed; typecheck clean.
