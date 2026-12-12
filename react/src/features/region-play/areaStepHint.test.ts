import { describe, expect, it } from 'vitest';
import type { ChestState, PuzzleState } from '../../api/play/types';
import { areaStepHint, nextAreaStep, nextStepHint, type QuestObjective } from './regionPlayUi';

/**
 * Firepeak P0 (#100, owner QA 2026-12-01): in the Heart of Firepeak the Hint button said "Walk
 * back to Flint and talk" while the next thing to do was a puzzle further along the route.
 */

function puzzle(puzzleId: string, title: string, entityIds: string[], state = {}): PuzzleState {
  return {
    puzzleId,
    kind: 'CHOOSE_ANSWER',
    title,
    entityIds,
    solved: false,
    locked: false,
    failedAttempts: 0,
    parameters: {},
    ...state,
  };
}

const LABELS: Record<string, string> = {
  'fh-map-sign': "Explorer's map",
  'fh-lava-stone-a': 'Lava stone',
};
const labelOf = (id: string) => LABELS[id] ?? null;

const HEART = [
  puzzle('fh-landing-map', "Read the explorer's map", ['fh-map-sign'], { solved: true }),
  puzzle('fh-lava-numbers', 'Build the lava bridge', ['fh-lava-stone-a']),
  puzzle('fh-lava-compare', 'Choose the right path', ['fh-lava-path-a'], { locked: true }),
];
const progress: QuestObjective = {
  kind: 'progress',
  title: 'Cross the lava river',
  giver: 'Flint',
  done: 0,
  total: 2,
};

describe('the next Area step', () => {
  it('is the first puzzle that is neither solved nor locked, with what to walk to', () => {
    expect(nextAreaStep(HEART, labelOf)).toEqual({
      puzzleId: 'fh-lava-numbers',
      title: 'Build the lava bridge',
      where: 'Lava stone',
      entityId: 'fh-lava-stone-a',
    });
  });

  it("GitHub #221: marks the labelled entity, else the puzzle's first, else none", () => {
    const unlabelled = [puzzle('p', 'P', ['first-thing', 'fh-lava-stone-a'])];
    expect(nextAreaStep(unlabelled, labelOf)?.entityId).toBe('fh-lava-stone-a');
    expect(nextAreaStep([puzzle('q', 'Q', ['plain-a', 'plain-b'])], labelOf)?.entityId).toBe(
      'plain-a',
    );
    expect(nextAreaStep([puzzle('r', 'R', [])], labelOf)?.entityId).toBeNull();
  });

  it('is null once everything is solved', () => {
    expect(nextAreaStep([puzzle('a', 'A', [], { solved: true })], labelOf)).toBeNull();
  });

  it('the Hint names the puzzle and the thing, never "walk back to Flint"', () => {
    const hint = nextStepHint(progress, [], nextAreaStep(HEART, labelOf));
    expect(hint).toBe(
      'Next: Build the lava bridge. Look for the lava stone. Walk up to it and press the button that shows.',
    );
    expect(hint).not.toMatch(/Walk back/);
    expect(hint).not.toMatch(/—/);
  });

  it('works before the quest is accepted too, and without a label', () => {
    const start: QuestObjective = { kind: 'start', giver: 'Flint' };
    const step = nextAreaStep([puzzle('p', 'Read the map', ['unlabelled'])], labelOf);
    expect(nextStepHint(start, [], step)).toBe(areaStepHint(step!));
    expect(areaStepHint(step!)).toMatch(/^Next: Read the map\. Walk up to the glowing things/);
  });

  it('leaves a waiting treasure chest clue first (Treasure Cove)', () => {
    const chest = { isOpen: false, lockReason: null, clue: 'Look by the palm tree.' };
    const hint = nextStepHint(
      progress,
      [chest as unknown as ChestState],
      nextAreaStep(HEART, labelOf),
    );
    expect(hint).toBe('Look by the palm tree.');
  });
});
