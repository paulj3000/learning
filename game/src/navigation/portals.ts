/**
 * Typed portals, exit anchors and spawn bindings (NAV-ENGINE-04, slice 04a).
 *
 * A **portal** is one named way out of a scene: the standard harbor exit, a registered world
 * graph destination, a 3D Area, a Place page, or an authored route the standard set does not
 * cover (the door rule, `docs/engineering/game-engine/standard-exits.md` rule 5). An **exit
 * anchor** binds a thing in a scene (an interaction, a door, a "prefer not to walk" link) to a
 * portal. A **spawn binding** names the authored checkpoint a child stands on when they enter a
 * scene for the first time; a saved checkpoint still wins on return.
 *
 * NAVIGATE `to` strings are host paths. A host resolves each one to a portal once
 * (`legacyTo`), so the scene tables, the Phaser worlds and the content export keep their data,
 * and every child-facing way out goes through one typed table the validator can check.
 *
 * Pure and host-agnostic: no React, no router, no Django. The host builds hrefs; the server
 * still decides access (`canAccessDestination`, `travelTo`). Documented in
 * `docs/engineering/navigation/portals.md`.
 */

/** The standard exits a portal may stand for. "Back to <Realm>" and the step back are page exits only. */
export type StandardExitPortal = 'harbor' | 'leave-island';

export type PortalTarget =
  /** A standard exit, resolved by the host's one exit resolver (never per scene). */
  | { kind: 'standard-exit'; exit: StandardExitPortal }
  /** A world graph destination (`DestinationNode.id`): the band's entry, the server's access. */
  | { kind: 'destination'; destinationId: string }
  /** A 3D Area by region id, for a region with no registered destination of its own. */
  | { kind: 'area'; regionId: string }
  /** A Place's own page, such as the R6 "prefer not to walk in 3D" fallback. */
  | { kind: 'place-page'; placeSlug: string }
  /** An authored in-app route, relative to the host's route root, with no `..`, scheme or `//`. */
  | { kind: 'route'; path: string };

export type PortalTargetKind = PortalTarget['kind'];

/** A portal's id, always `portalIdFor(target)`: `harbor`, `destination:<id>`, `area:<id>`... */
export type PortalId = string;

export interface PortalDefinition {
  id: PortalId;
  target: PortalTarget;
  /**
   * The host's legacy keys this portal replaces (NAVIGATE `to` strings), when it replaces any. A
   * host whose one string means two things on two channels prefixes one channel (`altNav:`).
   * No key may resolve to two portals.
   */
  legacyTo?: readonly string[];
}

/** A thing in a scene that leads out through a portal. */
export interface ExitAnchor {
  /** The interaction id, or `copy.altNav` for the scene's own extra exit. */
  anchorId: string;
  portalId: PortalId;
}

/** Where a child first stands on entering a region: one of the region's authored checkpoints. */
export interface SpawnBinding {
  regionId: string;
  checkpointId: string;
}

/** The canonical id of a portal to `target`. Unique per target, a semantic id (no `/`). */
export function portalIdFor(target: PortalTarget): PortalId {
  switch (target.kind) {
    case 'standard-exit':
      return target.exit;
    case 'destination':
      return `destination:${target.destinationId}`;
    case 'area':
      return `area:${target.regionId}`;
    case 'place-page':
      return `place-page:${target.placeSlug}`;
    case 'route':
      return `route:${target.path.split('/').join('.')}`;
  }
}

