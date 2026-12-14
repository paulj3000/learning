import { describe, expect, it } from 'vitest';
import {
  GUIDANCE_PROFILES,
  guidanceFor,
  navigateToObjective,
  type ObjectiveGuidanceContext,
} from './objectiveGuidance';
import { createWorldGraph, type DestinationNode, type ServerAccess } from './worldGraph';

const HOME = 'home-realm';
const HARBOR_PAGE = { kind: 'island-explorer' } as const;
const HARBOR = { to: HARBOR_PAGE, title: 'Welcome Harbor' };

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
  {
    id: 'bay',
    title: 'The Bay',
    realmSlug: HOME,
    placeSlug: 'bay',
    scene: { regionId: 'bay', spawnId: null },
    entries: {
      default: { to: { kind: 'area', regionId: 'bay' } },
      bands: {
        SPROUT: { to: { kind: 'adventure', locationSlug: 'bay', templateSlug: 'planks' } },
      },
    },
    returnTo: HARBOR,
  },
  {
    id: 'heart',
    title: 'The Heart',
    realmSlug: HOME,
    placeSlug: 'heart',
    scene: { regionId: 'heart', spawnId: null },
    serverArea: true,
    entries: { default: { to: { kind: 'area', regionId: 'heart' } } },
    returnTo: HARBOR,
  },
];

const graph = createWorldGraph(NODES, {
  fromScene: { kind: 'area', regionId: 'bay' },
  fromPage: HARBOR_PAGE,
});

const OPEN: ServerAccess = {
  version: 1,
  places: [
    { slug: 'bay', open: true },
    { slug: 'heart', open: true },
  ],
  areas: [{ regionId: 'heart', open: true }],
};

function ctx(overrides: Partial<ObjectiveGuidanceContext> = {}): ObjectiveGuidanceContext {
  return { band: 'SPROUT', access: OPEN, hereDestinationId: 'hub', ...overrides };
}

describe('guidance profiles (NAV-ENGINE-03)', () => {
  it('are configured centrally per band (OD-12): Sprout frequent, Pathfinder moderate, Explorer optional', () => {
    expect(GUIDANCE_PROFILES.SPROUT.level).toBe('frequent');
    expect(GUIDANCE_PROFILES.PATHFINDER.level).toBe('moderate');
    expect(GUIDANCE_PROFILES.EXPLORER.level).toBe('optional');
  });

  it('show the marker by default only where the band profile says so', () => {
    expect(guidanceFor('SPROUT').showMarker).toBe(true);
    expect(guidanceFor('PATHFINDER').showMarker).toBe(true);
    expect(guidanceFor('EXPLORER').showMarker).toBe(false);
  });

  it('"off" always wins, for every band; "on" always shows the marker', () => {
    for (const band of ['SPROUT', 'PATHFINDER', 'EXPLORER'] as const) {
      expect(guidanceFor(band, 'off'), band).toEqual({ showMarker: false, pulseOnChange: false });
      expect(guidanceFor(band, 'on').showMarker, band).toBe(true);
    }
  });

  it('an unknown band gets the least intrusive profile', () => {
    expect(guidanceFor(null)).toEqual({ showMarker: false, pulseOnChange: false });
    expect(guidanceFor(null, 'on').showMarker).toBe(true);
  });

  it('carry no timer, countdown or limit of any kind (calm, no time pressure)', () => {
    for (const profile of Object.values(GUIDANCE_PROFILES)) {
      expect(Object.keys(profile).sort()).toEqual(['level', 'markerByDefault', 'pulseOnChange']);
    }
  });
});

describe('navigateToObjective (NAV-ENGINE-03)', () => {
  it("marks the objective's entity when the child is already in its destination", () => {
    expect(
      navigateToObjective(
        graph,
        { destinationId: 'bay', entityId: 'plank-pile' },
        ctx({ hereDestinationId: 'bay' }),
      ),
    ).toEqual({ kind: 'mark', entityId: 'plank-pile', pulseOnChange: true });
  });

  it('marks in place even before access arrives: the child is already there (resume)', () => {
    expect(
      navigateToObjective(
        graph,
        { destinationId: 'heart', entityId: 'lava-bridge' },
        ctx({ hereDestinationId: 'heart', access: null }),
      ).kind,
    ).toBe('mark');
  });

  it("offers the band's own way in when the destination is elsewhere and open", () => {
    const sprout = navigateToObjective(graph, { destinationId: 'bay', entityId: 'x' }, ctx());
    expect(sprout).toMatchObject({ kind: 'travel', entry: { to: { kind: 'adventure' } } });
    const explorer = navigateToObjective(
      graph,
      { destinationId: 'bay', entityId: 'x' },
      ctx({ band: 'EXPLORER', preference: 'on' }),
    );
    expect(explorer).toMatchObject({
      kind: 'travel',
      entry: { to: { kind: 'area', regionId: 'bay' } },
    });
  });

  it('never targets a locked destination', () => {
    const locked: ServerAccess = {
      ...OPEN,
      areas: [{ regionId: 'heart', open: false, reason: 'PREREQUISITE', missing: ['KEY'] }],
    };
    expect(
      navigateToObjective(
        graph,
        { destinationId: 'heart', entityId: 'x' },
        ctx({ access: locked }),
      ),
    ).toEqual({ kind: 'none', reason: 'locked' });
  });

  it('never targets a hidden destination, and fails closed before Django answers', () => {
    const hidden: ServerAccess = { ...OPEN, areas: [] };
    expect(
      navigateToObjective(
        graph,
        { destinationId: 'heart', entityId: 'x' },
        ctx({ access: hidden }),
      ),
    ).toEqual({ kind: 'none', reason: 'hidden' });
    for (const access of [null, undefined, { ...OPEN, version: 2 }]) {
      expect(
        navigateToObjective(graph, { destinationId: 'bay', entityId: 'x' }, ctx({ access })),
      ).toEqual({ kind: 'none', reason: 'unknown' });
    }
  });

  it('invents nothing: no objective, an unregistered destination, or nothing to mark', () => {
    expect(navigateToObjective(graph, null, ctx())).toEqual({
      kind: 'none',
      reason: 'no-objective',
    });
    for (const destinationId of ['no-such-place', '__proto__', 'constructor']) {
      expect(
        navigateToObjective(graph, { destinationId, entityId: 'x' }, ctx()),
        destinationId,
      ).toEqual({ kind: 'none', reason: 'unregistered' });
    }
    expect(
      navigateToObjective(
        graph,
        { destinationId: 'bay', entityId: null },
        ctx({ hereDestinationId: 'bay' }),
      ),
    ).toEqual({ kind: 'none', reason: 'nothing-to-mark' });
  });

  it('shows nothing when guidance is off, or by default for an Explorer', () => {
    const target = { destinationId: 'bay', entityId: 'x' };
    expect(
      navigateToObjective(graph, target, ctx({ preference: 'off', hereDestinationId: 'bay' })),
    ).toEqual({
      kind: 'none',
      reason: 'guidance-off',
    });
    expect(
      navigateToObjective(graph, target, ctx({ band: 'EXPLORER', hereDestinationId: 'bay' })),
    ).toEqual({
      kind: 'none',
      reason: 'guidance-off',
    });
    expect(
      navigateToObjective(
        graph,
        target,
        ctx({ band: 'EXPLORER', preference: 'on', hereDestinationId: 'bay' }),
      ),
    ).toEqual({ kind: 'mark', entityId: 'x', pulseOnChange: false });
  });
});
