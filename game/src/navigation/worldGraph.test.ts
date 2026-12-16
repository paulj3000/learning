import { describe, expect, it } from 'vitest';
import {
  WorldGraphError,
  canAccessDestination,
  createWorldGraph,
  enterAdventure,
  getAvailableDestinations,
  realmExit,
  returnToHarbor,
  returnToPreviousLocation,
  travelTo,
  type DestinationNode,
  type ServerAccess,
} from './worldGraph';

const HOME = 'home-realm';
const HARBOR_PAGE = { kind: 'island-explorer' } as const;
const HARBOR = { to: HARBOR_PAGE, title: 'Welcome Harbor' };
const HARBOR_TARGETS = { fromScene: { kind: 'area', regionId: 'harbor' }, fromPage: HARBOR_PAGE };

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
        SPROUT: {
          to: { kind: 'adventure', locationSlug: 'bay', templateSlug: 'planks' },
          then: { to: { kind: 'area', regionId: 'bay' }, title: 'The Bay', label: 'Walk in' },
        },
      },
    },
    returnTo: HARBOR,
  },
  {
    id: 'volcano',
    title: 'The Volcano',
    realmSlug: HOME,
    placeSlug: 'volcano',
    scene: { regionId: 'volcano', spawnId: 'camp' },
    serverArea: true,
    entries: { default: { to: { kind: 'area', regionId: 'volcano' } } },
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
    returnTo: { to: { kind: 'area', regionId: 'volcano' }, title: 'The Volcano' },
    lockedHint: 'Help at the volcano first.',
  },
];

const graph = createWorldGraph(NODES, HARBOR_TARGETS);

function access(partial: Partial<ServerAccess> = {}): ServerAccess {
  return { version: 1, places: [], areas: [], ...partial };
}

