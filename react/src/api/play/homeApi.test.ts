import { describe, expect, it } from 'vitest';
import { Reader } from '../parse';
import { childHome } from './homeApi';

export const REGION_JSON = {
  regionId: 'treasure-rush-cove',
  title: 'Treasure Cove',
  description: 'Help Pip find the chests.',
  world: { slug: 'learning-adventure-island', title: 'Learning Adventure Island' },
  location: { slug: 'pirate-builder-bay', title: 'Pirate Builder Bay' },
  ageBands: ['PATHFINDER'],
  available: true,
  lockedReason: null,
  status: 'IN_PROGRESS',
  chestsTotal: 4,
  chestsOpened: 1,
  thumbnailAssetId: null,
  prerequisites: [],
  resume: { sessionId: 's-1', status: 'ACTIVE', lastActivityAt: '2026-11-10T10:00:00Z' },
  lastPlayedAt: '2026-11-10T10:00:00Z',
};

describe('childHome (AP-02)', () => {
  it('reads the staff-featured adventure, and none from a server without the field (AP-05)', () => {
    const body = (featured?: unknown) => ({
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
      ...(featured === undefined ? {} : { featured }),
    });
    const area = (extra: object) => ({ kind: 'AREA', adventure: null, ...extra });
    const withOne = childHome(
      new Reader(body(area({ headline: 'Find Pip', region: { ...REGION_JSON, resume: null } }))),
    );
    expect(withOne.featured).toMatchObject({
      kind: 'AREA',
      headline: 'Find Pip',
      region: { regionId: 'treasure-rush-cove', canResume: false },
    });
    expect(
      childHome(new Reader(body(area({ headline: null, region: REGION_JSON })))).featured?.headline,
    ).toBeNull();
    expect(childHome(new Reader(body(null))).featured).toBeNull();
    expect(childHome(new Reader(body())).featured).toBeNull();
    expect(() => childHome(new Reader(body(area({ headline: 3, region: REGION_JSON }))))).toThrow();
    expect(() =>
      childHome(new Reader(body({ kind: 'SHIP', headline: null, region: REGION_JSON }))),
    ).toThrow();
    // A catalog Adventure: Django's own Place slug is read, never guessed.
    const adventure = childHome(
      new Reader(
        body({
          kind: 'ADVENTURE',
          headline: null,
          region: null,
          adventure: {
            adventureId: 'repair-the-moonlight-bridge',
            title: 'Repair the Moonlight Bridge',
            ageBands: ['PATHFINDER'],
            location: { slug: 'pirate-builder-bay', title: 'Pirate Builder Bay' },
            available: true,
            state: 'NEW',
          },
        }),
      ),
    ).featured;
    expect(adventure).toEqual({
      kind: 'ADVENTURE',
      headline: null,
      adventure: {
        adventureId: 'repair-the-moonlight-bridge',
        title: 'Repair the Moonlight Bridge',
        locationSlug: 'pirate-builder-bay',
        placeTitle: 'Pirate Builder Bay',
        available: true,
        state: 'NEW',
      },
    });
    expect(() =>
      childHome(new Reader(body({ kind: 'ADVENTURE', headline: null, adventure: null }))),
    ).toThrow();
  });

  it('reads the regions, counts and newest items the dashboard draws', () => {
    const home = childHome(
      new Reader({
        child: { id: 'child-1' },
        lastRegion: REGION_JSON,
        resume: [REGION_JSON],
        nextRegions: [{ ...REGION_JSON, status: 'NOT_STARTED', resume: null }],
        progress: {
          completedSessions: 3,
          worldChanges: 2,
          items: 5,
          questsCompleted: 1,
          questsActive: 2,
        },
        recentItems: [
          { item: { itemId: 'gold-coin', displayName: 'Gold coin' }, grantedAt: '2026-11-10' },
        ],
        recentActivities: [],
      }),
    );
    expect(home.lastRegion).toMatchObject({
      regionId: 'treasure-rush-cove',
      placeTitle: 'Pirate Builder Bay',
      chestsOpened: 1,
      chestsTotal: 4,
      canResume: true,
    });
    expect(home.nextRegions[0].canResume).toBe(false);
    expect(home.progress).toEqual({
      completedSessions: 3,
      worldChanges: 2,
      items: 5,
      questsCompleted: 1,
      questsActive: 2,
    });
    expect(home.recentItems).toEqual([{ itemId: 'gold-coin', displayName: 'Gold coin' }]);
  });
});
