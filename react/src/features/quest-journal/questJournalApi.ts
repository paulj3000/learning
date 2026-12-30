/**
 * QPE-12: Quest Journal API client.
 *
 * Calls the QPE Django endpoint and returns typed journal data.
 * All quest availability decisions are made server-side by
 * QuestProgressionEngine — no client-side progression logic here.
 */
import { childPath, djangoClient } from '../../api/djangoClient';
import type { GroupedJournal, QuestJournalEntry, QuestJournalResponse } from './types';

/** Fetch the quest journal for a child. */
export async function fetchQuestJournal(childId: string): Promise<QuestJournalResponse> {
  const path = childPath(childId, 'quest-journal/');
  const { data } = await djangoClient().request('GET', path);
  return data as QuestJournalResponse;
}

/** Group journal entries by availability status. */
export function groupJournal(entries: QuestJournalEntry[]): GroupedJournal {
  return {
    active: entries.filter((e) => e.availability === 'ACTIVE'),
    available: entries.filter((e) => e.availability === 'AVAILABLE'),
    completed: entries.filter((e) => e.availability === 'COMPLETED'),
    repeatable: entries.filter((e) => e.availability === 'REPEATABLE'),
  };
}
