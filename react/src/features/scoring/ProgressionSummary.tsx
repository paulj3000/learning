import { AchievementList } from './AchievementList';
import { AdventureResults } from './AdventureResults';
import { TrophyShelf } from './TrophyShelf';
import { DEFAULT_PRESENTATION_BAND, type PresentationBand } from './presentation';
import type { ScoringSummary } from './types';
import styles from './scoring.module.css';

/**
 * The child-facing summary (ADR-099): stars by age band, and for Explorers the keepsakes and
 * trophies the child already has. Never XP, a level, coins, Learning Points or a personal best.
 */
export function ProgressionSummary({
  summary,
  ageBand = DEFAULT_PRESENTATION_BAND,
}: {
  summary: ScoringSummary;
  ageBand?: PresentationBand;
}) {
  if (!summary.enabled) return null;
  return (
    <div className={styles.card}>
      {summary.adventures.map((a) => (
        <AdventureResults key={a.scopeKey} adventure={a} ageBand={ageBand} />
      ))}
      {ageBand === 'EXPLORER' ? (
        <>
          <AchievementList summary={summary} />
          <TrophyShelf summary={summary} />
        </>
      ) : null}
    </div>
  );
}
