import { useEffect, useRef, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSpeech } from '../../../audio/speech/useSpeech';
import type { SpeechSource } from '../../../audio/speech/SpeechPlayer';
import { PortalButton } from '../../portal/ui';
import { AdventureEntryContext } from './AdventureEntryContext';
import { AdventureEntryDialog, type EntryDialogMode } from './AdventureEntryDialog';
import { ENTRY_COPY, ENTRY_LINE_IDS } from './copy';
import type { AdventureEntryApi } from './entryApi';
import { useAdventureEntryGate, type GatePhase } from './useAdventureEntryGate';

export interface AdventureEntryGateProps {
  childId: string;
  adventureSlug: string;
  /** The adventure's child-facing title, for the dialog. */
  adventureTitle: string;
  /** Where Go Back (and Escape) goes. Ignored when `onGoBack` is given. */
  backHref?: string;
  /** For a gate with nowhere to navigate (an inline castle story): close it instead. */
  onGoBack?: () => void;
  /** What plays the adventure. Mounted only after the child's choice was granted. */
  children: ReactNode;
  api?: AdventureEntryApi;
  /** Narration source; `null` means captions only. Defaults to Django for this child. */
  speechSource?: SpeechSource | null;
}

function dialogMode(phase: GatePhase): EntryDialogMode | null {
  const entry =
    phase.kind === 'choosing' || phase.kind === 'confirming-start-over' || phase.kind === 'working'
      ? phase.entry
      : null;
  if (!entry) return null;
  if (phase.kind === 'confirming-start-over') return 'confirm-start-over';
  if (phase.kind === 'working' && phase.choice === 'start-over') return 'confirm-start-over';
  if (entry.state === 'COMPLETED') return 'completed';
  if (entry.state === 'COMPLETED_WITH_ACTIVE_REPLAY') return 'replay-in-progress';
  if (entry.state === 'IN_PROGRESS') return 'in-progress';
  return null; // NEW starts without asking
}

function entryOf(phase: GatePhase) {
  return phase.kind === 'choosing' ||
    phase.kind === 'confirming-start-over' ||
    phase.kind === 'working'
    ? phase.entry
    : null;
}

function entryTitle(phase: GatePhase): string | null {
  return phase.kind === 'choosing' ||
    phase.kind === 'confirming-start-over' ||
    phase.kind === 'working'
    ? (phase.entry?.title ?? null)
    : null;
}

const LINE_FOR: Record<EntryDialogMode, { id: string; text: string }> = {
  'in-progress': { id: ENTRY_LINE_IDS.inProgress, text: ENTRY_COPY.inProgressBody },
  'replay-in-progress': {
    id: ENTRY_LINE_IDS.replayInProgress,
    text: ENTRY_COPY.replayInProgressBody,
  },
  completed: { id: ENTRY_LINE_IDS.completed, text: ENTRY_COPY.completedBody },
  'confirm-start-over': { id: ENTRY_LINE_IDS.confirmStartOver, text: ENTRY_COPY.confirmBody },
};

/**
 * LAI-ADV-LIFECYCLE-01b: the one entry gate every adventure goes through (the adventure lifecycle
 * ADR's entry and navigation section, LAI-ADV-LIFECYCLE-01). It reads Django's entry state, asks the child when there is something to ask, and
 * mounts `children` only once the child's choice is granted, inside `AdventureEntryContext`.
 *
 * Nothing changes until the child chooses: Go Back, Escape and the browser's Back button leave
 * without a request. A refresh reads the state again. A signed-out parent is sent to sign in by the
 * app's session-expiry handling and comes back here; nothing was changed, so nothing is lost.
 */
export function AdventureEntryGate(props: AdventureEntryGateProps) {
  const { childId, adventureSlug, adventureTitle, backHref, onGoBack, children } = props;
  const navigate = useNavigate();
  const gate = useAdventureEntryGate({ childId, adventureSlug, api: props.api });
  const speech = useSpeech({ childId, scopeName: 'adventure-entry', source: props.speechSource });
  const { phase } = gate;
  const mode = dialogMode(phase);

  const speak = (m: EntryDialogMode) => {
    const line = LINE_FOR[m];
    void speech.speak({ reference: { kind: 'line', id: line.id }, fallbackText: line.text });
  };

  // Read each question aloud once when it appears (Sprouts need not read).
  const speakRef = useRef(speak);
  speakRef.current = speak;
  // `useSpeech` returns new functions as its state changes; the refs keep this effect to one run
  // per question, so speaking never restarts itself.
  const stopRef = useRef(speech.stop);
  stopRef.current = speech.stop;
  const asking = mode !== null && phase.kind !== 'working';
  useEffect(() => {
    if (!asking || !mode) return;
    speakRef.current(mode);
    return () => stopRef.current();
  }, [asking, mode]);

  const goBack = () => {
    speech.stop();
    if (onGoBack) onGoBack();
    else if (backHref) navigate(backHref);
    else navigate(-1);
  };

  if (phase.kind === 'granted') {
    return (
      <AdventureEntryContext.Provider value={phase.grant}>
        {children}
      </AdventureEntryContext.Provider>
    );
  }

  if (phase.kind === 'loading' || (phase.kind === 'working' && !mode)) {
    return <p role="status">{ENTRY_COPY.loading}</p>;
  }

  if (phase.kind === 'failed') {
    const message =
      phase.reason === 'unavailable'
        ? ENTRY_COPY.unavailable
        : phase.reason === 'not-found'
          ? ENTRY_COPY.notFound
          : phase.reason === 'not-allowed'
            ? ENTRY_COPY.notAllowed
            : ENTRY_COPY.failed;
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="status" className="m-0 text-lg">
          {message}
        </p>
        <div className="flex flex-wrap gap-3">
          {phase.reason === 'retry' || phase.reason === 'signed-out' ? (
            <PortalButton tone="tropical" size="lg" onClick={phase.retry}>
              {ENTRY_COPY.tryAgain}
            </PortalButton>
          ) : null}
          <PortalButton tone="quiet" size="lg" onClick={goBack}>
            {ENTRY_COPY.goBack}
          </PortalButton>
        </div>
      </div>
    );
  }

  if (!mode) return <p role="status">{ENTRY_COPY.loading}</p>;

  return (
    <AdventureEntryDialog
      mode={mode}
      adventureTitle={entryTitle(phase) ?? adventureTitle}
      busy={phase.kind === 'working'}
      canPlayAgain={entryOf(phase)?.actions.includes('PLAY_AGAIN') ?? true}
      canStartOver={entryOf(phase)?.actions.includes('START_OVER') ?? false}
      changedNotice={phase.kind === 'choosing' && phase.changed}
      onContinue={() => gate.choose('continue')}
      onStartOver={gate.askStartOver}
      onPlayAgain={() => gate.choose('play-again')}
      onGoBack={goBack}
      onConfirmStartOver={() => gate.choose('start-over')}
      onCancelStartOver={gate.cancelStartOver}
      onHearAgain={() => speak(mode)}
    />
  );
}
