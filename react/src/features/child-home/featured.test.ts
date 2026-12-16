import { describe, expect, it } from 'vitest';
import type { ChildHome, HomeFeaturedAdventure, HomeRegion } from '../../api/play/homeApi';
import {
  dashboardCard,
  FEATURED_COPY,
  featuredHeading,
  featuredHref,
  featuredSummary,
  pickFeatured,
  type FeaturedAdventure,
} from './featured';

const region = (regionId: string, overrides: Partial<HomeRegion> = {}): HomeRegion => ({
  regionId,
  title: regionId,
  description: '',
  placeTitle: 'Somewhere',
  available: true,
  status: 'NOT_STARTED',
  chestsTotal: 0,
  chestsOpened: 0,
  canResume: false,
  ...overrides,
});

const home = (overrides: Partial<ChildHome> = {}): ChildHome => ({
  lastRegion: null,
  resume: [],
  nextRegions: [],
  featured: null,
  progress: {
    completedSessions: 0,
    worldChanges: 0,
    items: 0,
    questsCompleted: 0,
    questsActive: 0,
  },
  recentItems: [],
  ...overrides,
});

describe('pickFeatured (AP-02)', () => {
  it('resumes an adventure the child left open first', () => {
    const featured = pickFeatured(
      home({
        resume: [region('open', { canResume: true })],
        lastRegion: region('last'),
        nextRegions: [region('next')],
      }),
    );
    expect(featured).toEqual({
      kind: 'RESUME',
      region: expect.objectContaining({ regionId: 'open' }),
    });
  });

  it('otherwise returns to the last place played', () => {
    expect(
      pickFeatured(home({ lastRegion: region('last'), nextRegions: [region('next')] })),
    ).toMatchObject({ kind: 'RETURN', region: { regionId: 'last' } });
  });

  it('otherwise suggests the server’s next place', () => {
    expect(pickFeatured(home({ nextRegions: [region('next')] }))).toMatchObject({
      kind: 'START',
      region: { regionId: 'next' },
    });
  });

  it('never features a place the child cannot play', () => {
    const unavailable = region('closed', { available: false });
    expect(
      pickFeatured(
        home({ resume: [unavailable], lastRegion: unavailable, nextRegions: [unavailable] }),
      ),
    ).toBeNull();
  });

  it('features nothing for a brand new child', () => {
    expect(pickFeatured(home())).toBeNull();
  });
});

describe('pickFeatured with a staff-featured adventure (AP-05): the owner order', () => {
  const staff = (overrides: Partial<HomeRegion> = {}, headline: string | null = null) => ({
    kind: 'AREA' as const,
    headline,
    region: region('treasure-rush-cove', overrides),
  });
  const everything = (overrides: Partial<ChildHome> = {}) =>
    home({
      resume: [region('open', { canResume: true, status: 'IN_PROGRESS' })],
      featured: staff({}, 'Find the treasure'),
      lastRegion: region('last', { status: 'VISITED' }),
      nextRegions: [region('next')],
      ...overrides,
    });

  it('1. continues an unfinished adventure before everything else', () => {
    expect(pickFeatured(everything())).toMatchObject({
      kind: 'RESUME',
      region: { regionId: 'open' },
    });
  });

  it('2. then the staff-featured adventure, before the previous and a new one', () => {
    expect(pickFeatured(everything({ resume: [] }))).toEqual({
      kind: 'FEATURED',
      region: expect.objectContaining({ regionId: 'treasure-rush-cove' }),
      headline: 'Find the treasure',
    });
  });

  it('3. then returns to the previous adventure', () => {
    expect(pickFeatured(everything({ resume: [], featured: null }))).toMatchObject({
      kind: 'RETURN',
      region: { regionId: 'last' },
    });
  });

  it('4. then starts a new adventure', () => {
    expect(
      pickFeatured(everything({ resume: [], featured: null, lastRegion: null })),
    ).toMatchObject({ kind: 'START', region: { regionId: 'next' } });
  });

  it('features the staff choice even when it is also the previous adventure', () => {
    const cove = region('treasure-rush-cove', { status: 'VISITED' });
    expect(
      pickFeatured(
        home({ featured: { kind: 'AREA', headline: null, region: cove }, lastRegion: cove }),
      ),
    ).toMatchObject({ kind: 'FEATURED', headline: null });
  });

  it('says Continue, not Play now, while the featured adventure is open, so there is one button', () => {
    const cove = region('treasure-rush-cove', { canResume: true, status: 'IN_PROGRESS' });
    expect(
      pickFeatured(
        home({ featured: { kind: 'AREA', headline: 'Hi', region: cove }, resume: [cove] }),
      ),
    ).toEqual({
      kind: 'RESUME',
      region: cove,
    });
  });

  it('skips a featured adventure the child cannot play and falls back in order', () => {
    expect(
      pickFeatured(home({ featured: staff({ available: false }), lastRegion: region('last') })),
    ).toMatchObject({ kind: 'RETURN', region: { regionId: 'last' } });
    expect(pickFeatured(home({ featured: staff({ available: false }) }))).toBeNull();
  });
});

