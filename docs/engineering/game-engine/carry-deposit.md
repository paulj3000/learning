# Carry and deposit (ER-10, first slice)

Status: implemented on `feature/lai-11-game-engine-mechanics` (GE-ER-10, owner decision D-GE-2,
2026-12-07), waiting for integration review. Source of scope:
[engine-initiative-requirements.md](engine-initiative-requirements.md) §1 ER-10 and
[capability-matrix.md](capability-matrix.md), the carry row and recommendation 3 (the first slice
agreed with LAI 01 on 2026-12-01).

Consumers: Pirate Builder Bay J2/J3 (#270, #207), TR2 Shipwreck, Castle Phase 3, Firepeak Phase 4,
North Pole Phase 4.

## What it is

An opt-in capability, `gameplay.carry` (`game/src/components/carry.ts`). With no `gameplay.carry`
in an Area nothing changes and none of its events exist.

Every carriable is a movable world object (`WorldObjectComponent`, `components/triggers.ts`), so
pressure plates and `SOCKETS` puzzles sense it where it rests. While held it rides on the avatar
and is flagged `held: true`; a held object presses no plate and fills no socket
(`restingWorldObjects`). The component adds **no collider**, held or resting.

## Config

```ts
{
  objects: [{ id: 'plank.a', spawn: { x: 0, y: 0, z: 0 }, pickupRadius: 1.5 }],
  zones: [{
    id: 'zone.build', position: { x: 10, y: 0, z: 0 },
    halfX: 1, halfZ: 1, height: 2.5,       // feet from position.y - 0.5 to position.y + height
    accepts: [],                           // object ids; empty = any carriable (a fit, not a grade)
    capacity: 1, autoDeposit: true,
  }],
  holdHeight: 1.2,                         // metres above the feet a held object rides
  alreadyDeposited: [{ objectId, zoneId }] // host-restored deposits, silent
}
```

Validation refuses an object no zone takes, `accepts` naming an unknown object, a non-integer
capacity, an invalid `alreadyDeposited` entry and a spawn inside an auto-deposit zone that takes
the object (picking it up would deposit it at once). The layout check (`validateLayout`) refuses a
spawn inside a hazard rect and a zone overlapping one.

## Service: `CarryService`

| Member | Result |
|---|---|
| `pickUp(objectId)` | `PICKED_UP`, `TOO_FAR`, `HANDS_FULL` (one at a time), `DEPOSITED` (only the host releases it), `UNKNOWN` |
| `drop()` | `DEPOSITED` when the child stands in a zone that takes it and has room; otherwise `RETURNED` to spawn; `NOT_HOLDING` |
| `returnToSpawn(objectId)` | Host request from held or deposited: `RETURNED`; `ALREADY_AT_SPAWN` (no event); `UNKNOWN` |
| `heldObjectId()`, `statusOf(id)`, `depositedIn(zoneId)` | `AT_SPAWN`, `HELD` or `DEPOSITED` with the zone |
| `objectsInReach()` | Free objects the child can pick up now, nearest first (for a focus prompt) |

## Events

Declared once in `game/src/contracts/engineEvents.ts` (`EngineCarryEventMap`,
`ENGINE_CARRY_EVENT_NAMES`) and merged into `GameplayPresentationEventMap` by the component.
`game/src/contracts/carryEvents.test.ts` keeps both declarations identical. They are presentation
events: **no claim, no award, no grade**.

| Event | Payload | When |
|---|---|---|
| `ObjectPickedUp` | `{ objectId }` | Once per pick-up |
| `ObjectDeposited` | `{ objectId, zoneId }` | Exactly once per deposit; never re-sent while it stays |
| `ObjectReturned` | `{ objectId, reason: 'RECOVERY' \| 'HOST' \| 'DROPPED' }` | Once per return to spawn |

They are deliberately **not** in `EnginePresentationEventMap`: the island-map parity test
(`react/src/features/island-map/three/engineEventParity.test.ts`) requires every event there to
exist on the island-map bus, and no island-map runtime carries objects.

## Rules

- **Deposit counts once.** A deposited object stays put until the host returns it; staying in,
  leaving and re-entering the zone send nothing. After a host return a new deposit is a new event.
- **Recovery never loses the object.** `PlayerRecovered` or `HazardRecoveryRequested` while holding
  returns it to its spawn. A host respawn that emits neither leaves the object held. Letting go
  outside a zone that takes it returns it too, and so does disposing the capability (silently, with
  no event). An object rests only at its spawn or in a zone, and neither may be in a hazard.
- **The engine never decides correctness.** PBB J3: Django rules a plank does not fit, and the host
  calls `returnToSpawn(objectId)`.
- **A non-jump route exists while carrying.** Carrying changes no movement setting (no override,
  no slow-down, no jump lock). Realm tests prove the walking route with
  `carryRouteIssues(config, walkInput, start)`: from the start, every object is reachable within
  its pickup radius and so is at least one zone that takes it, on the same no-jump search a guided
  tap uses (`navigation/reachability.ts`).
- **No standing on carried objects.** No collider is ever added. "Stand on a carried crate" is a
  collision-model change and needs its own engine decision (and an ADR if it adds dynamic colliders
  tied to the player).

## Not in this slice

- Host wiring: the island-map `WorldEngineEventMap` declarations, the engine bridge forwarding
  (`FORWARDED_GAMEPLAY_EVENTS`) and the react parity check for the forwarded carry events live in
  `react/` (outside this ticket's paths).
- Setting an object down anywhere (it returns to spawn instead), several held objects, throwing.
- Realm content, manifests and React puzzle layers.
- A seating puzzle such as Storykeeper Castle's (LAI-14 review): it needs a rest point per slot in
  a zone and lets a seated piece be lifted out again. Here a zone rests every object at its one
  position, and only the host releases a deposit. Both are additive changes for a later slice.
