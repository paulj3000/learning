import { returnActionLabel } from './areaPuzzleUi';
import { nextStepHint } from './regionPlayUi';

/**
 * LAI-NAV-03 (P0 navigation, owner QA 2026-12-06): each Firepeak and North Pole Area speaks for
 * itself. No button outside the volcano names Professor Ember, and no "all done" hint outside a
 * cove tells the child to explore the cove. Treasure Rush keeps its accepted copy.
 */

describe('the return-to-NPC button names the Area it is in', () => {
  it('keeps the accepted Ember line in Firepeak Volcano', () => {
    expect(
      returnActionLabel(
        { puzzleId: 'firepeak-return', title: 'Return to Professor Ember' },
        'Professor Ember',
      ),
    ).toBe('Show Professor Ember the crystal');
  });

  it('uses the authored title in Heart of Firepeak and North Pole, never Professor Ember', () => {
    const heart = returnActionLabel(
      { puzzleId: 'fh-heart-return', title: 'Tell Ignis the good news' },
      'Ignis',
    );
    const northPole = returnActionLabel(
      { puzzleId: 'np-stables-return', title: 'Bring Snowball home' },
      'Noel',
    );
    expect(heart).toBe('Tell Ignis the good news');
    expect(northPole).toBe('Bring Snowball home');
    expect(`${heart} ${northPole}`).not.toMatch(/Ember|crystal/);
  });

  it('falls back to the NPC it is bound to when no title was authored', () => {
    expect(returnActionLabel({ puzzleId: 'np-other-return', title: '  ' }, 'Noel')).toBe(
      'Talk to Noel',
    );
  });
});

describe('the "all done" hint names the Area it is in', () => {
  const done = { kind: 'done' as const, title: 'The quest' };

  it.each([
    ['firepeak-volcano', /Explore the volcano/],
    ['firepeak-heart', /The mountain glows again/],
    ['north-pole-village', /Explore the North Pole/],
  ])('%s never mentions the cove', (regionId, expected) => {
    const hint = nextStepHint(done, [], null, regionId);
    expect(hint).toMatch(expected);
    expect(hint).not.toMatch(/cove/i);
  });

  it('keeps the Treasure Cove line for Treasure Rush and for any Area not listed', () => {
    expect(nextStepHint(done, [], null, 'treasure-rush-cove')).toMatch(/Explore the cove/);
    expect(nextStepHint(done, [])).toMatch(/Explore the cove/);
  });
});
