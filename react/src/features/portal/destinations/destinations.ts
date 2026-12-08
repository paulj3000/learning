/**
 * LAI-NAV-04: the destination-specific routing contract (P0 Navigation and Adventure Entry).
 *
 * When a child selects an available adventure, it opens ONE playable destination directly: its
 * own entry scene, spawn, title and return path. A shared Django Place/Area link (ADR-041) never
 * pulls a different destination into that flow (contract R1, R2).
 *
 * The registry below is keyed by a stable `DestinationId`; LAI 05's destination matrix keys on
 * the same ids. Each realm agent owns its own rows (titles, entries, spawns); a change to the
 * shape of this module goes through LAI 04.
 *
 * Authorization is never decided here (R5): a resolved entry is only a URL. The page it opens
 * runs its guard, Django decides ownership, publication, age band and unlocks, and a destination
 * the child cannot open yet resolves to a locked result, never a link.
 *
 * Pure: no React, no router, no API client.
 */
import type { AgeBand } from '../../../api/play/types';
import { portalPath, type PortalDestination } from '../exit/adventureRoutes';
import { safeReturnPath } from './safePath';

export type DestinationId =
  | 'welcome-harbor'
  | 'welcome-harbor-walk'
  | 'pirate-builder-bay'
  | 'treasure-cove'
  | 'crocodile-creek'
  | 'storykeeper-castle'
  | 'castle-writing-room'
  | 'firepeak-volcano'
  | 'firepeak-heart'
  | 'north-pole-village'
  | 'clockwork-harbor'
  | 'wonderwild-forest'
  | 'dragons-sanctuary'
  | 'fossil-ridge-camp';

/**
 * A place a "back" link leads to, with the name its label says (owner decision D1-R): "Back to
 * <title>". Only a link that really goes to the Welcome Harbor page says "harbor".
 */
export interface ReturnTarget {
  to: PortalDestination;
  title: string;
  /** A label other than "Back to <title>", such as the castle's "Walk inside the castle". */
  label?: string;
}

/** One way in: where it opens and, for an Adventure, where its finish link leads. */
export interface DestinationEntry {
  to: PortalDestination;
  /** For an Adventure entry: its finish link. Defaults to the destination's `returnTo`. */
  then?: ReturnTarget;
}

/**
 * Where a destination opens. The band's own entry wins (owner decisions D-NAV-01-A, D-NAV-02-A:
 * a Sprout starts the realm's Sprout card adventure; Pathfinders and Explorers enter in 3D).
 */
export interface DestinationEntries {
  default: DestinationEntry;
  bands?: Partial<Record<AgeBand, DestinationEntry>>;
}

export interface PlayableDestination {
  id: DestinationId;
  /** Child-facing. The entry page's heading or 3D scene title must say exactly this (R3). */
  title: string;
  /** The catalog `World` slug (child-facing "Realm") it belongs to. */
  realmSlug: string;
  entries: DestinationEntries;
  /**
   * The 3D scene it opens, when it is one. `spawnId` is the first-visit spawn checkpoint (null:
   * the manifest's own); a saved checkpoint still wins on return, so progress is kept.
   */
  scene?: { regionId: string; spawnId: string | null };
  /** Where the destination's own exit goes and what it says (R4, D1-R). */
  returnTo: ReturnTarget;
  /**
   * D-NAV-16 (owner, 2026-12-08): this is its Realm's main destination (the Realm hub). Every
   * other destination in the Realm offers "Back to <Realm>" to it; the hub itself does not. The
   * home Realm's hub is Welcome Harbor, whose own exit covers it.
   */
  realmHub?: true;
  /** Unlocks, ownership and age band are always Django's answer (R5). */
  gate: 'server';
  /**
   * A server prerequisite the catalog does not report yet, mirrored so the card fails closed
   * (LAI 06: the Heart of Firepeak refuses a new session until the volcano has awakened).
   */
  prerequisite?: { worldChange: string };
  /** Child-facing words for the calm locked card, so the card and the resolver say the same. */
  lockedHint?: string;
}

const HOME_REALM = 'learning-adventure-island';
export const WELCOME_HARBOR_TITLE = 'Welcome Harbor';
const HARBOR: ReturnTarget = { to: { kind: 'island-explorer' }, title: WELCOME_HARBOR_TITLE };

function area(regionId: string): DestinationEntry {
  return { to: { kind: 'area', regionId } };
}

