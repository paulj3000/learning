/**
 * NAV-ENGINE-02b: the world graph and its destination resolvers.
 *
 * One pure graph of every playable destination (a `DestinationNode`: its Realm, its Django Place,
 * its 3D Area, its per-band entries and its step back), and the resolvers every way in shares:
 * `travelTo`, `enterAdventure`, `returnToHarbor`, `returnToPreviousLocation`, `realmExit` and
 * `getAvailableDestinations`.
 *
 * The graph never decides access (contract R5, docs/engineering/navigation/world-graph.md). It
 * reads Django's answer (`GET children/<id>/destinations/`, NAV-ENGINE-02a) and joins each node
 * to it by Place slug and 3D region id: there is no second destination table on the server.
 *
 * - A node with `serverArea` takes its Area's decision. An Area missing from the answer is hidden,
 *   even when its Place is listed (another age band, unpublished, or a prerequisite the child
 *   cannot see yet), so a hidden Area is never shown as open.
 * - A bundled scene (no Django Area row) takes its Place's decision.
 * - A node with no Place (the Welcome Harbor hub, the home Island) is always open.
 * - No answer yet, or a failed read, is `unknown`: nothing is offered as open (fail closed).
 *
 * Targets are abstract (`GraphTarget`), so the engine imports no router: the React adapter turns
 * a target into a URL with `portalPath`. The harbor targets are passed in (`HarborTargets`), so
 * `returnToHarbor` is D-NAV-16b's one rule, not a second implementation: from a 3D scene it is the
 * 3D harbor (GE-077, no 2D hop), from any other page the Welcome Harbor page.
 *
 * Pure: no React, no router, no API client, no Django or AWS.
 */

export type GraphAgeBand = 'SPROUT' | 'PATHFINDER' | 'EXPLORER';

/** Where a link leads, independent of URLs (the React side maps each kind with `portalPath`). */
export type GraphTarget =
  | { kind: 'island-explorer' }
  | { kind: 'realm-explorer' }
  | { kind: 'realm'; realmSlug: string }
  | { kind: 'area'; regionId: string }
  | { kind: 'adventure'; locationSlug: string; templateSlug: string }
  | { kind: string; [field: string]: unknown };

export interface GraphReturn {
  to: GraphTarget;
  title: string;
  label?: string;
}

export interface GraphEntry {
  to: GraphTarget;
  then?: GraphReturn;
}

export interface DestinationNode {
  id: string;
  title: string;
  realmSlug: string;
  /** The Django Place slug whose decision a bundled scene takes; null: always open (home). */
  placeSlug: string | null;
  /** The 3D scene, when the destination is one. */
  scene?: { regionId: string; spawnId: string | null };
  /** True when Django has a `WorldRegion` row for `scene.regionId` (its decision wins). */
  serverArea?: boolean;
  entries: { default: GraphEntry; bands?: Partial<Record<GraphAgeBand, GraphEntry>> };
  returnTo: GraphReturn;
  realmHub?: boolean;
  /** Child-facing words for a locked card (the server has no authored prerequisite copy yet). */
  lockedHint?: string;
}

export interface HarborTargets {
  fromScene: GraphTarget;
  fromPage: GraphTarget;
}

/** The body of `GET children/<id>/destinations/` (version 1). */
export interface ServerAccessRow {
  open: boolean;
  reason?: string;
  hint?: string;
  missing?: string[];
}
export interface ServerAccess {
  version: number;
  places: (ServerAccessRow & { slug: string; island?: string })[];
  areas: (ServerAccessRow & { regionId: string; place?: string })[];
}

export const SERVER_ACCESS_VERSION = 1;

export type DestinationAccess =
  | { state: 'open' }
  | { state: 'locked'; reason: string | null; hint: string | null; missing: readonly string[] }
  | { state: 'hidden' }
  | { state: 'unknown' };

