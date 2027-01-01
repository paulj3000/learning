import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildWalkGrid,
  resolvesNavigationTarget,
  validateExitAnchors,
  validatePortalTable,
  validateSpawnBindings,
  type NavigationRoutePattern,
  type SpawnBinding,
} from '@lai/game-engine/navigation';
import {
  ALL_CHECKPOINTS,
  findCheckpoint,
  resolveSpawnCheckpoint,
} from '../../../discovery/checkpoints';
import { ISLAND_LOCATIONS } from '../../../island/locations';
import {
  DESTINATIONS,
  destinationForPlace,
  resolveDestination,
} from '../../../portal/destinations/destinations';
import { portalPath } from '../../../portal/exit/adventureRoutes';
import { LOCATION_WORLD_ROUTE, locationWorldPath } from './locationWorldPath';
import { manifestWalkability } from './manifestWalkability';
import { MY_ISLAND_ENABLED } from '../../../my-island/config';
import { SOURCE_LOCATION_MANIFESTS } from './manifests';
import { threeNavigationHref } from './navigationTarget';
import { portalRegistry } from '../../../portal/destinations/portalRegistry';
import {
  altNavTarget,
  manifestExitAnchors,
  navigateTarget,
  portalHref,
  portalTable,
} from './portals';
import { NO_WORLD_STATE } from './sceneLayout';

/**
 * NAV-ENGINE-04 (04a): the portal gate. Every way out of every shipped 3D scene is a declared,
 * typed portal to a known target, each href is the one the scene opened before portals (no
 * child-visible change), and every first-visit spawn is an authored checkpoint of its own region
 * on walkable ground. A new `to` with no known target, or a spawn off the ground, fails here.
 * See `docs/engineering/navigation/portals.md`.
 */

const CHILD = 'child 7';
const REGISTRY = portalRegistry('PATHFINDER');
const PORTALS = portalTable(SOURCE_LOCATION_MANIFESTS, REGISTRY);

const ROUTE_ROOT = '/island/:childId';
const APP_ROUTES = readFileSync(resolve(process.cwd(), 'src/app/AppRoutes.tsx'), 'utf8');
const ROUTES: NavigationRoutePattern[] = [...APP_ROUTES.matchAll(/path="([^"]+)"/g)]
  .map((match) => match[1])
  .concat(LOCATION_WORLD_ROUTE)
  .filter((path) => path.startsWith(`${ROUTE_ROOT}/`))
  .map((path) => ({
    pattern: path.slice(ROUTE_ROOT.length + 1),
    params: { locationSlug: ISLAND_LOCATIONS.map((location) => location.slug) },
  }));

/** The href a NAVIGATE opened before NAV-ENGINE-04 (`WorldActionPanel` on main `59c022bd`). */
function hrefBeforePortals(to: string, regionId: string): string {
  const destination = to.startsWith('locations/')
    ? destinationForPlace(to.slice('locations/'.length))
    : null;
  if (destination) {
    const resolved = resolveDestination({
      childId: CHILD,
      destinationId: destination.id,
      ageBand: 'PATHFINDER',
      available: true,
      origin: locationWorldPath(CHILD, regionId),
    });
    if (resolved.status === 'open') return resolved.href;
  }
  return threeNavigationHref(CHILD, to);
}

