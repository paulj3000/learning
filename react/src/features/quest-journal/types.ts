/**
 * QPE-12: Quest Journal types — mirrors the Django QuestProgressionEngine API response.
 *
 * The journal is built server-side by QuestProgressionEngine.get_quest_journal()
 * and returned from GET /api/children/{childId}/quest-journal/.
 */

/** Computed quest availability (server-derived, never client-claimed). */
export type QuestAvailability =
  | 'LOCKED'
  | 'AVAILABLE'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'REPEATABLE';

/** One quest entry in the journal response. */
export interface QuestJournalEntry {
  questId: string;
  title: string;
  summary: string;
  availability: QuestAvailability;
  stageCount: number;
  stagesCompleted: number;
  currentStageTitle: string;
  completedObjectiveIds: string[];
  giverNpcId: string | null;
}

/** Full journal response from GET /api/children/{childId}/quest-journal/. */
export interface QuestJournalResponse {
  journal: QuestJournalEntry[];
}

/** Grouped view for rendering. */
export interface GroupedJournal {
  active: QuestJournalEntry[];
  available: QuestJournalEntry[];
  completed: QuestJournalEntry[];
  repeatable: QuestJournalEntry[];
}
