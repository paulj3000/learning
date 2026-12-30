import { act, renderHook, waitFor } from '@testing-library/react';
import { ApiError } from '../../api/errors';
import { read } from '../../api/parse';
import * as parse from '../../api/play/parse';
import type { PlayApi } from '../../api/play/playApi';
import type { RegionBootstrap } from '../../api/play/types';
import {
  CHILD_A,
  CHILD_B,
  bootstrapJson,
  challengeJson,
  outcomeJson,
  progressJson,
  questJson,
  sessionJson,
} from '../../test/playFixtures';
import { usePlayerProgress } from './usePlayerProgress';
import { useRegionPlay } from './useRegionPlay';

const REGION = 'treasure-rush-cove';
const bootstrap = (overrides = {}, chest = {}) =>
  read(bootstrapJson(overrides, chest), parse.regionBootstrap);

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/**
 * A fake API per child. Every method is a mock; defaults answer like the server would,
 * including that the region bootstrap reports the open session once one is started (the hook
 * re-reads the region after starting one, LAI-0813).
 */
function fakeApi(overrides: Partial<PlayApi> = {}): PlayApi {
  let open: Record<string, unknown> | null = null;
  return {
    getRegion: vi.fn(async () => bootstrap({ session: open })),
    startSession: vi.fn(async () => {
      open = sessionJson();
      return { value: read(sessionJson(), parse.session), created: true };
    }),
    getSession: vi.fn(async () => read(sessionJson(), parse.session)),
    changeSession: vi.fn(async (_id, action) => {
      const status = action === 'pause' ? 'PAUSED' : 'ACTIVE';
      open = sessionJson({ status });
      return read(sessionJson({ status }), parse.session);
    }),
    acceptQuest: vi.fn(async () => ({
      value: read(questJson({ status: 'ACTIVE', currentStageId: 'open-the-chest' }), parse.quest),
      created: true,
    })),
    requestChestChallenge: vi.fn(async () => ({
      value: read(challengeJson(), parse.issuedChallenge),
      created: true,
    })),
    submitAnswer: vi.fn(async () => read(outcomeJson(true), parse.answerOutcome)),
    getProgress: vi.fn(async () => read(progressJson(), parse.playerProgress)),
    solvePuzzle: vi.fn(),
    checkLaunchPoint: vi.fn(),
    saveRegionCheckpoint: vi.fn(),
    startOverRegionSession: vi.fn(),
    collectPickup: vi.fn(),
    talkToNpc: vi.fn(async () => ({ flagsSet: [], questUpdates: [], completionRewards: [] })),
    ...overrides,
  };
}

async function readyHook(api: PlayApi, options: { onUnauthenticated?: () => void } = {}) {
  const createApi = vi.fn(() => api);
  const hook = renderHook(({ child }) => useRegionPlay(child, REGION, { createApi, ...options }), {
    initialProps: { child: CHILD_A },
  });
  await waitFor(() => expect(hook.result.current.state.status).toBe('ready'));
  return hook;
}

async function inSession(api: PlayApi) {
  const hook = await readyHook(api);
  await act(() => hook.result.current.startSession());
  await act(() => hook.result.current.requestChallenge('cove-chest'));
  return hook;
}

