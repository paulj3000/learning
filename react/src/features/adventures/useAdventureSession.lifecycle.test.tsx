import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { REPAIR_THE_MOONLIGHT_BRIDGE } from './content';
import { AdventureEntryContext, type AdventureEntryGrant } from './lifecycle/AdventureEntryContext';

/**
 * LAI-ADV-LIFECYCLE-01b: the classic runner's session hook plays only the attempt the entry gate
 * granted. It reads that attempt (`getActiveSession`) and never starts one; only a co-op join
 * resumes the sibling's shared session without a gate.
 */
const { getActiveSession, resumeOrStartSession } = vi.hoisted(() => ({
  getActiveSession: vi.fn(),
  resumeOrStartSession: vi.fn(),
}));
vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  getActiveSession,
  resumeOrStartSession,
}));
vi.mock('../coop/useCoopPresence', () => ({
  useCoopPresence: () => ({ sharedState: { presence: [] } }),
}));

const { useAdventureSession } = await import('./useAdventureSession');

const DEF = REPAIR_THE_MOONLIGHT_BRIDGE;
const session = (id: string) => ({
  id,
  childProfileId: 'child-1',
  templateSlug: DEF.slug,
  status: 'ACTIVE',
  currentStepId: DEF.entryStepId,
  hintLevel: 0,
});

function grant(sessionId: string, slug = DEF.slug): AdventureEntryGrant {
  return {
    adventureSlug: slug,
    decision: 'continue',
    sessionId,
    attempt: 1,
    requestId: 'r',
    openSession: null,
  };
}

function withGrant(value: AdventureEntryGrant | null) {
  return ({ children }: { children: ReactNode }) => (
    <AdventureEntryContext.Provider value={value}>{children}</AdventureEntryContext.Provider>
  );
}

beforeEach(() => {
  getActiveSession.mockReset();
  resumeOrStartSession.mockReset();
});

describe('useAdventureSession and the entry gate', () => {
  it('plays the granted attempt, read without starting anything', async () => {
    getActiveSession.mockResolvedValue(session('s-1'));
    const { result } = renderHook(() => useAdventureSession('child-1', DEF, 'PATHFINDER', false), {
      wrapper: withGrant(grant('s-1')),
    });
    await waitFor(() => expect(result.current.loadState).toBe('ready'));
    expect(result.current.session?.id).toBe('s-1');
    expect(getActiveSession).toHaveBeenCalledWith('child-1', DEF.slug);
    expect(resumeOrStartSession).not.toHaveBeenCalled();
  });

  it('starts nothing and plays nothing without a decision', async () => {
    const { result } = renderHook(() => useAdventureSession('child-1', DEF, 'PATHFINDER', false), {
      wrapper: withGrant(null),
    });
    await waitFor(() => expect(result.current.loadState).toBe('error'));
    expect(getActiveSession).not.toHaveBeenCalled();
    expect(resumeOrStartSession).not.toHaveBeenCalled();
  });

  it('ignores a decision for another adventure', async () => {
    const { result } = renderHook(() => useAdventureSession('child-1', DEF, 'PATHFINDER', false), {
      wrapper: withGrant(grant('s-1', 'another-adventure')),
    });
    await waitFor(() => expect(result.current.loadState).toBe('error'));
    expect(getActiveSession).not.toHaveBeenCalled();
  });

  it('fails closed when the open attempt is not the one the child chose (another tab)', async () => {
    getActiveSession.mockResolvedValue(session('s-2'));
    const { result } = renderHook(() => useAdventureSession('child-1', DEF, 'PATHFINDER', false), {
      wrapper: withGrant(grant('s-1')),
    });
    await waitFor(() => expect(result.current.loadState).toBe('error'));
    expect(result.current.session).toBeNull();
    expect(resumeOrStartSession).not.toHaveBeenCalled();
  });

  it('a co-op join resumes the shared session without a gate', async () => {
    resumeOrStartSession.mockResolvedValue(session('coop-1'));
    const { result } = renderHook(
      () => useAdventureSession('child-1', DEF, 'PATHFINDER', false, 'coop-session'),
      { wrapper: withGrant(null) },
    );
    await waitFor(() => expect(result.current.loadState).toBe('ready'));
    expect(resumeOrStartSession).toHaveBeenCalledTimes(1);
  });
});
