import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isApiError } from '../../../api/errors';
import type { AdventureEntryGrant, EntryDecision } from './AdventureEntryContext';
import { createAdventureEntryApi, type AdventureEntry, type AdventureEntryApi } from './entryApi';

/**
 * LAI-ADV-LIFECYCLE-01b: the entry gate's state machine.
 *
 * - NEW starts at once (no dialog): `start`.
 * - IN_PROGRESS and COMPLETED_WITH_ACTIVE_REPLAY ask: Continue Adventure, Start Over, Go Back.
 * - COMPLETED asks: Play Again, Go Back.
 * - Start Over asks again, in child-friendly words, before anything changes.
 * - Go Back and dismissing never reach the server.
 *
 * One operation at a time: a second tap while one is in flight is ignored. Each choice has one
 * request id, kept when the same choice is retried after a failure, so the server's replay rule
 * returns the first result instead of starting a second attempt. A conflict (the state changed in
 * another tab) reads the state again and asks again.
 */
export type GatePhase =
  | { kind: 'loading' }
  | { kind: 'choosing'; entry: AdventureEntry; changed: boolean }
  | { kind: 'confirming-start-over'; entry: AdventureEntry }
  | { kind: 'working'; entry: AdventureEntry | null; choice: EntryDecision }
  | { kind: 'granted'; grant: AdventureEntryGrant }
  | {
      kind: 'failed';
      reason: EntryFailureReason;
      retry: () => void;
    };

export interface AdventureEntryGate {
  phase: GatePhase;
  choose(choice: EntryDecision): void;
  askStartOver(): void;
  cancelStartOver(): void;
}

export interface UseAdventureEntryGateOptions {
  childId: string;
  adventureSlug: string;
  /** Tests inject one; the app uses Django. */
  api?: AdventureEntryApi;
  newRequestId?: () => string;
}

function defaultRequestId(): string {
  return globalThis.crypto.randomUUID();
}

export type EntryFailureReason =
  'unavailable' | 'not-found' | 'not-allowed' | 'signed-out' | 'retry';

/** Account setup still finishing: a 403 that can clear by itself, so trying again can succeed. */
const SETUP_CODES = new Set(['account_setup_failed', 'account_not_provisioned']);

function failureReason(error: unknown): EntryFailureReason {
  if (isApiError(error)) {
    if (error.kind === 'unauthenticated') return 'signed-out';
    // QA-STAB-01: any other 403 (a deactivated account) answers the same every time, so "Try
    // again" could never succeed. Calm words and Go Back only, as region play says it.
    if (error.kind === 'forbidden' && !(error.code && SETUP_CODES.has(error.code))) {
      return 'not-allowed';
    }
    // Not startable for this child now (band, unlock, a retired adventure): calm, not "missing".
    if (error.code === 'content_unavailable' || error.code === 'adventure_unavailable') {
      return 'unavailable';
    }
    if (error.kind === 'not_found') return 'not-found';
  }
  return 'retry';
}

