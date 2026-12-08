/**
 * LAI-NAV-16 (owner decision D-NAV-16, 2026-12-08): the standard exit set, one contract for every
 * child-mode page, so a new realm or destination inherits it with no exit code of its own.
 *
 * Four kinds, each with one purpose:
 * - `previous`: a step back within the current adventure (the Writing Room to the castle, the
 *   creek to the cove, the Heart to the volcano, a chapter to its Place page). Never the outside
 *   page the child came from: that origin (D1-R `?returnTo`) is always one of the other three.
 * - `realm`: "Back to <Realm>", the Realm page.
 * - `harbor`: "Back to Welcome Harbor", the canonical harbor.
 * - `leave`: "Leave island", the Realms selection page.
 *
 * No two exits lead to the same page, and none leads to the page the child is on. Every href is
 * built by `portalPath` (encoded) or passed through `safeReturnPath`, never from the referrer,
 * `history.back()` or router state (LAI 08). Exits only navigate: none ends, completes or
 * abandons anything, and none waits for an activity to be finished (LAI 06).
 *
 * Pure: no React, no router.
 */
import { portalPath, type PortalDestination } from '../exit/adventureRoutes';
import { getWorld } from '../../worlds/worlds';
import { ISLAND_LOCATIONS } from '../../island/locations';
import {
  WELCOME_HARBOR_TITLE,
  destinationForPlace,
  destinationForRegion,
  exitLabel,
  getDestination,
  registeredReturnLabel,
  type PlayableDestination,
} from './destinations';
import { safeReturnPath } from './safePath';
import { HARBOR_TARGETS, harborHref } from './harborTarget';

export { harborHref };

export type StandardExitKind = 'previous' | 'realm' | 'harbor' | 'leave';

/** Precedence and on-screen order, from the nearest step back to leaving the island. */
export const STANDARD_EXIT_ORDER: readonly StandardExitKind[] = [
  'previous',
  'realm',
  'harbor',
  'leave',
];

/**
 * The owner's open choices, as data (Q-16a, Q-16b, provisional 2026-12-08): changing an answer
 * is a one-line change here, never a change at a call site.
 */
export const EXIT_POLICY = {
  /**
   * The canonical Welcome Harbor, by context (owner decision D-NAV-16b, option A, 2026-12-08):
   * from inside a 3D scene, the 3D harbor itself (GE-077: 3D to 3D, no 2D page between); from any
   * other page, the Welcome Harbor page (D1).
   */
  harbor: HARBOR_TARGETS,
  /** The Realms selection page every "Leave island" returns to (AP-03). */
  leave: { kind: 'realm-explorer' } as PortalDestination,
} as const;

export const HOME_REALM_SLUG = 'learning-adventure-island';

export const STANDARD_EXIT_COPY = {
  harbor: `Back to ${WELCOME_HARBOR_TITLE}`,
  leave: 'Leave island',
} as const;

export interface StandardExit {
  kind: StandardExitKind;
  label: string;
  /** Null only for a `previous` that closes an overlay instead of navigating. */
  href: string | null;
}

/** An overlay's own step back (a story panel inside the castle): it closes, it never navigates. */
export interface OverlayPrevious {
  label: string;
}

export interface StandardExitInput {
  childId: string;
  /** The current router pathname. */
  pathname: string;
  /** The page's `?returnTo`, if any. Used only to name the scene an adventure was launched from. */
  carriedReturn?: string | null;
  /** A registered overlay's step back, which wins over the page's own. */
  overlay?: OverlayPrevious | null;
}

/** Where the current page sits: its Realm and its step back. */
export interface ExitPlace {
  /** True inside a 3D scene (`/explore/:regionId`). */
  inScene: boolean;
  realmSlug: string | null;
  previous: { href: string; label: string } | null;
}

const SOURCE_PLACES = new Map(ISLAND_LOCATIONS.map((location) => [location.slug, location]));

/** "Back to <name>", reading naturally mid-sentence ("Back to the Writing Room"). */
export function backTo(title: string): string {
  return `Back to ${title.replace(/^The /, 'the ')}`;
}

