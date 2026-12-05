# Breakable objects (`gameplay.breakables`)

- **Status:** Implemented (`main`): merged to `main` in #140 (`10f7fc72`, 2026-11-29); not owner-accepted.
- **Last reviewed:** 2026-11-28
- **Source:** `game/src/components/breakables.ts`, tests in `breakables.test.ts`

An opt-in component: a solid box that stays until it is broken, then is gone. With no
`gameplay.breakables` in an Area, nothing changes: no new events, no new colliders, and
collectibles behave exactly as before. The engine emits events only; it never grades or awards
progress. A revealed collectible still claims through the ordinary `collectible.collected`.

## Config

```ts
{
  breakables: [{
    id: 'crate.c1',                 // also the collider id (JUMPABLE), and the supportId when stood on
    position: { x, y, z },          // bottom centre
    size: { x, y, z },              // 0.2 to 4 m per axis
    breakBy: ['STOMP', 'ACTION'],   // default both
    removesColliders: ['rock.a'],   // up to 8 named colliders removed on break (a hidden passage)
    reveals: ['coin.c1'],           // up to 8 collectible ids hidden and uncollectable until break
    interactRadius: 2,              // ACTION reach from the box edge on x/z, 0.5 to 6 m
    cue: 'sfx.crate.break',         // optional sound cue id; the host reads it with BreakablesApi.specOf
  }],
  alreadyBroken: ['crate.c3'],      // host restore: these start gone (no event, no collider)
}
```

The capability requires `gameplay.collectibles` (installed first, with its defaults if not
configured).

## Breaking

- **STOMP: a landing.** The canonical `PlayerTransform` was not grounded on the previous
  simulation step and is grounded with the breakable as `supportId` on this one (the bridge's
  `engine:` prefix is understood). Walking into a side, a head bump from below, standing still on
  it, and **stepping up** onto a low breakable (grounded before and after, within the controller's
  step height) never break it. Jumping onto it, or dropping onto it, always does. The first step
  of a runtime is never a landing.
- **ACTION.** `BreakablesService.requestBreak(id)`, the same service route chests and doors use
  (the host's interact button calls the focused entity's service). Results: `BROKEN`,
  `ALREADY_BROKEN`, `NOT_BREAKABLE_BY_ACTION`, `TOO_FAR`, `UNKNOWN`. Reach is `interactRadius`
  from the box edge on x/z and the feet within 0.75 m of its height range.
- It breaks once. The broken state lives for the visit only; the host persists it and passes
  `alreadyBroken` next time. The engine stores nothing.

## On a break

1. The box collider and every `removesColliders` entry are removed (a collider flagged `gate` is
   never removed: a `BREAKABLE_REFUSED_GATE` diagnostic is recorded).
2. Revealed collectibles become visible and collectable (`CollectiblesApi.setHidden`, `isHidden`).
3. The presentation event `BreakableBroken { breakableId, by: 'STOMP' | 'ACTION' }` is emitted
   on the engine runtime bus (declared in `GameplayPresentationEventMap`). On region play the
   engine bridge forwards it to the host bus unchanged (`FORWARDED_GAMEPLAY_EVENTS`). The host
   hides the crate mesh and plays the cue.

A child standing on it when it breaks loses the support and falls or settles through normal
movement rules: no teleport, no recovery event.

## Validation

`validateBreakablesConfig` reports limits (count 128, size, links 8, radius) and readable
problems (duplicate ids, a breakable removing itself, empty or unknown `breakBy`, `alreadyBroken`
naming no breakable). `validateGameplayLayout` (pass `breakables`, `collectibles`, `doors`,
`platforms`) additionally refuses a breakable whose `removesColliders` names a door or a
`REQUIRED` platform (required routes never depend on a breakable), a breakable id that collides
with a door or required platform id, and `reveals` naming a collectible that does not exist.

## On the engine bridge (region play)

- **View:** with a host scene the bridge draws each breakable as a crate box at its authored box
  and hides it once broken (`bridgeMoverViews.ts`). If the Area also places an entity whose id is
  the breakable's id (a PROP with a model, no collider of its own: the breakable's box is the
  collider), the bridge draws nothing for it and hides that entity's root (`entityRoot`) instead.
- **ACTION:** the host's interact button on a focused entity whose id is a breakable's calls
  `requestBreak` (`interceptInteract`). With nothing in focus (a crate the bridge draws has no
  placement to focus), the press breaks the nearest unbroken breakable in reach that allows
  ACTION (`interceptUnfocusedInteract`). Reach (`interactRadius` from the box edge) and `breakBy`
  are checked by the engine. Stomps need nothing extra.
- `BreakableBroken` reaches the host bus (forwarded) for the cue.
