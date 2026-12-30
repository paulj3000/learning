/**
 * What a child sees of scoring, by age band (ADR-099, owner decision D2).
 *
 * - Sprouts (3 to 4): pictures only. No digits anywhere, visible or spoken.
 * - Pathfinders (5 to 6): stars as "2 of 3", read aloud.
 * - Explorers (7 to 8): stars and achievements.
 *
 * No band ever shows XP, a level, a coin count, Learning Points, a total, a rank, a personal best
 * or a "next level" figure. Those are parent facts (`ParentProgressionPanel`). An unknown or
 * missing band is treated as a Sprout: it shows the least.
 */
import { isCelebratable } from './pendingAwards';
import type { AwardEntry } from './types';

export type PresentationBand = 'SPROUT' | 'PATHFINDER' | 'EXPLORER';

export const DEFAULT_PRESENTATION_BAND: PresentationBand = 'SPROUT';

export interface StarsText {
  /** Text shown beside the stars, or `null` when the stars are the whole message. */
  visible: string | null;
  /** What a screen reader says. Contains no digits for a Sprout. */
  spoken: string;
}

export function starsText(stars: number, maxStars: number, band: PresentationBand): StarsText {
  const max = Math.max(0, Math.floor(maxStars));
  const earned = Math.min(max, Math.max(0, Math.floor(stars)));
  if (band === 'SPROUT') {
    const spoken =
      earned === 0
        ? 'No stars yet. Keep exploring!'
        : earned >= max
          ? 'You found all the stars!'
          : 'You found some stars!';
    return { visible: null, spoken };
  }
  return {
    visible: `${earned} of ${max}`,
    spoken: `You found ${earned} of ${max} ${max === 1 ? 'star' : 'stars'}`,
  };
}

/**
 * The line a child sees for a confirmed award, or `null` (nothing is shown). Only stars are ever
 * celebrated to a child: XP, coins and Learning Points are never announced.
 */
export function childAwardLine(entry: AwardEntry, band: PresentationBand): string | null {
  if (!isCelebratable(entry) || entry.currency !== 'STAR') return null;
  if (band !== 'EXPLORER') return 'You found a new star!';
  return `+${entry.amount} ${entry.amount === 1 ? 'star' : 'stars'}`;
}
