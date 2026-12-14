import { describe, expect, it } from 'vitest';
import type { GuidancePreference } from './objectiveGuidance';
import type { ObjectivePlacement } from './objectiveIds';
import {
  createPlacementIndex,
  guideToObjective,
  parseObjectiveSubjectId,
  resolveObjectiveLocation,
  type ObjectiveJoinContext,
} from './objectiveJoin';
import { createWorldGraph, type DestinationNode, type ServerAccess } from './worldGraph';

const HOME = 'home-realm';
const HARBOR_PAGE = { kind: 'island-explorer' } as const;
const HARBOR = { to: HARBOR_PAGE, title: 'Welcome Harbor' };

function scene(id: string, extra: Partial<DestinationNode> = {}): DestinationNode {
  return {
    id,
    title: id,
    realmSlug: HOME,
    placeSlug: id,
    scene: { regionId: id, spawnId: null },
    entries: { default: { to: { kind: 'area', regionId: id } } },
    returnTo: HARBOR,
    ...extra,
  };
}

const NODES: DestinationNode[] = [
  {
    id: 'hub',
    title: 'Welcome Harbor',
    realmSlug: HOME,
    placeSlug: null,
    realmHub: true,
    entries: { default: { to: HARBOR_PAGE } },
    returnTo: { to: { kind: 'realm-explorer' }, title: 'Realms' },
  },
  scene('bay'),
  scene('forest'),
  scene('castle'),
];

const graph = createWorldGraph(NODES, {
  fromScene: { kind: 'area', regionId: 'bay' },
  fromPage: HARBOR_PAGE,
});

function access(open: Record<string, boolean>): ServerAccess {
  return {
    version: 1,
    places: Object.entries(open).map(([slug, isOpen]) =>
      isOpen ? { slug, open: true } : { slug, open: false, reason: 'ISLAND_LOCKED', hint: 'Soon' },
    ),
    areas: [],
  };
}

const ALL_OPEN = access({ bay: true, forest: true, castle: true });

const PLACEMENTS: ObjectivePlacement[] = [
  // Pip stands in the castle and the bay; graph order puts the bay first.
  { subject: 'npc:pip', destinationId: 'castle', entityId: 'pip-castle' },
  { subject: 'npc:pip', destinationId: 'bay', entityId: 'pip-bay' },
  { subject: 'item:shell', destinationId: 'forest', entityId: 'shell', bands: ['EXPLORER'] },
  { subject: 'place:forest', destinationId: 'forest', entityId: null },
  { subject: 'npc:ghost', destinationId: 'nowhere', entityId: 'ghost' },
];

const { index, dropped } = createPlacementIndex(graph, PLACEMENTS);

type Ctx = ObjectiveJoinContext & { preference?: GuidancePreference };

function ctx(overrides: Partial<Ctx> = {}): Ctx {
  return { band: 'PATHFINDER', access: ALL_OPEN, hereDestinationId: 'hub', ...overrides };
}

describe('objective subject ids (NAV-ENGINE-03b)', () => {
  it('accepts only the 02d form <kind>:<id>', () => {
    expect(parseObjectiveSubjectId('npc:pirate-pip')).toBe('npc:pirate-pip');
    expect(parseObjectiveSubjectId('world-change:BRIDGE_REPAIRED')).toBe(
      'world-change:BRIDGE_REPAIRED',
    );
    for (const bad of ['pip', 'npc:', 'skill:counting', 'npc: pip', '', null, 7, {}]) {
      expect(parseObjectiveSubjectId(bad), String(bad)).toBeNull();
    }
  });
});

describe('the placement index (NAV-ENGINE-03b)', () => {
  it('drops a row whose destination is not in the graph, never guessing another', () => {
    expect(dropped.map((row) => row.subject)).toEqual(['npc:ghost']);
    expect(index.has('npc:ghost')).toBe(false);
  });

  it('keeps each subject once per destination and entity', () => {
    const twice = createPlacementIndex(graph, [PLACEMENTS[0]!, PLACEMENTS[0]!]);
    expect(twice.index.get('npc:pip')).toHaveLength(1);
  });
});