export interface WorldGraph {
  readonly nodes: ReadonlyMap<string, DestinationNode>;
  readonly harbor: HarborTargets;
}

export class WorldGraphError extends Error {}

/**
 * Builds and checks the graph: unique ids and 3D regions, every step back to an Area leads to a
 * registered node, at most one hub per Realm, and a `serverArea` node has a scene.
 */
export function createWorldGraph(
  nodes: readonly DestinationNode[],
  harbor: HarborTargets,
): WorldGraph {
  const byId = new Map<string, DestinationNode>();
  const regions = new Map<string, string>();
  const hubs = new Map<string, string>();
  for (const node of nodes) {
    if (byId.has(node.id)) throw new WorldGraphError(`duplicate destination ${node.id}`);
    byId.set(node.id, node);
    if (node.scene) {
      const owner = regions.get(node.scene.regionId);
      if (owner) {
        throw new WorldGraphError(`region ${node.scene.regionId} is both ${owner} and ${node.id}`);
      }
      regions.set(node.scene.regionId, node.id);
    }
    if (node.serverArea && !node.scene) {
      throw new WorldGraphError(`${node.id} has a server Area but no scene`);
    }
    if (node.realmHub) {
      const hub = hubs.get(node.realmSlug);
      if (hub)
        throw new WorldGraphError(`realm ${node.realmSlug} has two hubs: ${hub}, ${node.id}`);
      hubs.set(node.realmSlug, node.id);
    }
  }
  for (const node of nodes) {
    const to = node.returnTo.to;
    if (to.kind === 'area' && typeof to.regionId === 'string' && !regions.has(to.regionId)) {
      throw new WorldGraphError(`${node.id} steps back to unregistered region ${to.regionId}`);
    }
  }
  return { nodes: byId, harbor };
}

export function getNode(graph: WorldGraph, id: string): DestinationNode | null {
  return graph.nodes.get(id) ?? null;
}

export function nodeForRegion(graph: WorldGraph, regionId: string): DestinationNode | null {
  for (const node of graph.nodes.values()) if (node.scene?.regionId === regionId) return node;
  return null;
}