describe('useRegionPlay puzzles (LAI-0812)', () => {
  it('sends a puzzle submission for the open session, then re-reads the region', async () => {
    const outcome = {
      attemptId: 'a1',
      correct: true,
      feedback: 'CORRECT' as const,
      solvedNow: true,
      alreadySolved: false,
      practice: false,
      failedAttempts: 0,
      newItems: [],
      rewardMessage: null,
      questUpdates: [],
    };
    const api = fakeApi({ solvePuzzle: vi.fn(async () => outcome) });
    const hook = await readyHook(api);
    await act(() => hook.result.current.startSession());
    const reads = vi.mocked(api.getRegion).mock.calls.length;

    let result;
    await act(async () => {
      result = await hook.result.current.solvePuzzle('firepeak-telescope', {
        observed: ['crater'],
      });
    });

    expect(result).toEqual(outcome);
    expect(api.solvePuzzle).toHaveBeenCalledWith(
      expect.any(String),
      'firepeak-telescope',
      { observed: ['crater'] },
      expect.any(AbortSignal),
      undefined,
    );
    expect(hook.result.current.state.lastPuzzleOutcome?.puzzleId).toBe('firepeak-telescope');
    expect(vi.mocked(api.getRegion).mock.calls.length).toBe(reads + 1);
  });

  it('passes the hint count from the host to the play API (#102)', async () => {
    const outcome = {
      attemptId: 'a2',
      correct: true,
      feedback: 'CORRECT' as const,
      solvedNow: true,
      alreadySolved: false,
      practice: false,
      failedAttempts: 0,
      newItems: [],
      rewardMessage: null,
      questUpdates: [],
    };
    const api = fakeApi({ solvePuzzle: vi.fn(async () => outcome) });
    const hook = await readyHook(api);
    await act(() => hook.result.current.startSession());
    await act(async () => {
      await hook.result.current.solvePuzzle(
        'firepeak-telescope',
        { observed: [] },
        { hintsUsed: 2 },
      );
    });
    expect(api.solvePuzzle).toHaveBeenCalledWith(
      expect.any(String),
      'firepeak-telescope',
      { observed: [] },
      expect.any(AbortSignal),
      { hintsUsed: 2 },
    );
  });

  it('sends nothing without an open session', async () => {
    const api = fakeApi({ solvePuzzle: vi.fn() });
    const hook = await readyHook(api);
    await act(async () => {
      await hook.result.current.solvePuzzle('firepeak-telescope', {});
    });
    expect(api.solvePuzzle).not.toHaveBeenCalled();
  });
});

