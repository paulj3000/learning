import {
  definePortal,
  portalIdFor,
  type ExitAnchor,
  type PortalDefinition,
  type PortalTarget,
} from '@lai/game-engine/navigation';
import { harborHref } from '../../../portal/destinations/harborTarget';
import { portalPath, realmExplorerPath } from '../../../portal/exit/adventureRoutes';
import type { ThreeLocationManifest } from './locationManifest';
import { withArrivalFrom } from './arrivalLink';
import { locationWorldPath } from './locationWorldPath';
import { threeRegionForNavigation } from './navigationTarget';
import { HUB_REGION_ID, SOURCE_LOCATION_MANIFESTS } from './manifests';

/**
 * NAV-ENGINE-04 (04a): the 3D runtime's portals. Every NAVIGATE `to` and `copy.altNav.to` a 3D
 * scene offers resolves here to one typed portal (`@lai/game-engine/navigation` `portals.ts`),
 * and every href a child follows out of a scene is built from that portal.
 *
 * The `to` strings stay in the shared interaction tables (Phaser worlds, `phaserParity.test.ts`,
 * the content export and Django's imported content all read them), so this is the one place
 * that reads them as portals. A `to` with no portal is an orphaned exit, and
 * `portalGate.test.ts` fails on it.
 *
 * - `world` (the Phaser harbor) is the standard harbor exit, through `harborHref` (D-NAV-16b);
 * - `world/<slug>` with a 3D manifest is that Area (GE-077); without one it stays a route;
 * - `locations/<slug>` on an interaction is the registered destination for the Place, opened at
 *   the band's entry (LAI-NAV-04); without one it is the Place page;
 * - `locations/<slug>` as `altNav` is always the Place page (the R6 "prefer not to walk" link);
 * - `explore/<region>` (Django scenes, #194) is that Area;
 * - anything else is an authored route (door rule 5).
 */

/**
 * What the destination registry answers, injected so this engine file never imports the registry
 * (engine boundary). `portal/destinations/portalRegistry.ts` binds it.
 */
export interface PortalRegistry {
  /** The registered destination id a Place slug stands for, if any. */
  destinationForPlace: (placeSlug: string) => string | null;
  /** The band's entry href for a destination, or null when it does not open. */
  destinationHref?: (
    childId: string,
    destinationId: string,
    fromRegionId?: string,
  ) => string | null;
}

const NO_REGISTRY: PortalRegistry = { destinationForPlace: () => null };

const PHASER_HUB = 'world';
const PLACE_PREFIX = 'locations/';
const AREA_PREFIX = 'explore/';
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** The legacy key prefix of a `copy.altNav.to` string in `PortalDefinition.legacyTo`. */
export const ALT_NAV_KEY = 'altNav:';

/** Where an interaction's NAVIGATE `to` leads, as a typed target. Null for an empty `to`. */
export function navigateTarget(
  to: string,
  registry: PortalRegistry = NO_REGISTRY,
  regionIds?: ReadonlySet<string>,
): PortalTarget | null {
  if (to === '') return null;
  const region = threeRegionForNavigation(to, regionIds);
  // D-NAV-16b: an in-world path to the harbor is the standard harbor exit, never its own target.
  if (to === PHASER_HUB && region === HUB_REGION_ID) {
    return { kind: 'standard-exit', exit: 'harbor' };
  }
  if (region) return { kind: 'area', regionId: region };
  if (to.startsWith(AREA_PREFIX) && SLUG.test(to.slice(AREA_PREFIX.length))) {
    return { kind: 'area', regionId: to.slice(AREA_PREFIX.length) };
  }
  if (to.startsWith(PLACE_PREFIX) && SLUG.test(to.slice(PLACE_PREFIX.length))) {
    const slug = to.slice(PLACE_PREFIX.length);
    const destinationId = registry.destinationForPlace(slug);
    return destinationId
      ? { kind: 'destination', destinationId }
      : { kind: 'place-page', placeSlug: slug };
  }
  return { kind: 'route', path: to };
}

/**
 * Where a scene's `copy.altNav.to` leads. It is a plain page link (R6), never the band's 3D entry
 * or a GE-077 redirect: a Place page, a Django scene's Area (#194), else the route as written.
 */
export function altNavTarget(to: string): PortalTarget | null {
  if (to === '') return null;
  if (to.startsWith(PLACE_PREFIX) && SLUG.test(to.slice(PLACE_PREFIX.length))) {
    return { kind: 'place-page', placeSlug: to.slice(PLACE_PREFIX.length) };
  }
  if (to.startsWith(AREA_PREFIX) && SLUG.test(to.slice(AREA_PREFIX.length))) {
    return { kind: 'area', regionId: to.slice(AREA_PREFIX.length) };
  }
  return { kind: 'route', path: to };
}

