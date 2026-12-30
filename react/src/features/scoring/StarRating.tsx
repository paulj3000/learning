import styles from './scoring.module.css';

export interface StarRatingProps {
  stars: number;
  maxStars: number;
  /** What a screen reader says. Defaults to "N of M stars"; a Sprout's view passes a no-digit line. */
  spokenLabel?: string;
}

export function StarRating({ stars, maxStars, spokenLabel }: StarRatingProps) {
  const max = Math.max(0, Math.floor(maxStars));
  const earned = Math.min(max, Math.max(0, Math.floor(stars)));
  return (
    <span className={styles.row} role="img" aria-label={spokenLabel ?? `${earned} of ${max} stars`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} aria-hidden="true" data-earned={i < earned}>
          {i < earned ? '★' : '☆'}
        </span>
      ))}
    </span>
  );
}