/**
 * Owner decision D1 (2026-12-06): Welcome Harbor is the `/island/:childId` page, identified as
 * Welcome Harbor, whose primary entry walks the 3D harbor to fix the bridge. Sprouts keep the card
 * hub. D1-R: every exit returns to the page the destination was chosen from, named.
 *
 * Rows are owned by their realm agents (LAI 01 bay and cove, LAI 02 castle, LAI 03 Firepeak and
 * North Pole); LAI 04 owns the shape.
 */
export const DESTINATIONS: Readonly<Record<DestinationId, PlayableDestination>> = {
  'welcome-harbor': {
    id: 'welcome-harbor',
    title: WELCOME_HARBOR_TITLE,
    realmSlug: HOME_REALM,
    realmHub: true,
    entries: { default: { to: { kind: 'island-explorer' } } },
    returnTo: { to: { kind: 'realm-explorer' }, title: 'Realms' },
    gate: 'server',
  },
  'welcome-harbor-walk': {
    id: 'welcome-harbor-walk',
    title: WELCOME_HARBOR_TITLE,
    realmSlug: HOME_REALM,
    entries: { default: area('welcome-harbor') },
    scene: { regionId: 'welcome-harbor', spawnId: null },
    returnTo: HARBOR,
    gate: 'server',
  },
  'pirate-builder-bay': {
    id: 'pirate-builder-bay',
    title: 'Pirate Builder Bay',
    realmSlug: HOME_REALM,
    entries: {
      default: area('pirate-builder-bay'),
      bands: {
        SPROUT: {
          to: {
            kind: 'adventure',
            locationSlug: 'pirate-builder-bay',
            templateSlug: 'three-planks-for-the-bridge',
          },
        },
      },
    },
    scene: { regionId: 'pirate-builder-bay', spawnId: null },
    returnTo: HARBOR,
    gate: 'server',
  },
  'treasure-cove': {
    id: 'treasure-cove',
    title: 'Treasure Cove',
    realmSlug: HOME_REALM,
    entries: { default: area('treasure-rush-cove') },
    scene: { regionId: 'treasure-rush-cove', spawnId: null },
    returnTo: HARBOR,
    gate: 'server',
  },
  'crocodile-creek': {
    id: 'crocodile-creek',
    title: 'Crocodile Creek',
    realmSlug: HOME_REALM,
    entries: { default: area('crocodile-creek') },
    scene: { regionId: 'crocodile-creek', spawnId: null },
    // Entered from the Cove (#194, `copy.altNavRegionId`), so it returns there.
    returnTo: { to: { kind: 'area', regionId: 'treasure-rush-cove' }, title: 'Treasure Cove' },
    gate: 'server',
  },
  'storykeeper-castle': {
    id: 'storykeeper-castle',
    title: 'Storykeeper Castle',
    realmSlug: HOME_REALM,
    entries: {
      default: area('storykeeper-castle'),
      bands: {
        SPROUT: {
          to: {
            kind: 'adventure',
            locationSlug: 'storykeeper-castle',
            templateSlug: 'quills-picture-story',
          },
          then: {
            to: { kind: 'area', regionId: 'storykeeper-castle' },
            title: 'Storykeeper Castle',
            label: 'Walk inside the castle',
          },
        },
      },
    },
    scene: { regionId: 'storykeeper-castle', spawnId: 'storykeeper-castle:entrance' },
    returnTo: HARBOR,
    gate: 'server',
  },
  'castle-writing-room': {
    id: 'castle-writing-room',
    title: 'The Writing Room',
    realmSlug: HOME_REALM,
    entries: { default: area('castle-writing-room') },
    scene: { regionId: 'castle-writing-room', spawnId: 'castle-writing-room:entry' },
    // Entered from the castle (the Great Library door, the bookshelf), so it returns there (D1-R).
    returnTo: { to: { kind: 'area', regionId: 'storykeeper-castle' }, title: 'Storykeeper Castle' },
    gate: 'server',
  },
  'firepeak-volcano': {
    id: 'firepeak-volcano',
    title: 'Firepeak Volcano',
    realmSlug: HOME_REALM,
    entries: { default: area('firepeak-volcano') },
    scene: { regionId: 'firepeak-volcano', spawnId: 'base-camp' },
    returnTo: HARBOR,
    gate: 'server',
  },
  'firepeak-heart': {
    id: 'firepeak-heart',
    title: 'Heart of Firepeak',
    realmSlug: HOME_REALM,
    entries: { default: area('firepeak-heart') },
    scene: { regionId: 'firepeak-heart', spawnId: 'fh-cp-landing' },
    // D-NAV-16: the Heart's step back within the Firepeak adventure is the volcano.
    returnTo: { to: { kind: 'area', regionId: 'firepeak-volcano' }, title: 'Firepeak Volcano' },
    gate: 'server',
    prerequisite: { worldChange: 'FIREPEAK_VOLCANO_AWAKENED' },
    lockedHint:
      'The way into the mountain opens after you help Professor Ember at Firepeak Volcano.',
  },
  'north-pole-village': {
    id: 'north-pole-village',
    title: 'North Pole Village',
    realmSlug: 'north-pole',
    realmHub: true,
    entries: { default: area('north-pole-village') },
    scene: { regionId: 'north-pole-village', spawnId: 'np-cp-landing' },
    returnTo: { to: { kind: 'realm', realmSlug: 'north-pole' }, title: 'North Pole' },
    gate: 'server',
  },
  'clockwork-harbor': {
    id: 'clockwork-harbor',
    title: 'Clockwork Harbor',
    realmSlug: HOME_REALM,
    entries: { default: area('clockwork-harbor') },
    scene: { regionId: 'clockwork-harbor', spawnId: null },
    returnTo: HARBOR,
    gate: 'server',
  },
  // Owned by LAI 02. Owner decision D-NAV-02-E: every band, Sprouts included, opens the 3D forest
  // (an owner waiver of ADR-008 for this entry).
  'wonderwild-forest': {
    id: 'wonderwild-forest',
    title: 'Wonderwild Forest',
    realmSlug: HOME_REALM,
    entries: { default: area('wonderwild-forest') },
    scene: { regionId: 'wonderwild-forest', spawnId: 'wonderwild-forest:harbor-path' },
    returnTo: HARBOR,
    gate: 'server',
  },
  // Rows owned by LAI 03 (owner decision 2026-12-06). Unlocks mirror `ISLAND_LOCATIONS`.
  'dragons-sanctuary': {
    id: 'dragons-sanctuary',
    title: "The Dragon's Sanctuary",
    realmSlug: HOME_REALM,
    entries: { default: area('dragons-sanctuary') },
    scene: { regionId: 'dragons-sanctuary', spawnId: null },
    returnTo: HARBOR,
    gate: 'server',
    prerequisite: { worldChange: 'DRAGON_OF_EMBER_MOUNTAIN_COMPLETE' },
  },
  'fossil-ridge-camp': {
    id: 'fossil-ridge-camp',
    title: 'Fossil Ridge Camp',
    realmSlug: HOME_REALM,
    // Owner decision 2026-12-06: every band, Sprouts included, opens the 3D camp (an owner waiver
    // of ADR-008 for this entry); no primary entry goes to a Phaser view.
    entries: { default: area('fossil-ridge-camp') },
    scene: { regionId: 'fossil-ridge-camp', spawnId: null },
    returnTo: HARBOR,
    gate: 'server',
    prerequisite: { worldChange: 'DINOSAUR_EXPEDITION_COMPLETE' },
  },
};

