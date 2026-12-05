import { describe, expect, it } from 'vitest';
import type { ChildHome, HomeRegion } from '../../api/play/homeApi';
import { pickFeatured } from './featured';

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
  featured: null,
  lastRegion: null,
  resume: [],
  nextRegions: [],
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

describe('pickFeatured with a staff-featured 3D Area (AP-05)', () => {
  const staff = (overrides: Partial<HomeRegion> = {}, headline: string | null = null) => ({
    headline,
    region: region('treasure-rush-cove', overrides),
  });

  it('features the staff choice over the last place and the suggestions', () => {
    expect(
      pickFeatured(
        home({
          featured: staff({}, 'Find the treasure'),
          lastRegion: region('last'),
          nextRegions: [region('next')],
        }),
      ),
    ).toEqual({
      kind: 'FEATURED',
      region: expect.objectContaining({ regionId: 'treasure-rush-cove' }),
      headline: 'Find the treasure',
    });
  });

  it('still lets the child continue an open adventure first, so there is one button', () => {
    expect(
      pickFeatured(home({ featured: staff(), resume: [region('open', { canResume: true })] })),
    ).toMatchObject({ kind: 'RESUME', region: { regionId: 'open' } });
  });

  it('falls back to the usual order when the featured Area cannot be played', () => {
    expect(
      pickFeatured(home({ featured: staff({ available: false }), lastRegion: region('last') })),
    ).toMatchObject({ kind: 'RETURN', region: { regionId: 'last' } });
  });
});
