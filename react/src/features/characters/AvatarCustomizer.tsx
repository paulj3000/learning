import { useCallback, useEffect, useId, useState } from 'react';
import type { ServedAppearance } from '../npc-manager/engine/servedAppearance';
import styles from './AvatarCustomizer.module.css';
import {
  avatarClientFor,
  fetchAvatarOptions,
  resetAvatarSelection,
  saveAvatarSelection,
  slotLabel,
  type AvatarOptions,
  type AvatarOptionsAnswer,
  type AvatarSelection,
  type SaveResult,
} from './avatarOptions';
import type { ApiClient } from '../../api/client';

interface AvatarCustomizerProps {
  childId: string;
  /** Injected for tests; defaults to the Django API client. */
  client?: ApiClient;
  /** Called with the confirmed selection, so a preview elsewhere can follow. */
  onConfirmed?: (selection: AvatarSelection) => void;
  /** The 3D preview, drawn by the runtime from the pending (unconfirmed) selection. */
  renderPreview?: (
    selection: AvatarSelection,
    options: AvatarOptions,
    appearance: ServedAppearance | null,
  ) => React.ReactNode;
}

/**
 * Curated avatar customisation (CAE-03). Parent-driven in P0 (contracts section 14 B5): the save
 * uses the parent token, a child session writes nothing, and the child-write path is deliberately
 * absent until the owner decides otherwise. Mount it where a parent sits with the child (behind the
 * parent gate), not in a child-only session. Only humanoid-compatible identities list options;
 * for any other identity the server answers with no usable slots and this renders nothing. Nothing is chosen for the child and nothing is saved until
 * they press "Use this look": a preview shows the pending choice first. A locked option stays
 * visible with a gentle hint and cannot be picked. "Back to how it was" restores the confirmed
 * look and "Start again" resets to the default. No timers, no counters, no purchases, and no
 * effect on play.
 */
export function AvatarCustomizer({
  childId,
  client,
  onConfirmed,
  renderPreview,
}: AvatarCustomizerProps) {
  const [answer, setAnswer] = useState<AvatarOptionsAnswer | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [confirmed, setConfirmed] = useState<AvatarSelection>({});
  const [pending, setPending] = useState<AvatarSelection>({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const headingId = useId();

  useEffect(() => {
    const controller = new AbortController();
    const api = client ?? avatarClientFor();
    setState('loading');
    void fetchAvatarOptions(api, childId, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if (!result) return setState('unavailable');
      setAnswer(result);
      setConfirmed(result.selection);
      setPending(result.selection);
      setState('ready');
    });
    return () => controller.abort();
  }, [childId, client]);

  const changed = JSON.stringify(sorted(pending)) !== JSON.stringify(sorted(confirmed));

  const finish = useCallback(
    (result: SaveResult, success: string) => {
      setBusy(false);
      if (!result.ok) {
        setPending(confirmed);
        setMessage(result.message);
        return;
      }
      setConfirmed(result.selection);
      setPending(result.selection);
      setMessage(success);
      onConfirmed?.(result.selection);
    },
    [confirmed, onConfirmed],
  );

  if (state === 'loading') return <p role="status">Getting your choices ready...</p>;
  if (state === 'unavailable' || !answer) {
    // The feature is off or the answer was unusable: the child keeps the avatar they have.
    return null;
  }

  const api = client ?? avatarClientFor();

  return (
    <section className={styles.root} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        Make your avatar
      </h2>
      {renderPreview ? (
        <div className={styles.preview}>
          {renderPreview(pending, answer.options, answer.appearance)}
        </div>
      ) : null}
      {answer.options.slots.map((slot) => {
        const chosen = pending[slot.slot] ?? slot.defaultKey;
        return (
          <fieldset key={slot.slot} className={styles.slot}>
            <legend className={styles.legend}>{slotLabel(slot.slot)}</legend>
            <div className={styles.choices}>
              {slot.options.map((option) => (
                <label
                  key={option.key}
                  className={`${styles.choice} ${option.locked ? styles.locked : ''}`}
                >
                  <input
                    type="radio"
                    name={`avatar-${slot.slot}`}
                    value={option.key}
                    checked={chosen === option.key}
                    disabled={option.locked || busy}
                    aria-describedby={
                      option.locked && option.lockedHint
                        ? `${slot.slot}-${option.key}-hint`
                        : undefined
                    }
                    onChange={() => {
                      setMessage('');
                      setPending((current) => {
                        const next = { ...current };
                        if (option.key === slot.defaultKey) delete next[slot.slot];
                        else next[slot.slot] = option.key;
                        return next;
                      });
                    }}
                  />
                  <span>{option.label}</span>
                  {option.locked && option.lockedHint ? (
                    <span id={`${slot.slot}-${option.key}-hint`} className={styles.hint}>
                      {option.lockedHint}
                    </span>
                  ) : null}
                </label>
              ))}
            </div>
          </fieldset>
        );
      })}
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primary}
          disabled={!changed || busy}
          onClick={() => {
            setBusy(true);
            void saveAvatarSelection(api, childId, pending).then((r) =>
              finish(r, 'Your new look is saved.'),
            );
          }}
        >
          Use this look
        </button>
        <button
          type="button"
          className={styles.secondary}
          disabled={!changed || busy}
          onClick={() => {
            setPending(confirmed);
            setMessage('');
          }}
        >
          Back to how it was
        </button>
        <button
          type="button"
          className={styles.secondary}
          disabled={busy || Object.keys(confirmed).length === 0}
          onClick={() => {
            setBusy(true);
            void resetAvatarSelection(api, childId).then((r) =>
              finish(r, 'Back to the first look.'),
            );
          }}
        >
          Start again
        </button>
      </div>
      <p role="status" className={styles.message}>
        {message}
      </p>
    </section>
  );
}

function sorted(selection: AvatarSelection): [string, string | undefined][] {
  return Object.entries(selection).sort(([a], [b]) => a.localeCompare(b));
}
