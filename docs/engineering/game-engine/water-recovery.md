# Water entry and nearest recovery (`gameplay.hazards`, ER-09)

- **Status:** Implemented (`main`): merged to `main` in #153 (`dec34963`, 2026-11-29); not owner-accepted.
- **Last reviewed:** 2026-11-29
- **Source:** `game/src/components/hazards.ts`, `registerGameplayComponents.ts`, tests in
  `game/src/components/waterRecovery.test.ts` and `game/src/engine/waterRecovery.engine.test.ts`

Two opt-in additions to the existing `gameplay.hazards` capability, for the Crocodile Creek
slice (a splash, and a kind return to the nearer bank). A hazard config with neither field
behaves exactly as before: same events, same payloads, same recovery target. The engine only
emits events and moves the child; it never grades, awards or counts anything.

## 1. Splash: `surface: 'WATER'`

```ts
hazards: [{ id: 'creek', kind: 'WATER', surface: 'WATER', rect, checkpointId, messageKey }]
```

Entering a static hazard that sets `surface: 'WATER'` emits, once per entry (the child must
leave the volume before it can fire again):

```ts
PlayerEnteredWater { hazardId: string; position: { x, y, z } }   // where the feet entered
```

`kind` alone does not opt in (existing `kind: 'WATER'` hazards emit nothing new). It is a
component-level presentation event declared in `GameplayPresentationEventMap`
(`game/src/components/common.ts`), like `HazardRecoveryRequested` and `BreakableBroken`, so it is
not in `EnginePresentationEventMap`. On region play the engine bridge forwards it to the host bus
unchanged (`FORWARDED_GAMEPLAY_EVENTS`; the React `WorldEngineEventMap` declares the same payload,
checked by `engineEventParity.test.ts`). The exit is the ordinary
`HazardRecoveryRequested` then `PlayerRecovered`; nothing duplicate is added. A hazard switched
off by `inactiveWhenSignalId` emits nothing.

## 2. `recovery: 'NEAREST_POINT'`

```ts
{
  recovery: 'NEAREST_POINT',                 // default 'LATEST_CHECKPOINT' (unchanged)
  recoveryPoints: [{
    id: 'bank.east',
    afterCheckpointId: 'cp.mossy-bank',      // the checkpoint this point belongs after
    position: { x, y, z }, yaw, label,       // ground level, read aloud
    requiresSignalId: 'sig.stone3',          // optional: a candidate only while the signal is on
  }],                                        // up to 32
}
```

Recovery points are refused unless `recovery` is `NEAREST_POINT`. Recovery stays one
configuration for the whole area (it is read by every hazard of that capability).

**Selection.** The anchor is exactly what `LATEST_CHECKPOINT` would use: the furthest reached
checkpoint of the current course (GE-L13), else the hazard's own `checkpointId`. Candidates are
the anchor itself plus the recovery points whose `afterCheckpointId` is that anchor (and whose
signal, if any, is on). The nearest candidate wins; ties go to the anchor, then authored order.
`HazardRecoveryRequested` carries the chosen position and yaw, `checkpointId` stays the anchor,
and `recoveryPointId` is added only when a point (not the checkpoint) was chosen. So the one
`PlayerRecovered { reason: 'HAZARD', checkpointId, hazardId }` keeps its shape.

**Distance.** Horizontal (x/z) distance from the **last grounded position** outside every
hazard volume. The child fell in from there, so the bank they jumped from or toward is nearest
to it; the splash spot (mid-creek, or carried by a jump) and the water depth say nothing about
which bank is closer. Before any grounded position is known, the entry position is used.

**GE-L13 (never backwards within a course).** Not broken: points are only candidates while
their anchor checkpoint is the one recovery would use, so reaching a later checkpoint retires
every point anchored earlier, however near it is, and a point anchored to an unreached later
checkpoint is never used (no skipping ahead). The nearest rule only chooses within the current
stretch (between the latest checkpoint and the next). Moving to another course changes the
anchor as before. Nothing is added to the checkpoint order or `reachedIds`.

**Never a moving platform.** Layout validation (below) rejects a point lying on a moving,
falling, bouncing or spinning platform's path, and at runtime a candidate for which
`PlatformsApi.isSafeGround` is false (on the top of a present unstable platform right now) is
skipped. If every point is skipped the anchor checkpoint is used (checkpoints are already
validated to be at ground level).

## Validation

`validateHazardsConfig`: `surface` is `WATER`; `recovery` is one of the two modes; at most 32
recovery points; ids unique and semantic; label non-empty; `yaw` within one turn;
`recoveryPoints` only with `NEAREST_POINT`. All problems come back as `ValidationIssue[]`.

`validateGameplayLayout` (pass `hazards`, `checkpoints`, `platforms`): the `afterCheckpointId`
must exist; a point must not be on an unstable platform. "On" is checked along the whole swept
path (every segment sampled every 0.25 m, not only the waypoints), within the platform footprint
and 0.5 m above its top (exported as `pointOnUnstablePlatform`); a point must not lie inside a
static hazard volume below its `belowY`. The existing checkpoint-on-platform check is unchanged.

## Known limits

- The runtime platform guard only sees a platform that is under the point at the moment of
  recovery; the authored guarantee is the layout validation.
- Presentation of the splash (particles, sound, the creek message) is the host's; nothing in
  the engine plays it.

## On the engine bridge (region play)

With a host scene the bridge draws a default splash on `PlayerEnteredWater`
(`bridgeWaterSplash.ts`): a ring on the water at the entry point that widens and fades over
0.6 s (under reduced motion it only fades), at most four at once. The host may add its own sound
or effect on the forwarded event. The recovery is unchanged.
