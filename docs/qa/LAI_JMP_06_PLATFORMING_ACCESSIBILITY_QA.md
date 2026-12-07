# LAI-JMP-06: platforming audio, accessibility and cross-device QA (owner playtest checklist)

Ticket: LAI-JMP-06 (Trello #114), P1. Depends on LAI-CORE-T287 (TR2-01 shared platforming).
This is the owner and LAI 05 checklist. Development ran unit tests only. The browser spec below
and everything on this page are merge-readiness and owner gates. They have not run yet.

What the ticket asks for, and where it already is on `main`:

| Scope item | Where it lives | Automated evidence |
| --- | --- | --- |
| Sound cues: jump, landing | `react/src/features/region-play/audio/useTreasureRushAudio.ts` (`PlayerJumped`, `PlayerLanded`, soft landings under 3 m/s stay silent) | `treasureRushAudio.test.tsx` "player movement sounds (LAI-JMP-01)" |
| Sound cues: bounce, checkpoint, success (course goal), recovery | same hook (`PlayerBounced`, `CourseCheckpointReached`, `PlatformGoalReached`, `PlayerRecovered`); per-region cue ids in `audio/regionAudio.ts` | `treasureRushAudio.test.tsx` "platforming sounds (LAI-JMP-06)" (new) |
| Sound is optional and never blocks play | `player.play(...).catch(() => undefined)`; Sound Manager mute and volume | same tests (silent when unpublished) |
| Large mobile Jump button | `WorldHud.tsx` / `WorldHud.module.css` (4.75 rem phone, 5.5 rem tablet, right edge, pointer-down) | `react/e2e/acceptance/platforming-a11y.spec.ts` (new, not run yet) |
| Keyboard and gamepad input | `game/src/input/pointerControls.ts`, `game/src/input/gamepadInput.ts` (Space, A/Cross; rebindable) | `gamepadInput.test.ts`, `pointerControls.test.ts`; creek spec "Space jumps"; new spec gamepad check |
| Reduced motion | engine `reducedMotion` (camera, movement, environment, hazards' steady warning) | unit tests in `game/src/camera`, `movement`, `components`, `environment`; new spec reduced-motion check |
| Legible hints | `RegionPlayCompanion.tsx` hint bubble (`--font-size-large`, opened only when asked) | new spec: at least 16 px on the phone, never over Jump |
| Safe camera | `game/src/camera` (wall avoidance, opt-in recentre TR2 ER-08, steady on platforms) | `cameraRig.test.ts`, `cameraAssist.test.ts`, `cameraAvatarSync.test.ts` |
| Non-punitive timing | coyote 120 ms, jump buffer 150 ms (`jumpConfiguration.ts`); Relaxed/Standard/Challenge (`docs/engineering/game-engine/platforming-settings.md`); hazards warn at least 1.5 s; no lives, no timer, recovery keeps everything | `jumpConfiguration` and `checkpointState` tests; creek spec "water recovery and checkpoints" |

## Browser acceptance (LAI 05, merge readiness)

Spec: `react/e2e/acceptance/platforming-a11y.spec.ts`, using the `desktop` and `tablet` projects of
`react/playwright.acceptance.config.ts`. It checks:

- Tablet (`@tablet`): the Jump button shows on a touch screen, is at least 72 px, sits on the right
  half, is covered by none of Hint, Backpack, View, Full screen or Exit. A tap makes the child
  jump and land.
- Galaxy S22 Ultra-like phone (384 x 824 CSS px, 3.75 DPR, touch): the same checks, no sideways
  overflow, and the hint bubble shows text of at least 16 px inside the screen and not over Jump.
  Jump still works with the hint open, and "Got it" is at least 44 px tall.
- Desktop: a gamepad A press jumps once. Holding A does not jump again until it is released.
- Reduced motion (desktop and tablet): jumping and the View switch still work.

If a check fails, record it as a defect. Do not loosen the threshold without an owner decision.

## Owner playtest (real devices)

Open Crocodile Creek and Treasure Cove's Pirate's Leap on each device. Sound on, at a normal volume.

### Devices
- [ ] Desktop: Chrome. Also Safari or Firefox if available.
- [ ] Tablet: a touch tablet in landscape and portrait.
- [ ] Phone: Galaxy S22 Ultra, or a phone of the same size, in portrait and landscape.

### Controls
- [ ] Keyboard: Space jumps, arrows or WASD move, E or Enter interacts, V changes view.
- [ ] Gamepad: A (Cross) jumps, X interacts, Y changes view, left stick moves, right stick looks.
- [ ] Touch: the Jump button is easy to hit with the right thumb while the left thumb drags to move.
      It never needs a second tap, and no other button sits under the thumb.
- [ ] Holding Jump (key, button or A) does not keep jumping. One press is one jump.
- [ ] With a "Leave island" or exit button focused, Space or Enter presses that button and does
      not jump. This is fixed upstream (LAI-CORE-T79a, `pointerControls.ts` on `origin/main`).
      Check it after integration.

### Audio (by ear)
- [ ] Jump, a firm landing, a bounce drum, reaching a checkpoint, and finishing a course each make a
      short, friendly sound. A little hop down a step is silent.
- [ ] A fall into water or a hazard makes only a gentle "back you go" sound. It is never a failure
      buzz, and nothing is lost.
- [ ] Muting in the Sound settings silences all of these. Play carries on normally with sound off.
- [ ] Every sound has a matching text or visual cue. You never need sound to know what happened.

### Accessibility and comfort
- [ ] Reduced motion (OS setting): the camera does not sway, and hazard warnings are steady, not
      flashing. Jumping feels the same.
- [ ] Hints are easy to read on the phone, appear only when Hint is pressed, and never cover Jump.
- [ ] The camera never shows through walls and stays steady on moving platforms. It never spins
      without the child's input.
- [ ] Timing is forgiving: a jump pressed just after walking off an edge, or just before landing,
      still happens. On Relaxed, a stone or pad waits a little longer (0.8 s) before it counts,
      so a passing hop is not taken as an answer.
- [ ] No lives, no countdown, no game over. A missed jump only returns the child to the last safe spot.

### Sign-off
- [ ] No blocking control defects. No blocking audio accessibility defects.
- Owner name, date, devices, and result (pass, or the defects found):
