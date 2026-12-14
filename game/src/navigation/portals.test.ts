import { describe, expect, it } from 'vitest';
import {
  definePortal,
  isSafePortalRoute,
  portalIdFor,
  validateExitAnchors,
  validatePortalTable,
  validateSpawnBindings,
  type PortalDefinition,
} from './portals';

const HARBOR = definePortal({ kind: 'standard-exit', exit: 'harbor' }, ['world']);
const BAY = definePortal({ kind: 'destination', destinationId: 'pirate-builder-bay' }, [
  'locations/pirate-builder-bay',
]);
const ROOM = definePortal({ kind: 'area', regionId: 'castle-writing-room' }, [
  'world/castle-writing-room',
]);
const WRITE = definePortal({ kind: 'route', path: 'locations/castle-writing-room/write' });

describe('portal ids (NAV-ENGINE-04)', () => {
  it('are canonical per target and never contain a slash', () => {
    expect(HARBOR.id).toBe('harbor');
    expect(BAY.id).toBe('destination:pirate-builder-bay');
    expect(ROOM.id).toBe('area:castle-writing-room');
    expect(portalIdFor({ kind: 'place-page', placeSlug: 'fossil-ridge-camp' })).toBe(
      'place-page:fossil-ridge-camp',
    );
    expect(WRITE.id).toBe('route:locations.castle-writing-room.write');
    expect(portalIdFor({ kind: 'standard-exit', exit: 'leave-island' })).toBe('leave-island');
  });

  it('accept only plain relative routes', () => {
    expect(isSafePortalRoute('travel')).toBe(true);
    expect(isSafePortalRoute('locations/castle-writing-room/write')).toBe(true);
    for (const path of ['', '/travel', '../admin', 'a//b', 'https:/x', 'x?y=1', 'Travel']) {
      expect(isSafePortalRoute(path), path).toBe(false);
    }
  });
});

describe('validatePortalTable (NAV-ENGINE-04)', () => {
  const catalogues = {
    destinationIds: new Set(['pirate-builder-bay']),
    regionIds: new Set(['castle-writing-room']),
    placeSlugs: new Set(['pirate-builder-bay']),
    routeResolves: (path: string) => path.startsWith('locations/'),
  };

  it('passes a clean table', () => {
    expect(validatePortalTable([HARBOR, BAY, ROOM, WRITE], catalogues)).toEqual([]);
  });

  it('reports a hand-written id that is not the canonical one', () => {
    const wrong: PortalDefinition = { id: 'to-the-bay', target: BAY.target };
    expect(validatePortalTable([wrong], catalogues).map((f) => f.kind)).toEqual([
      'PORTAL_ID_MISMATCH',
    ]);
  });

  it('reports a portal declared twice, and one legacy `to` claimed by two portals', () => {
    const kinds = validatePortalTable(
      [HARBOR, HARBOR, definePortal({ kind: 'area', regionId: 'castle-writing-room' }, ['world'])],
      catalogues,
    ).map((f) => f.kind);
    expect(kinds).toEqual(['DUPLICATE_PORTAL', 'DUPLICATE_LEGACY_TO']);
  });

  it('reports a target no catalogue knows, and an unsafe route', () => {
    const findings = validatePortalTable(
      [
        definePortal({ kind: 'destination', destinationId: 'nowhere' }),
        definePortal({ kind: 'area', regionId: 'atlantis' }),
        definePortal({ kind: 'place-page', placeSlug: 'Not A Slug' }),
        definePortal({ kind: 'route', path: 'worlds' }),
        definePortal({ kind: 'route', path: '../admin' }),
      ],
      catalogues,
    );
    expect(findings.map((f) => `${f.kind}|${f.subjectId}`)).toEqual([
      'UNKNOWN_PORTAL_TARGET|destination:nowhere',
      'UNKNOWN_PORTAL_TARGET|area:atlantis',
      'UNKNOWN_PORTAL_TARGET|place-page:Not A Slug',
      'UNKNOWN_PORTAL_TARGET|route:worlds',
      'UNSAFE_PORTAL_ROUTE|route:...admin',
    ]);
  });
});

describe('exit anchors and spawn bindings (NAV-ENGINE-04)', () => {
  it('report an exit whose portal is not declared', () => {
    const findings = validateExitAnchors(
      'storykeeper-castle',
      [
        { anchorId: 'castle-harbor-exit', portalId: 'harbor' },
        { anchorId: 'castle-secret-door', portalId: 'area:nowhere' },
      ],
      [HARBOR, BAY],
    );
    expect(findings).toEqual([
      {
        kind: 'ORPHANED_EXIT',
        subjectId: 'storykeeper-castle:castle-secret-door',
        detail: '"area:nowhere" is no declared portal',
      },
    ]);
  });

  it('report a spawn on an unknown checkpoint or on another region', () => {
    const regions: Record<string, string> = {
      'storykeeper-castle:entrance': 'storykeeper-castle',
      'welcome-harbor:dock': 'welcome-harbor',
    };
    const findings = validateSpawnBindings(
      [
        { regionId: 'storykeeper-castle', checkpointId: 'storykeeper-castle:entrance' },
        { regionId: 'storykeeper-castle', checkpointId: 'welcome-harbor:dock' },
        { regionId: 'storykeeper-castle', checkpointId: 'castle:moat' },
      ],
      (id) => regions[id] ?? null,
    );
    expect(findings.map((f) => f.kind)).toEqual([
      'SPAWN_BINDING_WRONG_REGION',
      'SPAWN_BINDING_UNKNOWN_CHECKPOINT',
    ]);
  });
});
