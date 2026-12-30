/**
 * Object Interaction Engine (OIE-00, ADR-094): centralized interactable registry and
 * interaction focus system.
 *
 * Ownership (ADR-094):
 * - This module owns: interactable registration, interaction discovery, focus selection,
 *   interaction prompts, interaction lifecycle coordination, and standardized presentation
 *   events for object highlighting.
 * - This module does NOT own: interaction execution (chests.ts, collectibles.ts, doors.ts,
 *   etc. own their own state machines), player movement, physics, quest lifecycle, scoring,
 *   navigation, NPC dialogue, persistent world-state storage, or asset storage.
 *
 * Usage: install `interactableRegistryCapability` BEFORE other gameplay capabilities in an
 * adventure config. Subsequent capabilities (chests, collectibles, doors, etc.) call
 * `runtime.services.get(InteractableRegistryService)?.register(spec)` during their install
 * to auto-register with the OIE. The focus system then finds the nearest interactable each
 * frame and emits `InteractableFocused` / `InteractableUnfocused` presentation events for
 * the React host to display interaction prompts and object highlighting.
 *
 * Interaction lifecycle (OIE-10):
 *   AVAILABLE -> FOCUSED (nearest within range)
 *   FOCUSED   -> INTERACTING (player triggers interact action)
 *   FOCUSED   -> AVAILABLE (player moves away OR another object becomes nearer)
 *   INTERACTING -> COMPLETED | CANCELLED | FAILED (via presentInteractionResult)
 *   COMPLETED | CANCELLED | FAILED -> AVAILABLE (after presentInteractionResult)
 *
 * Security: the engine never validates progression, awards rewards or completes quests.
 * It emits typed events and coordinates presentation only (ADR-020 item 6).
 *
 * Performance: the focus system uses proximity-based filtering and processes at most one
 * nearest-search per frame tick. Objects behind walls may be focused; the host may add
 * sight-line filtering via the physics raycast if needed.
 */

import { defineComponent } from '../core/entities';
import { defineService } from '../core/services';
import type { CapabilityDefinition } from '../core/capabilities';
import type { Vec3Like } from '../contracts/player';
import {
  emitPresentation,
  entityKey,
  playerPosition,
  type GameplayRuntime,
} from '../components/common';
import { configRoot, Issues } from '../components/validate';

// --- interaction types ------------------------------------------------------------------

/**
 * Canonical interaction type tags (OIE-07: standardized type registry).
 * Each maps to a default verb and presentation style.
 */
export type InteractionType =
  | 'CHEST'
  | 'COLLECTIBLE'
  | 'DOOR'
  | 'PORTAL'
  | 'SWITCH'
  | 'PLATE'
  | 'LEVER'
  | 'BUTTON'
  | 'VALVE'
  | 'MECHANISM'
  | 'CARRIABLE'
  | 'PUZZLE'
  | 'SIGN'
  | 'NPC_OBJECT'
  | 'REPAIR_TARGET'
  | 'BUILD_TARGET'
  | 'GENERIC';

/** Default interaction verbs by type (age-appropriate, localizable). */
export const DEFAULT_VERBS: Readonly<Record<InteractionType, string>> = {
  CHEST: 'Open',
  COLLECTIBLE: 'Collect',
  DOOR: 'Open',
  PORTAL: 'Enter',
  SWITCH: 'Switch',
  PLATE: 'Press',
  LEVER: 'Pull',
  BUTTON: 'Press',
  VALVE: 'Turn',
  MECHANISM: 'Use',
  CARRIABLE: 'Pick Up',
  PUZZLE: 'Inspect',
  SIGN: 'Read',
  NPC_OBJECT: 'Use',
  REPAIR_TARGET: 'Repair',
  BUILD_TARGET: 'Build',
  GENERIC: 'Interact',
};

// --- interactable spec ------------------------------------------------------------------

/**
 * Descriptor for a registered interactable object (OIE-03: centralized interaction registry).
 * Authored content ids only; no Three.js UUIDs or positions in events.
 */
export interface InteractableSpec {
  /** Stable authored content id (the same id the owning component uses). */
  id: string;
  type: InteractionType;
  /** World-space position (x/z used for proximity; y used for vertical reach). */
  position: Readonly<Vec3Like>;
  /**
   * How close the player's x/z must be for this object to be focusable.
   * The owning component also applies its own radius for execution; this radius controls
   * whether the OIE shows a prompt. Defaults to 2.5 m.
   */
  focusRadius: number;
  /** Localizable interaction verb (overrides the type default). */
  verb: string;
  /** Localizable object name shown in the prompt (e.g. "Chest", "Feather", "Bridge"). */
  label: string;
  /** Quest or objective reference (informational; the QPE owns quest state). */
  questRef?: string;
  /** Educational mechanic reference (informational; the EML owns mechanic state). */
  educationalRef?: string;
  /**
   * When true, the object shows in the prompt with a locked indicator but cannot be
   * interacted with. The owning component sets this when the interaction is not yet
   * eligible (e.g. a gated chest waiting for a challenge).
   */
  locked?: boolean;
  /** Reason key shown to the player when locked (localizable, age-appropriate). */
  lockedReasonKey?: string;
}

