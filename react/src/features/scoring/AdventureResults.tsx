import { humanizeKey } from './format';
import { DEFAULT_PRESENTATION_BAND, starsText, type PresentationBand } from './presentation';
import { StarRating } from './StarRating';
import type { AdventureScore } from './types';
import styles from './scoring.module.css';

/**
 * A child's view of one adventure: stars only, by age band. No XP, coins, Learning Points or
 * personal best, and nothing a child can be ranked or counted down by.
 */
export function AdventureResults({
  adventure,
  ageBand = DEFAULT_PRESENTATION_BAND,
}: {
  adventure: AdventureScore | null | undefined;
  ageBand?: PresentationBand;
}) {
  if (!adventure) return null;
  const title = humanizeKey(adventure.scopeKey);
  const text = starsText(adventure.stars, adventure.maxStars, ageBand);
  return (
    <section className={styles.card} aria-label={`${title} results`}>
      <h3 className={styles.title}>{title}</h3>
      <p>Great exploring! Here is what you found.</p>
      <div className={styles.row}>
        <StarRating
          stars={adventure.stars}
          maxStars={adventure.maxStars}
          spokenLabel={text.spoken}
        />
        {text.visible ? <span>{text.visible}</span> : null}
      </div>
    </section>
  );
}
