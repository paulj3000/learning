import { describe, expect, it } from 'vitest';
import { parsePuzzleParams } from './areaPuzzles';
import { observeFinishLabel, observeLayout } from './areaPuzzleUi';

/**
 * Firepeak P0 (#100, owner QA 2026-12-01): the Heart of Firepeak's explorer's map drew the
 * Volcano's telescope picture, packed its places in one overlapping row along the bottom edge and
 * asked the child to "Tell Professor Ember", who is not in that Area.
 */

const HEART_EXPLORER = ['forest', 'lava', 'caverns', 'forge', 'summit'];
const HEART_PATHFINDER = ['forest', 'lava', 'summit'];

describe('observeLayout', () => {
  it('keeps the telescope picture for Firepeak Volcano', () => {
    const layout = observeLayout(['crater', 'lava-flow', 'steam-vent']);
    expect(layout.art).toBe('telescope');
    if (layout.art === 'telescope') expect(layout.spots.crater).toEqual({ left: 50, top: 14 });
  });

  for (const ids of [HEART_PATHFINDER, HEART_EXPLORER, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']]) {
    it(`gives each of ${ids.length} places its own cell on the trail map`, () => {
      const layout = observeLayout(ids);
      expect(layout.art).toBe('map');
      if (layout.art !== 'map') return;
      const cells = ids.map((id) => layout.cells[id]!);
      expect(new Set(cells.map((cell) => `${cell.row}/${cell.column}`)).size).toBe(ids.length);
      for (const cell of cells) {
        expect(cell.row).toBeGreaterThanOrEqual(1);
        expect(cell.row).toBeLessThanOrEqual(Math.ceil(ids.length / 2));
        expect([1, 2]).toContain(cell.column);
      }
    });
  }

  it('climbs in order: the forest bottom left, the summit at the top', () => {
    const layout = observeLayout(HEART_EXPLORER);
    if (layout.art !== 'map') throw new Error('expected a map');
    expect(HEART_EXPLORER.map((id) => layout.cells[id]!.row)).toEqual([3, 3, 2, 2, 1]);
    expect(HEART_EXPLORER.map((id) => layout.cells[id]!.column)).toEqual([1, 2, 1, 2, 1]);
  });
});

describe('the finish button', () => {
  it('names the NPC Django says asked, or no one', () => {
    expect(observeFinishLabel('Flint')).toBe('Tell Flint');
    expect(observeFinishLabel('Professor Ember')).toBe('Tell Professor Ember');
    expect(observeFinishLabel(null)).toBe('I found them all!');
  });

  it('reads guideName from the served parameters', () => {
    const features = [{ id: 'forest', label: 'Emberwood Forest', explanation: 'Trees.' }];
    const withGuide = parsePuzzleParams('OBSERVE_FEATURES', {
      intro: 'This is my map.',
      features,
      guideName: 'Flint',
    });
    expect(withGuide).toMatchObject({ kind: 'OBSERVE_FEATURES', guideName: 'Flint' });
    const without = parsePuzzleParams('OBSERVE_FEATURES', { intro: 'This is my map.', features });
    expect(without).toMatchObject({ guideName: null });
  });
});
