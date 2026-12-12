import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  canAccessDestination,
  realmExit,
  returnToHarbor,
  returnToPreviousLocation,
  travelTo,
  type GraphAgeBand,
  type ServerAccess,
} from '@lai/game-engine/navigation';
import { DESTINATIONS, entryFor } from './destinations';
import { HARBOR_TARGETS } from './harborTarget';
import { SERVER_AREA_REGIONS, registryNodes, worldGraph } from './worldGraph';

const ROOT = join(__dirname, '../../../../..');
const BANDS: GraphAgeBand[] = ['SPROUT', 'PATHFINDER', 'EXPLORER'];

function exportedPlaceSlugs(): Set<string> {
  const file = JSON.parse(readFileSync(join(ROOT, 'content/exported/locations.json'), 'utf8')) as {
    locations: { slug: string }[];
  };
  return new Set(file.locations.map((location) => location.slug));
}

function seededServerAreas(): Set<string> {
  const dir = join(ROOT, 'lai/apps/regions');
  const ids = new Set<string>();
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.py'))) {
    for (const match of readFileSync(join(dir, name), 'utf8').matchAll(
      /^REGION_ID = "([a-z0-9-]+)"/gm,
    )) {
      ids.add(match[1]);
    }
  }
  return ids;
}

function allOpen(): ServerAccess {
  const graph = worldGraph();
  return {
    version: 1,
    places: [...graph.nodes.values()]
      .filter((n) => n.placeSlug)
      .map((n) => ({ slug: n.placeSlug!, open: true })),
    areas: [...graph.nodes.values()]
      .filter((n) => n.serverArea)
      .map((n) => ({ regionId: n.scene!.regionId, open: true })),
  };
}

describe('the destination registry as the world graph (NAV-ENGINE-02b)', () => {
  it('builds: unique ids and regions, one hub per realm, every step back registered', () => {
    expect(worldGraph().nodes.size).toBe(Object.keys(DESTINATIONS).length);
  });

  it('every Place a node joins on is a Django Place in the content export', () => {
    const places = exportedPlaceSlugs();
    for (const node of registryNodes()) {
      if (node.placeSlug !== null) expect(places.has(node.placeSlug), node.id).toBe(true);
    }
  });

  it('the server-Area flag matches the Django region seeds exactly', () => {
    const seeded = seededServerAreas();
    expect([...SERVER_AREA_REGIONS].sort()).toEqual([...seeded].sort());
    for (const node of registryNodes()) {
      const regionId = node.scene?.regionId;
      expect(Boolean(node.serverArea), node.id).toBe(Boolean(regionId && seeded.has(regionId)));
    }
  });

  it("travelTo opens exactly the registry's own entry for every destination and band", () => {
    const graph = worldGraph();
    for (const destination of Object.values(DESTINATIONS)) {
      for (const band of BANDS) {
        const result = travelTo(graph, destination.id, band, allOpen());
        expect(result.kind, destination.id).toBe('enter');
        if (result.kind === 'enter') {
          expect(result.entry, `${destination.id} ${band}`).toEqual(entryFor(destination, band));
        }
      }
    }
  });

  it('nothing but the home hub is open before Django answers (fail closed)', () => {
    const graph = worldGraph();
    for (const node of graph.nodes.values()) {
      const state = canAccessDestination(graph, node.id, null).state;
      expect(state, node.id).toBe(node.placeSlug === null ? 'open' : 'unknown');
    }
  });

  it('a hidden server Area stays hidden even when its Place is listed open', () => {
    const graph = worldGraph();
    const placesOnly: ServerAccess = { ...allOpen(), areas: [] };
    for (const node of graph.nodes.values()) {
      if (!node.serverArea) continue;
      expect(canAccessDestination(graph, node.id, placesOnly).state, node.id).toBe('hidden');
    }
  });

  it('the exits are the standard-exit contract (D-NAV-16, D-NAV-16b, GE-077)', () => {
    const graph = worldGraph();
    expect(returnToHarbor(graph, true)).toEqual(HARBOR_TARGETS.fromScene);
    expect(returnToHarbor(graph, false)).toEqual(HARBOR_TARGETS.fromPage);
    for (const destination of Object.values(DESTINATIONS)) {
      expect(returnToPreviousLocation(graph, destination.id), destination.id).toEqual(
        destination.returnTo,
      );
      const hub = Object.values(DESTINATIONS).find(
        (d) => d.realmHub && d.realmSlug === destination.realmSlug,
      );
      const expected = destination.realmHub ? null : (hub?.id ?? null);
      expect(realmExit(graph, destination.id)?.id ?? null, destination.id).toBe(expected);
    }
  });
});
