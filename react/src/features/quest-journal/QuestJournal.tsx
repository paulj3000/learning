import { useEffect, useState } from 'react';
import type { GroupedJournal } from './types';
import { fetchQuestJournal, groupJournal } from './questJournalApi';
import { QuestJournalEntry } from './QuestJournalEntry';
import styles from './QuestJournal.module.css';

interface QuestJournalProps {
  childId: string;
  /** Age band affects how much text detail is shown (Sprouts get minimal text). */
  ageBand?: 'SPROUT' | 'PATHFINDER' | 'EXPLORER';
  onQuestAction?: (questId: string, action: 'start' | 'continue' | 'replay') => void;
}

/**
 * QPE-12: Centralized Quest Journal.
 *
 * Fetches the server-computed quest journal from QuestProgressionEngine and
 * renders active, available and completed quests in separate sections.
 *
 * Design principles:
 * - No time pressure, countdowns or streak indicators (ADR-053 / CLAUDE.md s7).
 * - Large, touch-friendly controls for tablet use.
 * - Accessible heading hierarchy and aria-labels.
 * - Sprouts (3-4) see titles and action buttons only; Pathfinders/Explorers
 *   see summaries and objective detail.
 */
export function QuestJournal({
  childId,
  ageBand = 'PATHFINDER',
  onQuestAction,
}: QuestJournalProps) {
  const [grouped, setGrouped] = useState<GroupedJournal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isSprout = ageBand === 'SPROUT';

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchQuestJournal(childId)
      .then((data) => {
        if (!cancelled) {
          setGrouped(groupJournal(data.journal));
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Could not load your adventures right now.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [childId]);

  if (loading) {
    return (
      <div className={styles.loadingState} aria-live="polite" aria-label="Loading adventures">
        <span className={styles.loadingDots} aria-hidden="true" />
        <span className={styles.srOnly}>Loading your adventures</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.errorState} role="alert">
        <p>{error}</p>
      </div>
    );
  }

  if (!grouped) return null;

  const hasAnyQuests =
    grouped.active.length +
      grouped.available.length +
      grouped.completed.length +
      grouped.repeatable.length >
    0;

  if (!hasAnyQuests) {
    return (
      <div className={styles.emptyState}>
        <p>
          {isSprout
            ? 'No adventures yet!'
            : 'No adventures to show yet. Explore the island to find quests!'}
        </p>
      </div>
    );
  }

  return (
    <main className={styles.journal} aria-label="Quest journal">
      {grouped.active.length > 0 && (
        <section aria-labelledby="active-quests-heading">
          <h2 id="active-quests-heading" className={styles.sectionHeading}>
            {isSprout ? 'Doing now' : 'In progress'}
          </h2>
          <div className={styles.questList}>
            {grouped.active.map((entry) => (
              <QuestJournalEntry
                key={entry.questId}
                entry={!isSprout ? entry : { ...entry, summary: '', completedObjectiveIds: [] }}
                onAction={onQuestAction}
              />
            ))}
          </div>
        </section>
      )}

      {grouped.available.length > 0 && (
        <section aria-labelledby="available-quests-heading">
          <h2 id="available-quests-heading" className={styles.sectionHeading}>
            {isSprout ? 'Ready to start' : 'Available adventures'}
          </h2>
          <div className={styles.questList}>
            {grouped.available.map((entry) => (
              <QuestJournalEntry
                key={entry.questId}
                entry={!isSprout ? entry : { ...entry, summary: '' }}
                onAction={onQuestAction}
              />
            ))}
          </div>
        </section>
      )}

      {(grouped.completed.length > 0 || grouped.repeatable.length > 0) && !isSprout && (
        <section aria-labelledby="completed-quests-heading">
          <h2 id="completed-quests-heading" className={styles.sectionHeading}>
            Completed adventures
          </h2>
          <div className={styles.questList}>
            {[...grouped.completed, ...grouped.repeatable].map((entry) => (
              <QuestJournalEntry key={entry.questId} entry={entry} onAction={onQuestAction} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
