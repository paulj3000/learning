import { useEffect, useId, useState } from 'react';
import { getScoringSummary } from './api';
import { AchievementList } from './AchievementList';
import { AdventureResults } from './AdventureResults';
import { TrophyShelf } from './TrophyShelf';
import { DEFAULT_PRESENTATION_BAND, type PresentationBand } from './presentation';
import type { ScoringEnabledSummary } from './types';
import styles from './scoring.module.css';

export interface MyStarsPanelProps {
  childId: string;
  /** The area being played: stars are counted per area (the summary's `scopeKey`). */
  scopeKey: string;
  ageBand?: PresentationBand;
  /** False while scoring is off for this child: nothing at all is rendered. */
  enabled: boolean;
}

type Load =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; summary: ScoringEnabledSummary };

/**
 * "My stars" (ADR-099, D2): a child-opened view of the stars found in this area. Opening it is the
 * child's choice: nothing pops up, nothing counts down, nothing animates. It reads the summary
 * fresh each time it opens, shows stars by age band (Sprout pictures, Pathfinder "2 of 3",
 * Explorer also keepsakes and trophies) and never XP, a level, coins, Learning Points, a total, a
 * rank or a personal best. Nothing is gated by it, and replaying earns nothing (the server
 * keys every award once per source).
 */
export function MyStarsPanel({
  childId,
  scopeKey,
  ageBand = DEFAULT_PRESENTATION_BAND,
  enabled,
}: MyStarsPanelProps) {
  const [open, setOpen] = useState(false);
  const [load, setLoad] = useState<Load>({ kind: 'idle' });
  const panelId = useId();

  useEffect(() => {
    if (!enabled || !open) return;
    let cancelled = false;
    setLoad({ kind: 'loading' });
    getScoringSummary(childId).then(
      (summary) => {
        if (cancelled) return;
        setLoad(summary.enabled ? { kind: 'ready', summary } : { kind: 'idle' });
      },
      () => {
        if (!cancelled) setLoad({ kind: 'error' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [childId, enabled, open]);

  if (!enabled) return null;

  const adventure =
    load.kind === 'ready'
      ? (load.summary.adventures.find((a) => a.scopeKey === scopeKey) ?? null)
      : null;

  return (
    <div className={styles.starsDock}>
      <button
        type="button"
        className={styles.starsButton}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? 'Close my stars' : 'My stars'}
      </button>
      {open ? (
        <section
          id={panelId}
          className={styles.card}
          aria-label="My stars"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
          }}
        >
          {load.kind === 'loading' ? (
            <p className={styles.muted}>Looking for your stars...</p>
          ) : null}
          {load.kind === 'error' ? (
            <p className={styles.muted}>Your stars are resting. Try again soon.</p>
          ) : null}
          {load.kind === 'ready' ? (
            <>
              {adventure ? (
                <AdventureResults adventure={adventure} ageBand={ageBand} />
              ) : (
                <p>Explore and finish goals here to find your first star.</p>
              )}
              {ageBand === 'EXPLORER' ? (
                <>
                  <AchievementList summary={load.summary} />
                  <TrophyShelf summary={load.summary} />
                </>
              ) : null}
            </>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
