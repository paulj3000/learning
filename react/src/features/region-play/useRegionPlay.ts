import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef } from 'react';
import { ApiError, isApiError } from '../../api/errors';
import { playApiFor, type PlayApi } from '../../api/play/playApi';
import type { JsonObject } from '../../api/parse';
import type {
  AnswerSubmission,
  PuzzleOutcome,
  SessionAction,
  SolveOptions,
} from '../../api/play/types';
import type { PlayOutcome } from '../npc-manager/dialogue/triggers';
import {
  initialRegionPlayState,
  regionPlayReducer,
  scopeKey,
  type PlayActionName,
  type RegionPlayAction,
  type RegionPlayState,
} from './regionPlayState';

/**
 * Plays one region as one child against the Django play API (TR-6).
 *
 * Loads the region on mount and whenever `childId` or `regionId` changes.
 * A change aborts every request still in flight and resets the state, and
 * the reducer drops any reply addressed to the old child (see
 * `regionPlayState.ts`), so one child's data can never appear on another's
 * screen.
 *
 * After anything that can change the world (an answer, a conflict) the hook
 * re-reads the region from the server rather than patching it locally.
 *
 * Errors land in `state.error`. `unauthenticated` (a 401 that survived one
 * token refresh) also calls `onUnauthenticated`, which the app wires to
 * `AuthContext.refresh()` so `RequireParent` sends the parent to sign in, as
 * everywhere else. A conflict that means "your view is out of date"
 * (`attempt_already_answered`, `chest_already_open`, `session_not_open`,
 * `content_unavailable`) also triggers a re-read.
 */

export interface UseRegionPlayOptions {
  /** For tests and future callers; defaults to the configured Django API. */
  createApi?: (childId: string) => PlayApi;
  onUnauthenticated?: () => void;
  /**
   * Every play API outcome this hook receives for the current child and region, as it arrives
   * (LAI-NPC-016: NPC triggers and reactions). Observation only: it cannot change what the hook
   * sends or stores, so rewards and progress stay exactly as the server said.
   */
  onOutcome?: (outcome: PlayOutcome) => void;
}

export interface RegionPlayControls {
  state: RegionPlayState;
  startSession: () => Promise<void>;
  changeSession: (action: SessionAction) => Promise<void>;
  acceptQuest: (questId: string) => Promise<void>;
  requestChallenge: (chestEntityId: string) => Promise<void>;
  submitAnswer: (submission: AnswerSubmission) => Promise<void>;
  /** One attempt at a 3D Area puzzle; the server grades it, then the region is re-read. */
  /** `hintsUsed`: hints the child was shown before this answer, when the host counted them. */
  solvePuzzle: (
    puzzleId: string,
    submission: JsonObject,
    options?: SolveOptions,
  ) => Promise<PuzzleOutcome | undefined>;
  /** Pick up a collectible (TR-14); the region is re-read after. */
  collectPickup: (entityId: string) => Promise<void>;
  /**
   * TR2-06: a doubloon the child touched. Quiet and queued: never busy, never an error panel,
   * one request at a time in touch order, and one re-read once the queue is empty (the count).
   */
  collectDoubloon: (entityId: string) => Promise<void>;
  /** Tell the server the child talked to an NPC (TR-14); the region is re-read after. */
  talkToNpc: (entityId: string) => Promise<void>;
  /**
   * WSE G2 (ADR-087): saves an authored checkpoint into the open visit. Quiet: never busy, never
   * an error panel, and a no-op unless the server's engine is on (the visit carries
   * `checkpointId`). Resolves true when the server stored it.
   */
  saveCheckpoint: (checkpointId: string) => Promise<boolean>;
  /**
   * WSE (ADR-087, N8): Start Over of this visit, only when the server offers START_OVER. The
   * visit is set aside (kept), a new one opens at the entry and the region is re-read. Resolves
   * true when a new visit is playing; false when refused (the server's choices are re-read).
   */
  startOver: (requestId: string) => Promise<boolean>;
  refresh: () => Promise<void>;
}

