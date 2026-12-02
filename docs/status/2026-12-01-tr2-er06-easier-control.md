## LAI-04 TR2 ER-06: the child's in-world "How tricky?" control (2026-12-01, `feature/TR2-ER06-easier-control`, stacked on #201)

Status: Development Complete. Not merged, not owner-accepted. GitHub #187, ADR-077 decision 5.
LAI 05 assigned the in-world control to LAI 04 on 2026-12-01; the parent dashboard control is an
owner decision (unassigned).

- **Code:** `PlatformingChoiceControl.tsx` (+ CSS module), copy in `platformCopy.ts`;
  `ThreeLocationWorldView` keeps the pick when the host does not, and draws the control in the
  stage's control column.
- **Opt-in:** shown only with a served range offering two or more choices, a manifest that authors
  `platformingBySetting`, and no `platformingSetting` or `visitPlatformingChoice` prop. No shipped
  realm changes. Hidden while any interaction or overlay is open.
- **Rules kept:** the pick is client state (never saved, never sent, never graded); a rebuild
  respawns at the latest checkpoint saved this visit. Labels are neutral (Gentle, Usual, Tricky):
  no choice sounds like giving up or a reward.
- **Tests:** `PlatformingChoiceControl.test.tsx` (3), `testExplorerCove.test.tsx` (4 new: control
  drawn and a pick rebuilds at the latest checkpoint; none without authored per-setting
  platforming; none with a single choice; none when the host keeps the pick). Typecheck passes.
- **Not run:** browser and touch check on a tablet (merge readiness).
- **Merge-readiness check (LAI 05, 2026-12-01):** the Creek authors `platformingBySetting`, so the
  group will show on its stage. At 1280×720, tablet size and 375 px, check the group beside the
  doubloon count, View, Hint and Backpack (the #197 overlap was here): nothing may intercept
  another control's pointer events. Use the Creek spec's camera test as the probe.
