import styles from '../../../WorldView.module.css';

/** The words on every castle story panel's way out (LAI-NAV-02): it closes the panel, in place. */
export const BACK_TO_CASTLE_LABEL = 'Back to Storykeeper Castle';

/**
 * What a castle story panel shows before its session is ready (SC-R12 child-facing states): a
 * polite status while it opens, and, if it cannot open, an alert with a way back into the castle,
 * so a child is never left at a dead end. The castle itself stays walkable either way. LAI-NAV-02:
 * the way back closes the panel and keeps the child in the castle; it used to leave the castle
 * for the Place page, labelled "Back to the map".
 */
export function CastleSessionLoading({ message }: { message: string }) {
  return (
    <p className={styles.status} role="status">
      {message}
    </p>
  );
}

export function CastleSessionUnavailable({
  message,
  onBackToCastle,
}: {
  message: string;
  onBackToCastle: () => void;
}) {
  return (
    <div className={styles.status} role="alert">
      <p>{message} You can keep exploring the castle, or try again later.</p>
      <button type="button" onClick={onBackToCastle}>
        {BACK_TO_CASTLE_LABEL}
      </button>
    </div>
  );
}

/**
 * LAI-NAV-02: a castle story panel can always be put down. "Not now" closes the panel and keeps
 * the child where they stand; the session stays open on the server, so walking back to the same
 * spot carries on from the same step. Hidden on the finished card, whose own button says
 * "Back to Storykeeper Castle".
 */
export function CastlePanelNotNow({
  step,
  onBackToCastle,
}: {
  step: { presentation: { kind: string } };
  onBackToCastle: () => void;
}) {
  if (step.presentation.kind === 'complete') return null;
  return (
    <button type="button" onClick={onBackToCastle}>
      Not now
    </button>
  );
}
