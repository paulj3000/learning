import { describe, expect, it } from 'vitest';
import { buildCollection, setProgressLabel, type OwnedItem } from './collection';
import type { CollectibleSet, ItemDefinition } from './types';

function owned(itemId: string, extra: Partial<OwnedItem> = {}): OwnedItem {
  return {
    itemId,
    displayName: itemId,
    description: '',
    category: 'COLLECTIBLE',
    setId: null,
    grantedAt: '2026-12-01T10:00:00Z',
    ...extra,
  };
}

function def(id: string, extra: Partial<ItemDefinition> = {}): ItemDefinition {
  return {
    id,
    displayName: id,
    description: '',
    category: 'COLLECTIBLE',
    rarity: 'COMMON',
    ...extra,
  };
}

const SHORE: CollectibleSet = {
  id: 'shore',
  displayName: 'Shore finds',
  itemIds: ['shell', 'pebble', 'starfish', 'pearl'],
  completionMessage: 'You found every shore treasure!',
};
const DEFS = [def('shell'), def('pebble'), def('starfish'), def('pearl', { hidden: true })];

describe('the treasure collection (AP-07)', () => {
  it('groups keepsakes, sets, loose treasures and quest items from the server record', () => {
    const collection = buildCollection(
      [
        owned('medal', { category: 'KEEPSAKE' }),
        owned('shell', { setId: 'shore' }),
        owned('hat', { category: 'COSMETIC' }),
        owned('map', { category: 'QUEST_ITEM' }),
      ],
      [SHORE],
      DEFS,
    );
    expect(collection.keepsakes.map((i) => i.itemId)).toEqual(['medal']);
    expect(collection.sets.map((s) => s.setId)).toEqual(['shore']);
    expect(collection.treasures.map((i) => i.itemId)).toEqual(['hat']);
    expect(collection.questItems.map((i) => i.itemId)).toEqual(['map']);
    expect(collection.total).toBe(4);
  });

  it('counts "found of to find" over visible items only, and a hidden find as a surprise', () => {
    const [set] = buildCollection(
      [owned('shell', { setId: 'shore' }), owned('pearl', { setId: 'shore' })],
      [SHORE],
      DEFS,
    ).sets;
    expect(set).toMatchObject({ found: 1, toFind: 3, surprises: 1, isComplete: false });
    expect(setProgressLabel(set!)).toBe('1 of 3 found, plus 1 surprise');
    expect(set!.completionMessage).toBeUndefined();
  });

  it('a set is complete only when every item is held, and then carries its authored line', () => {
    const items = SHORE.itemIds.map((id) => owned(id, { setId: 'shore' }));
    const [set] = buildCollection(items, [SHORE], DEFS).sets;
    expect(set).toMatchObject({ found: 3, toFind: 3, surprises: 1, isComplete: true });
    expect(set!.completionMessage).toBe('You found every shore treasure!');
  });

  it('never counts an item twice, even if a record repeats', () => {
    const collection = buildCollection(
      [owned('shell', { setId: 'shore' }), owned('shell', { setId: 'shore' })],
      [SHORE],
      DEFS,
    );
    expect(collection.total).toBe(1);
    expect(collection.sets[0]).toMatchObject({ found: 1 });
  });

  it('a set the client has no authored definition for shows a plain count, never a guessed total', () => {
    const [set] = buildCollection([owned('rune', { setId: 'castle-runes' })], [SHORE], DEFS).sets;
    expect(set).toMatchObject({ toFind: null, found: 1, isComplete: false });
    expect(setProgressLabel(set!)).toBe('1 found');
  });

  it('lists newest finds first', () => {
    const collection = buildCollection(
      [
        owned('old', { grantedAt: '2026-11-01T10:00:00Z' }),
        owned('new', { grantedAt: '2026-12-02T10:00:00Z' }),
      ],
      [],
      [],
    );
    expect(collection.treasures.map((i) => i.itemId)).toEqual(['new', 'old']);
  });

  it('an empty record is an empty collection, not an error', () => {
    expect(buildCollection([], [SHORE], DEFS)).toEqual({
      keepsakes: [],
      sets: [],
      treasures: [],
      questItems: [],
      total: 0,
    });
  });

  it('has no XP, coins, levels or "missing" framing (ADR-011; CLAUDE.md pillar 7)', () => {
    const collection = buildCollection([owned('shell', { setId: 'shore' })], [SHORE], DEFS);
    const text = JSON.stringify(collection) + setProgressLabel(collection.sets[0]!);
    expect(text).not.toMatch(/\b(xp|coins?|level|missing|left|streak)\b/i);
  });
});
