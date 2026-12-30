/**
 * Place-card concerns of the destination contract (LAI-NAV-01, owner QA findings 4 and 5,
 * 2026-12-06). Where a card opens comes only from LAI 04's registry (`destinations.ts`,
 * `resolveDestination`); this module holds no band table of its own.
 *
 * Why it exists: Django's Treasure Cove Area (`treasure-rush-cove`) belongs to the Place
 * `pirate-builder-bay` (`lai/apps/regions/treasure_rush_seed.py`). Every page that showed that
 * Place therefore mixed two destinations: "Visit Pirate Builder Bay" opened the bay's location
 * page, which listed "Explore Treasure Cove" next to the bay's own adventure. Contract R1: one
 * selection opens one destination directly. R2: a linked Area is its own destination, never a
 * second launch inside another one. R6: the location page stays reachable as the fallback.
 *
 * Pure: no React, no router, no API client.
 */
import { canAccessDestination, type ServerAccess } from '@lai/game-engine/navigation';
import type { AgeBand } from '../../../api/play/types';
import { getDestination, resolveDestination } from './destinations';
import { worldGraph } from './worldGraph';

/**
 * Places whose card opens their registered destination directly (R1). The bay first (LAI 01);
 * another realm's agent adds its Place here when its card should follow its registry row.
 */
const CARD_ENTRY_PLACES: ReadonlySet<string> = new Set([
  'pirate-builder-bay',
  // LAI 02 (owner decisions LAI-NAV-02d and D-NAV-02-E): the castle, its Writing Room, the forest.
  'storykeeper-castle',
  'castle-writing-room',
  'wonderwild-forest',
  // LAI 03 (LAI-NAV-03): Firepeak, North Pole Village and the secret Places.
  'firepeak-volcano',
  'firepeak-heart',
  'north-pole-village',
  'dragons-sanctuary',
  'fossil-ridge-camp',
]);

/** The Places whose card follows the registry (for the invariant tests). */
export function cardEntryPlaces(): readonly string[] {
  return [...CARD_ENTRY_PLACES];
}

/** What a Place card shows for its destination: its way in, or the calm locked note (R5). */
export type PlaceCardEntry =
  { status: 'open'; href: string; label: string } | { status: 'locked'; hint: string | null };

/**
 * A Place card's direct entry: the registry's href for this child's band, carrying the page the
 * card is on as the destination's return (R4, D1-R). Null keeps the card's Place page link.
 *
 * NAV-ENGINE-02c: whether it opens is Django's answer (`GET destinations/`, through the world
 * graph), never a client rule. Open: the direct entry. Locked: the calm note, with the server's
 * hint or the registry's child-facing words. Hidden, or no answer yet (loading, failed, another
 * contract version): null, so the card keeps its own Place page link, which guards itself (R5).
 */
export function placeCardEntry(
  childId: string,
  placeSlug: string,
  ageBand: AgeBand | null,
  origin: string,
  access: ServerAccess | null | undefined,
): PlaceCardEntry | null {
  if (!CARD_ENTRY_PLACES.has(placeSlug)) return null;
  const destination = getDestination(placeSlug);
  if (!destination) return null;
  const decision = canAccessDestination(worldGraph(), destination.id, access);
  if (decision.state === 'locked') {
    return { status: 'locked', hint: decision.hint ?? destination.lockedHint ?? null };
  }
  if (decision.state !== 'open') return null;
  const resolved = resolveDestination({
    childId,
    destinationId: placeSlug,
    ageBand,
    available: true,
    origin,
  });
  if (resolved.status !== 'open') return null;
  return { status: 'open', href: resolved.href, label: `Visit ${resolved.destination.title}` };
}

/**
 * The locked card entry for a Place whose Area the catalog reports locked on a prerequisite
 * (QA-STAB-01, 9AxxeyUm), used until Django's destination answer arrives: the registry's
 * child-facing hint, or the card's generic calm note.
 */
export function catalogLockedEntry(placeSlug: string): PlaceCardEntry {
  return { status: 'locked', hint: getDestination(placeSlug)?.lockedHint ?? null };
}

/**
 * True when a Place's linked Django Area is a different destination from the Place itself, so
 * the Place's own page and card must not offer it (contract R2). The Area keeps its own card.
 */
export function hidesLinkedArea(placeSlug: string): boolean {
  return placeSlug === 'pirate-builder-bay';
}

/** The fields of a Place card the split needs; `RealmPlace` satisfies it. */
export interface SplittablePlace {
  slug: string;
  href: string | null;
  area: unknown;
  adventureCount: number;
  questCount: number;
  questsCompleted: number;
  completed: boolean;
}

/**
 * A Place card as one card per destination (R1, R2). A Place whose linked Area is a different
 * destination becomes two cards: the Area alone (its quests, its progress), then the Place alone
 * (its own adventures). Every other Place is returned unchanged, as a single card.
 */
export function splitLinkedArea<P extends SplittablePlace>(
  place: P,
): { place: P; part: 'whole' | 'area' | 'place' }[] {
  if (!place.area || !hidesLinkedArea(place.slug)) return [{ place, part: 'whole' }];
  return [
    { place: { ...place, href: null, adventureCount: 0 }, part: 'area' },
    {
      place: {
        ...place,
        area: null,
        questCount: 0,
        questsCompleted: 0,
        completed: false,
      },
      part: 'place',
    },
  ];
}
