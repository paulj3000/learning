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
import type { AgeBand } from '../../../api/play/types';
import { getDestination, resolveDestination } from './destinations';

/**
 * Places whose card opens their registered destination directly (R1). The bay first (LAI 01);
 * another realm's agent adds its Place here when its card should follow its registry row.
 */
const CARD_ENTRY_PLACES: ReadonlySet<string> = new Set([
  'pirate-builder-bay',
  // LAI 02 (owner decisions D-NAV-02-A and D-NAV-02-E): the castle, its Writing Room, the forest.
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
 * The card is shown only for a Place the catalog says is open, so `available` is true here; a
 * registry `prerequisite` is checked against `worldChanges` (unknown fails closed, LAI 03), and
 * the page it opens still runs its own guard while Django decides (R5).
 */
export function placeCardEntry(
  childId: string,
  placeSlug: string,
  ageBand: AgeBand | null,
  origin: string,
  worldChanges?: ReadonlySet<string>,
): PlaceCardEntry | null {
  if (!CARD_ENTRY_PLACES.has(placeSlug)) return null;
  // LAI 03: world changes not loaded yet (or failed to load) are unknown, not locked. A Place with
  // a prerequisite then keeps the card's own link, so a child who has unlocked it never sees a
  // lock with no way in; the page it opens still guards it and Django decides (R5).
  if (worldChanges === undefined && getDestination(placeSlug)?.prerequisite) return null;
  const resolved = resolveDestination({
    childId,
    destinationId: placeSlug,
    ageBand,
    available: true,
    origin,
    worldChanges,
  });
  if (resolved.status === 'locked') return { status: 'locked', hint: resolved.hint };
  if (resolved.status !== 'open') return null;
  return { status: 'open', href: resolved.href, label: `Visit ${resolved.destination.title}` };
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