describe('useRegionPlay', () => {
  it('loads the region for the selected child', async () => {
    const api = fakeApi();
    const createApi = vi.fn(() => api);
    const { result } = renderHook(() => useRegionPlay(CHILD_A, REGION, { createApi }));
    expect(result.current.state.status).toBe('loading');
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    expect(createApi).toHaveBeenCalledWith(CHILD_A);
    expect(api.getRegion).toHaveBeenCalledWith(REGION, expect.any(AbortSignal));
    expect(result.current.state.bootstrap?.chests[0].entityId).toBe('cove-chest');
  });

  it('never shows a slow reply for the previous child', async () => {
    const slowA = deferred<RegionBootstrap>();
    const apiA = fakeApi({ getRegion: vi.fn(() => slowA.promise) });
    const apiB = fakeApi({ getRegion: vi.fn(async () => bootstrap({}, { entityId: 'b-chest' })) });
    const createApi = (child: string) => (child === CHILD_A ? apiA : apiB);
    const hook = renderHook(({ child }) => useRegionPlay(child, REGION, { createApi }), {
      initialProps: { child: CHILD_A },
    });
    hook.rerender({ child: CHILD_B });
    await waitFor(() => expect(hook.result.current.state.status).toBe('ready'));
    const signal = vi.mocked(apiA.getRegion).mock.calls[0][1];
    expect(signal?.aborted).toBe(true);
    await act(async () => slowA.resolve(bootstrap({}, { entityId: 'a-chest' })));
    expect(hook.result.current.state.bootstrap?.chests[0].entityId).toBe('b-chest');
  });

  it('starts a session without accepting a quest', async () => {
    const api = fakeApi();
    const { result } = await readyHook(api);
    await act(() => result.current.startSession());
    expect(result.current.state.session?.status).toBe('ACTIVE');
    expect(api.acceptQuest).not.toHaveBeenCalled();
  });

  it('accepts a quest when the child chooses to', async () => {
    const api = fakeApi();
    const { result } = await readyHook(api);
    await act(() => result.current.acceptQuest('treasure-rush-cove'));
    expect(api.acceptQuest).toHaveBeenCalledWith('treasure-rush-cove', expect.any(AbortSignal));
    expect(result.current.state.bootstrap?.quests[0].status).toBe('ACTIVE');
  });

  it('pauses and resumes through the server', async () => {
    const api = fakeApi();
    const { result } = await readyHook(api);
    await act(() => result.current.startSession());
    await act(() => result.current.changeSession('pause'));
    expect(result.current.state.session?.status).toBe('PAUSED');
    await act(() => result.current.changeSession('resume'));
    expect(result.current.state.session?.status).toBe('ACTIVE');
    expect(vi.mocked(api.changeSession).mock.calls.map((call) => call[1])).toEqual([
      'pause',
      'resume',
    ]);
  });

  it('asks for a challenge only inside a session', async () => {
    const api = fakeApi();
    const { result } = await readyHook(api);
    await act(() => result.current.requestChallenge('cove-chest'));
    expect(api.requestChestChallenge).not.toHaveBeenCalled();
    await act(() => result.current.startSession());
    await act(() => result.current.requestChallenge('cove-chest'));
    expect(result.current.state.challenge?.challenge.choices).toEqual([3, 4, 5, 6]);
  });

  it('shows the server’s reward and then re-reads the region', async () => {
    const api = fakeApi();
    const { result } = await inSession(api);
    vi.mocked(api.getRegion).mockResolvedValueOnce(
      bootstrap({ session: sessionJson() }, { isOpen: true }),
    );
    await act(() => result.current.submitAnswer({ answer: 5, hintLevel: 1 }));
    expect(api.submitAnswer).toHaveBeenCalledWith(
      'b0e9aa11-0000-4000-8000-000000000002',
      { answer: 5, hintLevel: 1 },
      expect.any(AbortSignal),
    );
    expect(result.current.state.rewards.map((item) => item.itemId)).toEqual(['golden-doubloon']);
    expect(result.current.state.lastOutcome?.questUpdates[0].justCompleted).toBe(true);
    expect(result.current.state.challenge).toBeNull();
    expect(result.current.state.bootstrap?.chests[0].isOpen).toBe(true); // from the server
  });

  it('shows no reward for a wrong answer', async () => {
    const api = fakeApi({
      submitAnswer: vi.fn(async () => read(outcomeJson(false), parse.answerOutcome)),
    });
    const { result } = await inSession(api);
    await act(() => result.current.submitAnswer({ answer: 4 }));
    expect(result.current.state.lastOutcome?.feedback).toBe('TRY_AGAIN');
    expect(result.current.state.rewards).toEqual([]);
  });

  it('sends a double-tapped answer once', async () => {
    const pending = deferred<ReturnType<typeof read>>();
    const api = fakeApi({ submitAnswer: vi.fn(() => pending.promise as never) });
    const { result } = await inSession(api);
    await act(async () => {
      void result.current.submitAnswer({ answer: 5 });
      void result.current.submitAnswer({ answer: 5 });
    });
    expect(api.submitAnswer).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve(read(outcomeJson(true), parse.answerOutcome)));
  });

  it('adds no reward on a replayed answer and re-reads the truth instead', async () => {
    const api = fakeApi({
      submitAnswer: vi.fn(async () => {
        throw new ApiError('conflict', { status: 409, code: 'attempt_already_answered' });
      }),
    });
    const { result } = await inSession(api);
    const readsBefore = vi.mocked(api.getRegion).mock.calls.length;
    await act(() => result.current.submitAnswer({ answer: 5 }));
    await waitFor(() => expect(vi.mocked(api.getRegion).mock.calls.length).toBe(readsBefore + 1));
    expect(result.current.state.rewards).toEqual([]);
    expect(result.current.state.challenge).toBeNull();
    expect(result.current.state.error?.code).toBe('attempt_already_answered');
  });

  it('hands an expired sign-in to the app', async () => {
    const onUnauthenticated = vi.fn();
    const api = fakeApi({
      startSession: vi.fn(async () => {
        throw new ApiError('unauthenticated', { status: 401 });
      }),
    });
    const { result } = await readyHook(api, { onUnauthenticated });
    await act(() => result.current.startSession());
    expect(onUnauthenticated).toHaveBeenCalledTimes(1);
    expect(result.current.state.error?.kind).toBe('unauthenticated');
  });

  it('does not sign anyone out when authentication is only unavailable', async () => {
    const onUnauthenticated = vi.fn();
    const api = fakeApi({
      getRegion: vi.fn(async () => {
        throw new ApiError('unavailable', { status: 503, code: 'authentication_unavailable' });
      }),
    });
    const { result } = renderHook(() =>
      useRegionPlay(CHILD_A, REGION, { createApi: () => api, onUnauthenticated }),
    );
    await waitFor(() => expect(result.current.state.status).toBe('error'));
    expect(result.current.state.error?.retryable).toBe(true);
    expect(onUnauthenticated).not.toHaveBeenCalled();
  });

  it('reports retired or foreign content as not found', async () => {
    const api = fakeApi({
      getRegion: vi.fn(async () => {
        throw new ApiError('not_found', { status: 404 });
      }),
    });
    const { result } = renderHook(() => useRegionPlay(CHILD_A, REGION, { createApi: () => api }));
    await waitFor(() => expect(result.current.state.status).toBe('error'));
    expect(result.current.state.error?.kind).toBe('not_found');
  });
});

