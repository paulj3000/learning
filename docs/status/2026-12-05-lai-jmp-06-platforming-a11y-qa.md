## LAI-JMP-06: platforming audio, accessibility and cross-device QA, reconciliation (2026-12-05)

Agent LAI-15, branch `feature/lai-15-automated-qa`. The baseline is local `main` `21569647`. Status:
**implemented, waiting for integration review.** Nothing is committed, pushed or merged. No owner
acceptance has happened.

Baseline warning for LAI 05: local `main` and this worktree are 56 commits behind `origin/main`
(`3edea646`). Upstream was read with `git show` / `git diff`, not merged. In the allowed paths,
only `game/src/input/pointerControls.ts` (LAI-CORE-T79a, Space or Enter on a focused button) and
`react/src/features/region-play/regionPlayUi.ts` (copy) changed upstream. This work changes neither
file, so a clean merge is expected.

Reconciliation by scope item (current `main`):
- **Sound cues: already done** (LAI-JMP-01, -02, -04). Jump, landing, bounce, checkpoint, course
  goal and recovery all play through `useTreasureRushAudio.ts`, by logical cue id. They are
  optional and silent when unpublished. Only jump and land had tests. **Added** tests for bounce
  (default and platform-named cue), checkpoint, goal, gentle recovery (no retry sound), and silence
  when nothing is published.
- **Large mobile Jump button: already done** (LAI-JMP-01, `WorldHud`). No browser spec ever pressed
  it. **Added** a browser spec for the tablet and a Galaxy S22 Ultra-like phone.
- **Keyboard and gamepad: already done**, with unit tests. Upstream fixed the focused-button gap
  (T79a). **Added** a browser gamepad check (stubbed `navigator.getGamepads`).
- **Reduced motion, safe camera, non-punitive timing: already done**, with engine unit tests and the
  creek recovery spec. **Added** a reduced-motion browser check.
- **Legible hints: already done.** **Added** a phone check: font size, inside the screen, never
  covering Jump.
- **Owner playtest checklist: added** at `docs/qa/LAI_JMP_06_PLATFORMING_ACCESSIBILITY_QA.md`.

No product code changed. Gameplay contracts, progression, child safety and owner gates are as before.

Tests:
- `npx vitest run src/features/region-play/audio/treasureRushAudio.test.tsx` (from `react/`):
  63 passed, 4 of them new.
- `react/e2e/acceptance/platforming-a11y.spec.ts`: **not run.** The ticket keeps browser and E2E
  runs for merge readiness. Prettier and tsc were also not run, because the permission rules
  require approval for them.

Remaining (LAI 05 / owner):
1. At merge readiness, run the new spec in the `desktop` and `tablet` projects, plus Prettier,
   lint and type checks.
2. Owner playtest on real devices with the checklist above. Sign-off is the ticket's acceptance.
3. LAI-CORE-T287 (dependency) is not Complete in the LAI18 audit (PR #278 and #208 are open). This
   work does not depend on those PRs. Card status follows T287.
