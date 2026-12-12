import { useRegisterPreviousExit } from '../../../../portal/exit';
import styles from '../../../WorldView.module.css';

/**
 * The words on every castle story panel's way out (LAI-NAV-02): it closes the panel, in place.
 * D-NAV-16: the island's standard "Back to <place>" exit shows them while a panel is open.
 */
export const BACK_TO_CASTLE_LABEL = 'Back to Storykeeper Castle';

/**
 * What a castle story panel shows before its session is ready (SC-R12 child-facing states): a
 * polite status while it opens, and, if it cannot open, an alert with a way back into the castle,
 * so a child is never left at a dead end. The castle itself stays walkable either way. D-NAV-16:
 * the way back is the standard "Back to Storykeeper Castle" exit the panel registers
 * (`useCastlePanelExit`), so the alert does not repeat it.
 */
export function CastleSessionLoading({ message }: { message: string }) {
  return (
    <p className={styles.status} role="status">
      {message}
    </p>
  );
}

export function CastleSessionUnavailable({ message }: { message: string }) {
  return (
    <div className={styles.status} role="alert">
      <p>{message} You can keep exploring the castle, or try again later.</p>
    </div>
  );
}

/**
 * D-NAV-16 (LAI-NAV-02): while a castle story panel is open, the island's standard step back is
 * "Back to Storykeeper Castle", which closes the panel and keeps the child where they stand. It
 * replaces the panel's own "Not now". The session stays open on the server, so walking back to
 * the same spot carries on from the same step. Unregistered when the panel closes.
 */
export function useCastlePanelExit(onBackToCastle: () => void): void {
  useRegisterPreviousExit({ label: BACK_TO_CASTLE_LABEL, onSelect: onBackToCastle });
}