export function getDestination(id: string): PlayableDestination | null {
  return Object.hasOwn(DESTINATIONS, id) ? DESTINATIONS[id as DestinationId] : null;
}

/**
 * The registered destination a Place slug stands for (the slug is the destination id, or its 3D
 * region), if any. Used where older tables still name Places (`locations/<slug>`).
 */
export function destinationForPlace(placeSlug: string): PlayableDestination | null {
  return getDestination(placeSlug) ?? destinationForRegion(placeSlug);
}

/** The registered destination a 3D region belongs to, if any. */
export function destinationForRegion(regionId: string): PlayableDestination | null {
  return Object.values(DESTINATIONS).find((d) => d.scene?.regionId === regionId) ?? null;
}

/** What the child selected, and what the server has already said about it. */
export interface DestinationSelection {
  childId: string;
  destinationId: string;
  ageBand: AgeBand | null;
  /**
   * The server's answer (Place/Island unlock, publication, age band) and, until that answer
   * covers every Place, the static client lock (`isLocationUnlocked`). False resolves to locked.
   */
  available: boolean;
  /** The child's world-change keys, for a `prerequisite`. Unknown (undefined) fails closed. */
  worldChanges?: ReadonlySet<string>;
  /**
   * The page the child chose it from (R4, D1-R), such as `/island/:id/realms`. Carried on the
   * entry as `returnTo` so the destination's exit goes back there; validated on both ends.
   */
  origin?: string;
}

