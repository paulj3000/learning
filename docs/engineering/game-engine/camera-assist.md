# Camera assist for platforming: gentle recentre (TR2 ER-08)

- **Status:** Implemented (`main`): merged to `main` in #158 (`eb0af25f`, 2026-11-29); not owner-accepted. Owner QA of the feel is required.
- **Owner:** LAI 04 (engine)
- **Last reviewed:** 2026-11-29
- **Related tickets:** TR2 ER-08 ([requirements](../../TREASURE_RUSH_2_ENGINE_REQUIREMENTS.md)), LAI-2104S B1 ([guided-movement.md](guided-movement.md), the `assistedYaw` this reuses)
- **Not built:** ER-15 scripted camera moves (not approved), ledge look-ahead pitch (deferred, below)

## What the child sees

On a location that opts in, when the child has not touched the look control for a short while
and is walking, the view turns slowly to sit behind the way they are going, so a vertical route
does not lose the camera. Any look input (right stick, look drag, mouse, turn keys) stops it at
once and the wait starts again. It never moves the view while the child stands still, walks
backwards, or has reduced motion on.

## Config (default off)

```ts
player: { camera: { assist: { recentre: true, idleSeconds: 1.5, maxTurnRateDegPerSec: 45 } } }
```

| Field | Default | Limits |
|---|---|---|
| `recentre` | `false` | boolean; absent `assist` is the same as `false` |
| `idleSeconds` | 1.5 | 0.5 to 5 |
| `maxTurnRateDegPerSec` | 45 | 10 to 90 |

`validatePlayerPresentation` reports out-of-range values, wrong types and unknown keys under
`player.camera.assist`; `resolvePlayerCamera` clamps. Existing manifests have no `assist`, so
the camera, the controller yaw and every existing test are unchanged.

## Rules (`game/src/camera/cameraAssist.ts`, pure, tested)

- **Idle:** look input this frame cancels the assist that frame and resets the idle timer.
  The host detects look input as any change in controller yaw or pitch made by the controls.
- **Travelling:** the child's own horizontal velocity must be at least 0.5 m/s. Platform carry
  is not their movement (`horizontalVelocity` excludes it), so riding a platform does not turn
  the view.
- **Backwards:** if the direction of travel is more than 120 degrees off the view's forward the
  view holds still. Forward and strafing recentre; a dead zone of about 2 degrees avoids jitter.
- **Turn:** `assistedYaw` (LAI-2104S B1) with a bounded `maxTurnRate` option added to it (default
  unchanged for the guided camera). Never faster than `maxTurnRateDegPerSec`.
- **Reduced motion: off, explicitly.** Recentring moves the view unasked, and `assistedYaw`'s
  reduced-motion cut would be a jump, so the assist returns the yaw unchanged. There is no
  override.
- **Scope:** third-person only; never for the guided (Sprouts) band, which has its own assisted
  camera. A safe return resets the idle timer.

## Wiring

`createLocationEngine.ts` snapshots yaw and pitch before `controls.update`, then calls
`cameraAssist.update` and writes the yaw back. The engine emits no event and grades nothing.

## Deferred: ledge look-ahead pitch

A gentle downward tilt near a drop needs a ground-probe or drop-edge query the controller and
camera do not expose, and it would change the camera pitch, which the camera now never does on its own (T139). Not
simple and safe, so deferred. The capability flag `camera.thirdPerson` does not carry `assist`
yet (`capabilityRequestsFromManifest` reports it as lost in migration); a flat capability field
can be added when the SDK path needs it.

## Tests

`game/src/camera/cameraAssist.test.ts` and
`react/src/features/island-map/three/runtime/cameraAssist.engine.test.ts`.

## Owner QA

Feel is not unit-testable: check the delay, the turn speed and the strafe case on a vertical
route (tablet stick and mouse drag), and that reduced motion keeps the view still.
