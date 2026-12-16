import type { ChildHome, HomeRegion } from '../../api/play/homeApi';
import type { AgeBand } from '../../api/play/types';
import { destinationForRegion, resolveDestination } from '../portal/destinations/destinations';
import { portalPath } from '../portal/exit/adventureRoutes';

/** What the dashboard has from the home API: still loading, failed, or the summary. */
export type ChildHomeState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; home: ChildHome };

/**
 * Which adventure the child homepage features (AP-02, AP-05). Pure, so the rule is tested on its
 * own. Owner order (AP-05, 2026-12-16), exactly:
 *
 * 1. Continue an unfinished adventure: one the child left open, picked up where they were. A
 *    featured 3D Area the child is already playing is in this list too, so it says "Keep going",
 *    never a second competing button.
 * 2. The adventure staff feature in Django Admin (`FeaturedArea`), when Django says this child
 *    may enter it now (Django sends nothing otherwise; `available` is checked again here).
 * 3. Return to the previous adventure: the place they played last, if it can still be played.
 * 4. Start a new adventure: a suggested next place the server picked (playable, chests left).
 *
 * Otherwise nothing: the page invites the child to choose a place instead.
 */
export type FeaturedAdventure =
  | { kind: 'RESUME'; region: HomeRegion }
  | { kind: 'FEATURED'; region: HomeRegion; headline: string | null }
  | { kind: 'RETURN'; region: HomeRegion }
  | { kind: 'START'; region: HomeRegion };

export function pickFeatured(home: ChildHome): FeaturedAdventure | null {
  const open = home.resume.find((region) => region.available);
  if (open) return { kind: 'RESUME', region: open };
  const staff = home.featured;
  if (staff?.region.available) {
    return { kind: 'FEATURED', region: staff.region, headline: staff.headline };
  }
  if (home.lastRegion?.available) return { kind: 'RETURN', region: home.lastRegion };
  const next = home.nextRegions.find((region) => region.available);
  return next ? { kind: 'START', region: next } : null;
}

/** The dashboard's main card for each state of the home summary, including loading and error. */
export type DashboardCard =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'empty' }
  | { status: 'ready'; featured: FeaturedAdventure };

export function dashboardCard(state: ChildHomeState): DashboardCard {
  if (state.status !== 'ready') return { status: state.status };
  const featured = pickFeatured(state.home);
  return featured ? { status: 'ready', featured } : { status: 'empty' };
}

/**
 * Where the card's button goes, from the Navigation Engine only (no URL of its own):
 *
 * - Continue opens the 3D Area the child left open (`portalPath` `area`), where their open
 *   session and checkpoint are.
 * - Every other kind resolves through the destination registry (`resolveDestination`) for the
 *   child's band, so a band whose entry is an Adventure (a Sprout at Pirate Builder Bay or the
 *   castle) opens the Adventure page, whose entry gate (LAI-ADV-LIFECYCLE-01b, entry contract v1)
 *   asks Django and lets the child choose. It never starts, resumes or replays anything itself.
 * - An Area with no registry row opens its 3D Area, which guards itself (contract R5).
 */
export function featuredHref(
  childId: string,
  featured: FeaturedAdventure,
  ageBand: AgeBand | null,
): string {
  const area = portalPath(childId, { kind: 'area', regionId: featured.region.regionId });
  if (featured.kind === 'RESUME') return area;
  const destination = destinationForRegion(featured.region.regionId);
  if (!destination) return area;
  const resolved = resolveDestination({
    childId,
    destinationId: destination.id,
    ageBand,
    available: featured.region.available,
    origin: portalPath(childId, { kind: 'island-explorer' }),
  });
  return resolved.status === 'open' ? resolved.href : area;
}

/** Child-facing words for each kind. Readable aloud; no em dashes (CLAUDE.md section 13). */
export const FEATURED_COPY = {
  RESUME: { heading: 'Continue your adventure', action: 'Keep going' },
  FEATURED: { heading: 'Featured adventure', action: 'Play now' },
  RETURN: { heading: 'Go back to your last adventure', action: 'Go back' },
  START: { heading: 'Start a new adventure', action: "Let's go" },
} as const;

/** The card's picture until 3D Areas carry published art (the API's `thumbnailAssetId`). */
export const FEATURED_ICON = { RESUME: '🧭', FEATURED: '⭐', RETURN: '🧭', START: '🗺️' } as const;

/** The card's heading: the staff headline for a featured adventure when set, else the default. */
export function featuredHeading(featured: FeaturedAdventure): string {
  return featured.kind === 'FEATURED' && featured.headline
    ? featured.headline
    : FEATURED_COPY[featured.kind].heading;
}
