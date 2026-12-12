import { describe, expect, it } from 'vitest';
import {
  ADVENTURE_TEMPLATES,
  SECRET_PLACE_STORY_CHAPTERS,
  getAdventureTemplatesForLocation,
  resolveAdventureForAgeBand,
  storyChaptersForPlace,
} from './index';
import { getIslandLocation } from '../../island/locations';

/**
 * LAI-NAV-03 M-SEC-1 (owner QA 2026-12-06): the dragon, dinosaur and robot story chapters belong to
 * the secret Place their story unlocks, so those Places no longer show "0 adventures". Only the
 * adventure's own Place moves: every WORLD_CHANGE the chapters record keeps its story-only slug,
 * because saved world changes, unlock keys and protected changes are keyed on it.
 */

const STORY_ONLY_CHANGE_SLUG: Record<string, string> = {
  'dragons-sanctuary': 'ember-mountain',
  'fossil-ridge-camp': 'fossil-ridge',
  'bolts-workshop': 'robot-repair-reef',
};

describe.each(Object.entries(SECRET_PLACE_STORY_CHAPTERS))('%s', (placeSlug, chapterSlugs) => {
  it('is a real secret Place, unlocked by finishing its story', () => {
    expect(getIslandLocation(placeSlug)?.unlockRequirement?.changeKey).toMatch(/_COMPLETE$/);
  });

  it('lists exactly its story chapters, in chapter order', () => {
    expect(getAdventureTemplatesForLocation(placeSlug).map((t) => t.slug)).toEqual(chapterSlugs);
  });

  it('offers chapter 1 first to every band its story supports, and nothing to the others', () => {
    const first = getAdventureTemplatesForLocation(placeSlug)[0]!;
    for (const band of ['SPROUT', 'PATHFINDER', 'EXPLORER'] as const) {
      const offered = resolveAdventureForAgeBand(placeSlug, '', band);
      if (first.ageBands.includes(band)) expect(offered?.slug).toBe(first.slug);
      else expect(offered).toBeUndefined();
    }
  });

  it('keeps every world change at its story-only slug, so saved progress is untouched', () => {
    const payloadSlugs = ADVENTURE_TEMPLATES.filter((t) => chapterSlugs.includes(t.slug))
      .flatMap((t) => t.steps)
      .flatMap((step) =>
        step.presentation?.kind === 'world-change' ? [step.presentation.payload.locationSlug] : [],
      );
    expect(payloadSlugs.length).toBeGreaterThan(0);
    expect(new Set(payloadSlugs)).toEqual(new Set([STORY_ONLY_CHANGE_SLUG[placeSlug]]));
  });
});

describe('storyChaptersForPlace (the secret Place page list, owner decision D-B)', () => {
  it('lists every chapter a Pathfinder can play at each secret Place, in story order', () => {
    for (const [placeSlug, chapterSlugs] of Object.entries(SECRET_PLACE_STORY_CHAPTERS)) {
      const listed = storyChaptersForPlace(placeSlug, 'PATHFINDER');
      expect(listed.map((template) => template.slug)).toEqual(chapterSlugs);
    }
  });

  it('lists nothing for a band the story is not for, and nothing at an ordinary Place', () => {
    expect(storyChaptersForPlace('dragons-sanctuary', 'EXPLORER')).toEqual([]);
    expect(storyChaptersForPlace('fossil-ridge-camp', 'SPROUT')).toEqual([]);
    expect(storyChaptersForPlace('fossil-ridge-camp', 'EXPLORER')).toHaveLength(2);
    expect(storyChaptersForPlace('pirate-builder-bay', 'PATHFINDER')).toEqual([]);
  });
});