describe('usePlayerProgress', () => {
  it('reads progress for the selected child and drops a late reply for the previous one', async () => {
    const slowA =
      deferred<ReturnType<PlayApi['getProgress']> extends Promise<infer T> ? T : never>();
    const apiA = fakeApi({ getProgress: vi.fn(() => slowA.promise) });
    const apiB = fakeApi();
    const createApi = (child: string) => (child === CHILD_A ? apiA : apiB);
    const hook = renderHook(({ child }) => usePlayerProgress(child, { createApi }), {
      initialProps: { child: CHILD_A },
    });
    hook.rerender({ child: CHILD_B });
    await waitFor(() => expect(hook.result.current.status).toBe('ready'));
    const lateA = read({ ...progressJson(), inventory: [] }, parse.playerProgress);
    await act(async () => slowA.resolve(lateA));
    expect(hook.result.current.progress?.inventory).toHaveLength(1); // still child B's
  });
});

describe('useRegionPlay outcomes (LAI-NPC-016)', () => {
  it('reports each play outcome once, without changing what is sent or stored', async () => {
    const api = fakeApi({ getRegion: vi.fn(async () => bootstrap({ session: sessionJson() })) });
    const createApi = vi.fn(() => api);
    const onOutcome = vi.fn();
    const hook = renderHook(() => useRegionPlay(CHILD_A, REGION, { createApi, onOutcome }));
    await waitFor(() => expect(hook.result.current.state.status).toBe('ready'));
    await act(() => hook.result.current.startSession());
    await act(() => hook.result.current.requestChallenge('cove-chest'));
    await act(() => hook.result.current.submitAnswer({ answer: 5, hintLevel: 0 }));
    await act(() => hook.result.current.talkToNpc('cove-pip'));
    await act(() => hook.result.current.changeSession('pause'));
    expect(onOutcome.mock.calls.map(([outcome]) => outcome.kind)).toEqual([
      'session_upserted', // entering with the session open is a resume (QA-D3)
      'session_upserted',
      'challenge_issued',
      'answer',
      'talk',
      'session_changed',
    ]);
    expect(api.submitAnswer).toHaveBeenCalledTimes(1);
    expect(hook.result.current.state.lastOutcome?.correct).toBe(true);
  });

  it('entering with the session still open reports a resume, once (QA-D3)', async () => {
    const api = fakeApi({ getRegion: vi.fn(async () => bootstrap({ session: sessionJson() })) });
    const onOutcome = vi.fn();
    const hook = renderHook(() =>
      useRegionPlay(CHILD_A, REGION, { createApi: () => api, onOutcome }),
    );
    await waitFor(() => expect(hook.result.current.state.status).toBe('ready'));
    expect(onOutcome).toHaveBeenCalledTimes(1);
    const [[outcome]] = onOutcome.mock.calls as [
      [{ kind: string; result: { created: boolean; value: unknown } }],
    ];
    expect(outcome.kind).toBe('session_upserted');
    expect(outcome.result.created).toBe(false);
    expect(outcome.result.value).toEqual(hook.result.current.state.session);
    expect(api.startSession).not.toHaveBeenCalled();
  });

  it('entering with no open session reports nothing until a session starts', async () => {
    const api = fakeApi({ getRegion: vi.fn(async () => bootstrap({ session: null })) });
    const onOutcome = vi.fn();
    const hook = renderHook(() =>
      useRegionPlay(CHILD_A, REGION, { createApi: () => api, onOutcome }),
    );
    await waitFor(() => expect(hook.result.current.state.status).toBe('ready'));
    expect(onOutcome).not.toHaveBeenCalled();
  });

  it('a throwing observer never breaks play', async () => {
    const api = fakeApi();
    const createApi = vi.fn(() => api);
    const onOutcome = vi.fn(() => {
      throw new Error('observer');
    });
    const hook = renderHook(() => useRegionPlay(CHILD_A, REGION, { createApi, onOutcome }));
    await waitFor(() => expect(hook.result.current.state.status).toBe('ready'));
    await act(() => hook.result.current.startSession());
    expect(hook.result.current.state.session?.sessionId).toBeTruthy();
    expect(hook.result.current.state.error).toBeNull();
  });
});

