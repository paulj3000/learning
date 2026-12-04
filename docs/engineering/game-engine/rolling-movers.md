# Rolling telegraphed movers (`gameplay.rollers`)

- **Status:** Implemented (`main`): merged to `main` in #156 (`3a617146`, 2026-11-29); not owner-accepted.
- **Last reviewed:** 2026-11-29
- **Source:** `game/src/components/rollers.ts`, tests in `rollers.test.ts` and `game/src/engine/rollers.engine.test.ts`

An opt-in component for rolling obstacles (logs, barrels). With no `gameplay.rollers` in an Area
nothing changes. Rollers are **scripted, deterministic and kinematic**: no physics library, no
new dependency (owner decision O-6, ADR-078). The engine emits events and state only; it never
grades, awards or persists. Swings and vines (ER-12) and scripted camera moves (ER-15) are not
part of this.

## Config

```ts
{
  rollers: [{
    id: 'log.a',
    laneId: 'ravine',              // optional; defaults to the id. Rollers may share a lane
    kind: 'LOG',                   // LOG (default), BARREL, any UPPER_SNAKE kind; view and copy only
    start: { x, y, z },            // where the roller touches the ground at the lane start
    path: [{ x: 12, y: 0, z: 0 }], // 1 to 8 waypoint offsets from start; one waypoint = straight lane
    speed: 2,                      // 0.5 to 4 m/s (default 2)
    radius: 0.3,                   // 0.15 to 0.8 m; height is 2 x radius (default 0.3)
    width: 3,                      // 0.5 to 8 m across the lane, the log's length (default 3)
    telegraphSeconds: 2,           // 1.5 to 10 s warning before every roll (default 2)
    restSeconds: 2,                // 0 to 60 s despawned pause between rolls (default 2)
    startDelaySeconds: 0,          // 0 to 120 s dormant before the first cycle (stagger shared lanes)
    route: 'REQUIRED',             // or OPTIONAL (default)
    safeLane: { minX, maxX, minZ, maxZ }, // required on REQUIRED routes: the alcove
    checkpointId: 'cp.alcove',     // recovery fallback; the latest checkpoint reached wins
    messageKey: 'hazard.log.bump', // kind, localizable; never a damage message
    enabled: true,                 // false: inert (always REST, no events, no contact)
  }],
  recoveryCooldownSeconds: 1.5,    // 0.5 to 10 s before the same roller may ask again
}
```

The capability requires `gameplay.checkpoints`. At most 16 rollers per Area; a lane is 1 to 120 m
long.

## The cycle

For `u = time - startDelaySeconds` (dormant while `u < 0`), one cycle is
`restSeconds + telegraphSeconds + laneLength / speed` seconds:

| Phase | What happens | Visible |
|---|---|---|
| `REST` | Despawned at the lane start. Optional pause. | No |
| `TELEGRAPH` | The roller shows at the lane start (the view plays its creak and dust). Cannot touch. | Yes |
| `ROLLING` | The roller travels the lane at `speed`. Can touch. | Yes |

Every roll, including the first, is preceded by a telegraph of at least 1.5 s (enforced in
validation). The initial state is REST, so the first telegraph is always announced even with no
rest and no delay.

## Deterministic state

`rollerStateAt(spec, lane, time)` is pure: no history, no clock, so the same time gives the same
`RollerState` on every device and in tests. It returns `phase`, `secondsToRoll` (view animation
only; never show a countdown), `distance`, `position` (the roller's base), `heading` (yaw of the
leg, `atan2(dx, dz)`, so +x is pi/2 like the controller), `rollAngle = distance / radius` (radians
about the axis across the lane) and `visible`. The lane is built with `createPathMotion` in `ONCE`
mode and read with `motionOffset` from `pathMotion.ts`, so waypoint maths is shared with moving
platforms.

## Events and state for the view

Declared in `GameplayPresentationEventMap`, like `BreakableBroken`:

- `RollerTelegraphed { rollerId, laneId, kind, secondsToRoll, steadyWarning }` on entering
  TELEGRAPH. `steadyWarning` is true under reduced motion: draw a steady mark, not a blink.
- `RollerStarted { rollerId, laneId }` on entering ROLLING.
- `RollerEnded { rollerId, laneId }` when it reaches the lane end and despawns; every roll ends
  with it, also with `restSeconds: 0` when the next warning follows at once. On region play the
  engine bridge forwards all three roller events to the host bus unchanged.

`RollersService.states()`, `stateOf(id)` and `specOf(id)` give the renderer the live state each
frame (`RollerComponent` holds it in the world).

## Contact

A touch is a hazard contact. While ROLLING, if the child's feet are below the roller's top (a jump
that clears a low log is not a touch), inside its oriented footprint (radius along the lane,
`width` across it, plus a 0.25 m body margin) and not inside `safeLane`, the engine emits
`HazardRecoveryRequested { hazardId: rollerId, hazardKind: kind, reason: 'HAZARD', checkpointId,
position, yaw, messageKey }`. The standard engine recovers the child to the checkpoint and
reports one `PlayerRecovered { reason: 'HAZARD', checkpointId, hazardId }`.

**Decision: recovery, not push-back.** The design asks for "a bump back to the nearest alcove",
which is the existing recovery to a checkpoint (author the alcoves as checkpoints). A push-back
needs controller velocity changes that could shove a child into water or off a ledge and would be
a second punishment path. Recovery is no damage, no lives, no scoring effect and never a wrong
answer.

Note: the recovery target is the **latest checkpoint reached**, else `checkpointId`, the same
rule as every hazard. To make the alcoves the return points, mark them as checkpoints the child
reaches on entering them.

## Reduced motion and the platforming setting

Reduced motion does not slow rollers, because that would change a time-keyed schedule mid-run.
The accommodations are the steady warning flag and `enabled: false`, which a Relaxed setting
(ER-06, ADR-077) can apply when the host builds the config. A disabled roller has no events, no
contact and a `REST` state.

## Validation

`validateRollersConfig` reports (as `ValidationIssue[]`): count over 16, duplicate ids, a warning
under 1.5 s, speed, radius, width and waypoint limits, a lane shorter than 1 m or longer than
120 m, a bad `kind`, a non-boolean `enabled`, and a `REQUIRED` roller with no `safeLane` or with a
`safeLane` that overlaps the lane (the lane's centre line is sampled every 0.25 m and grown by
half the width). `validateGameplayLayout` (pass `rollers`, `checkpoints`, `hazards`) also refuses
a `checkpointId` that does not exist and a roller id shared with a hazard id.

## Limits

Rollers do not collide with the world or other bodies: authors keep lanes clear of solids. A
roller is never ridden, pushed or stood on. Swings and vines are not covered (ER-12).

## On the engine bridge (region play)

With a host scene the bridge draws each roller (`bridgeMoverViews.ts`): a log (a cylinder of the
authored `radius` across the lane, `width` long) that follows the engine's derived position,
heading and roll angle and is visible only while TELEGRAPH or ROLLING, and a ground strip along
every lane leg, shown from the warning to the end of the roll. The strip pulses during the
warning and is steady under reduced motion. The view never changes contact or recovery.