describe('dashboardCard (AP-05): loading, error, empty and ready', () => {
  it('passes loading and error through', () => {
    expect(dashboardCard({ status: 'loading' })).toEqual({ status: 'loading' });
    expect(dashboardCard({ status: 'error' })).toEqual({ status: 'error' });
  });

  it('is empty when there is nothing to feature', () => {
    expect(dashboardCard({ status: 'ready', home: home() })).toEqual({ status: 'empty' });
  });

  it('is ready with the picked adventure otherwise', () => {
    const cove = region('treasure-rush-cove');
    expect(
      dashboardCard({
        status: 'ready',
        home: home({ featured: { kind: 'AREA', headline: null, region: cove } }),
      }),
    ).toEqual({ status: 'ready', featured: { kind: 'FEATURED', region: cove, headline: null } });
  });
});

describe('featuredHref (AP-05): through the Navigation Engine only', () => {
  const at = (
    kind: 'RESUME' | 'FEATURED' | 'RETURN' | 'START',
    regionId: string,
  ): FeaturedAdventure =>
    kind === 'FEATURED'
      ? { kind, region: region(regionId), headline: null }
      : { kind, region: region(regionId) };

  it('opens a registered destination for the child’s band', () => {
    expect(featuredHref('c-1', at('FEATURED', 'treasure-rush-cove'), 'PATHFINDER')).toBe(
      '/island/c-1/explore/treasure-rush-cove',
    );
  });

  it('sends a band whose entry is an Adventure to the Adventure page, whose gate decides', () => {
    expect(featuredHref('c-1', at('FEATURED', 'pirate-builder-bay'), 'SPROUT')).toBe(
      '/island/c-1/locations/pirate-builder-bay/adventures/three-planks-for-the-bridge?returnTo=%2Fisland%2Fc-1',
    );
    expect(featuredHref('c-1', at('FEATURED', 'pirate-builder-bay'), 'EXPLORER')).toBe(
      '/island/c-1/explore/pirate-builder-bay',
    );
  });

  it('continues an open adventure in its 3D Area, where its session is', () => {
    expect(featuredHref('c-1', at('RESUME', 'treasure-rush-cove'), 'SPROUT')).toBe(
      '/island/c-1/explore/treasure-rush-cove',
    );
  });

  it('opens an unregistered Area’s own 3D page, which guards itself', () => {
    expect(featuredHref('c 1', at('START', 'some-new-area'), null)).toBe(
      '/island/c%201/explore/some-new-area',
    );
  });
});

describe('featured copy (AP-05)', () => {
  it('uses the staff headline only for a featured adventure, and has no dashes', () => {
    expect(
      featuredHeading({ kind: 'FEATURED', region: region('x'), headline: 'Pip needs you' }),
    ).toBe('Pip needs you');
    expect(featuredHeading({ kind: 'FEATURED', region: region('x'), headline: null })).toBe(
      'Featured adventure',
    );
    for (const words of Object.values(FEATURED_COPY)) {
      expect(`${words.heading} ${words.action}`).not.toMatch(/[–—]/);
    }
  });
});

