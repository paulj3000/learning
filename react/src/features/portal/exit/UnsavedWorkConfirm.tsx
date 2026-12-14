import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { PortalButton } from '../ui';
import type { UnsavedWorkPrompt } from './unsavedWork';

const SAVING_DEFAULT = 'Saving...';

interface UnsavedWorkConfirmProps {
  prompt: UnsavedWorkPrompt;
  onKeep(): void;
  onLeave(): void;
  /** Present when the activity offers to finish its work first. */
  onSave?: () => void;
}

/**
 * LAI-NAV-16g: the leave warning for unsaved work, in the activity's own words. Large buttons,
 * nothing to answer; focus starts on the "keep" choice so a double tap does not lose the work,
 * and Escape keeps it too. Focus returns where it was when the warning closes.
 */
export function UnsavedWorkConfirm({ prompt, onKeep, onLeave, onSave }: UnsavedWorkConfirmProps) {
  const titleId = useId();
  const bodyId = useId();
  const keepRef = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    keepRef.current?.focus();
    return () => {
      if (previous && document.contains(previous)) previous.focus();
    };
  }, []);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onKeep();
      return;
    }
    // Focus stays inside the warning: Tab and Shift+Tab cycle through its buttons.
    if (event.key !== 'Tab') return;
    const buttons = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not([disabled])'),
    );
    if (buttons.length === 0) return;
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        aria-busy={busy}
        data-unsaved-work-warning
        onKeyDown={onKeyDown}
        className="flex w-full max-w-md flex-col gap-4 rounded-3xl bg-paper p-6 text-ink shadow-xl"
      >
        <h2 id={titleId} className="m-0 text-2xl">
          {prompt.title}
        </h2>
        <p id={bodyId} className="m-0 text-lg">
          {prompt.body}
        </p>
        {/* Read out while "finish first" runs (LAI 12 M1). Keep stays available throughout. */}
        <p role="status" className="m-0 min-h-6 text-base">
          {busy ? (prompt.savingLabel ?? SAVING_DEFAULT) : ''}
        </p>
        <div className="flex flex-col gap-3">
          <PortalButton ref={keepRef} tone="tropical" size="lg" block onClick={onKeep}>
            {prompt.keepLabel}
          </PortalButton>
          {onSave && prompt.save ? (
            <PortalButton
              tone="ocean"
              size="lg"
              block
              disabled={busy}
              onClick={() => {
                setBusy(true);
                // LAI 12 M1: this button disables itself, so focus moves to Keep, never to the page.
                keepRef.current?.focus();
                onSave();
              }}
            >
              {prompt.save.label}
            </PortalButton>
          ) : null}
          <PortalButton tone="quiet" size="lg" block disabled={busy} onClick={onLeave}>
            {prompt.leaveLabel}
          </PortalButton>
        </div>
      </div>
    </div>
  );
}