function trimPath(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
}

function safeDecode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/** The child-facing name of a Realm, or null when the client cannot name it. */
export function realmTitle(realmSlug: string): string | null {
  const world = getWorld(realmSlug);
  if (world) return world.title;
  for (const destination of allDestinations()) {
    const target = destination.returnTo;
    if (target.to.kind === 'realm' && target.to.realmSlug === realmSlug) return target.title;
  }
  return null;
}

function allDestinations(): PlayableDestination[] {
  return STANDARD_DESTINATION_IDS.map((id) => getDestination(id)).filter(
    (destination): destination is PlayableDestination => destination !== null,
  );
}

const STANDARD_DESTINATION_IDS = [
  'welcome-harbor',
  'welcome-harbor-walk',
  'pirate-builder-bay',
  'treasure-cove',
  'crocodile-creek',
  'storykeeper-castle',
  'castle-writing-room',
  'firepeak-volcano',
  'firepeak-heart',
  'north-pole-village',
  'clockwork-harbor',
  'wonderwild-forest',
  'dragons-sanctuary',
  'fossil-ridge-camp',
] as const;

/**
 * A destination's step back within its adventure: its registered return, when that is a 3D
 * scene or a Place (not the harbor, the Realm Explorer or a Realm page, which are exits of their
 * own).
 */
function destinationPrevious(
  childId: string,
  destination: PlayableDestination,
): { href: string; label: string } | null {
  const { to } = destination.returnTo;
  if (to.kind !== 'area' && to.kind !== 'place') return null;
  return { href: portalPath(childId, to), label: exitLabel(destination.returnTo) };
}

function placeRealm(placeSlug: string): string | null {
  const destination = destinationForPlace(placeSlug);
  if (destination) return destination.realmSlug;
  return SOURCE_PLACES.get(placeSlug)?.worldSlug ?? null;
}

function placeTitle(placeSlug: string): string | null {
  return destinationForPlace(placeSlug)?.title ?? SOURCE_PLACES.get(placeSlug)?.title ?? null;
}

/** The current page's Realm and step back, from its path alone. */
export function exitPlaceForPath(
  childId: string,
  pathname: string,
  carriedReturn: string | null = null,
): ExitPlace {
  const none: ExitPlace = { inScene: false, realmSlug: null, previous: null };
  const root = portalPath(childId, { kind: 'island-explorer' });
  const path = trimPath(pathname);
  if (path !== root && !path.startsWith(`${root}/`)) return none;
  const rest = path
    .slice(root.length)
    .split('/')
    .filter((part) => part.length > 0)
    .map(safeDecode);
  if (rest.some((part) => part === null)) return none;
  const [section, slug, sub, template] = rest as string[];

  if (section === undefined) return { ...none, realmSlug: HOME_REALM_SLUG };
  // The Realms pages are browsing pages: no Realm to go back to.
  if (section === 'realms') return none;
  if (section === 'worlds' && slug) return { ...none, realmSlug: slug };

  if (section === 'explore' && slug) {
    const destination = destinationForRegion(slug);
    if (!destination) return { ...none, inScene: true };
    return {
      inScene: true,
      realmSlug: destination.realmSlug,
      previous: destinationPrevious(childId, destination),
    };
  }

  if (section === 'locations' && slug) {
    const realmSlug = placeRealm(slug);
    if (sub === undefined) return { ...none, realmSlug };
    if (sub === 'adventures' && template) {
      // An adventure launched from a 3D scene steps back to that scene; otherwise to its Place.
      const carried = safeReturnPath(childId, carriedReturn);
      if (carried?.startsWith(`${root}/explore/`)) {
        const label = registeredReturnLabel(childId, carried);
        if (label) return { ...none, realmSlug, previous: { href: carried, label } };
      }
      // A Place with no page of its own (a Realm Django alone serves) steps back to its scene.
      const destination = destinationForPlace(slug);
      if (!SOURCE_PLACES.has(slug) && destination?.scene) {
        return {
          ...none,
          realmSlug,
          previous: {
            href: portalPath(childId, destination.entries.default.to),
            label: backTo(destination.title),
          },
        };
      }
      const title = placeTitle(slug);
      const href = portalPath(childId, { kind: 'place', locationSlug: slug });
      return { ...none, realmSlug, previous: title ? { href, label: backTo(title) } : null };
    }
    // An activity inside a Place, such as the Writing Room's writing page: back to its scene.
    const destination = destinationForPlace(slug);
    if (destination?.scene) {
      return {
        ...none,
        realmSlug,
        previous: {
          href: portalPath(childId, destination.entries.default.to),
          label: backTo(destination.title),
        },
      };
    }
    return { ...none, realmSlug };
  }

  return none;
}