export function useAdventureEntryGate(options: UseAdventureEntryGateOptions): AdventureEntryGate {
  const { childId, adventureSlug } = options;
  const api = useMemo(
    () => options.api ?? createAdventureEntryApi(childId),
    [options.api, childId],
  );
  const makeId = options.newRequestId ?? defaultRequestId;
  const makeIdRef = useRef(makeId);
  makeIdRef.current = makeId;

  const [phase, setPhase] = useState<GatePhase>({ kind: 'loading' });
  const [loadToken, setLoadToken] = useState(0);
  const inFlight = useRef(false);
  /** One id per (choice, attempt it acts on); kept across a retry and a StrictMode re-run. */
  const requestIds = useRef(new Map<string, string>());
  const alive = useRef(true);
  /** Set once the child's choice is granted: a late read can never replace it with a dialog. */
  const granted = useRef(false);
  /** The next dialog says the state changed elsewhere (after a conflict). */
  const changedRef = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const requestIdFor = useCallback((key: string) => {
    let id = requestIds.current.get(key);
    if (!id) {
      id = makeIdRef.current();
      requestIds.current.set(key, id);
    }
    return id;
  }, []);

  const decide = useCallback(
    async (choice: EntryDecision, entry: AdventureEntry | null, signal?: AbortSignal) => {
      if (inFlight.current) return;
      inFlight.current = true;
      const sessionId = entry?.openSession?.id;
      const key = `${choice}:${sessionId ?? ''}:${entry?.attemptCount ?? 0}`;
      const requestId = requestIdFor(key);
      setPhase({ kind: 'working', entry, choice });
      try {
        const result = await api.decide(adventureSlug, choice, { requestId, sessionId }, signal);
        if (!alive.current || signal?.aborted) return;
        granted.current = true;
        setPhase({
          kind: 'granted',
          grant: {
            adventureSlug,
            decision: choice,
            sessionId: result.sessionId,
            // The attempt the child now plays, as Django numbers it.
            attempt:
              result.entry.openSession?.id === result.sessionId
                ? result.entry.openSession.attempt
                : Math.max(1, result.entry.attemptCount),
            requestId,
            openSession: result.entry.openSession,
          },
        });
      } catch (error) {
        if (!alive.current || signal?.aborted) return;
        if (isApiError(error) && error.kind === 'conflict') {
          // The state moved (another tab, a stale dialog): read it again and ask again.
          requestIds.current.delete(key);
          setLoadToken((token) => token + 1);
          changedRef.current = true;
          return;
        }
        const reason = failureReason(error);
        setPhase({
          kind: 'failed',
          reason,
          retry: () => {
            // A question the child was asked is asked again. A NEW adventure was never a
            // question (it starts at once), so read the state again: it starts again with the
            // same request id, or asks if the first start did land.
            if (entry && entry.state !== 'NEW')
              setPhase({ kind: 'choosing', entry, changed: false });
            else setLoadToken((token) => token + 1);
          },
        });
      } finally {
        inFlight.current = false;
      }
    },
    [api, adventureSlug, requestIdFor],
  );

  useEffect(() => {
    const controller = new AbortController();
    if (granted.current) return () => controller.abort();
    if (!inFlight.current) setPhase({ kind: 'loading' });
    api
      .get(adventureSlug, controller.signal)
      .then((entry) => {
        if (controller.signal.aborted || granted.current || inFlight.current) return;
        const changed = changedRef.current;
        changedRef.current = false;
        if (entry.state === 'NEW' && !entry.actions.includes('START')) {
          // Never started, and may not be started now: nothing to ask, nothing to play.
          setPhase({ kind: 'failed', reason: 'unavailable', retry: () => undefined });
          return;
        }
        if (entry.state === 'NEW') {
          // Not tied to this read's abort: under StrictMode the effect re-runs, and the start must
          // still finish once (its request id is kept, so a repeat is answered as a replay).
          void decide('start', entry);
          return;
        }
        setPhase({ kind: 'choosing', entry, changed });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setPhase({
          kind: 'failed',
          reason: failureReason(error),
          retry: () => setLoadToken((token) => token + 1),
        });
      });
    return () => controller.abort();
  }, [api, adventureSlug, decide, loadToken]);

  const choose = useCallback(
    (choice: EntryDecision) => {
      if (inFlight.current) return;
      const entry =
        phase.kind === 'choosing' || phase.kind === 'confirming-start-over' ? phase.entry : null;
      if (!entry) return;
      const offered: Record<EntryDecision, string> = {
        start: 'START',
        continue: 'CONTINUE',
        'start-over': 'START_OVER',
        'play-again': 'PLAY_AGAIN',
      };
      if (!entry.actions.includes(offered[choice] as never)) return;
      // Start Over only after the child confirmed it.
      if (choice === 'start-over' && phase.kind !== 'confirming-start-over') return;
      void decide(choice, entry);
    },
    [phase, decide],
  );

  const askStartOver = useCallback(() => {
    if (
      phase.kind === 'choosing' &&
      phase.entry.actions.includes('START_OVER') &&
      !inFlight.current
    ) {
      setPhase({ kind: 'confirming-start-over', entry: phase.entry });
    }
  }, [phase]);

  const cancelStartOver = useCallback(() => {
    if (phase.kind === 'confirming-start-over') {
      setPhase({ kind: 'choosing', entry: phase.entry, changed: false });
    }
  }, [phase]);

  return { phase, choose, askStartOver, cancelStartOver };
}