describe('portal gate over every shipped 3D manifest (NAV-ENGINE-04)', () => {
  it('declares exactly these portals, each with the `to` strings it replaces', () => {
    expect(PORTALS.map((portal) => [portal.id, portal.legacyTo]).sort()).toEqual(
      [
        ['area:castle-writing-room', ['world/castle-writing-room']],
        ['area:storykeeper-castle', ['world/storykeeper-castle']],
        ['destination:dragons-sanctuary', ['locations/dragons-sanctuary']],
        ['destination:fossil-ridge-camp', ['locations/fossil-ridge-camp']],
        ['destination:pirate-builder-bay', ['locations/pirate-builder-bay']],
        ['destination:storykeeper-castle', ['locations/storykeeper-castle']],
        ['destination:wonderwild-forest', ['locations/wonderwild-forest']],
        ['harbor', ['world']],
        [
          'place-page:bolts-workshop',
          ['altNav:locations/bolts-workshop', 'locations/bolts-workshop'],
        ],
        ['place-page:castle-writing-room', ['altNav:locations/castle-writing-room']],
        ['place-page:fossil-ridge-camp', ['altNav:locations/fossil-ridge-camp']],
        ['place-page:pirate-builder-bay', ['altNav:locations/pirate-builder-bay']],
        ['place-page:storykeeper-castle', ['altNav:locations/storykeeper-castle']],
        ['place-page:wonderwild-forest', ['altNav:locations/wonderwild-forest']],
        ['route:locations.castle-writing-room.write', ['locations/castle-writing-room/write']],
        // My Island's one exit (MLI-06) is a portal only in a build with the island on.
        ...(MY_ISLAND_ENABLED ? [['route:world', ['altNav:world']]] : []),
      ].sort(),
    );
  });

  it('has a clean portal table: canonical ids, known targets, safe routes', () => {
    const findings = validatePortalTable(PORTALS, {
      destinationIds: new Set(Object.keys(DESTINATIONS)),
      regionIds: new Set(SOURCE_LOCATION_MANIFESTS.map((manifest) => manifest.regionId)),
      placeSlugs: new Set(ISLAND_LOCATIONS.map((location) => location.slug)),
      routeResolves: (path) => resolvesNavigationTarget(path, { routes: ROUTES }),
    });
    expect(findings).toEqual([]);
  });

  it('has no orphaned exit: every NAVIGATE and altNav in every scene is a declared portal', () => {
    const findings = SOURCE_LOCATION_MANIFESTS.flatMap((manifest) =>
      validateExitAnchors(manifest.regionId, manifestExitAnchors(manifest, REGISTRY), PORTALS),
    );
    expect(findings).toEqual([]);
  });

  /** `?from=` (or `&from=`) on an href that opens a 3D scene other than `fromRegionId`. */
  function withFromWhenSceneToScene(href: string, fromRegionId: string): string {
    const scene = /^\/island\/[^/?#]+\/explore\/([a-z0-9-]+)(?:[?#]|$)/.exec(href)?.[1];
    if (!scene || scene === fromRegionId) return href;
    return `${href}${href.includes('?') ? '&' : '?'}from=${fromRegionId}`;
  }

  it('opens the same href through every portal as before portals, plus `from` on a scene-to-scene portal (04b)', () => {
    for (const manifest of SOURCE_LOCATION_MANIFESTS) {
      for (const interaction of manifest.interactions) {
        if (interaction.action.kind !== 'NAVIGATE') continue;
        const { to } = interaction.action;
        const target = navigateTarget(to, REGISTRY);
        expect(target, `${manifest.regionId}:${interaction.id}`).not.toBeNull();
        expect(
          portalHref(CHILD, target!, REGISTRY, manifest.regionId),
          `${manifest.regionId}:${interaction.id}`,
        ).toBe(
          // NAV-ENGINE-04b: the only change is where the child arrives, never where they go. Any
          // portal that opens another 3D scene (an Area, or a destination such as the mended
          // bridge to the bay, BR20) says where the child came from.
          target!.kind === 'area' || target!.kind === 'destination'
            ? withFromWhenSceneToScene(hrefBeforePortals(to, manifest.regionId), manifest.regionId)
            : hrefBeforePortals(to, manifest.regionId),
        );
      }
      const alt = manifest.copy.altNav.to;
      const altTarget = altNavTarget(alt);
      if (alt === '') {
        expect(altTarget).toBeNull();
      } else {
        expect(portalHref(CHILD, altTarget!), `${manifest.regionId}:copy.altNav`).toBe(
          `${portalPath(CHILD, { kind: 'island-explorer' })}/${alt}`,
        );
      }
    }
  });

  it('keeps the harbor path on the one harbor resolver and a Django scene altNav on its Area', () => {
    expect(navigateTarget('world')).toEqual({ kind: 'standard-exit', exit: 'harbor' });
    expect(portalHref(CHILD, navigateTarget('world')!)).toBe(
      portalPath(CHILD, { kind: 'area', regionId: 'welcome-harbor' }),
    );
    expect(altNavTarget('explore/treasure-rush-cove')).toEqual({
      kind: 'area',
      regionId: 'treasure-rush-cove',
    });
    expect(altNavTarget('world')).toEqual({ kind: 'route', path: 'world' });
    expect(navigateTarget('')).toBeNull();
  });

  it('reports a NAVIGATE to nowhere as an unknown portal target', () => {
    const stray = portalTable([
      {
        ...SOURCE_LOCATION_MANIFESTS[0],
        interactions: [
          {
            ...SOURCE_LOCATION_MANIFESTS[0].interactions[0],
            action: { kind: 'NAVIGATE', to: 'locations/no-such-place/inside' },
          },
        ],
      },
    ]);
    const findings = validatePortalTable(stray, {
      routeResolves: (path) => resolvesNavigationTarget(path, { routes: ROUTES }),
    });
    expect(findings.map((finding) => `${finding.kind}|${finding.subjectId}`)).toContain(
      'UNKNOWN_PORTAL_TARGET|route:locations.no-such-place.inside',
    );
  });
});

describe('spawn bindings (NAV-ENGINE-04)', () => {
  const regionIds = new Set(SOURCE_LOCATION_MANIFESTS.map((manifest) => manifest.regionId));

  /** Each shipped scene's first-visit spawn: the registry's `spawnId`, else the first checkpoint. */
  const bindings: SpawnBinding[] = SOURCE_LOCATION_MANIFESTS.map((manifest) => {
    const registered = Object.values(DESTINATIONS).find(
      (destination) => destination.scene?.regionId === manifest.regionId,
    )?.scene?.spawnId;
    return {
      regionId: manifest.regionId,
      checkpointId: registered ?? resolveSpawnCheckpoint(manifest.regionId, undefined).id,
    };
  });

  it('name an authored checkpoint of their own region', () => {
    expect(validateSpawnBindings(bindings, (id) => findCheckpoint(id)?.regionId ?? null)).toEqual(
      [],
    );
    expect(bindings.map((binding) => binding.regionId).sort()).toEqual([...regionIds].sort());
  });

  it('stand on walkable ground in the start state', () => {
    for (const binding of bindings) {
      const manifest = SOURCE_LOCATION_MANIFESTS.find((m) => m.regionId === binding.regionId)!;
      const checkpoint = ALL_CHECKPOINTS.find((c) => c.id === binding.checkpointId)!;
      const grid = buildWalkGrid(manifestWalkability(manifest, NO_WORLD_STATE));
      expect(grid.isFreeAt(checkpoint.x, checkpoint.z), binding.checkpointId).toBe(true);
    }
  });

  it('agree with the registry: a registered spawn is the one the scene falls back to', () => {
    for (const binding of bindings) {
      expect(resolveSpawnCheckpoint(binding.regionId, undefined).id, binding.regionId).toBe(
        binding.checkpointId,
      );
    }
  });
});
