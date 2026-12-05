/**
 * The child's treasure collection (Trello AP-07): what they have found, grouped for display.
 *
 * Read-only and built from the server's record of the child's items (`children/<id>/inventory/`),
 * so it shows exactly what was earned and nothing the client made up. Set membership comes from
 * the authored sets (`ALL_COLLECTIBLE_SETS`), the same source `sets.ts` uses.
 *
 * Deliberately absent (Trello AP-07 owner decision, 2026-12-04): XP, coins and levels, which
 * ADR-011 forbids until an economy ADR is approved. Also absent by design (CLAUDE.md pillar 7):
 * rarity ranking, "missing" counts, timers, and any comparison with another child.
 *
 * Progress reads "3 of 5 found", counted over the items a child can know to look for. A hidden
 * item they find is a surprise: it is listed and counted separately, never as a slot to fill.
 */
import type { CollectibleSet, ItemCategory, ItemDefinition } from './types';

/** One item the server says this child holds. */
export interface OwnedItem {
  itemId: string;
  displayName: string;
  description: string;
  category: string;
  setId: string | null;
  grantedAt: string;
}

export interface CollectionSet {
  setId: string;
  displayName: string;
  /** Found items a child could see they were looking for. */
  found: number;
  /** Items a child can see they are looking for; null when the set is not authored here. */
  toFind: number | null;
  /** Hidden items found: surprises, never targets. */
  surprises: number;
  isComplete: boolean;
  /** The authored celebration line, only once the set is complete. */
  completionMessage?: string;
  items: OwnedItem[];
}

export interface Collection {
  /** Keepsakes: the achievements a child earns by finishing things. */
  keepsakes: OwnedItem[];
  sets: CollectionSet[];
  /** Collectibles and cosmetics that belong to no set. */
  treasures: OwnedItem[];
  questItems: OwnedItem[];
  total: number;
}

const KNOWN_CATEGORIES: readonly ItemCategory[] = [
  'COLLECTIBLE',
  'COSMETIC',
  'QUEST_ITEM',
  'KEEPSAKE',
];

function newestFirst(a: OwnedItem, b: OwnedItem): number {
  return b.grantedAt.localeCompare(a.grantedAt) || a.itemId.localeCompare(b.itemId);
}

export function buildCollection(
  owned: readonly OwnedItem[],
  sets: readonly CollectibleSet[],
  definitions: readonly ItemDefinition[],
): Collection {
  // The server never lists an item twice, but a collection must not count one twice either.
  const unique = [...new Map(owned.map((item) => [item.itemId, item])).values()].sort(newestFirst);
  const hidden = new Set(definitions.filter((d) => d.hidden).map((d) => d.id));
  const authoredSets = new Map(sets.map((set) => [set.id, set]));
  const ownedIds = new Set(unique.map((item) => item.itemId));

  const bySet = new Map<string, OwnedItem[]>();
  const keepsakes: OwnedItem[] = [];
  const treasures: OwnedItem[] = [];
  const questItems: OwnedItem[] = [];

  for (const item of unique) {
    const category = (KNOWN_CATEGORIES as readonly string[]).includes(item.category)
      ? (item.category as ItemCategory)
      : 'COLLECTIBLE';
    if (category === 'KEEPSAKE') keepsakes.push(item);
    else if (category === 'QUEST_ITEM') questItems.push(item);
    else if (item.setId) bySet.set(item.setId, [...(bySet.get(item.setId) ?? []), item]);
    else treasures.push(item);
  }

  const collectionSets: CollectionSet[] = [...bySet.entries()].map(([setId, items]) => {
    const authored = authoredSets.get(setId);
    if (!authored) {
      return {
        setId,
        displayName: 'A collection',
        found: items.length,
        toFind: null,
        surprises: 0,
        isComplete: false,
        items,
      };
    }
    const visibleIds = authored.itemIds.filter((id) => !hidden.has(id));
    const found = visibleIds.filter((id) => ownedIds.has(id)).length;
    const surprises = authored.itemIds.filter((id) => hidden.has(id) && ownedIds.has(id)).length;
    const isComplete =
      authored.itemIds.length > 0 && authored.itemIds.every((id) => ownedIds.has(id));
    return {
      setId,
      displayName: authored.displayName,
      found,
      toFind: visibleIds.length,
      surprises,
      isComplete,
      ...(isComplete ? { completionMessage: authored.completionMessage } : {}),
      items,
    };
  });
  collectionSets.sort(
    (a, b) => a.displayName.localeCompare(b.displayName) || a.setId.localeCompare(b.setId),
  );

  return { keepsakes, sets: collectionSets, treasures, questItems, total: unique.length };
}

/** "3 of 5 found", or "3 found" when the set's size is not known here. Readable aloud. */
export function setProgressLabel(set: CollectionSet): string {
  const base = set.toFind === null ? `${set.found} found` : `${set.found} of ${set.toFind} found`;
  if (set.surprises === 0) return base;
  return `${base}, plus ${set.surprises} ${set.surprises === 1 ? 'surprise' : 'surprises'}`;
}
