import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api/client';
import { ApiError } from '../api/errors';
import { RequireParent } from '../features/auth/RequireParent';

const {
  getChildProfile,
  listSessions,
  listSkillProgress,
  listAllWorldChanges,
  listStoryArtifacts,
  listActionsForSessions,
} = vi.hoisted(() => ({
  getChildProfile: vi.fn(),
  listSessions: vi.fn(),
  listSkillProgress: vi.fn(),
  listAllWorldChanges: vi.fn(),
  listStoryArtifacts: vi.fn(),
  listActionsForSessions: vi.fn(),
}));

const { listSafetyEvents, clearAIHistory } = vi.hoisted(() => ({
  listSafetyEvents: vi.fn(),
  clearAIHistory: vi.fn(),
}));

const { getWorldState } = vi.hoisted(() => ({
  getWorldState: vi.fn(),
}));

const { getNextLearningActivity } = vi.hoisted(() => ({
  getNextLearningActivity: vi.fn(),
}));

const { djangoClient } = vi.hoisted(() => ({
  djangoClient: vi.fn(),
}));

vi.mock('../features/child-profile/api', () => ({
  getChildProfile,
  setChildProfileAIEnabled: vi.fn(),
  deleteChildProfileData: vi.fn(),
}));

vi.mock('../features/adventures/api', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('../features/adventures/api');
  return {
    ...actual,
    listSessions,
    listAllWorldChanges,
    listStoryArtifacts,
    listActionsForSessions,
  };
});

vi.mock('../features/mastery/api', () => ({
  listSkillProgress,
}));

vi.mock('../features/parent-dashboard/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../features/parent-dashboard/api')>()),
  listSafetyEvents,
  clearAIHistory,
}));

vi.mock('../features/discovery/api', () => ({
  getWorldState,
}));

vi.mock('../features/director/api', () => ({
  getNextLearningActivity,
}));

vi.mock('../api/djangoClient', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/djangoClient')>()),
  djangoClient,
}));

vi.mock('../features/auth/AuthContext', () => ({
  useAuth: () => ({ status: 'authenticated' }),
}));

vi.mock('../features/auth/recentSignIn/useSensitiveAction', () => ({
  useSensitiveAction: () => ({
    run: vi.fn(),
    dialog: null,
  }),
}));

import { ChildDashboard } from './ChildDashboard';
import { EMPTY_WORLD_STATE } from '../features/discovery/types';

const CHILD_PROFILE = {
  id: 'child-1',
  nickname: 'Robin',
  ageBand: 'SPROUT',
  avatarKey: 'FOX',
  interests: [],
  readingMode: 'VOICE_FIRST',
  aiEnabled: true,
};

const MOCK_LEARNING_INSIGHTS = {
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

const INSIGHTS_PATH = 'children/child-1/learning-insights/?days=7';
const request = vi.fn();

function renderDashboard(childId = 'child-1') {
  return render(
    <MemoryRouter initialEntries={[`/home/children/${childId}/dashboard`]}>
      <Routes>
        <Route
          path="/home/children/:childId/dashboard"
          element={
            <RequireParent>
              <ChildDashboard />
            </RequireParent>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  getChildProfile.mockImplementation(async (id: string) =>
    id === CHILD_PROFILE.id ? CHILD_PROFILE : null,
  );
  listSessions.mockResolvedValue([]);
  listSkillProgress.mockResolvedValue([]);
  listAllWorldChanges.mockResolvedValue([]);
  listStoryArtifacts.mockResolvedValue([]);
  listSafetyEvents.mockResolvedValue([]);
  getWorldState.mockResolvedValue(EMPTY_WORLD_STATE);
  getNextLearningActivity.mockResolvedValue({ ranking: [], hasPersonalizedSignal: false });
  listActionsForSessions.mockResolvedValue([]);
  request.mockImplementation(async (method: string, path: string) => {
    if (method === 'GET' && path === INSIGHTS_PATH) {
      return { status: 200, data: MOCK_LEARNING_INSIGHTS };
    }
    throw new ApiError('not_found', { status: 404 });
  });
  djangoClient.mockReturnValue({ request } as unknown as ApiClient);
});

describe('ChildDashboard with LearningInsightsPanel', () => {
  it('renders the LearningInsightsPanel for the selected child', async () => {
    renderDashboard();
    expect(await screen.findByRole('heading', { name: "Robin's activity" })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Learning insights' })).toBeInTheDocument();
    const panel = within(screen.getByRole('region', { name: 'Learning insights' }));
    expect(await panel.findByText('45 minutes')).toBeInTheDocument();
    expect(getChildProfile).toHaveBeenCalledWith('child-1');
    expect(request).toHaveBeenCalledWith('GET', INSIGHTS_PATH);
  });

  it('renders with safe empty state when learning insights are not available', async () => {
    request.mockRejectedValue(new ApiError('not_found', { status: 404 }));
    renderDashboard();
    expect(await screen.findByRole('heading', { name: "Robin's activity" })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Learning insights' })).toBeInTheDocument();
    const panel = within(screen.getByRole('region', { name: 'Learning insights' }));
    expect(await panel.findByRole('alert')).toHaveTextContent('could not be loaded');
    expect(panel.queryByText('Estimated play time')).not.toBeInTheDocument();
    expect(request).toHaveBeenCalledWith('GET', INSIGHTS_PATH);
  });

  it('does not request insights when the parent cannot load the selected child profile', async () => {
    renderDashboard('unknown-child');
    expect(await screen.findByRole('alert')).toHaveTextContent('could not find that child profile');
    expect(getChildProfile).toHaveBeenCalledWith('unknown-child');
    expect(screen.queryByRole('heading', { name: 'Learning insights' })).not.toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
  });
});
