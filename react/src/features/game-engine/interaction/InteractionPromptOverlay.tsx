/**
 * OIE-05: standardized interaction prompt overlay.
 *
 * Displays the interaction prompt for the currently focused interactable object: the verb
 * ("Open"), the object label ("Chest"), and the input hint ("[E]" on keyboard or a touch icon).
 * Disappears when the player moves out of range (InteractableUnfocused) or the adventure ends.
 *
 * Usage: place inside a GameHost as a child so it overlays the canvas when status is 'ready'.
 *
 *   <GameHost onEngineEvent={onEngineEvent} ...>
 *     <InteractionPromptOverlay
 *       event={engineEvent}
 *       inputMode="keyboard"
 *       onInteract={handleInteract}
 *     />
 *   </GameHost>
 *
 * The parent passes the most recent engine event via the `event` prop and the prompt routes
 * InteractableFocused / InteractableUnfocused automatically.
 *
 * Accessibility: the prompt is a live region so screen readers announce the focused object.
 * The interact button is keyboard-accessible (E-key or touch), never relying on canvas focus.
 * Respects reduced-motion (no entrance animation when prefers-reduced-motion: reduce).
 *
 * Security: the prompt renders only authored strings (verb, label); no AI-generated or
 * child-supplied content passes through here.
 */

import { useEffect, useReducer, useRef } from 'react';
import type { InteractionType } from '@lai/game-engine/interaction';
import styles from './InteractionPromptOverlay.module.css';

export type InputMode = 'keyboard' | 'touch' | 'gamepad';

export interface FocusedState {
  id: string;
  type: InteractionType;
  verb: string;
  label: string;
  locked: boolean;
  lockedReasonKey: string | undefined;
}

interface PromptState {
  focused: FocusedState | null;
}

type PromptAction =
  | { type: 'FOCUSED'; payload: FocusedState }
  | { type: 'UNFOCUSED'; id: string }
  | { type: 'CLEAR' };

function promptReducer(state: PromptState, action: PromptAction): PromptState {
  switch (action.type) {
    case 'FOCUSED':
      return { focused: action.payload };
    case 'UNFOCUSED':
      if (state.focused?.id === action.id) {
        return { focused: null };
      }
      return state;
    case 'CLEAR':
      return { focused: null };
    default:
      return state;
  }
}

export interface InteractionPromptMessages {
  /** Keyboard hint label, e.g. "[E]". */
  'prompt.keyboard.hint': string;
  /** Touch hint label, e.g. "Tap". */
  'prompt.touch.hint': string;
  /** Gamepad hint label, e.g. "[A]". */
  'prompt.gamepad.hint': string;
  /** Screen-reader announcement format: "{verb} {label}". */
  'prompt.sr.announce': string;
  /** Locked prompt announcement. */
  'prompt.sr.locked': string;
  /** Default locked reason shown when no lockedReasonKey is provided. */
  'prompt.locked.default': string;
  /** Arbitrary locked reason keys provided by the adventure (e.g. 'prompt.chest.solve_challenge_first'). */
  [lockedReasonKey: string]: string;
}

const DEFAULT_MESSAGES: InteractionPromptMessages = {
  'prompt.keyboard.hint': '[E]',
  'prompt.touch.hint': 'Tap',
  'prompt.gamepad.hint': '[A]',
  'prompt.sr.announce': '{verb} {label}',
  'prompt.sr.locked': 'Locked',
  'prompt.locked.default': 'Complete the challenge first',
};

export interface InteractionPromptOverlayProps {
  /**
   * The most recent engine event from `onEngineEvent`. Pass every event from the callback;
   * the overlay filters for InteractableFocused / InteractableUnfocused automatically.
   */
  event: { name: string; payload: unknown } | null;
  inputMode?: InputMode;
  messages?: Partial<InteractionPromptMessages>;
  /**
   * Called when the player triggers the interact action on the focused object.
   * The id and type of the focused object are provided so the host can dispatch
   * to the correct component API (e.g. ChestsService.requestOpen, DoorsService.requestOpen).
   */
  onInteract?: (id: string, type: InteractionType) => void;
  /** Override for testing or accessibility: show the prompt even when nothing is focused. */
  forceFocused?: FocusedState;
}

/**
 * Formats a localizable message string with simple {key} substitution.
 * Does not support nested keys or HTML to stay safe with child-facing content.
 */
function fmt(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? '');
}

export function InteractionPromptOverlay({
  event,
  inputMode = 'keyboard',
  messages,
  onInteract,
  forceFocused,
}: InteractionPromptOverlayProps) {
  const text = { ...DEFAULT_MESSAGES, ...messages };
  const [state, dispatch] = useReducer(promptReducer, { focused: null });
  const onInteractRef = useRef(onInteract);
  onInteractRef.current = onInteract;

  useEffect(() => {
    if (!event) {
      return;
    }
    const { name, payload } = event;
    if (name === 'InteractableFocused') {
      const p = payload as FocusedState & { id: string };
      dispatch({
        type: 'FOCUSED',
        payload: {
          id: p.id,
          type: p.type,
          verb: p.verb,
          label: p.label,
          locked: p.locked ?? false,
          lockedReasonKey: p.lockedReasonKey,
        },
      });
    } else if (name === 'InteractableUnfocused') {
      const p = payload as { id: string };
      dispatch({ type: 'UNFOCUSED', id: p.id });
    }
  }, [event]);

  const focused = forceFocused ?? state.focused;

  if (!focused) {
    return null;
  }

  const { id, type, verb, label, locked, lockedReasonKey } = focused;

  const inputHintKey =
    inputMode === 'touch'
      ? 'prompt.touch.hint'
      : inputMode === 'gamepad'
        ? 'prompt.gamepad.hint'
        : 'prompt.keyboard.hint';
  const inputHint = text[inputHintKey];
  const srAnnounce = locked
    ? text['prompt.sr.locked']
    : fmt(text['prompt.sr.announce'], { verb, label });

  const handleInteract = () => {
    if (!locked) {
      onInteractRef.current?.(id, type);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!locked && (e.key === 'e' || e.key === 'E')) {
      e.preventDefault();
      onInteractRef.current?.(id, type);
    }
  };

  return (
    <div
      className={[styles.promptOverlay, locked ? styles.locked : ''].filter(Boolean).join(' ')}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-testid="interaction-prompt"
      data-object-id={id}
      data-object-type={type}
      data-locked={locked ? 'true' : 'false'}
      onKeyDown={handleKeyDown}
    >
      {locked ? (
        <div className={styles.lockedPrompt}>
          <span className={styles.lockedIcon} aria-hidden="true" />
          <span className={styles.lockedLabel}>
            {lockedReasonKey
              ? (text[lockedReasonKey as keyof InteractionPromptMessages] ??
                text['prompt.locked.default'])
              : text['prompt.locked.default']}
          </span>
          <span className={styles.srOnly}>{srAnnounce}</span>
        </div>
      ) : (
        <button
          type="button"
          className={styles.interactButton}
          onClick={handleInteract}
          aria-label={srAnnounce}
          data-testid="interact-button"
        >
          <span className={styles.inputHint} aria-hidden="true">
            {inputHint}
          </span>
          <span className={styles.promptText}>
            <span className={styles.verb}>{verb}</span>{' '}
            <span className={styles.objectLabel}>{label}</span>
          </span>
        </button>
      )}
    </div>
  );
}
