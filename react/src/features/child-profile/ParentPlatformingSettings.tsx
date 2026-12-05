import { useEffect, useState } from 'react';
import {
  gameplaySettingsApiFor,
  isWithin,
  PLATFORMING_ORDER,
  type GameplaySettings,
  type GameplaySettingsApi,
} from '../../api/play/gameplaySettingsApi';
import type { PlatformingSetting } from '../../api/play/types';

type Phase = 'loading' | 'ready' | 'unavailable' | 'saving' | 'saved' | 'failed';

/** Parent-facing names and descriptions; plain words, readable aloud, no em dashes. */
export const PLATFORMING_COPY: Record<PlatformingSetting, { label: string; hint: string }> = {
  RELAXED: { label: 'Relaxed', hint: 'More forgiving jumps and more time to land.' },
  STANDARD: { label: 'Standard', hint: 'Jumps as the adventure was designed.' },
  CHALLENGE: { label: 'Challenge', hint: 'Less time to land and trickier timing.' },
};

export interface ParentPlatformingSettingsProps {
  childId: string;
  /** Tests pass their own; the default is the Django API for this child. */
  apiFor?: (childId: string) => GameplaySettingsApi | null;
}

const DEFAULTS: GameplaySettings = {
  platforming: 'STANDARD',
  easiestAllowed: 'RELAXED',
  saved: false,
};

/**
 * A parent chooses how hard the jumps are for one child (GitHub #187, ADR-077, owner decision
 * O-3), and the easiest level the child may pick for a visit with the in-game "How tricky?"
 * choice. It reads and writes only the child in the URL through the parent-only
 * `gameplay-settings/` route. The setting is independent of the age band and never changes
 * grading, scoring, rewards or earned progress.
 */
export function ParentPlatformingSettings({
  childId,
  apiFor = gameplaySettingsApiFor,
}: ParentPlatformingSettingsProps) {
  const [phase, setPhase] = useState<Phase>('loading');
  const [settings, setSettings] = useState<GameplaySettings>(DEFAULTS);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    let current = true;
    const api = apiFor(childId);
    setDirty(false);
    if (!api) {
      setPhase('unavailable');
      return undefined;
    }
    setPhase('loading');
    api
      .get()
      .then((loaded) => {
        if (!current) return; // another child was chosen meanwhile: never show this answer
        setSettings(loaded);
        setPhase('ready');
      })
      .catch(() => {
        if (current) setPhase('failed');
      });
    return () => {
      current = false;
    };
  }, [childId, apiFor]);

  function choosePlatforming(platforming: PlatformingSetting) {
    setSettings((now) => ({
      ...now,
      platforming,
      // Keep the pair valid: the easiest choice can never be harder than the setting.
      easiestAllowed: isWithin(now.easiestAllowed, platforming) ? now.easiestAllowed : platforming,
    }));
    setDirty(true);
    setPhase('ready');
  }

  function chooseEasiest(easiestAllowed: PlatformingSetting) {
    setSettings((now) => ({ ...now, easiestAllowed }));
    setDirty(true);
    setPhase('ready');
  }

  async function save() {
    const api = apiFor(childId);
    if (!api) return;
    setPhase('saving');
    try {
      const saved = await api.save(settings);
      setSettings(saved);
      setDirty(false);
      setPhase('saved');
    } catch {
      setPhase('failed');
    }
  }

  const disabled = phase === 'saving';
  const idPrefix = `parent-platforming-${childId}`;

  return (
    <section aria-labelledby={`${idPrefix}-title`}>
      <h2 id={`${idPrefix}-title`}>Jumping</h2>
      <p>
        Choose how tricky the jumps are in adventures with jumping. This does not change what your
        child learns, how answers are checked or anything they have earned.
      </p>
      {phase === 'unavailable' ? (
        <p role="status">Jumping settings are not available here.</p>
      ) : null}
      {phase === 'loading' ? <p role="status">Loading jumping settings...</p> : null}
      {phase === 'failed' ? (
        <p role="alert">We could not reach the jumping settings. Please try again.</p>
      ) : null}
      {phase !== 'unavailable' && phase !== 'loading' ? (
        <>
          <fieldset disabled={disabled}>
            <legend>How tricky are the jumps?</legend>
            {PLATFORMING_ORDER.map((value) => (
              <div key={value}>
                <input
                  type="radio"
                  id={`${idPrefix}-setting-${value}`}
                  name={`${idPrefix}-setting`}
                  value={value}
                  checked={settings.platforming === value}
                  onChange={() => choosePlatforming(value)}
                  aria-describedby={`${idPrefix}-setting-${value}-hint`}
                />
                <label htmlFor={`${idPrefix}-setting-${value}`}>
                  {PLATFORMING_COPY[value].label}
                </label>
                <span id={`${idPrefix}-setting-${value}-hint`}>
                  {' '}
                  {PLATFORMING_COPY[value].hint}
                </span>
              </div>
            ))}
          </fieldset>
          <fieldset disabled={disabled}>
            <legend>Easiest your child can choose for a visit</legend>
            <p id={`${idPrefix}-easiest-help`}>
              During a visit your child can make the jumps easier, down to this level. They can
              never make them harder than your choice above. Choose the same level as above to turn
              this choice off.
            </p>
            {PLATFORMING_ORDER.filter((value) => isWithin(value, settings.platforming)).map(
              (value) => (
                <div key={value}>
                  <input
                    type="radio"
                    id={`${idPrefix}-easiest-${value}`}
                    name={`${idPrefix}-easiest`}
                    value={value}
                    checked={settings.easiestAllowed === value}
                    onChange={() => chooseEasiest(value)}
                    aria-describedby={`${idPrefix}-easiest-help`}
                  />
                  <label htmlFor={`${idPrefix}-easiest-${value}`}>
                    {PLATFORMING_COPY[value].label}
                  </label>
                </div>
              ),
            )}
          </fieldset>
          <button type="button" onClick={() => void save()} disabled={!dirty || disabled}>
            Save jumping settings
          </button>
          {phase === 'saved' ? <p role="status">Jumping settings saved.</p> : null}
        </>
      ) : null}
    </section>
  );
}
