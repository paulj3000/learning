import type { QuestJournalEntry as QuestJournalEntryType } from './types';
import { ObjectiveList } from './ObjectiveList';
import styles from './QuestJournal.module.css';

interface QuestJournalEntryProps {
  entry: QuestJournalEntryType;
  onAction?: (questId: string, action: 'start' | 'continue' | 'replay') => void;
}

/** Label and action for each availability status. */
function entryAction(
  availability: QuestJournalEntryType['availability'],
): { label: string; action: 'start' | 'continue' | 'replay' } | null {
  switch (availability) {
    case 'AVAILABLE':
      return { label: 'Start adventure', action: 'start' };
    case 'ACTIVE':
      return { label: 'Continue', action: 'continue' };
    case 'REPEATABLE':
      return { label: 'Play again', action: 'replay' };
    case 'COMPLETED':
    case 'LOCKED':
      return null;
  }
}

/** Badge text shown on the card. */
function statusBadge(availability: QuestJournalEntryType['availability']): string {
  switch (availability) {
    case 'ACTIVE':
      return 'In progress';
    case 'COMPLETED':
      return 'Completed';
    case 'REPEATABLE':
      return 'Play again';
    default:
      return '';
  }
}

/**
 * QPE-12: One quest card in the journal.
 *
 * Respects accessibility: all interactive elements are buttons, not divs.
 * Text is large enough for tablet use and child-readable. No time pressure
 * or anxiety-inducing indicators (no countdowns, no streaks, no urgency copy).
 */
export function QuestJournalEntry({ entry, onAction }: QuestJournalEntryProps) {
  const action = entryAction(entry.availability);
  const badge = statusBadge(entry.availability);

  return (
    <article
      className={[
        styles.questCard,
        styles[`questCard--${entry.availability.toLowerCase()}`],
      ].join(' ')}
      aria-label={`Quest: ${entry.title}`}
    >
      <div className={styles.questCardHeader}>
        <h3 className={styles.questTitle}>{entry.title}</h3>
        {badge && (
          <span className={styles.statusBadge} aria-label={`Status: ${badge}`}>
            {badge}
          </span>
        )}
      </div>

      {entry.summary && (
        <p className={styles.questSummary}>{entry.summary}</p>
      )}

      <ObjectiveList entry={entry} />

      {action && onAction && (
        <button
          type="button"
          className={styles.actionButton}
          onClick={() => onAction(entry.questId, action.action)}
          aria-label={`${action.label}: ${entry.title}`}
        >
          {action.label}
        </button>
      )}
    </article>
  );
}
