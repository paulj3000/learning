# OIE — QPE Integration Contract (oie-qpe.v0)

**Date:** 2026-12-17
**OIE branch:** `feature/OIE-00-object-interaction-engine`
**QPE branch:** `feature/QPE-00-quest-progression-engine`
**Ticket:** OIE-12 (follow-on, depends on OIE-00 and QPE-00)

## Purpose

QPE may trigger object interactions as part of quest scripting (e.g., "open the chest to complete the quest step") and read focus state for context-aware quest prompts. This contract defines how QPE uses OIE without reaching into individual component services.

## Contract

### Reading focus state

```typescript
const oie = runtime.services.get(InteractableRegistryService);
const focusedId = oie?.focusedId(); // null if nothing focused
const spec = focusedId ? oie?.snapshot().find(s => s.id === focusedId) : null;
// spec?.type, spec?.questRef, spec?.educationalRef available as authored context
```

### Requesting an interaction

QPE emits `InteractableActionRequested` on the presentation event channel. The React host's `useInteractAction` listens for this event and dispatches to the correct service:

```typescript
emitPresentation(runtime, 'InteractableActionRequested', {
  id: 'chest-treasure-01',
  type: 'CHEST',
});
```

### Reading interaction results

```typescript
runtime.events.on('InteractableActionResult', ({ id, result, lifecycleState }) => {
  if (id === 'chest-treasure-01' && lifecycleState === 'COMPLETED') {
    // advance quest step
  }
});
```

### Quest-gating an interactable

QPE gates an object via the component's own lock API, which propagates to OIE:

```typescript
// ChestsService is authoritative for lock state; OIE reflects it
ChestsService.lock('chest-treasure-01');
// oie.update('chest-treasure-01', { locked: true }) is called by chests.ts
```

## Invariants

- QPE MUST NOT call `ChestsService`, `DoorsService`, `TriggersService`, `CollectiblesService`, or `CarryService` directly for triggering interactions; use OIE presentation events only.
- QPE MUST NOT call `InteractableRegistryService.update()` to change lock state; use the component service's lock API so the component's own state machine stays authoritative.
- `InteractableActionResult` is a presentation event only. QPE grades quest progress through its own claim channel, not from interaction results.
- `questRef` on `InteractableSpec` is an authored content label (e.g., `'quest.pbb.repair-bridge'`), not a live quest state reference.
