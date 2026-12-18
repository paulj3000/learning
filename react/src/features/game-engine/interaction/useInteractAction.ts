/**
 * OIE-04 / OIE-06: unified interact action hook.
 *
 * Binds the interaction trigger (E-key, touch button, controller A) to a handler that:
 * 1. Reads the currently focused interactable from the runtime (via InteractableRegistryService).
 * 2. Dispatches to the appropriate component service API (ChestsService, DoorsService, etc.).
 * 3. Reports the result back to the registry for lifecycle tracking.
 *
 * Usage:
 *
 *   const { handleInteract } = useInteractAction({ runtime, onGameplayEvent });
 *
 *   // Then pass handleInteract to InteractionPromptOverlay.onInteract, or call it from your
 *   // own E-key handler.
 *
 * The hook is stateless; interaction execution state lives in the game engine and Django.
 * It never issues rewards, advances quests, or makes AI calls.
 *
 * Security: all execution and validation happens inside the existing component services
 * (ChestsService, DoorsService, etc.) which enforce proximity, eligibility and state machine
 * rules. This hook only routes the action; it never bypasses those checks.
 */

import { useCallback, useEffect } from 'react';
import type { EngineRuntime } from '@lai/game-engine/core';
import {
  ChestsService,
  CollectiblesService,
  DoorsService,
  TriggersService,
  CarryService,
} from '@lai/game-engine';
import {
  InteractableRegistryService,
  type InteractionType,
} from '@lai/game-engine/interaction';

export interface UseInteractActionOptions {
  /** The game engine runtime; null when the engine is not yet ready. */
  runtime: EngineRuntime | null;
  /**
   * Optional callback to route after a successful execution. Can be used to
   * trigger quest-step or scoring events on the React side.
   */
  onActionResult?: (id: string, type: InteractionType, result: string) => void;
  /**
   * When true, the hook also binds the keyboard 'e'/'E' key globally on the
   * canvas container. Default: true.
   */
  bindKeyboard?: boolean;
  /** The canvas container element to bind keyboard events to (defaults to window). */
  keyboardTarget?: EventTarget | null;
}

export interface UseInteractActionReturn {
  /**
   * Trigger the interact action for the given object id and type. Called by the
   * InteractionPromptOverlay's onInteract and by keyboard/gamepad handlers.
   */
  handleInteract: (id: string, type: InteractionType) => void;
}

/**
 * Routes an interact action to the correct component service based on interaction type.
 * Returns the result string from the service (e.g. 'OPENING', 'TOO_FAR', 'LOCKED').
 */
function dispatchInteract(runtime: EngineRuntime, id: string, type: InteractionType): string {
  switch (type) {
    case 'CHEST': {
      const api = runtime.services.get(ChestsService);
      if (!api) {
        return 'SERVICE_UNAVAILABLE';
      }
      return api.requestOpen(id);
    }
    case 'DOOR': {
      const api = runtime.services.get(DoorsService);
      if (!api) {
        return 'SERVICE_UNAVAILABLE';
      }
      return api.requestOpen(id);
    }
    case 'SWITCH':
    case 'LEVER':
    case 'BUTTON':
    case 'VALVE': {
      const api = runtime.services.get(TriggersService);
      if (!api) {
        return 'SERVICE_UNAVAILABLE';
      }
      return api.toggle(id);
    }
    case 'CARRIABLE': {
      const api = runtime.services.get(CarryService);
      if (!api) {
        return 'SERVICE_UNAVAILABLE';
      }
      return api.pickUp(id);
    }
    case 'COLLECTIBLE': {
      // Collectibles are auto-collected by proximity; no explicit action needed.
      // The service just confirms the status.
      const api = runtime.services.get(CollectiblesService);
      if (!api) {
        return 'SERVICE_UNAVAILABLE';
      }
      return api.isCollected(id) ? 'ALREADY_COLLECTED' : 'NOT_YET';
    }
    default:
      // For PORTAL, MECHANISM, PUZZLE, SIGN, NPC_OBJECT, REPAIR_TARGET, BUILD_TARGET, GENERIC:
      // The host adventure scene handles these directly via its own state machine.
      // The OIE emits InteractableActionRequested for the scene to handle.
      return 'ACTION_REQUESTED';
  }
}

export function useInteractAction({
  runtime,
  onActionResult,
  bindKeyboard = true,
  keyboardTarget,
}: UseInteractActionOptions): UseInteractActionReturn {
  const handleInteract = useCallback(
    (id: string, type: InteractionType) => {
      if (!runtime) {
        return;
      }
      const result = dispatchInteract(runtime, id, type);
      const oie = runtime.services.get(InteractableRegistryService);
      if (oie) {
        const lifecycleState =
          result === 'OPENING' || result === 'PICKED_UP' || result === 'TOGGLED'
            ? 'INTERACTING'
            : result === 'OPEN' || result === 'DEPOSITED' || result === 'ON'
              ? 'COMPLETED'
              : result === 'TOO_FAR' || result === 'LOCKED' || result === 'LOCKED_BY_CHALLENGE'
                ? 'AVAILABLE'
                : 'AVAILABLE';
        oie.reportResult(id, result, lifecycleState);
      }
      onActionResult?.(id, type, result);
    },
    [runtime, onActionResult],
  );

  useEffect(() => {
    if (!bindKeyboard || !runtime) {
      return;
    }
    const target = keyboardTarget ?? window;
    const handler = (e: Event) => {
      const keyEvent = e as KeyboardEvent;
      if (keyEvent.key !== 'e' && keyEvent.key !== 'E') {
        return;
      }
      if (keyEvent.repeat) {
        return;
      }
      const oie = runtime.services.get(InteractableRegistryService);
      const focusedId = oie?.focusedId();
      if (!focusedId) {
        return;
      }
      const snap = oie?.snapshot().find((s) => s.id === focusedId);
      if (!snap || snap.locked) {
        return;
      }
      keyEvent.preventDefault();
      handleInteract(focusedId, snap.type);
    };
    target.addEventListener('keydown', handler);
    return () => {
      target.removeEventListener('keydown', handler);
    };
  }, [bindKeyboard, runtime, keyboardTarget, handleInteract]);

  return { handleInteract };
}
