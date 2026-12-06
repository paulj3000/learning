import { describe, expect, it } from 'vitest';
import { cardEntryPlaces, hidesLinkedArea, placeCardEntry, splitLinkedArea } from './placeEntry';
import { getDestination, resolveDestination } from './destinations';

/** The open entry's href, or null. */
const hrefOf = (...args: Parameters<typeof placeCardEntry>) => {
  const entry = placeCardEntry(...args);
  return entry?.status === 'open' ? entry.href : null;
};

const PIRATE_BUILDER_BAY_SPROUT_ADVENTURE = 'three-planks-for-the-bridge';
import { getAdventureTemplate } from '../../adventures/content';

const cove = {
  title: 'Treasure Cove',
  href: '/island/c1/explore/treasure-rush-cove',
  inProgress: false,
};

function bay(area: typeof cove | null = cove) {
  return {
    slug: 'pirate-builder-bay',
    title: 'Pirate Builder Bay',
    href: '/island/c1/locations/pirate-builder-bay',
    area,
    adventureCount: 2,
    questCount: 1,
    questsCompleted: 1,
    completed: true,
  };
}

describe('placeCardEntry (LAI-NAV-01, contract R1, R4, R7)', () => {
  const ORIGIN = '/island/c1/realms';
  const BANDS = ['SPROUT', 'PATHFINDER', 'EXPLORER'] as const;

  it.each(BANDS)("is exactly the registry's entry for a %s (R7)", (band) => {
    const resolved = resolveDestination({
      childId: 'c1',
      destinationId: 'pirate-builder-bay',
      ageBand: band,
      available: true,
      origin: ORIGIN,
    });
    expect(resolved.status).toBe('open');
    expect(placeCardEntry('c1', 'pirate-builder-bay', band, ORIGIN)).toEqual({
      status: 'open',
      href: resolved.status === 'open' ? resolved.href : null,
      label: 'Visit Pirate Builder Bay',
    });
  });

  it('opens the 3D bay for Pathfinders and Explorers, returning to the card page', () => {
    for (const band of ['PATHFINDER', 'EXPLORER'] as const) {
      expect(hrefOf('c1', 'pirate-builder-bay', band, ORIGIN)).toBe(
        `/island/c1/explore/pirate-builder-bay?returnTo=${encodeURIComponent(ORIGIN)}`,
      );
    }
  });

  it("starts the Sprouts' bay adventure, whose finish leads back to the card page", () => {
    expect(hrefOf('c1', 'pirate-builder-bay', 'SPROUT', ORIGIN)).toBe(
      `/island/c1/locations/pirate-builder-bay/adventures/${PIRATE_BUILDER_BAY_SPROUT_ADVENTURE}` +
        `?returnTo=${encodeURIComponent(ORIGIN)}`,
    );
    const template = getAdventureTemplate(PIRATE_BUILDER_BAY_SPROUT_ADVENTURE);
    expect(template?.locationSlug).toBe('pirate-builder-bay');
    expect(template?.ageBands).toEqual(['SPROUT']);
  });

  it('never resolves the bay card to Treasure Cove, for any band or none', () => {
    for (const band of [...BANDS, null]) {
      expect(hrefOf('c1', 'pirate-builder-bay', band, ORIGIN)).not.toContain('treasure-rush-cove');
    }
  });

  it('passes world changes through, so a prerequisite locks calmly (LAI 03)', () => {
    // The bay has no prerequisite: world changes, known or not, never lock it.
    expect(placeCardEntry('c1', 'pirate-builder-bay', 'EXPLORER', ORIGIN, new Set())?.status).toBe(
      'open',
    );
  });

  it("keeps other Places' cards on their own page until their agents opt in", () => {
    expect(placeCardEntry('c1', 'storykeeper-castle', 'PATHFINDER', ORIGIN)).toBeNull();
    expect(placeCardEntry('c1', 'cove-care-beach', 'PATHFINDER', ORIGIN)).toBeNull();
  });
});

describe('splitLinkedArea (LAI-NAV-01, contract R2)', () => {
  it("gives the bay's Treasure Cove Area its own card and the bay its own card", () => {
    const [area, place] = splitLinkedArea(bay());
    expect(area.part).toBe('area');
    expect(area.place).toMatchObject({ area: cove, href: null, adventureCount: 0, questCount: 1 });
    expect(place.part).toBe('place');
    expect(place.place).toMatchObject({
      area: null,
      href: '/island/c1/locations/pirate-builder-bay',
      adventureCount: 2,
      questCount: 0,
      questsCompleted: 0,
      completed: false,
    });
  });

  it('leaves the bay whole when it has no linked Area, and every other Place whole', () => {
    expect(splitLinkedArea(bay(null))).toEqual([{ place: bay(null), part: 'whole' }]);
    const castle = { ...bay(), slug: 'storykeeper-castle' };
    expect(splitLinkedArea(castle)).toEqual([{ place: castle, part: 'whole' }]);
  });

  it('hides the linked Area only for the bay', () => {
    expect(hidesLinkedArea('pirate-builder-bay')).toBe(true);
    expect(hidesLinkedArea('firepeak-volcano')).toBe(false);
  });
});

describe('LAI 03 Places on their cards (LAI-NAV-03)', () => {
  const ORIGIN = '/island/child-1/realms';
  const entryOf = (slug: string, worldChanges?: ReadonlySet<string>) =>
    placeCardEntry('child-1', slug, 'PATHFINDER', ORIGIN, worldChanges);
  const pathOf = (entry: ReturnType<typeof placeCardEntry>) =>
    entry?.status === 'open' ? entry.href.split('?')[0] : null;

  it('opens Firepeak Volcano and North Pole Village directly (no prerequisite)', () => {
    expect(pathOf(entryOf('firepeak-volcano'))).toBe('/island/child-1/explore/firepeak-volcano');
    expect(pathOf(entryOf('north-pole-village'))).toBe(
      '/island/child-1/explore/north-pole-village',
    );
  });

  it.each([
    ['firepeak-heart', 'FIREPEAK_VOLCANO_AWAKENED'],
    ['dragons-sanctuary', 'DRAGON_OF_EMBER_MOUNTAIN_COMPLETE'],
    ['fossil-ridge-camp', 'DINOSAUR_EXPEDITION_COMPLETE'],
  ])('%s: unknown keeps the card link, missing is locked, present opens', (slug, key) => {
    // Not loaded (or failed): unknown, so the card keeps its own link; never a lock.
    expect(entryOf(slug)).toBeNull();
    expect(entryOf(slug, new Set())).toMatchObject({ status: 'locked' });
    expect(pathOf(entryOf(slug, new Set([key])))).toBe(`/island/child-1/explore/${slug}`);
  });

  it("gives the Heart LAI 03's calm locked copy", () => {
    expect(entryOf('firepeak-heart', new Set())).toEqual({
      status: 'locked',
      hint: 'The way into the mountain opens after you help Professor Ember at Firepeak Volcano.',
    });
  });
});

describe('card-entry Places own the Area they hide (LAI 01 guard, LAI-NAV-03)', () => {
  it("opens each non-split card Place's own scene, so hiding its Area link loses nothing", () => {
    for (const slug of cardEntryPlaces()) {
      if (hidesLinkedArea(slug)) continue;
      expect(getDestination(slug)?.scene?.regionId, slug).toBe(slug);
    }
  });
});
