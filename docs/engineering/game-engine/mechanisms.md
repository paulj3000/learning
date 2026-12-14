# Discrete-state mechanisms (ER-11)

- **Status:** Implemented on `feature/lai-11-game-engine-mechanics` (LAI 11, 2026-12-07), awaiting
  integration review. Owner decision D-GE-2.
- **Scope source:** [engine-initiative-requirements.md](engine-initiative-requirements.md) §1
  ER-11; [capability-matrix.md](capability-matrix.md), the discrete-state mechanisms row.
- **Code:** `game/src/components/mechanisms.ts` (capability `gameplay.mechanisms`, opt-in), tests
  in `game/src/components/mechanisms.test.ts`.
- **Consumers:** Treasure Rush 2.0 temple blocks; Storykeeper Castle CR-1 bookcases, shelf doors
  and clock hands; Firepeak crystal mirrors (FP-N3 draws its beam over this state); North Pole
  observatory mirrors.

## What it does

A mechanism is a prop made of one to eight box parts. It has a small number of discrete states
(steps) and moves between neighbouring steps one at a time:

| Kind | Steps | A step is |
|---|---|---|
| `ROTATE` | 2 to 4 (default 4) | a quarter turn about `pivot` (+Y), in `turnDirection` (+1 is the turntable sense in `platforms.ts`) |
| `SLIDE` | one per entry in `stops` (2 to 8) | a straight slide from one stop offset to the next |

At the last step a mechanism either wraps (`atEnd: 'WRAP'`, only a four-step turn, which keeps
turning the same way) or comes back down (`'BOUNCE'`, the default for slides and two- or
three-step turns).

## Driving it

It reuses the signal board (`components/common.ts` `SignalBoardService`), so switches and plates
in `components/triggers.ts` drive it without knowing it exists:

- `advanceSignalId`: each change of the signal asks for one step (`advanceOn: 'CHANGE'`, the
  default, so every switch toggle turns it once), or only each rising edge (`'RISE'`, for plates).
- `followSignalId`: a two-step mechanism sits at step 1 while the signal is on and step 0 while
  it is off (a bookcase that opens with its switch). The signal at install sets the start state
  without an event.
- `MechanismsService`: `advance(id)` and `setStep(id, step)` for a puzzle layer.

Requests are queued (up to eight; a further request is dropped with a `MECHANISM_QUEUE_FULL`
diagnostic warning) and taken one step at a time on the fixed `dt`, so the same
inputs give the same steps on every device. A step lasts `stepSeconds` (0.2 to 4, default 0.8);
under reduced motion it lasts `stepSeconds / 0.6` (the shared `REDUCED_MOTION_SPEED_SCALE`).

## Colliders follow the state

Turns are quarter turns only, so every state's collider is an axis-aligned box: a part's offset
is turned exactly about the pivot and its width and depth swap on an odd step. There are no
rotated boxes. Each part is one collider, id `mechanism:<id>#<part>`, of `colliderKind` `SOLID`
(default) or `JUMPABLE`. The old state's colliders stay while the step plays; when it ends each
part's collider moves to the new state. `boxesAt(id, step)` returns the boxes of any state.

## Resume

- A `followSignalId` mechanism resumes silently: its signal at install sets the step, the
  colliders are placed at that step, and no event is emitted (tested).
- Every other mechanism starts at `initialStep`. A host that restores a saved step by calling
  `setStep` or re-sending signals plays each step again, with its events, from `initialStep`; it
  does not start silently at the saved step. A silent restore (an install-time step from the
  host) would be an additive API and is not in this slice. Until then a realm that must resume a
  turned mechanism silently drives it with `followSignalId`.

## Never traps the child

- When a step starts, the engine works out the axis-aligned bounds of the space each part sweeps
  through (both end boxes, and for a turn the arc of every corner). If the child's body (the doors'
  `BODY_CLEARANCE` and body height) is in it, the engine asks the host to move the child to a safe
  point: `MechanismSafeMoveRequested { mechanismId, position }` on the bus and, once, from
  `consumeSafeMove()` (the same pull style as `PlatformsApi.consumeLaunch`). It holds one request:
  a later one in the same step replaces it, and the bus still carries every request. The engine
  does not write the player transform; the movement system does.
- The safe point is the authored `safePoint`, or by default the nearest point just outside the
  swept bounds at the child's height. Validation rejects an authored safe point inside any of the
  mechanism's own swept spaces, and the layout check rejects one on a moving, turning, falling or
  bouncing platform (the checkpoint rule) or in another mechanism's swept space.
- The `doors.ts` rule: a part's new collider is placed only when the child no longer overlaps it.
  Until then the part has no collider, the mechanism is `SETTLING`, its queue waits and the safe
  move is asked again every second. The same holds at install.
- A child standing on top of a part is not in its swept space; if the part turns or slides away
  they fall normally. Carrying a rider (CR-1 "act as lifts") is out of scope; such a mechanism must
  sit on an `OPTIONAL` route.

## Events

Presentation only, never a claim. Both are declared on `GameplayPresentationEventMap` in
`components/mechanisms.ts` (like the roller events), outside the island-map parity test:

| Event | Payload | When |
|---|---|---|
| `MechanismRotated` | `{ id, step, yawDegrees, seconds }` | a quarter turn to `step` starts; `yawDegrees` is the continuous turn once there (a wrap from step 3 to 0 reaches 360, not 0) |
| `MechanismMoved` | `{ id, step, offset, seconds }` | a slide to stop `step` starts; `offset` is that stop from the pivot |

`MechanismSafeMoveRequested` is a component event (`GameplayPresentationEventMap`). For drawing
between events, `yawOf(id)` and `offsetOf(id)` ease linearly through a step and `snapshot()` lists
every mechanism.

## Configuration

```ts
{
  mechanisms: [
    {
      id: 'castle.bookcase',
      kind: 'SLIDE',
      pivot: { x: 4, y: 0, z: -2 },
      parts: [{ offset: { x: 0, y: 0, z: 0 }, size: { x: 2, y: 3, z: 0.5 } }],
      stops: [{ x: 0, y: 0, z: 0 }, { x: 2.2, y: 0, z: 0 }],
      followSignalId: 'switch.bookcase',
      stepSeconds: 1.2,
      safePoint: { x: 4, y: 0, z: 0.5 },
    },
  ],
}
```

## Out of scope

The FP-N3 beam visual, CR-1 lift behaviour beyond the state model, realm content and any new
dependency.

## Follow-up outside this package

`MechanismRotated`, `MechanismMoved` and `MechanismSafeMoveRequested` are component presentation
events (`GameplayPresentationEventMap`), not engine contract events, so the island-map runtime
does not have to declare them: `engineEventParity.test.ts` requires host parity only for the
engine contract events and for the component events a host forwards. A host that forwards them
adds them to `FORWARDED_GAMEPLAY_EVENTS` (`react/src/features/game-engine/bridge/engineBridge.ts`),
declares the same payloads in `worldEngineEvents.ts` (the TR2 parity test then holds it), and
moves the child from `consumeSafeMove()`. No realm adopts the capability in this slice.