/**
 * A Realm's main destination (its hub), derived from the registry (D-NAV-16, 2026-12-08): the
 * destination marked `realmHub`, else the Realm's own walkable hub page (`/worlds/:slug`, a Realm
 * the client registers, such as Creature Care Cove). Null for the home Realm, whose hub is
 * Welcome Harbor (the harbor exit covers it), and for a Realm with neither.
 */
export function realmHubHref(
  childId: string,
  realmSlug: string,
  destinations: readonly PlayableDestination[] = allDestinations(),
): string | null {
  if (realmSlug === HOME_REALM_SLUG) return null;
  const hub = destinations.find((d) => d.realmSlug === realmSlug && d.realmHub === true);
  if (hub) return portalPath(childId, hub.entries.default.to);
  return getWorld(realmSlug) ? portalPath(childId, { kind: 'island', worldSlug: realmSlug }) : null;
}

/**
 * "Back to <Realm>" (D-NAV-16): shown inside a Realm's separate places (an adventure, a building,
 * a zone), leading to the Realm's hub. Not shown in the hub itself: the exit would lead to the
 * page the child is on, so `standardExits` drops it. Derived for every Realm, present and future.
 */
export function realmExitFor(
  childId: string,
  realmSlug: string,
  destinations: readonly PlayableDestination[] = allDestinations(),
): StandardExit | null {
  const href = realmHubHref(childId, realmSlug, destinations);
  // The Realm's name; for a Realm the client cannot name, its hub's own title.
  const hubTitle = destinations.find((d) => d.realmSlug === realmSlug && d.realmHub)?.title;
  const title = href ? (realmTitle(realmSlug) ?? hubTitle ?? null) : null;
  return href && title ? { kind: 'realm', label: backTo(title), href } : null;
}

/**
 * The standard exits for a page, in order, with no two leading to the same page and none to the
 * page itself.
 */
export function standardExits(input: StandardExitInput): StandardExit[] {
  const { childId, overlay = null } = input;
  const current = trimPath(input.pathname);
  const place = exitPlaceForPath(childId, input.pathname, input.carriedReturn ?? null);

  const candidates: StandardExit[] = [];
  if (overlay) {
    candidates.push({ kind: 'previous', label: overlay.label, href: null });
  } else if (place.previous) {
    candidates.push({ kind: 'previous', ...place.previous });
  }

  const realmExit = place.realmSlug ? realmExitFor(childId, place.realmSlug) : null;
  if (realmExit) candidates.push(realmExit);

  candidates.push({
    kind: 'harbor',
    label: STANDARD_EXIT_COPY.harbor,
    href: harborHref(childId, place.inScene),
  });

  // The Realms pages are where "Leave island" goes, and browsing them is not being on an island.
  const realms = portalPath(childId, EXIT_POLICY.leave);
  if (current !== realms && !current.startsWith(`${realms}/`)) {
    candidates.push({ kind: 'leave', label: STANDARD_EXIT_COPY.leave, href: realms });
  }

  const seen = new Set<string>([current]);
  const exits: StandardExit[] = [];
  for (const exit of candidates) {
    if (exit.href !== null) {
      if (seen.has(exit.href)) continue;
      seen.add(exit.href);
    }
    exits.push(exit);
  }
  return exits;
}