/** The exit anchors of a manifest: each NAVIGATE interaction, and `copy.altNav` when set. */
export function manifestExitAnchors(
  manifest: ThreeLocationManifest,
  registry: PortalRegistry = NO_REGISTRY,
): ExitAnchor[] {
  const exits: ExitAnchor[] = [];
  for (const interaction of manifest.interactions) {
    if (interaction.action.kind !== 'NAVIGATE') continue;
    const target = navigateTarget(interaction.action.to, registry);
    exits.push({
      anchorId: interaction.id,
      portalId: target ? portalIdFor(target) : `unbound:${interaction.id}`,
    });
  }
  const alt = altNavTarget(manifest.copy.altNav.to);
  if (alt) exits.push({ anchorId: 'copy.altNav', portalId: portalIdFor(alt) });
  return exits;
}

/**
 * The portal table for a set of manifests, each portal listing the `to` strings it replaces (an
 * altNav string as `altNav:<to>`).
 */
export function portalTable(
  manifests: readonly ThreeLocationManifest[],
  registry: PortalRegistry = NO_REGISTRY,
): PortalDefinition[] {
  const byId = new Map<string, { target: PortalTarget; legacy: Set<string> }>();
  const add = (target: PortalTarget | null, to: string) => {
    if (!target) return;
    const id = portalIdFor(target);
    const row = byId.get(id) ?? { target, legacy: new Set<string>() };
    row.legacy.add(to);
    byId.set(id, row);
  };
  for (const manifest of manifests) {
    for (const interaction of manifest.interactions) {
      if (interaction.action.kind === 'NAVIGATE') {
        add(navigateTarget(interaction.action.to, registry), interaction.action.to);
      }
    }
    // The same `locations/<slug>` is the band's entry as a NAVIGATE but the plain Place page as
    // `altNav` (R6), so an altNav string is keyed by its channel.
    add(altNavTarget(manifest.copy.altNav.to), `${ALT_NAV_KEY}${manifest.copy.altNav.to}`);
  }
  return [...byId.values()].map(({ target, legacy }) => definePortal(target, [...legacy].sort()));
}

/** A source 3D scene's address: `/island/<child>/explore/<region>`, then a query, hash or end. */
const SCENE_HREF = /^\/island\/[^/?#]+\/explore\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:[?#]|$)/;

/**
 * NAV-ENGINE-PRELOAD-01: the Asset Engine scene id (the manifest's `locationSlug`, else its
 * region id) of the source 3D scene an href opens, for warming it before the child leaves. Read
 * from the href a portal resolved to, so a destination that opens in 3D for this band counts
 * and one that opens a page does not. Null for a page, a route or a Django scene.
 */
export function sceneIdForHref(href: string): string | null {
  const regionId = SCENE_HREF.exec(href)?.[1];
  if (!regionId) return null;
  const manifest = SOURCE_LOCATION_MANIFESTS.find((candidate) => candidate.regionId === regionId);
  return manifest ? (manifest.locationSlug ?? manifest.regionId) : null;
}

/** The href a portal opens from inside a 3D scene. The server still decides access on arrival. */
export function portalHref(
  childId: string,
  target: PortalTarget,
  registry: PortalRegistry = NO_REGISTRY,
  fromRegionId?: string,
): string {
  switch (target.kind) {
    case 'standard-exit':
      return target.exit === 'harbor' ? harborHref(childId, true) : realmExplorerPath(childId);
    case 'destination': {
      const href = registry.destinationHref?.(childId, target.destinationId, fromRegionId);
      if (!href) return portalPath(childId, { kind: 'place', locationSlug: target.destinationId });
      // BR20 / NAV-ENGINE-04b: a destination that opens another 3D scene (the mended bridge to
      // Pirate Builder Bay) is scene to scene too, so the child arrives beside the way back.
      const sceneRegionId = SCENE_HREF.exec(href)?.[1];
      return sceneRegionId && sceneRegionId !== fromRegionId
        ? withArrivalFrom(href, fromRegionId)
        : href;
    }
    case 'area':
      // NAV-ENGINE-04b: a scene-to-scene portal says where the child came from, so the arriving
      // scene puts them beside the door back (`arrival.ts`).
      return withArrivalFrom(
        locationWorldPath(childId, target.regionId),
        fromRegionId === target.regionId ? undefined : fromRegionId,
      );
    case 'place-page':
      return portalPath(childId, { kind: 'place', locationSlug: target.placeSlug });
    case 'route':
      // `path` is static manifest data; the child id is encoded like every other exit (LAI 08).
      return `${portalPath(childId, { kind: 'island-explorer' })}/${target.path}`;
  }
}