const REFRESH_ON_CONFLICT = new Set([
  'attempt_already_answered',
  'chest_already_open',
  'chest_locked',
  'session_not_open',
  'content_unavailable',
  'puzzle_locked',
]);

export function useRegionPlay(
  childId: string,
  regionId: string,
  options: UseRegionPlayOptions = {},
): RegionPlayControls {
  const { createApi = playApiFor, onUnauthenticated, onOutcome } = options;
  const scope = scopeKey(childId, regionId);
  const [state, dispatch] = useReducer(regionPlayReducer, scope, initialRegionPlayState);
  const api = useMemo(() => createApi(childId), [createApi, childId]);

  const controllerRef = useRef<AbortController>(new AbortController());
  const scopeRef = useRef(scope);
  const busyRef = useRef<PlayActionName | null>(null);
  // Read by event handlers, which run after commit; synced during commit, not during render.
  // A layout effect runs before the browser can deliver an input event to the new DOM, so a
  // tap on a choice that has just appeared always sees the challenge it belongs to. A passive
  // effect could run later, and a fast first tap would then be dropped silently.
  const stateRef = useRef(state);
  const onUnauthenticatedRef = useRef(onUnauthenticated);
  const onOutcomeRef = useRef(onOutcome);
  useLayoutEffect(() => {
    stateRef.current = state;
    onUnauthenticatedRef.current = onUnauthenticated;
    onOutcomeRef.current = onOutcome;
  });
  /** Reports an outcome for the scope it was asked in; one for an older scope is dropped. */
  const report = useCallback((at: string, outcome: PlayOutcome) => {
    if (at !== scopeRef.current) return;
    try {
      onOutcomeRef.current?.(outcome);
    } catch {
      // An observer never breaks play.
    }
  }, []);

  const reload = useCallback(
    async (forScope: string) => {
      if (forScope !== scopeRef.current) return;
      const signal = controllerRef.current.signal;
      try {
        const bootstrap = await api.getRegion(regionId, signal);
        dispatch({ scope: forScope, type: 'loaded', bootstrap });
      } catch (caught) {
        if (isApiError(caught) && caught.kind !== 'aborted' && forScope === scopeRef.current) {
          dispatch({ scope: forScope, type: 'failed', action: 'refresh', error: caught });
        }
      }
    },
    [api, regionId],
  );

  /** Runs one API call for the current scope; replies for an older scope are dropped. */
  const run = useCallback(
    async function run<T>(
      name: PlayActionName,
      call: (signal: AbortSignal) => Promise<T>,
      onSuccess: (value: T, scope: string) => RegionPlayAction[],
      options: { exclusive?: boolean } = {},
    ): Promise<T | undefined> {
      const exclusive = options.exclusive ?? true;
      if (exclusive && busyRef.current) return undefined; // a double tap sends nothing
      const startedScope = scopeRef.current;
      const signal = controllerRef.current.signal;
      if (exclusive) busyRef.current = name;
      dispatch({ scope: startedScope, type: 'started', action: name });
      try {
        const value = await call(signal);
        for (const action of onSuccess(value, startedScope)) dispatch(action);
        return value;
      } catch (caught) {
        const error = isApiError(caught) ? caught : new ApiError('invalid_response');
        if (error.kind === 'aborted' || startedScope !== scopeRef.current) return undefined;
        dispatch({ scope: startedScope, type: 'failed', action: name, error });
        if (error.kind === 'unauthenticated') onUnauthenticatedRef.current?.();
        if (error.kind === 'conflict' && REFRESH_ON_CONFLICT.has(error.code)) {
          dispatch({ scope: startedScope, type: 'challengeCleared' });
          void reload(startedScope);
        }
        return undefined;
      } finally {
        if (exclusive && busyRef.current === name) busyRef.current = null;
      }
    },
    [reload],
  );

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    scopeRef.current = scope;
    busyRef.current = null;
    dispatch({ scope, type: 'reset' });
    dispatch({ scope, type: 'started', action: 'load' });
    api.getRegion(regionId, controller.signal).then(
      (bootstrap) => {
        dispatch({ scope, type: 'loaded', bootstrap });
        // Entering with the session still open is a resume, exactly as a start that returned
        // the existing session (`created: false`) would be; no start call is made in that case,
        // so observers would otherwise never hear of the return visit (QA-D3).
        if (bootstrap.session) {
          report(scope, {
            kind: 'session_upserted',
            result: { value: bootstrap.session, created: false },
          });
        }
      },
      (caught: unknown) => {
        const error = isApiError(caught) ? caught : new ApiError('invalid_response');
        if (error.kind === 'aborted' || controller.signal.aborted) return;
        dispatch({ scope, type: 'failed', action: 'load', error });
        if (error.kind === 'unauthenticated') onUnauthenticatedRef.current?.();
      },
    );
    return () => controller.abort();
  }, [api, regionId, scope, report]);

  const startSession = useCallback(async () => {
    const startedScope = scopeRef.current;
    const result = await run(
      'startSession',
      (signal) => api.startSession(regionId, signal),
      (started, at) => {
        report(at, { kind: 'session_upserted', result: started });
        return [{ scope: at, type: 'sessionChanged', session: started.value }];
      },
    );
    // A new visit pins the content it starts with (LAI-0813): read it back, so what the child
    // sees is exactly what the server grades against.
    if (result?.created) await reload(startedScope);
  }, [api, regionId, run, reload, report]);

  const changeSession = useCallback(
    async (action: SessionAction) => {
      const session = stateRef.current.session;
      if (!session) return;
      await run(
        'changeSession',
        (signal) => api.changeSession(session.sessionId, action, signal),
        (updated, at) => {
          report(at, { kind: 'session_changed', session: updated });
          return [{ scope: at, type: 'sessionChanged', session: updated }];
        },
      );
    },
    [api, run, report],
  );

  const acceptQuest = useCallback(
    async (questId: string) => {
      await run(
        'acceptQuest',
        (signal) => api.acceptQuest(questId, signal),
        (result, at) => [{ scope: at, type: 'questAccepted', quest: result.value }],
      );
    },
    [api, run],
  );

  const requestChallenge = useCallback(
    async (chestEntityId: string) => {
      const session = stateRef.current.session;
      if (!session) return;
      await run(
        'requestChallenge',
        (signal) => api.requestChestChallenge(session.sessionId, chestEntityId, signal),
        (result, at) => {
          report(at, { kind: 'challenge_issued', result });
          return [{ scope: at, type: 'challengeIssued', challenge: result.value }];
        },
      );
    },
    [api, run, report],
  );

  const submitAnswer = useCallback(
    async (submission: AnswerSubmission) => {
      const challenge = stateRef.current.challenge;
      if (!challenge) return;
      const startedScope = scopeRef.current;
      const outcome = await run(
        'submitAnswer',
        (signal) => api.submitAnswer(challenge.attemptId, submission, signal),
        (result, at) => {
          report(at, { kind: 'answer', outcome: result });
          return [{ scope: at, type: 'answerAccepted', outcome: result }];
        },
      );
      if (outcome) await reload(startedScope);
    },
    [api, run, reload, report],
  );

  const solvePuzzle = useCallback(
    async (puzzleId: string, submission: JsonObject, options?: SolveOptions) => {
      const session = stateRef.current.session;
      if (!session) return undefined;
      const startedScope = scopeRef.current;
      const outcome = await run(
        'solvePuzzle',
        (signal) => api.solvePuzzle(session.sessionId, puzzleId, submission, signal, options),
        (result, at) => [{ scope: at, type: 'puzzleGraded', puzzleId, outcome: result }],
      );
      if (outcome) await reload(startedScope);
      return outcome;
    },
    [api, run, reload],
  );

  const collectPickup = useCallback(
    async (entityId: string) => {
      const session = stateRef.current.session;
      if (!session) return;
      const startedScope = scopeRef.current;
      const result = await run(
        'collectPickup',
        (signal) => api.collectPickup(session.sessionId, entityId, signal),
        (picked, at) => {
          report(at, { kind: 'pickup', outcome: picked.value });
          return [{ scope: at, type: 'pickedUp', outcome: picked.value }];
        },
      );
      if (result) await reload(startedScope);
    },
    [api, run, reload, report],
  );

  const doubloonQueue = useRef<Promise<void>>(Promise.resolve());
  const doubloonsPending = useRef(0);
  const collectDoubloon = useCallback(
    (entityId: string) => {
      const session = stateRef.current.session;
      if (!session) return Promise.resolve();
      const startedScope = scopeRef.current;
      const signal = controllerRef.current.signal;
      doubloonsPending.current += 1;
      const next = doubloonQueue.current.then(async () => {
        try {
          if (startedScope === scopeRef.current) {
            await api.collectPickup(session.sessionId, entityId, signal);
          }
        } catch {
          // A doubloon is decoration: a failed record is found again on the next visit.
        } finally {
          doubloonsPending.current -= 1;
        }
        if (doubloonsPending.current === 0) await reload(startedScope);
      });
      doubloonQueue.current = next;
      return next;
    },
    [api, reload],
  );

  const talkToNpc = useCallback(
    async (entityId: string) => {
      const session = stateRef.current.session;
      if (!session) return;
      const startedScope = scopeRef.current;
      const result = await run(
        'talkToNpc',
        (signal) => api.talkToNpc(session.sessionId, entityId, signal),
        (outcome, at) => {
          report(at, { kind: 'talk', outcome });
          return [{ scope: at, type: 'talked', outcome }];
        },
        // Talking never blocks: Pip's dialogue is usable while it is on its way.
        { exclusive: false },
      );
      if (result && result.questUpdates.length > 0) await reload(startedScope);
    },
    [api, run, reload, report],
  );

  const saveCheckpoint = useCallback(
    async (checkpointId: string) => {
      const session = stateRef.current.session;
      if (!session || session.checkpointId === undefined) return false;
      if (session.checkpointId === checkpointId) return true;
      const at = scopeRef.current;
      try {
        const saved = await api.saveRegionCheckpoint(
          session.sessionId,
          checkpointId,
          controllerRef.current.signal,
        );
        if (at === scopeRef.current)
          dispatch({ scope: at, type: 'sessionChanged', session: saved });
        return true;
      } catch {
        // A checkpoint is a convenience: a refused or failed save is dropped, never shown.
        return false;
      }
    },
    [api],
  );

  const startOver = useCallback(
    async (requestId: string) => {
      const session = stateRef.current.session;
      if (!session?.actions?.includes('START_OVER')) return false;
      const startedScope = scopeRef.current;
      const result = await run(
        'startOver',
        (signal) => api.startOverRegionSession(session.sessionId, requestId, signal),
        (outcome, at) => {
          report(at, {
            kind: 'session_upserted',
            result: { value: outcome.session, created: outcome.created },
          });
          return [{ scope: at, type: 'sessionChanged', session: outcome.session }];
        },
      );
      // The new visit pins the content it starts with (LAI-0813); a refusal re-reads the choices.
      await reload(startedScope);
      return result !== undefined;
    },
    [api, run, reload, report],
  );

  const refresh = useCallback(async () => {
    await run(
      'refresh',
      (signal) => api.getRegion(regionId, signal),
      (bootstrap, at) => [{ scope: at, type: 'loaded', bootstrap }],
      { exclusive: false },
    );
  }, [api, regionId, run]);

  return {
    state,
    startSession,
    changeSession,
    acceptQuest,
    requestChallenge,
    submitAnswer,
    solvePuzzle,
    collectPickup,
    collectDoubloon,
    talkToNpc,
    saveCheckpoint,
    startOver,
    refresh,
  };
}
