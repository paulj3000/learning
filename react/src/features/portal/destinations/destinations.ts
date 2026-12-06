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
  | 'north-pole-village';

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
  /** Unlocks, ownership and age band are always Django's answer (R5). */
  gate: 'server';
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
    returnTo: HARBOR,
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
    returnTo: HARBOR,
    gate: 'server',
  },
  'north-pole-village': {
    id: 'north-pole-village',
    title: 'North Pole Village',
    realmSlug: 'north-pole',
    entries: { default: area('north-pole-village') },
    scene: { regionId: 'north-pole-village', spawnId: 'np-cp-landing' },
    returnTo: { to: { kind: 'realm', realmSlug: 'north-pole' }, title: 'North Pole' },
    gate: 'server',
  },
};

export function getDestination(id: string): PlayableDestination | null {
  return Object.hasOwn(DESTINATIONS, id) ? DESTINATIONS[id as DestinationId] : null;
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
}

export type ResolvedDestination =
  | { status: 'open'; destination: PlayableDestination; entry: DestinationEntry; href: string }
  | { status: 'locked'; destination: PlayableDestination }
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
): string {
  const path = portalPath(childId, entry.to);
  if (entry.to.kind !== 'adventure') return path;
  const back = portalPath(childId, (entry.then ?? destination.returnTo).to);
  return `${path}?returnTo=${encodeURIComponent(back)}`;
}

export function resolveDestination(selection: DestinationSelection): ResolvedDestination {
  const destination = getDestination(selection.destinationId);
  if (!destination) return { status: 'unknown' };
  if (!selection.available) return { status: 'locked', destination };
  const entry = entryFor(destination, selection.ageBand);
  return {
    status: 'open',
    destination,
    entry,
    href: destinationHref(selection.childId, destination, entry),
  };
}

export function exitLabel(target: ReturnTarget): string {
  return target.label ?? `Back to ${target.title}`;
}

/** A destination's own exit (R4, D1-R): one control, its href and its label. */
export function destinationExit(
  childId: string,
  destination: PlayableDestination,
): { href: string; label: string } {
  return { href: portalPath(childId, destination.returnTo.to), label: exitLabel(destination.returnTo) };
}

/**
 * The label for a `returnTo` path a page received (for example the Adventure page's finish link):
 * the registered target with that exact path, else null so the page keeps its own default.
 */
export function registeredReturnLabel(childId: string, path: string): string | null {
  for (const destination of Object.values(DESTINATIONS)) {
    const targets: ReturnTarget[] = [destination.returnTo];
    const { default: base, bands } = destination.entries;
    for (const entry of [base, ...Object.values(bands ?? {})]) if (entry?.then) targets.push(entry.then);
    for (const target of targets) {
      if (portalPath(childId, target.to) === path) return exitLabel(target);
    }
  }
  return null;
}