// --- interaction lifecycle --------------------------------------------------------------

/**
 * Formal interaction lifecycle state (OIE-10).
 * Not every interaction requires every stage; purely cosmetic interactions may transition
 * directly AVAILABLE -> FOCUSED -> AVAILABLE.
 */
export type InteractionLifecycleState =
  'AVAILABLE' | 'FOCUSED' | 'INTERACTING' | 'COMPLETED' | 'CANCELLED' | 'FAILED';

/** Runtime lifecycle record for a currently-tracked interaction. */
export interface InteractionRecord {
  spec: InteractableSpec;
  lifecycle: InteractionLifecycleState;
  /** ISO UTC timestamp when this interaction began (INTERACTING state entry). */
  startedAt?: string;
}

// --- component and presentation events -------------------------------------------------

export interface InteractableState {
  spec: InteractableSpec;
}
export const InteractableComponent = defineComponent<InteractableState>('oie.interactable');

declare module '../components/common' {
  interface GameplayPresentationEventMap {
    /**
     * OIE: a new interactable object entered focus range and is now the nearest eligible
     * interactable. The host shows an interaction prompt and highlights the object.
     */
    InteractableFocused: {
      id: string;
      type: InteractionType;
      verb: string;
      label: string;
      locked: boolean;
      lockedReasonKey: string | undefined;
    };
    /**
     * OIE: the previously focused object left focus (player moved away, object was removed,
     * or a nearer object took focus). The host hides the prompt and unhighlights.
     */
    InteractableUnfocused: { id: string };
    /**
     * OIE: the player triggered the interact action on the focused object. The owning
     * component should respond. The host dispatches this after E-key / touch / controller.
     */
    InteractableActionRequested: { id: string; type: InteractionType };
    /**
     * OIE: the host reported the result of the interaction. Used to update lifecycle state.
     * `result` is a string key (e.g. 'OPENING', 'TOO_FAR', 'LOCKED_BY_CHALLENGE').
     */
    InteractableActionResult: {
      id: string;
      result: string;
      lifecycleState: InteractionLifecycleState;
    };
  }
}

// --- service API ------------------------------------------------------------------------

export interface InteractableRegistryApi {
  /**
   * Registers an interactable object. Called by component install functions (chests,
   * collectibles, doors, etc.) when the OIE registry is present.
   * Safe to call multiple times with the same id: re-registration updates the spec.
   */
  register(spec: InteractableSpec): void;
  /**
   * Removes a registration. Called by component teardown functions.
   */
  unregister(id: string): void;
  /**
   * Updates a registered spec (e.g. to set locked=true when a chest requires a challenge).
   * No-op if the id is not registered.
   */
  update(
    id: string,
    patch: Partial<Pick<InteractableSpec, 'locked' | 'lockedReasonKey' | 'position' | 'verb'>>,
  ): void;
  /** The id of the currently focused interactable, or null. */
  focusedId(): string | null;
  /** All registered specs (snapshot copy). */
  snapshot(): InteractableSpec[];
  /**
   * Finds the nearest registered interactable to `position` within its declared focus radius.
   * Considers x/z distance; ignores objects whose focusRadius < x/z distance.
   */
  findNearest(position: Readonly<Vec3Like>): InteractableSpec | null;
  /**
   * Reports the result of an interaction for lifecycle tracking. Called by the React host
   * after a component API call returns a result.
   */
  reportResult(id: string, result: string, lifecycleState: InteractionLifecycleState): void;
}

export const InteractableRegistryService = defineService<InteractableRegistryApi>(
  'oie.interactableRegistry',
);

// --- config and capability --------------------------------------------------------------

export interface InteractableRegistryConfig {
  /**
   * Maximum radius for interaction discovery (metres). Objects beyond this are never focused
   * regardless of their own focusRadius. Default: 10 m (OIE-04: bounded update frequency).
   */
  maxFocusRadius: number;
  /**
   * Minimum x/z change (metres) before the focus system re-evaluates the nearest object.
   * Reduces per-frame cost on mobile. Default: 0.05 m.
   */
  movementThreshold: number;
  /**
   * How often (seconds) the focus system re-evaluates when the player is not moving.
   * Handles objects being registered or updated after install. Default: 0.5 s.
   */
  idleRecheckInterval: number;
}

export function validateInteractableRegistryConfig(input: unknown) {
  const issues = new Issues();
  const root = configRoot(input, issues);
  return issues.result<InteractableRegistryConfig>({
    maxFocusRadius: issues.num(root.maxFocusRadius, 'maxFocusRadius', 1, 50, 10),
    movementThreshold: issues.num(root.movementThreshold, 'movementThreshold', 0.001, 2, 0.05),
    idleRecheckInterval: issues.num(root.idleRecheckInterval, 'idleRecheckInterval', 0.05, 5, 0.5),
  });
}

export const INTERACTABLE_REGISTRY_CAPABILITY_ID = 'oie.interactableRegistry';

export const interactableRegistryCapability: CapabilityDefinition<
  InteractableRegistryConfig,
  GameplayRuntime