describe('resolveObjectiveLocation: rule 3 of the 02d join', () => {
  it("prefers a placement in the child's current destination, without asking access", () => {
    expect(
      resolveObjectiveLocation(
        graph,
        index,
        'npc:pip',
        ctx({ hereDestinationId: 'castle', access: null }),
      ),
    ).toEqual({ kind: 'location', location: { destinationId: 'castle', entityId: 'pip-castle' } });
  });

  it('here, an entity it can mark wins over a scene-only row for the same subject (#438 review)', () => {
    // A walk-in zone gives a scene-only row (entityId null). Listed first, it must not hide the
    // NPC the guide can mark in the same scene.
    const { index: both } = createPlacementIndex(graph, [
      { subject: 'npc:fern', destinationId: 'forest', entityId: null },
      { subject: 'npc:fern', destinationId: 'forest', entityId: 'fern' },
    ]);
    expect(
      resolveObjectiveLocation(graph, both, 'npc:fern', ctx({ hereDestinationId: 'forest' })),
    ).toEqual({ kind: 'location', location: { destinationId: 'forest', entityId: 'fern' } });
    // A scene-only row alone still names the scene.
    const { index: zoneOnly } = createPlacementIndex(graph, [
      { subject: 'npc:fern', destinationId: 'forest', entityId: null },
    ]);
    expect(
      resolveObjectiveLocation(graph, zoneOnly, 'npc:fern', ctx({ hereDestinationId: 'forest' })),
    ).toEqual({ kind: 'location', location: { destinationId: 'forest', entityId: null } });
  });

  it('otherwise takes the first open destination in graph order', () => {
    expect(resolveObjectiveLocation(graph, index, 'npc:pip', ctx())).toEqual({
      kind: 'location',
      location: { destinationId: 'bay', entityId: 'pip-bay' },
    });
  });

  it('skips a locked destination for an open one', () => {
    expect(
      resolveObjectiveLocation(
        graph,
        index,
        'npc:pip',
        ctx({ access: access({ bay: false, castle: true }) }),
      ),
    ).toEqual({ kind: 'location', location: { destinationId: 'castle', entityId: 'pip-castle' } });
  });

  it('never targets a locked, hidden or unknown destination', () => {
    expect(
      resolveObjectiveLocation(
        graph,
        index,
        'npc:pip',
        ctx({ access: access({ bay: false, castle: false }) }),
      ),
    ).toEqual({ kind: 'none', reason: 'locked' });
    expect(resolveObjectiveLocation(graph, index, 'npc:pip', ctx({ access: access({}) }))).toEqual({
      kind: 'none',
      reason: 'hidden',
    });
    expect(resolveObjectiveLocation(graph, index, 'npc:pip', ctx({ access: null }))).toEqual({
      kind: 'none',
      reason: 'unknown',
    });
    expect(
      resolveObjectiveLocation(graph, index, 'npc:pip', ctx({ access: { version: 2 } as never })),
    ).toEqual({ kind: 'none', reason: 'unknown' });
  });

  it('keeps a placement to the bands whose scene holds it', () => {
    expect(resolveObjectiveLocation(graph, index, 'item:shell', ctx()).kind).toBe('none');
    expect(resolveObjectiveLocation(graph, index, 'item:shell', ctx({ band: null })).kind).toBe(
      'none',
    );
    expect(resolveObjectiveLocation(graph, index, 'item:shell', ctx({ band: 'EXPLORER' }))).toEqual(
      { kind: 'location', location: { destinationId: 'forest', entityId: 'shell' } },
    );
  });

  it('never guesses: no subject, or a subject with no placement, gives nothing', () => {
    expect(resolveObjectiveLocation(graph, index, null, ctx())).toEqual({
      kind: 'none',
      reason: 'no-objective',
    });
    expect(resolveObjectiveLocation(graph, index, 'npc:nobody', ctx())).toEqual({
      kind: 'none',
      reason: 'no-placement',
    });
  });
});

describe('guideToObjective: preference, join, then the waypoint', () => {
  it('offers the way in to a Place objective that is elsewhere and open', () => {
    expect(guideToObjective(graph, index, 'place:forest', ctx())).toMatchObject({
      kind: 'travel',
      node: { id: 'forest' },
      entry: { to: { kind: 'area', regionId: 'forest' } },
    });
  });

  it('marks the entity once the child is in its destination', () => {
    expect(
      guideToObjective(graph, index, 'npc:pip', ctx({ hereDestinationId: 'bay', band: 'SPROUT' })),
    ).toEqual({ kind: 'mark', entityId: 'pip-bay', pulseOnChange: true });
  });

  it('a Place objective reached has nothing left to mark', () => {
    expect(
      guideToObjective(graph, index, 'place:forest', ctx({ hereDestinationId: 'forest' })),
    ).toEqual({ kind: 'none', reason: 'nothing-to-mark' });
  });

  it('"off" always wins, and an Explorer sees nothing unless they ask (OD-12)', () => {
    expect(
      guideToObjective(graph, index, 'npc:pip', ctx({ band: 'SPROUT', preference: 'off' })),
    ).toEqual({ kind: 'none', reason: 'guidance-off' });
    expect(guideToObjective(graph, index, 'npc:pip', ctx({ band: 'EXPLORER' }))).toEqual({
      kind: 'none',
      reason: 'guidance-off',
    });
    expect(
      guideToObjective(graph, index, 'npc:pip', ctx({ band: 'EXPLORER', preference: 'on' })).kind,
    ).toBe('travel');
  });
});