describe('useRegionPlay WSE region visits (ADR-087)', () => {
  const LOOKOUT = `${REGION}:cove-lookout`;
  const visit = (overrides = {}) => read(sessionJson(overrides), parse.session);

  it('saves nothing while the server’s engine is off (no checkpointId on the visit)', async () => {
    const api = fakeApi({ getRegion: vi.fn(async () => bootstrap({ session: sessionJson() })) });
    const hook = await readyHook(api);
    await act(async () => {
      expect(await hook.result.current.saveCheckpoint(LOOKOUT)).toBe(false);
    });
    expect(api.saveRegionCheckpoint).not.toHaveBeenCalled();
  });

  it('saves a checkpoint into the visit once, and keeps a failure quiet', async () => {
    const saveRegionCheckpoint = vi
      .fn<PlayApi['saveRegionCheckpoint']>()
      .mockResolvedValueOnce(visit({ checkpointId: LOOKOUT }))
      .mockRejectedValueOnce(new ApiError('conflict', { code: 'unknown_checkpoint' }));
    const api = fakeApi({
      getRegion: vi.fn(async () => bootstrap({ session: sessionJson({ checkpointId: null }) })),
      saveRegionCheckpoint,
    });
    const hook = await readyHook(api);
    await act(() => hook.result.current.saveCheckpoint(LOOKOUT));
    expect(hook.result.current.state.session?.checkpointId).toBe(LOOKOUT);
    await act(() => hook.result.current.saveCheckpoint(LOOKOUT)); // already there: no request
    expect(saveRegionCheckpoint).toHaveBeenCalledTimes(1);
    await act(async () => {
      expect(await hook.result.current.saveCheckpoint(`${REGION}:elsewhere`)).toBe(false);
    });
    expect(hook.result.current.state.error).toBeNull();
  });

  it('starts over only when the server offers it, then re-reads the region', async () => {
    const offered = sessionJson({ checkpointId: LOOKOUT, actions: ['CONTINUE', 'START_OVER'] });
    const fresh = visit({ sessionId: 'new-visit', checkpointId: null, actions: ['CONTINUE'] });
    const getRegion = vi.fn(async () => bootstrap({ session: offered }));
    const startOverRegionSession = vi.fn(async () => ({
      session: fresh,
      created: true,
      replayed: false,
      abandonedSessionId: 'old',
    }));
    const hook = await readyHook(fakeApi({ getRegion, startOverRegionSession }));
    const reads = getRegion.mock.calls.length;
    await act(async () => {
      expect(await hook.result.current.startOver('req-1')).toBe(true);
    });
    expect(startOverRegionSession).toHaveBeenCalledWith(
      expect.any(String),
      'req-1',
      expect.anything(),
    );
    expect(getRegion.mock.calls.length).toBe(reads + 1);
  });

  it('never sends Start Over the server did not offer (G19)', async () => {
    const api = fakeApi({
      getRegion: vi.fn(async () =>
        bootstrap({
          session: sessionJson({ checkpointId: null, actions: ['CONTINUE', 'GO_BACK'] }),
        }),
      ),
    });
    const hook = await readyHook(api);
    await act(async () => {
      expect(await hook.result.current.startOver('req-1')).toBe(false);
    });
    expect(api.startOverRegionSession).not.toHaveBeenCalled();
  });
});