/** A fresh locked answer for a malformed body (never shared, so no caller can change another's). */
const lockedMalformed = (): DestinationAccess => ({
  state: 'locked',
  reason: null,
  hint: null,
  missing: [],
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Only a literal `open: true` opens; anything else Django sent is locked (K6, fail closed). */
function fromRow(row: Record<string, unknown>): DestinationAccess {
  if (row.open === true) return { state: 'open' };
  return {
    state: 'locked',
    reason: typeof row.reason === 'string' ? row.reason : null,
    hint: typeof row.hint === 'string' ? row.hint : null,
    missing: Array.isArray(row.missing)
      ? row.missing.filter((item): item is string => typeof item === 'string')
      : [],
  };
}

/**
 * The row for `key === value` in one of the body's lists. A list that is not an array means the
 * body is malformed: locked, never open and never a throw.
 */
function decide(list: unknown, key: 'slug' | 'regionId', value: string): DestinationAccess {
  if (!Array.isArray(list)) return lockedMalformed();
  const row = list.find((item: unknown) => isRecord(item) && item[key] === value);
  return isRecord(row) ? fromRow(row) : { state: 'hidden' };
}

/**
 * Django's decision for a node: open, locked (with why), hidden, or unknown (no answer yet).
 * Deny by default: only `open === true` opens; a malformed body or row is locked, never thrown.
 */
export function canAccessDestination(
  graph: WorldGraph,
  id: string,
  access: ServerAccess | null | undefined,
): DestinationAccess {
  const node = getNode(graph, id);
  if (!node) return { state: 'hidden' };
  if (node.placeSlug === null) return { state: 'open' };
  if (!isRecord(access) || access.version !== SERVER_ACCESS_VERSION) return { state: 'unknown' };
  if (node.serverArea && node.scene) return decide(access.areas, 'regionId', node.scene.regionId);
  return decide(access.places, 'slug', node.placeSlug);
}

/** The node's entry for this age band: the band's own, else the default. */
export function entryFor(node: DestinationNode, band: GraphAgeBand | null): GraphEntry {
  return (band && node.entries.bands?.[band]) || node.entries.default;
}

export type TravelResult =
  | { kind: 'enter'; node: DestinationNode; entry: GraphEntry }
  | {
      kind: 'locked';
      node: DestinationNode;
      access: Extract<DestinationAccess, { state: 'locked' }>;
    }
  | { kind: 'unavailable'; node: DestinationNode | null; access: DestinationAccess };

/**
 * Where selecting a destination leads: its band's entry when Django says open, a locked result
 * (never a link) when locked, and unavailable when hidden, unknown or not registered.
 */
export function travelTo(
  graph: WorldGraph,
  id: string,
  band: GraphAgeBand | null,
  access: ServerAccess | null | undefined,
): TravelResult {
  const node = getNode(graph, id);
  const decision = canAccessDestination(graph, id, access);
  if (!node) return { kind: 'unavailable', node: null, access: decision };
  if (decision.state === 'open') return { kind: 'enter', node, entry: entryFor(node, band) };
  if (decision.state === 'locked') return { kind: 'locked', node, access: decision };
  return { kind: 'unavailable', node, access: decision };
}

/**
 * An Adventure inside a destination: the same access as its destination, and its finish link is
 * the entry's `then`, else the destination's own step back.
 */
export function enterAdventure(
  graph: WorldGraph,
  id: string,
  adventure: { locationSlug: string; templateSlug: string },
  access: ServerAccess | null | undefined,
): { kind: 'enter'; to: GraphTarget; then: GraphReturn } | { kind: 'unavailable' } {
  const node = getNode(graph, id);
  if (!node || canAccessDestination(graph, id, access).state !== 'open') {
    return { kind: 'unavailable' };
  }
  const own = Object.values({ default: node.entries.default, ...node.entries.bands }).find(
    (entry) =>
      entry?.to.kind === 'adventure' &&
      entry.to.locationSlug === adventure.locationSlug &&
      entry.to.templateSlug === adventure.templateSlug,
  );
  return {
    kind: 'enter',
    to: { kind: 'adventure', ...adventure },
    then: own?.then ?? node.returnTo,
  };
}

/** D-NAV-16b: from a 3D scene, the 3D harbor (GE-077); from any other page, the harbor page. */
export function returnToHarbor(graph: WorldGraph, inScene: boolean): GraphTarget {
  return inScene ? graph.harbor.fromScene : graph.harbor.fromPage;
}

/** The step back within the current adventure, as the destination authors it (D1-R). */
export function returnToPreviousLocation(graph: WorldGraph, id: string): GraphReturn | null {
  return getNode(graph, id)?.returnTo ?? null;
}

/**
 * D-NAV-16: "Back to <Realm>" leads to the Realm's hub, and only from another destination in that
 * Realm; null in the hub itself or when the Realm has no hub.
 */
export function realmExit(graph: WorldGraph, id: string): DestinationNode | null {
  const node = getNode(graph, id);
  if (!node || node.realmHub) return null;
  for (const other of graph.nodes.values()) {
    if (other.realmHub && other.realmSlug === node.realmSlug) return other;
  }
  return null;
}

/** Every destination Django says this child may open now or see locked, in graph order. */
export function getAvailableDestinations(
  graph: WorldGraph,
  access: ServerAccess | null | undefined,
): { node: DestinationNode; access: DestinationAccess }[] {
  const result: { node: DestinationNode; access: DestinationAccess }[] = [];
  for (const node of graph.nodes.values()) {
    const decision = canAccessDestination(graph, node.id, access);
    if (decision.state === 'open' || decision.state === 'locked') {
      result.push({ node, access: decision });
    }
  }
  return result;
}
