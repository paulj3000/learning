import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { PortalButton } from '../../portal/ui';
import { ENTRY_COPY } from './copy';

/**
 * LAI-ADV-LIFECYCLE-01b: the reusable adventure entry dialog. Presentational only: the gate owns
 * what happens. Tablet-first, with large touch targets and an icon on every choice, so a Sprout
 * can choose by picture while the words are read aloud (`onHearAgain`).
 *
 * - Focus moves into the dialog, stays inside it (Tab and Shift+Tab wrap) and goes back to where
 *   it was when the dialog closes.
 * - Escape is Go Back (or, in the Start Over question, "No, keep my place"); neither changes
 *   anything.
 * - It adds no history entry, so the browser's Back button simply leaves the page.
 * - While a choice is being saved every button is disabled, so a double tap cannot send twice.
 */
export type EntryDialogMode =
  'in-progress' | 'replay-in-progress' | 'completed' | 'confirm-start-over';

export interface AdventureEntryDialogProps {
  mode: EntryDialogMode;
  adventureTitle: string;
  busy?: boolean;
  /** False when the child may not start a new attempt now: a finished adventure offers Go Back only. */
  canPlayAgain?: boolean;
  /**
   * False when the server does not offer Start Over (it may not open a new attempt now, G19):
   * an adventure in progress then offers Continue Adventure and Go Back only.
   */
  canStartOver?: boolean;
  /** Shown once after the state changed in another place (a 409). */
  changedNotice?: boolean;
  onContinue(): void;
  onStartOver(): void;
  onPlayAgain(): void;
  onGoBack(): void;
  onConfirmStartOver(): void;
  onCancelStartOver(): void;
  /** Reads the dialog aloud again. Omitted when there is no narration. */
  onHearAgain?(): void;
}

type IconKind = 'continue' | 'start-over' | 'play-again' | 'go-back' | 'yes' | 'no' | 'hear';

const ICON_PATHS: Record<IconKind, ReactNode> = {
  continue: <path d="M8 5v14l11-7z" />,
  'start-over': <path d="M12 5V1L7 6l5 5V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z" />,
  'play-again': (
    <path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z" />
  ),
  'go-back': <path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z" />,
  yes: <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" />,
  no: <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1 5h2v6h-2zm0 8h2v2h-2z" />,
  hear: (
    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z" />
  ),
};

function ChoiceIcon({ kind }: { kind: IconKind }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      width="32"
      height="32"
      fill="currentColor"
      data-icon={kind}
      className="shrink-0"
    >
      {ICON_PATHS[kind]}
    </svg>
  );
}

function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('button:not([disabled]), [href], [tabindex="0"]')];
}

export function AdventureEntryDialog(props: AdventureEntryDialogProps) {
  const {
    mode,
    adventureTitle,
    busy = false,
    canPlayAgain = true,
    canStartOver = true,
    changedNotice = false,
    onHearAgain,
  } = props;
  const titleId = useId();
  const bodyId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);

  // Remember what had focus before the dialog opened, and give it back when it closes.
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      if (previous && document.contains(previous)) previous.focus();
    };
  }, []);

  // The safe first choice gets focus whenever the question changes.
  useEffect(() => {
    primaryRef.current?.focus();
  }, [mode]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      if (busy) return;
      if (mode === 'confirm-start-over') props.onCancelStartOver();
      else props.onGoBack();
      return;
    }
    if (event.key !== 'Tab' || !dialogRef.current) return;
    const items = focusables(dialogRef.current);
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const title =
    mode === 'confirm-start-over'
      ? ENTRY_COPY.confirmTitle
      : mode === 'completed'
        ? ENTRY_COPY.completedTitle(adventureTitle)
        : mode === 'replay-in-progress'
          ? ENTRY_COPY.replayInProgressTitle(adventureTitle)
          : ENTRY_COPY.inProgressTitle(adventureTitle);
  const body =
    mode === 'confirm-start-over'
      ? ENTRY_COPY.confirmBody
      : mode === 'completed'
        ? ENTRY_COPY.completedBody
        : mode === 'replay-in-progress'
          ? ENTRY_COPY.replayInProgressBody
          : ENTRY_COPY.inProgressBody;

  const choice = (
    kind: IconKind,
    label: string,
    onClick: () => void,
    tone: 'tropical' | 'ocean' | 'treasure' | 'quiet',
    primary = false,
  ) => (
    <PortalButton
      ref={primary ? primaryRef : undefined}
      tone={tone}
      size="lg"
      block
      disabled={busy}
      onClick={onClick}
      className="min-h-16 justify-start gap-3 text-xl"
    >
      <ChoiceIcon kind={kind} />
      <span>{label}</span>
    </PortalButton>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        aria-busy={busy || undefined}
        onKeyDown={onKeyDown}
        className="flex w-full max-w-lg flex-col gap-5 rounded-3xl bg-paper p-6 text-ink shadow-xl sm:p-8"
      >
        <h2 id={titleId} className="m-0 text-2xl sm:text-3xl">
          {title}
        </h2>
        {changedNotice && mode !== 'confirm-start-over' ? (
          <p role="status" className="m-0 text-lg">
            {ENTRY_COPY.changed}
          </p>
        ) : null}
        <p id={bodyId} className="m-0 text-lg sm:text-xl">
          {body}
        </p>
        {onHearAgain ? (
          <PortalButton tone="quiet" size="md" onClick={onHearAgain} className="self-start gap-2">
            <ChoiceIcon kind="hear" />
            <span>{ENTRY_COPY.hearAgain}</span>
          </PortalButton>
        ) : null}
        <div className="flex flex-col gap-3">
          {mode === 'confirm-start-over' ? (
            <>
              {choice('no', ENTRY_COPY.confirmNo, props.onCancelStartOver, 'tropical', true)}
              {choice('yes', ENTRY_COPY.confirmYes, props.onConfirmStartOver, 'quiet')}
            </>
          ) : mode === 'completed' ? (
            <>
              {canPlayAgain
                ? choice('play-again', ENTRY_COPY.playAgain, props.onPlayAgain, 'treasure', true)
                : null}
              {choice('go-back', ENTRY_COPY.goBack, props.onGoBack, 'quiet', !canPlayAgain)}
            </>
          ) : (
            <>
              {choice('continue', ENTRY_COPY.continue, props.onContinue, 'tropical', true)}
              {canStartOver
                ? choice('start-over', ENTRY_COPY.startOver, props.onStartOver, 'ocean')
                : null}
              {choice('go-back', ENTRY_COPY.goBack, props.onGoBack, 'quiet')}
            </>
          )}
        </div>
        {busy ? (
          <p role="status" className="m-0 text-base">
            {ENTRY_COPY.working}
          </p>
        ) : null}
      </div>
    </div>
  );
}
