import { Link } from 'react-router-dom';
import styles from './AdventureRunner.module.css';
import type { CompletionView } from '../../api/play/stepRunnerApi';

/** Authored, read-aloud copy for a finish with no closing step of its own (BR19). */
export const ADVENTURE_COMPLETE_HEADING = 'Adventure complete!';
export const ADVENTURE_COMPLETE_TEXT = 'You did it! What you did here is now part of the island.';

interface AdventureCompleteCardProps {
  /** What the server said finishing changed, when this client saw the finishing answer. */
  completion: CompletionView | null;
  backToMapHref: string;
  backToMapLabel?: string;
}

/**
 * The calm success card for an adventure the server has finished but served no closing step for
 * (BR19: the tide gate ends on its world change, so the COMPLETED session's step is null). It
 * shows the same heading and finish link as an authored COMPLETE step (`AdventureStepCard`),
 * plus the server's own authored reward messages. It never grades or records anything.
 */
export function AdventureCompleteCard({
  completion,
  backToMapHref,
  backToMapLabel = 'Back to the map',
}: AdventureCompleteCardProps) {
  const messages = (completion?.rewards ?? [])
    .map((reward) => reward.message)
    .filter((message) => message.trim().length > 0);
  return (
    <section className={styles.completeCard} aria-live="polite">
      <h1 className={styles.completeHeading}>{ADVENTURE_COMPLETE_HEADING}</h1>
      <p className={styles.completeText}>{ADVENTURE_COMPLETE_TEXT}</p>
      {messages.map((message) => (
        <p key={message} className={styles.completeText}>
          {message}
        </p>
      ))}
      <Link to={backToMapHref}>{backToMapLabel}</Link>
    </section>
  );
}