export type ResolvedDestination =
  | { status: 'open'; destination: PlayableDestination; entry: DestinationEntry; href: string }
  | { status: 'locked'; destination: PlayableDestination; hint: string | null }
  | { status: 'unknown' };

/** The one entry for this child's band: the band's own, else the default. */
export function entryFor(
  destination: PlayableDestination,
  ageBand: AgeBand | null,
): DestinationEntry {
  return (ageBand && destination.entries.bands?.[ageBand]) || destination.entries.default;
}

/**
 * The href a selection opens (R1). An Adventure entry carries `returnTo` (R4), so its finish link
 * leads to its `then` (or the destination's return page), never to an intermediate Place page.
 */
export function destinationHref(
  childId: string,
  destination: PlayableDestination,
  entry: DestinationEntry,
  origin?: string,
): string {
  const path = portalPath(childId, entry.to);
  const fallback = portalPath(childId, (entry.then ?? destination.returnTo).to);
  // An entry's own `then` (an owner-decided finish, such as the castle walk) wins over the origin.
  const chosen = entry.then ? fallback : (safeReturnPath(childId, origin) ?? fallback);
  if (entry.to.kind !== 'adventure' && chosen === portalPath(childId, destination.returnTo.to)) {
    return path;
  }
  return `${path}?returnTo=${encodeURIComponent(chosen)}`;
}

export function resolveDestination(selection: DestinationSelection): ResolvedDestination {
  const destination = getDestination(selection.destinationId);
  if (!destination) return { status: 'unknown' };
  if (!selection.available)
    return { status: 'locked', destination, hint: destination.lockedHint ?? null };
  const needed = destination.prerequisite?.worldChange;
  if (needed && !selection.worldChanges?.has(needed))
    return { status: 'locked', destination, hint: destination.lockedHint ?? null };
  const entry = entryFor(destination, selection.ageBand);
  return {
    status: 'open',
    destination,
    entry,
    href: destinationHref(selection.childId, destination, entry, selection.origin),
  };
}

export function exitLabel(target: ReturnTarget): string {
  return target.label ?? `Back to ${target.title}`;
}

/**
 * A destination's own exit (R4, D1-R): one control, its href and its label. A `returnTo` the
 * entry carried (the page it was chosen from) wins when it passes the validator.
 */
export function destinationExit(
  childId: string,
  destination: PlayableDestination,
  carried?: string | null,
): { href: string; label: string } {
  const href = safeReturnPath(childId, carried);
  if (href) return { href, label: registeredReturnLabel(childId, href) ?? 'Go back' };
  return {
    href: portalPath(childId, destination.returnTo.to),
    label: exitLabel(destination.returnTo),
  };
}

/**
 * The label for a `returnTo` path a page received (for example the Adventure page's finish link):
 * the registered target with that exact path, else null so the page keeps its own default.
 */
export function registeredReturnLabel(childId: string, path: string): string | null {
  for (const destination of Object.values(DESTINATIONS)) {
    const targets: ReturnTarget[] = [destination.returnTo];
    const { default: base, bands } = destination.entries;
    for (const entry of [base, ...Object.values(bands ?? {})])
      if (entry?.then) targets.push(entry.then);
    for (const target of targets) {
      if (portalPath(childId, target.to) === path) return exitLabel(target);
    }
  }
  // A destination's own 3D entry, such as the volcano a child walked into the Heart from.
  for (const destination of Object.values(DESTINATIONS)) {
    if (destination.scene && portalPath(childId, destination.entries.default.to) === path) {
      return `Back to ${destination.title}`;
    }
  }
  if (path === portalPath(childId, { kind: 'realm-explorer' })) return 'Back to Realms';
  if (path.startsWith(`${portalPath(childId, { kind: 'realm-explorer' })}/`))
    return 'Back to Realms';
  return null;
}

/**
 * Child-facing label for a "back" link to a `returnTo` a page received, or null for the page's
 * own default. Names the place (D1-R); only the harbor page is called "harbor".
 */
export function returnLabel(childId: string, path: string | null): string | null {
  const safe = safeReturnPath(childId, path);
  if (!safe) return null;
  return (
    registeredReturnLabel(childId, safe) ??
    (safe.startsWith(`${portalPath(childId, { kind: 'island-explorer' })}/explore/`)
      ? 'Back to exploring'
      : null)
  );
}
