import type { QuestJournalEntry } from './types';
import styles from './QuestJournal.module.css';

interface ObjectiveListProps {
  entry: QuestJournalEntry;
}

/**
 * QPE-12: Displays the completed and current objectives for one quest.
 *
 * Uses semantic list markup with aria-labels for screen readers.
 * Completed objectives show a checkmark; the current stage title shows
 * the child what to do next.
 */
export function ObjectiveList({ entry }: ObjectiveListProps) {
  const { completedObjectiveIds, currentStageTitle, stageCount, stagesCompleted } = entry;
  const hasProgress = stageCount > 0;

  return (
    <div className={styles.objectiveList}>
      {hasProgress && (
        <div
          className={styles.progressBar}
          role="progressbar"
          aria-valuenow={stagesCompleted}
          aria-valuemin={0}
          aria-valuemax={stageCount}
          aria-label={`${stagesCompleted} of ${stageCount} stages complete`}
        >
          <div
            className={styles.progressFill}
            style={{ width: `${stageCount > 0 ? (stagesCompleted / stageCount) * 100 : 0}%` }}
          />
        </div>
      )}

      {currentStageTitle && entry.availability === 'ACTIVE' && (
        <p className={styles.currentObjective} aria-label="Current goal">
          <span className={styles.currentObjectiveLabel} aria-hidden="true">
            Next:
          </span>{' '}
          {currentStageTitle}
        </p>
      )}

      {completedObjectiveIds.length > 0 && (
        <ul className={styles.completedList} aria-label="Completed objectives">
          {completedObjectiveIds.map((id) => (
            <li key={id} className={styles.completedItem}>
              <span className={styles.checkmark} aria-hidden="true">
                ✓
              </span>
              <span className={styles.objectiveId}>{id.replace(/-/g, ' ')}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
