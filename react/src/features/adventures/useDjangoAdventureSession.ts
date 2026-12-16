import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  stepRunnerApiFor,
  type StepRunnerApi,
  type StepRunnerView,
  type CompletionView,
} from '../../api/play/stepRunnerApi';
import { servedStepToAdventureStep } from './servedStep';
import { useAdventureEntryFor } from './lifecycle/AdventureEntryContext';
import type { AdventureStep, Correctness } from './engine/types';
import type { StepAnswer } from './engine/validators';

type LoadState = 'loading' | 'ready' | 'error';

export interface DjangoAdventureSessionState {
  loadState: LoadState;
  /**
   * The step to show. Null with `completed` is a success: the server finished the adventure and
   * served no closing step (BR19). Null without it, once ready, is a session the client cannot
   * show.
   */
  currentStep: AdventureStep | null;
  completed: boolean;
  hintLevel: number;
  hintText: string | undefined;
  submitting: boolean;
  error: string | null;
  /** The server's verdict, or null when nothing was graded (no open session, or it failed). */
  submitAnswer: (answer: StepAnswer) => Promise<Correctness | null>;
  requestHint: () => void;
  /** What finishing changed on the island, once the server reports it. */
  completion: CompletionView | null;
}

const CALM_ERROR = 'That did not work. Let us try that again.';

const LOWER: Record<string, Correctness> = {
  CORRECT: 'correct',
  INCORRECT: 'incorrect',
  PARTIAL: 'partial',
  NOT_APPLICABLE: 'not_applicable',
};

function newRequestId(): string {
  return globalThis.crypto.randomUUID();
}

/**
 * Plays one published adventure through the Django step runner (LAI-0816). It plays the attempt
 * the child chose at the entry gate (LAI-ADV-LIFECYCLE-01b), shows the server's current step, sends answers and hint requests, and
 * shows what the server decided. It never grades, never picks the next step and never keeps the
 * answer: all of that is Django's, so a refresh, a second tab or a lost connection can only
 * ever resume where the server says the child is.
 */
export function useDjangoAdventureSession(
  childId: string,
  adventureSlug: string,
  injectedApi?: StepRunnerApi,
): DjangoAdventureSessionState {
  // One client per child, kept across renders. Built inline as a default parameter it was a new
  // object every render, which re-ran the start effect below, whose state updates rendered
  // again: an endless loop of start requests (owner QA 2026-11-15, the bridge signpost).
  const defaultApi = useMemo(
    () => (injectedApi ? null : stepRunnerApiFor(childId)),
    [injectedApi, childId],
  );
  const api = injectedApi ?? (defaultApi as StepRunnerApi);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [view, setView] = useState<StepRunnerView | null>(null);
  const [hintLevel, setHintLevel] = useState(0);
  const [hintText, setHintText] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completion, setCompletion] = useState<CompletionView | null>(null);
  const inFlight = useRef(false);

  // LAI-ADV-LIFECYCLE-01b: the attempt the child chose at the entry gate. Without one this plays
  // nothing: it never starts or resumes a session on its own, so an adventure can only be entered
  // through `AdventureEntryGate`.
  const grant = useAdventureEntryFor(adventureSlug);
  const grantedSessionId = grant?.sessionId ?? null;

  useEffect(() => {
    const controller = new AbortController();
    if (!grantedSessionId) {
      setLoadState('error');
      return () => controller.abort();
    }
    setLoadState('loading');
    api
      .getStep(grantedSessionId, controller.signal)
      .then((started) => {
        setView(started);
        setHintLevel(started.hintLevel);
        setLoadState('ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadState('error');
      });
    return () => controller.abort();
  }, [api, grantedSessionId]);

  const currentStep = useMemo(
    () => (view?.step ? servedStepToAdventureStep(view.step) : null),
    [view],
  );
  const completed = view?.session.status === 'COMPLETED';

  const submitAnswer = useCallback(
    async (answer: StepAnswer): Promise<Correctness | null> => {
      if (!view?.step || completed || inFlight.current) return null;
      inFlight.current = true;
      setSubmitting(true);
      setError(null);
      try {
        const verdict = await api.submitAnswer(
          view.session.id,
          view.step.id,
          answer,
          newRequestId(),
        );
        setHintLevel(verdict.supportLevel);
        if (verdict.action === 'ADVANCE') {
          setHintText(undefined);
          setHintLevel(0);
          if (verdict.completion) setCompletion(verdict.completion);
          if (verdict.session.status === 'COMPLETED') {
            /*
              BR19: the server has finished the adventure. Re-reading the step shows its authored
              closing text if it has one; if that read fails, the finish still stands (the verdict
              is the server's own), so the child sees the completion, not an error.
            */
            const finished = { ...view, session: verdict.session, step: null, stepRevision: null };
            setView(await api.getStep(view.session.id).catch(() => finished));
          } else {
            setView(await api.getStep(view.session.id));
          }
        }
        return LOWER[verdict.correctness] ?? null;
      } catch {
        setError(CALM_ERROR);
        return null;
      } finally {
        inFlight.current = false;
        setSubmitting(false);
      }
    },
    [api, view, completed],
  );

  /*
    LAI-NAV-01: a WORLD_CHANGE step has nothing to answer, and the card draws it as text only, so
    a child reaching one waited forever (every published bridge adventure ends on one). Continuing
    past it is the ungraded answer that makes the server record its change, exactly as the
    classic runner does (`useAdventureSession`). Once per step id, so a re-render or StrictMode
    cannot send it twice; the server's (child, place, key) uniqueness covers a retry anyway.
  */
  const continuedStep = useRef<string | null>(null);
  useEffect(() => {
    const step = view?.step;
    if (!step || completed || step.type !== 'WORLD_CHANGE') return;
    if (continuedStep.current === step.id) return;
    continuedStep.current = step.id;
    void submitAnswer({ kind: 'world-change' });
  }, [view, completed, submitAnswer]);

  const requestHint = useCallback(() => {
    if (!view?.step || completed) return;
    const { id } = view.session;
    const stepId = view.step.id;
    void api
      .requestHint(id, stepId, hintLevel)
      .then((hint) => {
        setHintLevel(hint.hintLevel);
        setHintText(hint.hintText ?? undefined);
      })
      .catch(() => setError(CALM_ERROR));
  }, [api, view, completed, hintLevel]);

  return {
    loadState,
    currentStep,
    completed,
    hintLevel,
    hintText,
    submitting,
    error,
    submitAnswer,
    requestHint,
    completion,
  };
}