describe('world graph (NAV-ENGINE-02b)', () => {
  it('rejects duplicate ids, shared regions, two hubs and a dangling step back', () => {
    const [hub, bay] = NODES;
    expect(() => createWorldGraph([bay, bay], HARBOR_TARGETS)).toThrow(WorldGraphError);
    expect(() => createWorldGraph([bay, { ...bay, id: 'bay-2' }], HARBOR_TARGETS)).toThrow(
      /region bay/,
    );
    expect(() => createWorldGraph([hub, { ...hub, id: 'hub-2' }], HARBOR_TARGETS)).toThrow(
      /two hubs/,
    );
    expect(() => createWorldGraph([NODES[3]], HARBOR_TARGETS)).toThrow(/unregistered region/);
    expect(() =>
      createWorldGraph([{ ...bay, scene: undefined, serverArea: true }], HARBOR_TARGETS),
    ).toThrow(/no scene/);
  });

  it('the home hub is always open; everything else is unknown until Django answers', () => {
    expect(canAccessDestination(graph, 'hub', null)).toEqual({ state: 'open' });
    expect(canAccessDestination(graph, 'bay', null)).toEqual({ state: 'unknown' });
    expect(canAccessDestination(graph, 'bay', { ...access(), version: 2 })).toEqual({
      state: 'unknown',
    });
    expect(travelTo(graph, 'bay', 'PATHFINDER', null).kind).toBe('unavailable');
  });

  it('a bundled scene takes its Place decision; an absent Place is hidden', () => {
    const open = access({ places: [{ slug: 'bay', open: true }] });
    expect(canAccessDestination(graph, 'bay', open)).toEqual({ state: 'open' });
    expect(canAccessDestination(graph, 'bay', access())).toEqual({ state: 'hidden' });
    expect(canAccessDestination(graph, 'nowhere', open)).toEqual({ state: 'hidden' });
  });

  it('a server Area takes its own decision, and is hidden when absent even if its Place is open', () => {
    const placeOnly = access({ places: [{ slug: 'heart', open: true }] });
    expect(canAccessDestination(graph, 'heart', placeOnly)).toEqual({ state: 'hidden' });
    const locked = access({
      areas: [{ regionId: 'heart', open: false, reason: 'PREREQUISITE', missing: ['DONE'] }],
    });
    expect(canAccessDestination(graph, 'heart', locked)).toEqual({
      state: 'locked',
      reason: 'PREREQUISITE',
      hint: null,
      missing: ['DONE'],
    });
    const result = travelTo(graph, 'heart', 'PATHFINDER', locked);
    expect(result.kind).toBe('locked');
  });

  it('fails closed on malformed access (K6): only open === true opens, and nothing throws', () => {
    const LOCKED = { state: 'locked', reason: null, hint: null, missing: [] };
    const malformed = (open: unknown) =>
      ({ version: 1, places: [{ slug: 'bay', open }], areas: [] }) as unknown as ServerAccess;
    for (const open of ['false', 'true', 1, {}, [], null, undefined]) {
      expect(canAccessDestination(graph, 'bay', malformed(open))).toEqual(LOCKED);
      expect(travelTo(graph, 'bay', 'PATHFINDER', malformed(open)).kind).toBe('locked');
    }
    expect(canAccessDestination(graph, 'bay', malformed(true))).toEqual({ state: 'open' });

    const noLists = { version: 1 } as unknown as ServerAccess;
    const badLists = { version: 1, places: 'bay', areas: {} } as unknown as ServerAccess;
    for (const body of [noLists, badLists]) {
      expect(canAccessDestination(graph, 'bay', body)).toEqual({ state: 'unknown' });
      expect(canAccessDestination(graph, 'heart', body)).toEqual({ state: 'unknown' });
      expect(
        enterAdventure(graph, 'bay', { locationSlug: 'bay', templateSlug: 'x' }, body),
      ).toEqual({ kind: 'unavailable' });
    }

    const junkRows = {
      version: 1,
      places: [null, 7, 'bay', { open: true }, { slug: 'bay', open: 'yes' }],
      areas: [null, { regionId: 'heart', open: 1 }],
    } as unknown as ServerAccess;
    expect(canAccessDestination(graph, 'bay', junkRows)).toEqual(LOCKED);
    expect(canAccessDestination(graph, 'heart', junkRows)).toEqual(LOCKED);

    const badDetail = {
      version: 1,
      places: [{ slug: 'bay', open: false, reason: 5, hint: {}, missing: ['A', 2, null] }],
      areas: [],
    } as unknown as ServerAccess;
    expect(canAccessDestination(graph, 'bay', badDetail)).toEqual({ ...LOCKED, missing: ['A'] });
    expect(canAccessDestination(graph, 'bay', 'nope' as unknown as ServerAccess)).toEqual({
      state: 'unknown',
    });
  });

  it("travelTo opens the band's own entry, else the default", () => {
    const open = access({ places: [{ slug: 'bay', open: true }] });
    const sprout = travelTo(graph, 'bay', 'SPROUT', open);
    const explorer = travelTo(graph, 'bay', 'EXPLORER', open);
    expect(sprout.kind === 'enter' && sprout.entry.to.kind).toBe('adventure');
    expect(explorer.kind === 'enter' && explorer.entry.to).toEqual({
      kind: 'area',
      regionId: 'bay',
    });
  });

  it("enterAdventure keeps the entry's own finish link and needs the destination open", () => {
    const open = access({ places: [{ slug: 'bay', open: true }] });
    const planks = { locationSlug: 'bay', templateSlug: 'planks' };
    const entered = enterAdventure(graph, 'bay', planks, open);
    expect(entered.kind === 'enter' && entered.then.label).toBe('Walk in');
    const other = enterAdventure(graph, 'bay', { locationSlug: 'bay', templateSlug: 'x' }, open);
    expect(other.kind === 'enter' && other.then).toEqual(HARBOR);
    expect(enterAdventure(graph, 'bay', planks, access()).kind).toBe('unavailable');
  });

  it('harbor, step back and realm exits follow the standard-exit contract', () => {
    expect(returnToHarbor(graph, true)).toEqual({ kind: 'area', regionId: 'harbor' });
    expect(returnToHarbor(graph, false)).toEqual(HARBOR_PAGE);
    expect(returnToPreviousLocation(graph, 'heart')?.to).toEqual({
      kind: 'area',
      regionId: 'volcano',
    });
    expect(returnToPreviousLocation(graph, 'nowhere')).toBeNull();
    expect(realmExit(graph, 'bay')?.id).toBe('hub');
    expect(realmExit(graph, 'hub')).toBeNull();
  });

  it('available destinations are the open and locked ones, never hidden or unknown', () => {
    const answer = access({
      places: [{ slug: 'bay', open: true }],
      areas: [{ regionId: 'heart', open: false, reason: 'PREREQUISITE' }],
    });
    expect(getAvailableDestinations(graph, answer).map((d) => d.node.id)).toEqual([
      'hub',
      'bay',
      'heart',
    ]);
    expect(getAvailableDestinations(graph, null).map((d) => d.node.id)).toEqual(['hub']);
  });
});
