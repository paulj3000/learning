import { describe, expect, it } from 'vitest';
import {
  canAccessDestination,
  enterAdventure,
  getAvailableDestinations,
  travelTo,
  type ServerAccess,
} from '@lai/game-engine/navigation';
import { read } from '../../../api/parse';
import { destinationAccess } from './accessApi';
import { worldGraph } from './worldGraph';

/**
 * LAI-15: negative paths against the v1 destinations contract
 * (`GET /api/v1/children/{id}/destinations/`, docs/engineering/navigation/world-graph.md,
 * decisions 2, 3 and 7). The real registry graph is used throughout. Nothing here is offered as
 * open unless Django said so in a well-formed v1 answer.
 */
const graph = worldGraph();
const nodes = [...graph.nodes.values()];
const gated = nodes.filter((node) => node.placeSlug !== null);
const bundled = gated.filter((node) => node.scene && !node.serverArea);
const serverAreas = gated.filter((node) => node.serverArea);

function allOpen(): ServerAccess {
  return {
    version: 1,
    places: gated.map((node) => ({ slug: node.placeSlug!, open: true })),
    areas: serverAreas.map((node) => ({ regionId: node.scene!.regionId, open: true })),
  };
}

function openIds(access: ServerAccess | null | undefined): string[] {
  return getAvailableDestinations(graph, access)
    .filter((row) => row.access.state === 'open')
    .map((row) => row.node.id);
}

const HUBS = nodes.filter((node) => node.placeSlug === null).map((node) => node.id);

describe('a missing, failed or other-version read fails closed (decision 7)', () => {
  it.each([
    ['no answer yet', null],
    ['a failed read', undefined],
    ['version 2', { ...allOpen(), version: 2 }],
    ['version 0', { ...allOpen(), version: 0 }],
    ['a version sent as a string', { ...allOpen(), version: '1' as unknown as number }],
  ])('%s opens nothing but the home hub', (_name, access) => {
    expect(openIds(access as ServerAccess | null | undefined)).toEqual(HUBS);
    for (const node of gated) {
      expect(canAccessDestination(graph, node.id, access as ServerAccess).state, node.id).toBe(
        'unknown',
      );
      expect(travelTo(graph, node.id, 'PATHFINDER', access as ServerAccess).kind, node.id).toBe(
        'unavailable',
      );
    }
  });

  it('an empty v1 answer hides every gated destination; only the home hub stays open', () => {
    const empty: ServerAccess = { version: 1, places: [], areas: [] };
    expect(openIds(empty)).toEqual(HUBS);
    for (const node of gated) {
      expect(canAccessDestination(graph, node.id, empty).state, node.id).toBe('hidden');
    }
  });
});

describe('hidden looks exactly like unknown (decision 2)', () => {
  it('a destination left out of the answer is hidden, the same as an id that does not exist', () => {
    const access = allOpen();
    for (const node of bundled) {
      const without = { ...access, places: access.places.filter((p) => p.slug !== node.placeSlug) };
      expect(canAccessDestination(graph, node.id, without), node.id).toEqual(
        canAccessDestination(graph, 'no-such-destination', without),
      );
    }
  });

  it('ids shaped like object built-ins are not destinations', () => {
    for (const id of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', '']) {
      expect(canAccessDestination(graph, id, allOpen()).state, id).toBe('hidden');
      expect(travelTo(graph, id, 'EXPLORER', allOpen()).kind, id).toBe('unavailable');
    }
  });

  it('a hidden or unknown destination is never offered, not even as locked', () => {
    const listed = getAvailableDestinations(graph, { version: 1, places: [], areas: [] });
    expect(listed.map((row) => row.node.id)).toEqual(HUBS);
  });
});

