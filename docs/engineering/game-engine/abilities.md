# Zone-scoped abilities (`gameplay.abilities`)

- **Status:** Implemented (`main`): merged to `main` in #152 (`3fc1cd97`, 2026-11-29); not owner-accepted.
- **Last reviewed:** 2026-11-29
- **Source:** `game/src/components/abilities.ts`, tests in `abilities.test.ts`,
  `game/src/engine/abilities.engine.test.ts` and
  `game/src/movement/firstPersonController.jumpOverride.test.ts`

An opt-in component: a pickup (an existing collectible) grants an ability, and while the child is
inside any of that ability's authored zones a movement override applies. Today the only override is
`jumpHeight` (the Bouncing Coconut); the override object is open so speed or pickup radius can be
added later without changing the shape around it. With no `gameplay.abilities` in an Area nothing
changes: no service, no events, and the controller is never touched (a test proves the default jump
is unchanged). The engine never grades; it reports facts and exposes the override.

## Config

```ts
{
  abilities: [{                       // at most 8
    id: 'coconut',
    grantedBy: 'pickup.coconut',      // a collectible id; one ability per pickup
    zones: [{                         // 1 to 8 axis-aligned boxes on the feet position
      minX, maxX, minZ, maxZ,         // x/z via components/geometry.ts rectContains
      minY, maxY,                     // optional feet height range (default: any height)
    }],
    override: { jumpHeight: 2 },      // 0.2 to 2.5 m (JUMP_LIMITS); the only key today
  }],
  alreadyGranted: ['coconut'],        // host restore: owned from the start, no event
}
```

The capability requires `gameplay.collectibles`. `validateGameplayLayout({ abilities, collectibles })`
reports a `grantedBy` that is not a real collectible.

## Rules

- **No timer.** An ability never expires by time while the child is inside its zones, and no API or
  event exposes a remaining time. The only time constant is the fade below.
- **Ownership lasts for the session, re-entry reapplies.** The first pickup emits `AbilityGained`
  once. After leaving, coming back into a zone applies the override again with no new pickup and no
  second `AbilityGained`. Reason: the child earned it; making them re-collect it after every hazard
  recovery or exploration would punish, and a fixed pickup can be collected only once per visit
  anyway. The engine stores nothing across visits: the host persists ownership and passes it back
  as `alreadyGranted` (silent).
- **Enter: instant. Leave: a short fixed fade.** Entering applies the full override on that step.
  Leaving every zone emits `AbilityEnded { reason: 'LEFT_ZONES' }` and fades the override back to
  the configured movement over `ABILITY_FADE_SECONDS` (0.5 s, fixed, not authorable). This is a
  blend, not a countdown: it only runs after the child has left, and re-entering restores full
  weight at once.
- **Recovery.** A `PlayerRecovered` (hazard, fall, respawn) withdraws every active ability at once
  with no fade and emits `AbilityEnded { reason: 'RECOVERED' }`. Ownership is kept. If the respawn
  point is inside a zone the override applies again on the next step, silently.
- **Event pairing.** `AbilityEnded` closes every active period. A period opens with `AbilityGained`
  (first pickup) or silently on re-entry or after a recovery; hosts that need the live state read
  `AbilitiesApi.isActive`.
- **Several abilities.** The override with the highest `jumpHeight` among those with weight above
  zero wins, with that ability's weight.

## Events

Declared in `GameplayPresentationEventMap` (like `BreakableBroken`), so they are not in the
bridge's forwarded-name list and `engineEventParity.test.ts` is unaffected.

```ts
AbilityGained: { abilityId: string; pickupId: string }
AbilityEnded:  { abilityId: string; reason: 'LEFT_ZONES' | 'RECOVERED' }
```

## API and movement seam

`AbilitiesService` (`owns`, `isActive`, `ownedIds`, `activeIds`, `movementOverride()` returning
`{ jumpHeight, weight } | null`; `weight` is the fade blend from 1 to 0, not a time).

The component does not touch movement. `standardEngine.ts` installs a system
(`engine.abilityMovement`, only when the service exists) that passes the current override to the new
controller setter `FirstPersonController.setJumpHeightOverride(height | null, weight = 1)`. The
controller enforces `JUMP_LIMITS.jumpHeight` (0.2 to 2.5) and weight 0 to 1 again, returns `false`
and changes nothing on bad input, and never alters the configured jump. `effectiveJumpHeight` is the
base height blended toward the override. It applies to the next jump started (ground, coyote,
buffered, air jump); a jump already in the air keeps its launch speed. A jump-cut hop minimum never
exceeds the effective height.

## Tests

Component: validation and limits, grant once, apply inside, fade and restore outside, long stay
inside, re-entry, zone height and several zones, restore, recovery, no time-like keys in any API
or event, no capability means no change. Engine: a real controller jumps about 2 m inside the zone
and about 1.2 m outside, a hazard recovery ends the override, default jump untouched. Controller:
override, clear, blend and limits.

## On the engine bridge (region play)

On region play the live controller belongs to the host. After each bridge tick the bridge reads
`AbilitiesService.movementOverride()` and calls the host's `setJumpHeightOverride(height, weight)`
(`WorldExtensionContext`, `LocationBridgeHost`), and `setJumpHeightOverride(null)` once when no
ability is active (and on dispose). The host's PlayerRecovered (a fall, or the bridge's own hazard
recovery) is relayed into the bridge runtime, so a recovery withdraws abilities at once there too.
`api.support.jumpOverride` reports the hook; without it the bridge warns
`HOST_JUMP_OVERRIDE_UNSUPPORTED`.
