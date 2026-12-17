# Object Interaction Engine (OIE-00): Architecture and Design

**Status:** Development Complete (agent OIE-00, 2026-12-17)
**ADR:** ADR-094 (Reserved, `docs/DECISIONS.md`)
**Branch:** `feature/OIE-00-object-interaction-engine`

## 1. Problem statement

The game engine (`@lai/game-engine`) has five independent interaction patterns with no shared lifecycle:

| Component | Service | Interaction call |
|---|---|---|
| Chests | `ChestsService` | `requestOpen(id)` |
| Collectibles | `CollectiblesService` | `collect(id)` |
| Doors | `DoorsService` | `requestOpen(id)` |
| Switches | `TriggersService` | `toggle(id)` |
| Carriable objects | `CarryService` | `pickUp(id)` |

**Pain points:**
- The React host must import every service and check the focused object's type to know which one to call.
- Each component independently picks a focus radius and prompt verb with no shared source of truth.
- QPE, NBDE and LWE need to trigger interactions from quest events, NPC dialogue, and world-event signals, but cannot do so without importing every individual component service.
- No shared interaction lifecycle state (AVAILABLE, FOCUSED, INTERACTING, COMPLETED, etc.) — each component models it independently.
- The E-key / tap / gamepad confirm handler in the React host must grow every time a new interactable type is added.

## 2. Architecture audit

### 2.1 Existing interaction patterns (before OIE-00)

**Chests** (`game/src/components/chests.ts`): `ChestsCapability` registers a `ChestsService`. The host calls `ChestsService.requestOpen(id)` from an E-key handler. Focus detection: not present — the host provides its own distance check or none. Result: `ChestResult` ('OPENED' | 'TOO_FAR' | 'LOCKED' | 'UNKNOWN').

**Collectibles** (`game/src/components/collectibles.ts`): `CollectiblesCapability` registers a `CollectiblesService`. The host calls `CollectiblesService.collect(id)`. Auto-collection via proximity system is already present in the component. Focus: implicit via the same proximity system. No explicit prompt.

**Doors** (`game/src/components/doors.ts`): `DoorsCapability` registers a `DoorsService`. Host calls `DoorsService.requestOpen(id)`. Focus detection: host-side.

**Switches** (`game/src/components/triggers.ts`): `TriggersCapability` registers `TriggersService`. Host calls `TriggersService.toggle(id)`. Pressure plates are position-based (no prompt). Switches do have an `interactRadius`.

**Carriable objects** (`game/src/components/carry.ts`): `CarryCapability` registers `CarryService`. Host calls `CarryService.pickUp(id)`. `objectsInReach()` provides nearest-first ordering. No prompt system.

### 2.2 Gaps

1. No cross-component focus detection — each type needs its own distance check in the host.
2. No unified prompt system — verb and label are hardcoded per-host.
3. No `InteractionType` taxonomy — the host cannot dispatch without a type discriminant.
4. No cross-engine service contract — QPE/NBDE/LWE cannot reliably call interactions.
5. No shared lifecycle events — presentation event shapes differ per component.

## 3. Design

### 3.1 Core types

```typescript
type InteractionType =
  | 'CHEST' | 'COLLECTIBLE' | 'DOOR' | 'PORTAL' | 'SWITCH'
  | 'PLATE' | 'LEVER' | 'BUTTON' | 'VALVE' | 'MECHANISM'
  | 'CARRIABLE' | 'PUZZLE' | 'SIGN' | 'NPC_OBJECT'
  | 'REPAIR_TARGET' | 'BUILD_TARGET' | 'GENERIC';

interface InteractableSpec {
  id: string;
  type: InteractionType;
  position: Vec3Like;
  focusRadius: number;
  verb: string;
  label: string;
  questRef?: string;
  educationalRef?: string;
  locked?: boolean;
  lockedReasonKey?: string;
}

type InteractionLifecycleState =
  | 'AVAILABLE' | 'FOCUSED' | 'INTERACTING'
  | 'COMPLETED' | 'CANCELLED' | 'FAILED';
```

### 3.2 Capability

**ID:** `'oie.interactable-registry'`

The capability installs the `InteractableRegistryService` and a simulation-phase focus system. Config options: `maxFocusRadius` (default 10 m), `movementThreshold` (default 0.05 m), `idleRecheckInterval` (default 0.5 s).

### 3.3 Service API

```typescript
interface InteractableRegistryApi {
  register(spec: InteractableSpec): void;
  unregister(id: string): void;
  update(id: string, patch: Partial<InteractableSpec>): void;
  focusedId(): string | null;
  snapshot(): readonly InteractableSpec[];
  findNearest(position: Vec3Like, maxRadius?: number): InteractableSpec | null;
  reportResult(id: string, result: string, lifecycleState: InteractionLifecycleState): void;
}
```

### 3.4 Presentation events

The following events are added to `GameplayPresentationEventMap` via module augmentation in `game/src/interaction/interactableRegistry.ts`:

| Event | Payload |
|---|---|
| `InteractableFocused` | `{ spec: InteractableSpec }` |
| `InteractableUnfocused` | `{ id: string }` |
| `InteractableActionRequested` | `{ id: string; type: InteractionType }` |
| `InteractableActionResult` | `{ id: string; result: string; lifecycleState: InteractionLifecycleState }` |

### 3.5 Focus system

A `simulation`-phase system runs every tick when player movement exceeds `movementThreshold`, or at most every `idleRecheckInterval` when idle. It calls `findNearest()`, compares to the previous focused id, and emits `InteractableFocused` / `InteractableUnfocused` as needed. Locked objects can be focused (the prompt shows a lock icon); they cannot be interacted.

### 3.6 Component integration

Each component calls `runtime.services.get(InteractableRegistryService)` (not `require`; returns `undefined` if OIE is absent) and optionally calls `register/unregister/update`:

| Component | Registers at | Unregisters at | Updates at |
|---|---|---|---|
| Chests | `install()` after entity creation | teardown | `unlock()` — sets `locked: false` |
| Collectibles | `install()` for non-collected items | collection | — |
| Doors | `install()` | teardown | — |
| Switches | `install()` | teardown | — |
| Carriable objects | `install()` for AT_SPAWN items; `sendHome()` | `pickUp()`; teardown | — |

### 3.7 React host integration

**`InteractionPromptOverlay`** (`react/src/features/game-engine/interaction/`): subscribes to `InteractableFocused` / `InteractableUnfocused` events. Renders "Open [E]" style prompts. Supports keyboard / touch / gamepad input modes. Locked state shows a lock icon and reason. `aria-live="polite"`, `role="status"`. CSS Module with `prefers-reduced-motion` support.

**`useInteractAction`**: reads `focusedId()` from the registry, dispatches to the correct service based on `InteractionType`, calls `reportResult()`, fires `onActionResult` callback. Binds E-key on mount.

### 3.8 Cross-engine contracts

QPE, NBDE and LWE may:
- Call `InteractableRegistryService.focusedId()` to discover what the player is looking at.
- Call `InteractableRegistryService.reportResult()` to record a programmatic outcome.
- Emit `InteractableActionRequested` to request the host to trigger an interaction.
- Listen for `InteractableActionResult` to receive outcomes.

They must NOT call individual component services (ChestsService, DoorsService, etc.) directly — the OIE service is the stable cross-engine boundary.

## 4. Security

- No child profile data, quest answers, or correctness verdicts pass through OIE events or the registry.
- Registry entries hold only spatial and label metadata authored in the area config.
- All progression claims flow through the existing Django-graded claim channel.
- `InteractableActionResult` events are presentation events only; they drive UI, not scoring.

## 5. Accessibility

- `InteractionPromptOverlay` uses `role="status"` and `aria-live="polite"` so screen readers announce new prompts.
- Locked state is communicated textually via the reason key (not by colour alone).
- `prefers-reduced-motion` suppresses the fade-in animation.
- Touch mode shows "Tap to [verb]" instead of "[E]" hints.

## 6. Performance

- Focus check runs only when the player moves more than `movementThreshold` per tick.
- Idle recheck interval prevents constant scanning when stationary.
- Registry is a plain `Map<string, InteractableSpec>` — O(n) scan over interactables within the current area (expected < 50 objects per area).

## 7. Files

### New files

| Path | Description |
|---|---|
| `game/src/interaction/interactableRegistry.ts` | Core OIE capability, service, focus system |
| `game/src/interaction/interactableRegistry.test.ts` | Unit and integration tests |
| `game/src/interaction/index.ts` | Re-exports |
| `react/src/features/game-engine/interaction/InteractionPromptOverlay.tsx` | Prompt UI component |
| `react/src/features/game-engine/interaction/InteractionPromptOverlay.module.css` | Prompt styles |
| `react/src/features/game-engine/interaction/useInteractAction.ts` | Interaction dispatch hook |
| `react/src/features/game-engine/interaction/InteractionPromptOverlay.test.tsx` | Overlay tests |
| `react/src/features/game-engine/interaction/useInteractAction.test.ts` | Hook tests |
| `react/src/features/game-engine/interaction/index.ts` | Re-exports |

### Modified files

| Path | Change |
|---|---|
| `game/src/components/chests.ts` | OIE registration, unlock sync |
| `game/src/components/collectibles.ts` | OIE registration, unregister on collect |
| `game/src/components/doors.ts` | OIE registration |
| `game/src/components/triggers.ts` | OIE registration for switches |
| `game/src/components/carry.ts` | OIE registration, unregister on pickUp, re-register on sendHome |
| `game/src/components/registerGameplayComponents.ts` | Added `interactableRegistryCapability` |
| `game/src/components/registration.test.ts` | Added to LEGACY_ORDER |
| `game/src/index.ts` | Export interaction module |
| `game/package.json` | Added `"./interaction"` export |
| `docs/DECISIONS.md` | Reserved ADR-094 |
