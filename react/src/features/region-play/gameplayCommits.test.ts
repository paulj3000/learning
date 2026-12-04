import { describe, expect, it } from 'vitest';
import type { PuzzleState } from '../../api/play/types';
import { openChoiceState } from './areaPuzzleUi';
import type { ChooseAnswerParams, OrderSequenceParams } from './areaPuzzles';
import { answerMarksOf, choiceTargetOf, landOn, withAnswerMarks } from './gameplayCommits';

const common = { subject: 'MATH', skill: 'counting-sets', hints: [], hintAfterAttempts: 2 };
const ORDER = {
  kind: 'ORDER_SEQUENCE',
  presentation: 'PATH',
  ...common,
  itemEntities: { one: 'post-a', two: 'post-b', three: 'post-c' },
  variants: [
    {
      id: 'v1',
      prompt: 'One, two, three.',
      items: [
        { id: 'one', label: 'One dot', symbol: 'circle' },
        { id: 'two', label: 'Two dots', symbol: 'circle' },
        { id: 'three', label: 'Three dots', symbol: 'circle' },
      ],
      answer: ['one', 'two', 'three'],
      explanation: 'One, two, three!',
    },
  ],
} as unknown as OrderSequenceParams;
const CHOOSE = {
  kind: 'CHOOSE_ANSWER',
  presentation: 'CARDS',
  ...common,
  optionEntities: { a: 'pad-a', b: 'pad-b' },
  variants: [
    {
      id: 'v1',
      prompt: 'Which pad?',
      options: [
        { id: 'a', label: 'Two', symbol: 'circle' },
        { id: 'b', label: 'Four', symbol: 'square' },
      ],
      answer: 'b',
      explanation: 'Four comes next.',
    },
  ],
} as unknown as ChooseAnswerParams;

function puzzle(puzzleId: string, locked = false): PuzzleState {
  return {
    puzzleId,
    kind: 'ORDER_SEQUENCE',
    title: puzzleId,
    entityIds: [],
    solved: false,
    locked,
    failedAttempts: 0,
    parameters: {},
  } as unknown as PuzzleState;
}

describe('choiceTargetOf', () => {
  it('finds the puzzle and option an answer entity stands for', () => {
    const entries = [
      { puzzle: puzzle('stones'), params: ORDER },
      { puzzle: puzzle('pads'), params: CHOOSE },
    ];
    expect(choiceTargetOf(entries, 'post-b')).toMatchObject({ optionId: 'two' });
    expect(choiceTargetOf(entries, 'pad-a')?.puzzle.puzzleId).toBe('pads');
  });

  it('is null for an entity no puzzle uses, and for a locked puzzle', () => {
    expect(choiceTargetOf([{ puzzle: puzzle('stones'), params: ORDER }], 'decoy')).toBeNull();
    expect(
      choiceTargetOf([{ puzzle: puzzle('stones', true), params: ORDER }], 'post-a'),
    ).toBeNull();
  });
});

describe('landOn', () => {
  const fresh = () => openChoiceState('s', 'stones', ORDER, false);

  it('is complete for an order only when every item is in it', () => {
    let state = fresh();
    for (const [id, complete] of [
      ['one', false],
      ['two', false],
      ['three', true],
    ] as const) {
      const next = landOn(state, ORDER, id);
      expect(next.complete).toBe(complete);
      state = next.state;
    }
    expect(state.order).toEqual(['one', 'two', 'three']);
  });

  it('does not count a second landing on the same item', () => {
    const once = landOn(fresh(), ORDER, 'one').state;
    const twice = landOn(once, ORDER, 'one');
    expect(twice.state).toBe(once);
    expect(twice.complete).toBe(false);
  });

  it('starts a new order after a wrong one', () => {
    const wrong = { ...fresh(), order: ['two', 'one', 'three'], result: 'wrong' as const };
    expect(landOn(wrong, ORDER, 'one').state.order).toEqual(['one']);
  });

  it('completes a choose-answer pick at once', () => {
    const next = landOn(openChoiceState('s', 'pads', CHOOSE, false), CHOOSE, 'b');
    expect(next).toMatchObject({ complete: true, state: { selected: 'b' } });
  });

  it('treats a second bounce on the pad just answered as play, and another pad as an answer', () => {
    const answered = {
      ...openChoiceState('s', 'pads', CHOOSE, false),
      selected: 'a',
      result: 'wrong' as const,
    };
    const again = landOn(answered, CHOOSE, 'a');
    expect(again.state).toBe(answered);
    expect(again.complete).toBe(false);
    expect(landOn(answered, CHOOSE, 'b')).toMatchObject({
      complete: true,
      state: { selected: 'b', result: 'none' },
    });
  });
});

describe('answer marks', () => {
  it('reads only well-formed marks', () => {
    expect(answerMarksOf(undefined)).toEqual({});
    expect(answerMarksOf({ answerMarks: ['x'] })).toEqual({});
    expect(
      answerMarksOf({ answerMarks: { 'post-a': ['mark-a', 3, ''], 'post-b': 'mark-b', c: [] } }),
    ).toEqual({ 'post-a': ['mark-a'] });
  });

  it('labels and lights marks with their entity, and leaves a view without marks alone', () => {
    const view = { labels: { 'post-a': '● 1' }, highlighted: ['post-a'], correct: [] };
    expect(withAnswerMarks(view, {})).toBe(view);
    expect(withAnswerMarks(view, { 'post-a': ['mark-a'] })).toEqual({
      labels: { 'post-a': '● 1', 'mark-a': '● 1' },
      highlighted: ['post-a', 'mark-a'],
      correct: [],
    });
  });
});