describe('a staff-featured catalog Adventure (AP-05)', () => {
  const bridge = (overrides: Partial<HomeFeaturedAdventure> = {}): HomeFeaturedAdventure => ({
    adventureId: 'repair-the-moonlight-bridge',
    title: 'Repair the Moonlight Bridge',
    locationSlug: 'pirate-builder-bay',
    placeTitle: 'Pirate Builder Bay',
    available: true,
    state: 'NEW',
    ...overrides,
  });
  const featuring = (adventure: HomeFeaturedAdventure, overrides: Partial<ChildHome> = {}) =>
    home({
      featured: { kind: 'ADVENTURE', headline: 'Fix the bridge', adventure },
      lastRegion: region('last', { status: 'VISITED' }),
      nextRegions: [region('next')],
      ...overrides,
    });

  it('keeps the owner order: Continue, Featured, Return, Start', () => {
    const open = region('open', { canResume: true, status: 'IN_PROGRESS' });
    expect(pickFeatured(featuring(bridge(), { resume: [open] }))).toMatchObject({
      kind: 'RESUME',
      region: { regionId: 'open' },
    });
    expect(pickFeatured(featuring(bridge()))).toEqual({
      kind: 'FEATURED_ADVENTURE',
      adventure: bridge(),
      headline: 'Fix the bridge',
    });
  });

  it.each(['IN_PROGRESS', 'COMPLETED_WITH_ACTIVE_REPLAY'])(
    'shows an adventure the child has open (%s) once, as Continue, never as Featured',
    (state) => {
      const card = pickFeatured(featuring(bridge({ state })));
      expect(card).toEqual({ kind: 'RESUME_ADVENTURE', adventure: bridge({ state }) });
      expect(card && featuredHeading(card)).toBe('Continue your adventure');
      expect(card && FEATURED_COPY[card.kind].action).toBe('Keep going');
    },
  );

  it('shows a completed adventure as Featured (the gate offers Play again)', () => {
    expect(pickFeatured(featuring(bridge({ state: 'COMPLETED' })))?.kind).toBe(
      'FEATURED_ADVENTURE',
    );
  });

  it('re-checks available and falls back in order when it is false', () => {
    expect(pickFeatured(featuring(bridge({ available: false })))).toMatchObject({
      kind: 'RETURN',
      region: { regionId: 'last' },
    });
    expect(
      pickFeatured(featuring(bridge({ available: false, state: 'IN_PROGRESS' }))),
    ).toMatchObject({ kind: 'RETURN' });
  });

  it('links only through the entry gate, with Django’s Place slug, back to the homepage', () => {
    const adventure = bridge({ locationSlug: 'a-place-django-named' });
    const href =
      '/island/c-1/locations/a-place-django-named/adventures/repair-the-moonlight-bridge?returnTo=%2Fisland%2Fc-1';
    for (const card of [
      { kind: 'FEATURED_ADVENTURE' as const, adventure, headline: null },
      { kind: 'RESUME_ADVENTURE' as const, adventure },
    ]) {
      expect(featuredHref('c-1', card, 'PATHFINDER')).toBe(href);
      expect(featuredHref('c-1', card, null)).toBe(href);
    }
  });

  it('summarises the adventure for the card, and uses the staff headline', () => {
    const card = { kind: 'FEATURED_ADVENTURE' as const, adventure: bridge(), headline: 'Hi' };
    expect(featuredSummary(card)).toEqual({
      title: 'Repair the Moonlight Bridge',
      placeTitle: 'Pirate Builder Bay',
      description: '',
      chestsTotal: 0,
      chestsOpened: 0,
    });
    expect(featuredHeading(card)).toBe('Hi');
    expect(featuredHeading({ ...card, headline: null })).toBe('Featured adventure');
  });
});