export function definePortal(target: PortalTarget, legacyTo?: readonly string[]): PortalDefinition {
  return legacyTo
    ? { id: portalIdFor(target), target, legacyTo }
    : { id: portalIdFor(target), target };
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ROUTE_SEGMENT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Whether an authored route is a plain relative path: lowercase slug segments, nothing else. */
export function isSafePortalRoute(path: string): boolean {
  if (path.length === 0) return false;
  return path.split('/').every((segment) => ROUTE_SEGMENT.test(segment));
}

export type PortalFindingKind =
  | 'PORTAL_ID_MISMATCH'
  | 'DUPLICATE_PORTAL'
  | 'DUPLICATE_LEGACY_TO'
  | 'UNKNOWN_PORTAL_TARGET'
  | 'UNSAFE_PORTAL_ROUTE'
  | 'ORPHANED_EXIT'
  | 'SPAWN_BINDING_UNKNOWN_CHECKPOINT'
  | 'SPAWN_BINDING_WRONG_REGION';

export interface PortalFinding {
  kind: PortalFindingKind;
  /** The portal, the `<sceneId>:<anchorId>` exit, or the region of a spawn binding. */
  subjectId: string;
  detail: string;
}

/** What the host knows. A catalogue left out is not checked (the host owns that question). */
export interface PortalCatalogues {
  destinationIds?: ReadonlySet<string>;
  regionIds?: ReadonlySet<string>;
  placeSlugs?: ReadonlySet<string>;
  /** Whether a route resolves to a known page (for example `resolvesNavigationTarget`). */
  routeResolves?: (path: string) => boolean;
}

function knownTarget(target: PortalTarget, catalogues: PortalCatalogues): boolean {
  switch (target.kind) {
    case 'standard-exit':
      return target.exit === 'harbor' || target.exit === 'leave-island';
    case 'destination':
      return catalogues.destinationIds?.has(target.destinationId) ?? true;
    case 'area':
      return SLUG.test(target.regionId) && (catalogues.regionIds?.has(target.regionId) ?? true);
    case 'place-page':
      return SLUG.test(target.placeSlug) && (catalogues.placeSlugs?.has(target.placeSlug) ?? true);
    case 'route':
      return catalogues.routeResolves?.(target.path) ?? true;
  }
}

/** Checks a portal table: canonical ids, no duplicates, known targets, safe routes. */
export function validatePortalTable(
  portals: readonly PortalDefinition[],
  catalogues: PortalCatalogues = {},
): PortalFinding[] {
  const findings: PortalFinding[] = [];
  const ids = new Set<string>();
  const legacy = new Map<string, string>();
  for (const portal of portals) {
    const expected = portalIdFor(portal.target);
    if (portal.id !== expected) {
      findings.push({
        kind: 'PORTAL_ID_MISMATCH',
        subjectId: portal.id,
        detail: `the id of a portal to this target is "${expected}"`,
      });
    }
    if (ids.has(portal.id)) {
      findings.push({ kind: 'DUPLICATE_PORTAL', subjectId: portal.id, detail: 'declared twice' });
    }
    ids.add(portal.id);
    for (const to of portal.legacyTo ?? []) {
      const owner = legacy.get(to);
      if (owner !== undefined && owner !== portal.id) {
        findings.push({
          kind: 'DUPLICATE_LEGACY_TO',
          subjectId: portal.id,
          detail: `"${to}" already resolves to "${owner}"`,
        });
      } else {
        legacy.set(to, portal.id);
      }
    }
    if (portal.target.kind === 'route' && !isSafePortalRoute(portal.target.path)) {
      findings.push({
        kind: 'UNSAFE_PORTAL_ROUTE',
        subjectId: portal.id,
        detail: `"${portal.target.path}" is not a plain relative path`,
      });
    } else if (!knownTarget(portal.target, catalogues)) {
      findings.push({
        kind: 'UNKNOWN_PORTAL_TARGET',
        subjectId: portal.id,
        detail: 'its target is no known destination, region, Place or route',
      });
    }
  }
  return findings;
}

/** Checks a scene's exit anchors against the portal table: each must name a declared portal. */
export function validateExitAnchors(
  sceneId: string,
  exits: readonly ExitAnchor[],
  portals: readonly PortalDefinition[],
): PortalFinding[] {
  const ids = new Set(portals.map((portal) => portal.id));
  return exits
    .filter((exit) => !ids.has(exit.portalId))
    .map((exit) => ({
      kind: 'ORPHANED_EXIT' as const,
      subjectId: `${sceneId}:${exit.anchorId}`,
      detail: `"${exit.portalId}" is no declared portal`,
    }));
}

/**
 * Checks spawn bindings name an authored checkpoint of their own region. Whether that checkpoint
 * is on walkable ground is the graph validator's `SPAWN_OFF_WALKABLE` check, given the scene.
 */
export function validateSpawnBindings(
  bindings: readonly SpawnBinding[],
  checkpointRegion: (checkpointId: string) => string | null,
): PortalFinding[] {
  const findings: PortalFinding[] = [];
  for (const binding of bindings) {
    const region = checkpointRegion(binding.checkpointId);
    if (region === null) {
      findings.push({
        kind: 'SPAWN_BINDING_UNKNOWN_CHECKPOINT',
        subjectId: binding.regionId,
        detail: `"${binding.checkpointId}" is no authored checkpoint`,
      });
    } else if (region !== binding.regionId) {
      findings.push({
        kind: 'SPAWN_BINDING_WRONG_REGION',
        subjectId: binding.regionId,
        detail: `"${binding.checkpointId}" belongs to "${region}"`,
      });
    }
  }
  return findings;
}