describe('the join: by Place slug and region id, nothing else (decision 3)', () => {
  it("a bundled scene takes its Place's answer, and an Area row for it is ignored", () => {
    for (const node of bundled) {
      const access: ServerAccess = {
        version: 1,
        places: [],
        areas: [{ regionId: node.scene!.regionId, place: node.placeSlug!, open: true }],
      };
      expect(canAccessDestination(graph, node.id, access).state, node.id).toBe('hidden');
    }
  });

  it('a server Area takes its own answer: a locked Area under an open Place stays locked', () => {
    for (const node of serverAreas) {
      const access = allOpen();
      access.areas = access.areas.map((row) =>
        row.regionId === node.scene!.regionId
          ? { ...row, open: false, reason: 'PREREQUISITE', missing: ['SOME_KEY'] }
          : row,
      );
      const decision = canAccessDestination(graph, node.id, access);
      expect(decision, node.id).toEqual({
        state: 'locked',
        reason: 'PREREQUISITE',
        hint: null,
        missing: ['SOME_KEY'],
      });
    }
  });

  it('a row is matched by its exact slug, never by case, spacing or the Island slug', () => {
    const node = bundled[0];
    for (const slug of [
      node.placeSlug!.toUpperCase(),
      ` ${node.placeSlug!}`,
      `${node.placeSlug!}/`,
    ]) {
      const access: ServerAccess = { version: 1, places: [{ slug, open: true }], areas: [] };
      expect(canAccessDestination(graph, node.id, access).state, slug).toBe('hidden');
    }
    const islandOnly: ServerAccess = {
      version: 1,
      places: [{ slug: 'some-other-place', island: node.placeSlug!, open: true }],
      areas: [],
    };
    expect(canAccessDestination(graph, node.id, islandOnly).state).toBe('hidden');
  });
});

describe('locked carries why, and is never a way in (decision 2)', () => {
  it('ISLAND_LOCKED keeps its authored hint; travelTo gives no entry', () => {
    const node = bundled[0];
    const access = allOpen();
    access.places = access.places.map((row) =>
      row.slug === node.placeSlug
        ? { ...row, open: false, reason: 'ISLAND_LOCKED', hint: 'Not yet.' }
        : row,
    );
    const result = travelTo(graph, node.id, 'PATHFINDER', access);
    expect(result).toMatchObject({
      kind: 'locked',
      access: { state: 'locked', reason: 'ISLAND_LOCKED', hint: 'Not yet.', missing: [] },
    });
    expect('entry' in result).toBe(false);
    expect(
      enterAdventure(graph, node.id, { locationSlug: 'x', templateSlug: 'y' }, access).kind,
    ).toBe('unavailable');
  });
});

/**
 * Malformed v1 bodies. CLAUDE.md section 13 requires external data to be validated at runtime,
 * and decision 7 requires a bad read to fail closed.
 *
 * The network path is guarded: 02c's reader (`accessApi.ts`) refuses all of these before they
 * reach the graph, which the first block below checks. The engine's own `canAccessDestination`
 * still reads its argument as typed. Each `it.fails` there is defence in depth, reported to
 * LAI 12 on #359. It passes, and so reports itself, if the engine is hardened.
 */
describe("02c's reader refuses a malformed v1 body before the graph sees it", () => {
  const row = (open: unknown) => ({ slug: 'pirate-builder-bay', open });
  it.each([
    ['open as the string "false"', { version: 1, places: [row('false')], areas: [] }],
    ['open as 1', { version: 1, places: [row(1)], areas: [] }],
    ['open missing', { version: 1, places: [{ slug: 'pirate-builder-bay' }], areas: [] }],
    ['no lists', { version: 1 }],
    ['null lists', { version: 1, places: null, areas: null }],
    ['a list that is an object', { version: 1, places: {}, areas: [] }],
    ['a row with no slug', { version: 1, places: [{ open: true }], areas: [] }],
  ])('%s is refused', (_name, body) => {
    expect(() => read(body, destinationAccess)).toThrow();
  });
});

describe('the engine itself, given a malformed body, never opens anything (defence in depth)', () => {
  const node = bundled[0];
  function withRow(open: unknown): ServerAccess {
    return {
      version: 1,
      places: [{ slug: node.placeSlug!, open: open as boolean }],
      areas: [],
    };
  }

  it('a row with open: false, or open missing, is not open', () => {
    expect(canAccessDestination(graph, node.id, withRow(false)).state).toBe('locked');
    expect(canAccessDestination(graph, node.id, withRow(undefined)).state).toBe('locked');
  });

  it.fails('a row whose open is a truthy non-boolean ("false", 1) is not open', () => {
    for (const open of ['false', 'true', 1, {}]) {
      expect(canAccessDestination(graph, node.id, withRow(open)).state, String(open)).not.toBe(
        'open',
      );
    }
  });

  it.fails('a v1 body with no places or areas list is unknown, not a crash', () => {
    for (const body of [{ version: 1 }, { version: 1, places: null, areas: null }]) {
      expect(canAccessDestination(graph, node.id, body as unknown as ServerAccess).state).toBe(
        'unknown',
      );
    }
  });
});
