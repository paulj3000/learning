# OIE — LWE Integration Contract (oie-lwe.v0)

**Date:** 2026-12-17
**OIE branch:** `feature/OIE-00-object-interaction-engine`
**LWE branch:** `feature/LWE-00-living-world-engine`
**Ticket:** OIE-14 (follow-on, depends on OIE-00 and LWE-00)

## Purpose

LWE manages world-state changes (repairs, unlocks, seasonal events). Some world-state transitions should lock or unlock interactable objects, reveal hidden objects, or remove interacted objects from the world. This contract defines how LWE updates OIE state without bypassing the component service state machines.

## Contract

### Locking/unlocking an interactable via world change

LWE calls the component's own lock API, which propagates the lock state to OIE as a side effect:

```typescript
// Preferred: use the component service so the component's state machine stays authoritative
ChestsService.lock('chest-bridge-hidden');
// chests.ts calls oie.update('chest-bridge-hidden', { locked: true }) internally

// If no component lock API: call oie.update directly for prompt-layer annotation only
const oie = runtime.services.get(InteractableRegistryService);
oie?.update('sign-bridge-broken', { locked: true, lockedReasonKey: 'bridge_not_repaired_yet' });
```

### Registering a newly revealed object

When a world change makes an object interactable that did not exist at area load time:

```typescript
oie?.register({
  id: 'chest-reward-revealed',
  type: 'CHEST',
  position: { x: 12, y: 0, z: -4 },
  focusRadius: 2.5,
  verb: 'Open',
  label: 'Reward Chest',
  questRef: 'quest.pbb.repair-complete',
});
```

### Removing a world object

When a world change removes an object entirely (consumed, broken, used up):

```typescript
oie?.unregister('chest-reward-revealed');
```

### Reacting to completed interactions

```typescript
runtime.events.on('InteractableActionResult', ({ id, result, lifecycleState }) => {
  if (lifecycleState === 'COMPLETED') {
    // apply world-state change — but do NOT award progress here
    // progression claims are submitted through the Django claim channel
  }
});
```

## Invariants

- LWE MUST NOT evaluate interaction correctness or award progress from `InteractableActionResult` events; all progression is server-authoritative.
- LWE MUST use component lock APIs (e.g., `ChestsService.lock`) when they exist; `oie.update()` is for prompt-layer annotation only when no component API covers the case.
- `lockedReasonKey` MUST reference an authored key in the i18n resource bundle, not a free-text string.
- LWE MUST NOT block interaction by withholding OIE registration; use `locked: true` with an appropriate `lockedReasonKey` instead.
- Registering an object in OIE does not create a component entity. LWE is responsible for ensuring the component (chest, door, etc.) is also installed before registering in OIE.
