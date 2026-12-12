import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../../api/client';

import { LearningInsightsPanel } from './LearningInsightsPanel';

const INSIGHTS = {
  contractVersion: 1,
  window: { days: 7, start: '2026-11-30T12:00:00+00:00', end: '2026-12-07T12:00:00+00:00' },
  hasActivity: true,
  hasHistory: true,
  activity: { activeDays: 3, sessionsStarted: 2, adventuresCompleted: 1 },
  time: { estimatedPlayMinutes: 45, sessionMinutesCap: 120 },
  questions: { answered: 4, correct: 2, correctWithoutHelp: 1, partlyCorrect: 1, notYetCorrect: 1 },
  skillMastery: {
    skillsPracticed: 6,
    skillsPracticedInWindow: 4,
    byLevel: { INTRODUCED: 2, DEVELOPING: 1, PROFICIENT: 2, MASTERED: 1 },
  },
  progress: { adventuresCompleted: 5, skillsPracticed: 6, skillsProficientOrMastered: 3 },
};

function client(respond: (path: string) => unknown) {
  const request = vi.fn(async (_method: string, path: string) => ({
    status: 200,
    data: respond(path),
  }));
  return { api: { request } as unknown as ApiClient, request };
}

describe('LearningInsightsPanel (AP-09)', () => {
  it('shows the groups with definitions once loaded', async () => {
    const { api } = client(() => INSIGHTS);
    render(<LearningInsightsPanel childId="c1" nickname="Robin" api={api} />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    expect(await screen.findByText('Estimated play time')).toBeInTheDocument();
    expect(screen.getByText('45 minutes')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Skill mastery' })).toBeInTheDocument();
    expect(screen.getByText(/An estimate, not a timer/)).toBeInTheDocument();
  });

  it('refetches for a different period', async () => {
    const { api, request } = client((path) => ({
      ...INSIGHTS,
      window: { ...INSIGHTS.window, days: path.endsWith('days=30') ? 30 : 7 },
    }));
    render(<LearningInsightsPanel childId="c1" nickname="Robin" api={api} />);
    await screen.findByText('Estimated play time');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /Period/ }), '30');
    expect(await screen.findByText('Practiced in the last 30 days')).toBeInTheDocument();
    expect(request).toHaveBeenLastCalledWith('GET', 'children/c1/learning-insights/?days=30');
  });

  it('shows the overall empty state for a child with no history', async () => {
    const { api } = client(() => ({ ...INSIGHTS, hasActivity: false, hasHistory: false }));
    render(<LearningInsightsPanel childId="c1" nickname="Robin" api={api} />);
    expect(await screen.findByText(/Robin hasn't started learning/)).toBeInTheDocument();
    expect(screen.queryByText('Estimated play time')).not.toBeInTheDocument();
  });

  it('shows an alert, not figures, when loading fails', async () => {
    const api = {
      request: vi.fn(async () => {
        throw new Error('network');
      }),
    } as unknown as ApiClient;
    render(<LearningInsightsPanel childId="c1" nickname="Robin" api={api} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
  });
});