> = {
  id: INTERACTABLE_REGISTRY_CAPABILITY_ID,
  version: '1.0.0',
  description:
    'OIE-00: centralized interactable object registry and interaction focus system (ADR-094).',
  defaults: {
    maxFocusRadius: 10,
    movementThreshold: 0.05,
    idleRecheckInterval: 0.5,
  },
  validate: validateInteractableRegistryConfig,
  install(runtime, config) {
    const { world } = runtime;
    const registry = new Map<string, InteractableSpec>();

    let focused: string | null = null;
    let lastPlayerXZ = { x: NaN, z: NaN };
    let idleTimer = 0;

    const findNearest = (position: Readonly<Vec3Like>): InteractableSpec | null => {
      let nearestSpec: InteractableSpec | null = null;
      let nearestDist = Infinity;
      for (const spec of registry.values()) {
        const dx = position.x - spec.position.x;
        const dz = position.z - spec.position.z;
        const dist = Math.hypot(dx, dz);
        const radius = Math.min(spec.focusRadius, config.maxFocusRadius);
        if (dist <= radius && dist < nearestDist) {
          nearestDist = dist;
          nearestSpec = spec;
        }
      }
      return nearestSpec;
    };

    const setFocused = (spec: InteractableSpec | null) => {
      const newId = spec?.id ?? null;
      if (newId === focused) {
        return;
      }
      if (focused !== null) {
        emitPresentation(runtime, 'InteractableUnfocused', { id: focused });
      }
      focused = newId;
      if (spec !== null) {
        emitPresentation(runtime, 'InteractableFocused', {
          id: spec.id,
          type: spec.type,
          verb: spec.verb,
          label: spec.label,
          locked: spec.locked ?? false,
          lockedReasonKey: spec.lockedReasonKey,
        });
      }
    };

    const api: InteractableRegistryApi = {
      register(spec) {
        registry.set(spec.id, { ...spec });
        // Attach the component so the world entity system tracks it.
        const key = entityKey('interactable', spec.id);
        const existing = world.bySemanticId(key);
        if (existing === undefined) {
          world.add(world.create(key), InteractableComponent, { spec: { ...spec } });
        } else {
          const state = world.get(existing, InteractableComponent);
          if (state) {
            state.spec = { ...spec };
          }
        }
        // If the newly registered object is closer than the current focus, trigger a recheck.
        idleTimer = 0;
      },
      unregister(id) {
        registry.delete(id);
        const key = entityKey('interactable', id);
        const entity = world.bySemanticId(key);
        if (entity !== undefined) {
          world.destroy(entity);
        }
        if (focused === id) {
          setFocused(null);
        }
        idleTimer = 0;
      },
      update(id, patch) {
        const spec = registry.get(id);
        if (!spec) {
          return;
        }
        Object.assign(spec, patch);
        const key = entityKey('interactable', id);
        const entity = world.bySemanticId(key);
        if (entity !== undefined) {
          const state = world.get(entity, InteractableComponent);
          if (state) {
            Object.assign(state.spec, patch);
          }
        }
        // If this is the currently focused object, re-emit the focused event with updated data.
        if (focused === id) {
          emitPresentation(runtime, 'InteractableFocused', {
            id: spec.id,
            type: spec.type,
            verb: spec.verb,
            label: spec.label,
            locked: spec.locked ?? false,
            lockedReasonKey: spec.lockedReasonKey,
          });
        }
        idleTimer = 0;
      },
      focusedId: () => focused,
      snapshot: () => [...registry.values()].map((s) => ({ ...s })),
      findNearest,
      reportResult(id, result, lifecycleState) {
        emitPresentation(runtime, 'InteractableActionResult', { id, result, lifecycleState });
      },
    };

    const removeService = runtime.services.provide(InteractableRegistryService, api);

    runtime.systems.add({
      id: 'oie.interactableRegistry',
      phase: 'simulation',
      update(context) {
        const player = playerPosition(runtime);
        if (!player) {
          if (focused !== null) {
            setFocused(null);
          }
          return;
        }

        const dx = player.x - lastPlayerXZ.x;
        const dz = player.z - lastPlayerXZ.z;
        // NaN on first tick (lastPlayerXZ starts at NaN) → treat as moved so position is seeded.
        const moved = !isFinite(lastPlayerXZ.x) || Math.hypot(dx, dz) >= config.movementThreshold;

        idleTimer -= context.dt;
        const shouldRecheck = moved || idleTimer <= 0;

        if (!shouldRecheck) {
          return;
        }

        if (moved) {
          lastPlayerXZ = { x: player.x, z: player.z };
        }
        if (idleTimer <= 0) {
          idleTimer = config.idleRecheckInterval;
        }

        if (registry.size === 0) {
          if (focused !== null) {
            setFocused(null);
          }
          return;
        }

        const nearest = findNearest(player);
        setFocused(nearest);
      },
    });

    return () => {
      runtime.systems.remove('oie.interactableRegistry');
      if (focused !== null) {
        emitPresentation(runtime, 'InteractableUnfocused', { id: focused });
        focused = null;
      }
      registry.clear();
      removeService();
    };
  },
};
