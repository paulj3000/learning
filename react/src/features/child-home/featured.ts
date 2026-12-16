import type { ChildHome, HomeFeaturedAdventure, HomeRegion } from '../../api/play/homeApi';
import type { AgeBand } from '../../api/play/types';
import { adventureEntryHref } from '../adventures/lifecycle/adventureEntryHref';
import { destinationForRegion, resolveDestination } from '../portal/destinations/destinations';
import { portalPath } from '../portal/exit/adventureRoutes';

/** What the dashboard has from the home API: still loading, failed, or the summary. */
export type ChildHomeState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; home: ChildHome };

/**
 * Which adventure the child homepage features (AP-02, AP-05). Pure, so the rule is tested on its
 * own. Owner order (AP-05, 2026-12-16), exactly:
 *
 * 1. Continue an unfinished adventure: a 3D Area the child left open, or the staff-featured
 *    Adventure when the child already has an attempt open (its entry gate state is IN_PROGRESS
 *    or COMPLETED_WITH_ACTIVE_REPLAY). Either way it shows ONCE, as Continue ("Keep going"),
 *    never again as Featured.
 * 2. What staff feature in Django Admin (`FeaturedDestination`): a 3D Area or a catalog
 *    Adventure, when Django says this child may enter it now (Django sends nothing otherwise;
 *    `available` is checked again here).
 * 3. Return to the previous adventure: the place they played last, if it can still be played.
 * 4. Start a new adventure: a suggested next place the server picked (playable, chests left).
 *
 * Otherwise nothing: the page invites the child to choose a place instead.
 */
export type FeaturedAdventure =
  | { kind: 'RESUME'; region: HomeRegion }
  | { kind: 'RESUME_ADVENTURE'; adventure: HomeFeaturedAdventure }
  | { kind: 'FEATURED'; region: HomeRegion; headline: string | null }
  | { kind: 'FEATURED_ADVENTURE'; adventure: HomeFeaturedAdventure; headline: string | null }
  | { kind: 'RETURN'; region: HomeRegion }
  | { kind: 'START'; region: HomeRegion };

/** Entry gate states with an attempt open (entry contract v1). */
const OPEN_ATTEMPT_STATES = new Set(['IN_PROGRESS', 'COMPLETED_WITH_ACTIVE_REPLAY']);

export function pickFeatured(home: ChildHome): FeaturedAdventure | null {
  const open = home.resume.find((region) => region.available);
  if (open) return { kind: 'RESUME', region: open };
  const staff = home.featured;
  if (staff?.kind === 'ADVENTURE' && staff.adventure.available) {
    return OPEN_ATTEMPT_STATES.has(staff.adventure.state)
      ? { kind: 'RESUME_ADVENTURE', adventure: staff.adventure }
      : { kind: 'FEATURED_ADVENTURE', adventure: staff.adventure, headline: staff.headline };
  }
  if (staff?.kind === 'AREA' && staff.region.available) {
    return { kind: 'FEATURED', region: staff.region, headline: staff.headline };
  }
  if (home.lastRegion?.available) return { kind: 'RETURN', region: home.lastRegion };
  const next = home.nextRegions.find((region) => region.available);
  return next ? { kind: 'START', region: next } : null;
}

/** What the card shows about its destination, for every kind. */
export interface FeaturedSummary {
  title: string;
  placeTitle: string;
  description: string;
  chestsTotal: number;
  chestsOpened: number;
}

export function featuredSummary(featured: FeaturedAdventure): FeaturedSummary {
  if (featured.kind === 'RESUME_ADVENTURE' || featured.kind === 'FEATURED_ADVENTURE') {
    const { title, placeTitle } = featured.adventure;
    return { title, placeTitle, description: '', chestsTotal: 0, chestsOpened: 0 };
  }
  const { title, placeTitle, description, chestsTotal, chestsOpened } = featured.region;
  return { title, placeTitle, description, chestsTotal, chestsOpened };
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
 * - A featured catalog Adventure (and Continue for one) opens the Adventure page through
 *   `adventureEntryHref` (entry contract v1), with Django's own Place slug. Its entry gate
 *   (`AdventureEntryGate`) asks Django and lets the child start, continue or play again; nothing
 *   starts a session before it. Finishing (or Go Back) returns to the child's homepage.
 * - Continue in a 3D Area opens that Area (`portalPath` `area`), where its open session and
 *   checkpoint are.
 * - Every other kind resolves through the destination registry (`resolveDestination`) for the
 *   child's band, so a band whose entry is an Adventure (a Sprout at Pirate Builder Bay or the
 *   castle) opens the Adventure page, whose entry gate decides.
 * - An Area with no registry row opens its 3D Area, which guards itself (contract R5).
 */
export function featuredHref(
  childId: string,
  featured: FeaturedAdventure,
  ageBand: AgeBand | null,
): string {
  const home = portalPath(childId, { kind: 'island-explorer' });
  if (featured.kind === 'RESUME_ADVENTURE' || featured.kind === 'FEATURED_ADVENTURE') {
    return adventureEntryHref(childId, {
      locationSlug: featured.adventure.locationSlug,
      templateSlug: featured.adventure.adventureId,
      returnTo: home,
    });
  }
  const area = portalPath(childId, { kind: 'area', regionId: featured.region.regionId });
  if (featured.kind === 'RESUME') return area;
  const destination = destinationForRegion(featured.region.regionId);
  if (!destination) return area;
  const resolved = resolveDestination({
    childId,
    destinationId: destination.id,
    ageBand,
    available: featured.region.available,
    origin: home,
  });
  return resolved.status === 'open' ? resolved.href : area;
}

/** Child-facing words for each kind. Readable aloud; no em dashes (CLAUDE.md section 13). */
export const FEATURED_COPY = {
  RESUME: { heading: 'Continue your adventure', action: 'Keep going' },
  RESUME_ADVENTURE: { heading: 'Continue your adventure', action: 'Keep going' },
  FEATURED: { heading: 'Featured adventure', action: 'Play now' },
  FEATURED_ADVENTURE: { heading: 'Featured adventure', action: 'Play now' },
  RETURN: { heading: 'Go back to your last adventure', action: 'Go back' },
  START: { heading: 'Start a new adventure', action: "Let's go" },
} as const;

/** The card's picture until 3D Areas carry published art (the API's `thumbnailAssetId`). */
export const FEATURED_ICON = {
  RESUME: '🧭',
  RESUME_ADVENTURE: '🧭',
  FEATURED: '⭐',
  FEATURED_ADVENTURE: '⭐',
  RETURN: '🧭',
  START: '🗺️',
} as const;

/** The card's heading: the staff headline for a featured adventure when set, else the default. */
export function featuredHeading(featured: FeaturedAdventure): string {
  return (featured.kind === 'FEATURED' || featured.kind === 'FEATURED_ADVENTURE') &&
    featured.headline
    ? featured.headline
    : FEATURED_COPY[featured.kind].heading;
}
