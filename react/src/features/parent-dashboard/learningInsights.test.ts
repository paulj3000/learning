import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../../api/client';

import {
  LearningInsightsUnavailable,
  describeLearningInsights,
  fetchLearningInsights,
  formatMinutes,
  readLearningInsights,
} from './learningInsights';

const INSIGHTS = {
  contractVersion: 1,
  window: { days: 7, start: '2026-11-30T12:00:00+00:00', end: '2026-12-07T12:00:00+00:00' },
  hasActivity: true,
  hasHistory: true,
  activity: { activeDays: 3, sessionsStarted: 2, adventuresCompleted: 1 },
  time: { estimatedPlayMinutes: 95, sessionMinutesCap: 120 },
  questions: { answered: 4, correct: 2, correctWithoutHelp: 1, partlyCorrect: 1, notYetCorrect: 1 },
  skillMastery: {
    skillsPracticed: 6,
    skillsPracticedInWindow: 4,
    byLevel: { INTRODUCED: 2, DEVELOPING: 1, PROFICIENT: 2, MASTERED: 1 },
  },
  progress: { adventuresCompleted: 5, skillsPracticed: 6, skillsProficientOrMastered: 3 },
};

describe('readLearningInsights (AP-09)', () => {
  it('reads the version 1 contract and drops unknown fields', () => {
    const read = readLearningInsights({ ...INSIGHTS, extra: 'ignored' });
    expect(read).toBeDefined();
    expect(read).not.toHaveProperty('extra');
    expect(read).not.toHaveProperty('contractVersion');
    expect(read?.questions.answered).toBe(4);
  });

  it.each([
    ['a null body', null],
    ['another contract version', { ...INSIGHTS, contractVersion: 2 }],
    ['an unknown window', { ...INSIGHTS, window: { ...INSIGHTS.window, days: 14 } }],
    ['a negative count', { ...INSIGHTS, questions: { ...INSIGHTS.questions, correct: -1 } }],
    ['a fractional count', { ...INSIGHTS, activity: { ...INSIGHTS.activity, activeDays: 1.5 } }],
    [
      'a missing mastery level',
      { ...INSIGHTS, skillMastery: { ...INSIGHTS.skillMastery, byLevel: { INTRODUCED: 1 } } },
    ],
    ['a missing flag', { ...INSIGHTS, hasHistory: undefined }],
  ])('rejects %s', (_label, raw) => {
    expect(readLearningInsights(raw)).toBeUndefined();
  });
});

describe('fetchLearningInsights', () => {
  it('asks Django for the child and window, encoding the id', async () => {
    const request = vi.fn(async () => ({ status: 200, data: INSIGHTS }));
    const insights = await fetchLearningInsights({ request } as unknown as ApiClient, 'a b', 30);
    expect(request).toHaveBeenCalledWith('GET', 'children/a%20b/learning-insights/?days=30');
    expect(insights.activity.activeDays).toBe(3);
  });

  it('throws rather than show a malformed response', async () => {
    const request = vi.fn(async () => ({ status: 200, data: { contractVersion: 1 } }));
    await expect(
      fetchLearningInsights({ request } as unknown as ApiClient, 'c1'),
    ).rejects.toBeInstanceOf(LearningInsightsUnavailable);
  });
});

describe('describeLearningInsights', () => {
  const read = (raw: unknown) => readLearningInsights(raw)!;

  it('shows one overall empty state for a child with no history', () => {
    const view = describeLearningInsights(
      read({ ...INSIGHTS, hasActivity: false, hasHistory: false }),
      'Robin',
    );
    expect(view.groups).toEqual([]);
    expect(view.emptyMessage).toMatch(/Robin hasn't started/);
  });

  it('shows per-group empty states for a quiet period but keeps progress', () => {
    const view = describeLearningInsights(
      read({
        ...INSIGHTS,
        hasActivity: false,
        questions: {
          answered: 0,
          correct: 0,
          correctWithoutHelp: 0,
          partlyCorrect: 0,
          notYetCorrect: 0,
        },
      }),
      'Robin',
    );
    const byId = Object.fromEntries(view.groups.map((group) => [group.id, group]));
    expect(byId.activity.emptyMessage).toBe('No play in the last 7 days.');
    expect(byId.time.emptyMessage).toBe('No play in the last 7 days.');
    expect(byId.questions.emptyMessage).toBe('No questions answered in the last 7 days.');
    expect(byId.progress.emptyMessage).toBeUndefined();
    expect(byId.skillMastery.emptyMessage).toBeUndefined();
  });

  it('lists every group with its definition and the reported figures', () => {
    const view = describeLearningInsights(read(INSIGHTS), 'Robin');
    expect(view.periodLabel).toBe('Last 7 days');
    expect(view.groups.map((group) => group.id)).toEqual([
      'activity',
      'time',
      'questions',
      'skillMastery',
      'progress',
    ]);
    for (const group of view.groups) expect(group.definition.length).toBeGreaterThan(0);
    const figure = (group: string, id: string) =>
      view.groups.find((g) => g.id === group)?.figures.find((f) => f.id === id)?.value;
    expect(figure('time', 'estimatedPlayMinutes')).toBe('1 hour 35 minutes');
    expect(figure('questions', 'correctWithoutHelp')).toBe('1');
    expect(figure('skillMastery', 'MASTERED')).toBe('1');
    expect(figure('progress', 'skillsProficientOrMastered')).toBe('3');
  });
});

describe('formatMinutes', () => {
  it.each([
    [0, '0 minutes'],
    [1, '1 minute'],
    [60, '1 hour'],
    [125, '2 hours 5 minutes'],
  ])('%i -> %s', (minutes, text) => {
    expect(formatMinutes(minutes)).toBe(text);
  });
});
