# OIE — NBDE Integration Contract (oie-nbde.v0)

**Date:** 2026-12-17
**OIE branch:** `feature/OIE-00-object-interaction-engine`
**NBDE branch:** `feature/NBDE-00-npc-behavior-dialogue-engine`
**Ticket:** OIE-13 (follow-on, depends on OIE-00 and NBDE-00)

## Purpose

NBDE directs NPC dialogue at the object the player is currently focused on (e.g., Chatty saying "Try opening that chest!"). This contract defines how NBDE reads OIE state without coupling to individual component types and without passing child data through interaction events.

## Contract

### Reading the focused object for dialogue context

```typescript
const oie = runtime.services.get(InteractableRegistryService);
const focusedId = oie?.focusedId();
const spec = focusedId
  ? oie?.snapshot().find(s => s.id === focusedId)
  : null;
// Pass to dialogue template: spec.type, spec.label, spec.educationalRef
// Do NOT pass: child profile data, session state, or answer history
```

### Supplying context to Chatty's dialogue template

NBDE passes only authored metadata to the companion AI context:

```typescript
const dialogueContext = spec
  ? { objectType: spec.type, objectLabel: spec.label, educationalRef: spec.educationalRef ?? null }
  : null;
// modelInput does NOT include child id, child name, free text, audio, or answer history
```

### Triggering an interaction from NPC dialogue

```typescript
// Chatty says "Open it!" — NPC triggers the interaction
emitPresentation(runtime, 'InteractableActionRequested', {
  id: spec.id,
  type: spec.type,
});
```

### Reacting to interaction results

```typescript
runtime.events.on('InteractableActionResult', ({ id, result, lifecycleState }) => {
  if (lifecycleState === 'COMPLETED') {
    // Chatty celebrates — trigger celebration dialogue line
  }
});
```

## Invariants

- NBDE MUST NOT send `educationalRef` or `questRef` values as child progress data to the AI model; they are authored content labels only.
- NBDE dialogue templates MUST handle `spec === null` (player not focused on any object).
- No child identifier, free text, or audio data passes through OIE events into NBDE's AI context.
- NBDE MUST use `InteractableRegistryService.focusedId()` for focus state; it must NOT maintain its own independent focus tracker.
