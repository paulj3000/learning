/**
 * NAV-ENGINE-02b: the #296 destination registry as the engine's world graph.
 *
 * The registry (`destinations.ts`) stays the single source of each destination's rows; this
 * adapter adds the two facts the graph needs to join Django's access answer
 * (`GET children/<id>/destinations/`, NAV-ENGINE-02a), and nothing else:
 * - `placeSlug`: the Django Place a bundled scene takes its decision from (null: the home hub,
 *   always open);
 * - `serverArea`: the scene has a Django `WorldRegion` row, so its own Area decision wins.
 *
 * The harbor targets are #310's `HARBOR_TARGETS`, so the graph's `returnToHarbor` is the same
 * rule as the standard exit and every in-world harbor portal. Pure: no React, no router.
 * Callers move onto the graph in NAV-ENGINE-02c.
 */
import {
  createWorldGraph,
  type DestinationNode,
  type GraphTarget,
  type WorldGraph,
} from '@lai/game-engine/navigation';
import { DESTINATIONS, type DestinationId } from './destinations';
import { HARBOR_TARGETS } from './harborTarget';

/** Django `WorldRegion` rows (`lai/apps/regions/*_seed.py`, `REGION_ID`); a test keeps it true. */
export const SERVER_AREA_REGIONS: ReadonlySet<string> = new Set([
  'treasure-rush-cove',
  'crocodile-creek',
  'firepeak-volcano',
  'firepeak-heart',
  'north-pole-village',
  // Bolt's Workshop's gated Area (#318, LAI-NAV-D1). No registry destination uses its scene yet,
  // so no node's access changes; a node that does will take the Area's own decision.
  'bolts-workshop',
]);

/** The Place each destination belongs to, where it is not the destination's own id. */
const PLACE_OF: Partial<Record<DestinationId, string | null>> = {
  'welcome-harbor': null,
  'welcome-harbor-walk': null,
  // Treasure Cove's Area is filed under the bay (Treasure Cove seed); its Area decision wins.
  'treasure-cove': 'pirate-builder-bay',
};

export function registryNodes(): DestinationNode[] {
  return Object.values(DESTINATIONS).map((destination) => ({
    id: destination.id,
    title: destination.title,
    realmSlug: destination.realmSlug,
    placeSlug: Object.hasOwn(PLACE_OF, destination.id)
      ? (PLACE_OF[destination.id] ?? null)
      : destination.id,
    ...(destination.scene ? { scene: destination.scene } : {}),
    ...(destination.scene && SERVER_AREA_REGIONS.has(destination.scene.regionId)
      ? { serverArea: true }
      : {}),
    entries: destination.entries,
    returnTo: destination.returnTo,
    ...(destination.realmHub ? { realmHub: true } : {}),
    ...(destination.lockedHint ? { lockedHint: destination.lockedHint } : {}),
  }));
}

let cached: WorldGraph | null = null;

/** The world graph of every registered destination (built once; the registry is static). */
export function worldGraph(): WorldGraph {
  cached ??= createWorldGraph(registryNodes(), {
    fromScene: HARBOR_TARGETS.fromScene as GraphTarget,
    fromPage: HARBOR_TARGETS.fromPage as GraphTarget,
  });
  return cached;
}
