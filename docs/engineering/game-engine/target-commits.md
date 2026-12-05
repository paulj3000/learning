# Target commits (TR2 ER-01)

- **Status:** Implemented (`main`): merged to `main` in #144 (`a20cdfd8`, 2026-11-28); not owner-accepted.
- **Code:** `game/src/components/targetCommits.ts`, `game/src/movement/firstPersonController.ts` (`HEAD_BUMPED`)

The opt-in capability `gameplay.targets` tells the host when the child deliberately chose a named
target. The engine reports a world fact only; it never grades, awards progress or calls AI.
Without the capability no event below exists and behaviour is unchanged.

## Component

```ts
gameplay.targets = {
  commitDwellSeconds?: number, // default 0.5, validated 0.2 to 2.0
  targets: [{ entityId: string, platformId: string, via: ('LAND' | 'BOUNCE' | 'BUMP')[] }],
}
```

`platformId` is the engine platform or collider id the child touches; `engine:` is accepted and
ignored, as `isStandingOn` does. One target per entity and per platform. The dwell can be set at
creation by providing `TargetCommitDwellOverrideService` (a number) before the capabilities install,
and at runtime with `runtime.services.get(TargetCommitsService).setCommitDwellSeconds(s)`
(returns false and changes nothing for a value outside 0.2 to 2.0). ER-06 uses these for
Relaxed 0.8, Standard 0.5 and Challenge 0.4.

## Events (`EnginePresentationEventMap`)

| Event | Payload | When |
|---|---|---|
| `PlayerLandedOn` | `{ entityId, platformId, commitMethod: 'LAND' }` | Own arrival on a `LAND` target, then grounded on it for the dwell. One per arrival |
| `PlayerBouncedFrom` | `{ entityId, platformId }` | A pad that is a `BOUNCE` target launched the child on an own arrival (also `PlayerBounced`) |
| `PlayerBumpedHead` | `{ entityId, platformId }` | The head hit the underside of a `BUMP` target while rising. Nothing for any other collider |

The `platformId` in the payload is the one authored in the config.

## Own movement versus carried

Evaluated once per simulation step (system `gameplay.targets`, order 20, after movement, platforms
and the engine's carry resync):

- An arrival is the first step the child is grounded with `supportId` equal to the target after a
  step when they were not.
- It is own when `PlayerLanded` fired that step (a landing from the air, also onto a moving
  platform), or the child's own horizontal velocity exceeded 0.05 m/s (walking or stepping on;
  `PlayerTransform.velocity` never includes platform carry).
- It is never own on a step with `PlayerRecovered`, or when the child moved more than 2 m in one
  step (a placement). A recovery also cancels a dwell in progress, and the child must leave the
  target and arrive again before it can commit.
- Otherwise it is carried (raft, turntable, lift, a platform sliding under a still child) and
  never commits.
- Leaving or losing the ground resets the dwell. A mid-air brush is never grounded, so never an
  arrival.

`PlayerBumpedHead` comes from the controller's `HEAD_BUMPED` event, raised only when a rising head
is stopped by a box. Being carried up into a box raises none.

### On the engine bridge (region play)

Region-play Areas run `gameplay.targets` on the engine bridge, beside the live controller. Landings
and bounces reach the targets through the bridge's `PlayerTransform` (`supportId`). Head bumps go
through the host hook `onHeadBumped(listener)` (`WorldExtensionContext`, `LocationBridgeHost`):
the live loop resolves the bumped box to its collider id (authored, `engine:` or live platform id)
and the bridge hands it to `TargetCommitsService.headBumped`. `api.support.headBump` reports the
hook; a host without it gets the diagnostic `HOST_HEAD_BUMP_UNSUPPORTED` when `gameplay.targets` is
installed. A `BUMP` target's `platformId` may name any collider the child can hit from below, not
only an engine platform.

### Live movement events on the engine bridge

On region play the live controller's `PlayerLanded`, `PlayerBounced` (a live bounce pad) and
`PlayerRecovered` are relayed from the host bus into the bridge runtime, so the own-movement rule
works as in the standard engine: a straight-down landing commits, a respawn onto a target never
does, and a live pad reaches a `BOUNCE` target. An event the bridge forwards to the host (an
engine platform's `PlayerBounced`) is not relayed back.
