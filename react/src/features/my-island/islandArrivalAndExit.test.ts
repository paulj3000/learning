import { describe, expect, it } from 'vitest';
import { isReachable } from '@lai/game-engine/navigation';
import { EXIT_POLICY, harborHref, standardExits } from '../portal/destinations/standardExits';
import { HUB_REGION_ID } from '../island-map/three/runtime/manifests';
import { locationWorldPath } from '../island-map/three/runtime/locationWorldPath';
import { manifestForBand } from '../island-map/three/runtime/manifestForBand';
import { manifestWalkability } from '../island-map/three/runtime/manifestWalkability';
import { threeNavigationHref } from '../island-map/three/runtime/navigationTarget';
import { sceneExit } from '../island-map/three/runtime/ThreeLocationWorldView';
import { MY_ISLAND_REGION_ID } from './config';
import { ISLAND_EXIT_ZONE, ISLAND_SPAWN } from './islandLayout';
import { MY_ISLAND_MANIFEST } from './islandManifest';

const C = 'child-1';

/**
 * MLI-06: arrival and exit through the real route helpers (unit level, no browser). The island is
 * reached by the generic location route, the child lands at the dock, and the only way out is the
 * standard "Back to Welcome Harbor" (D-NAV-16), which is the 3D harbor (D-NAV-16b).
 */
describe('My Island arrival and standard exit (MLI-06)', () => {
  const scenePath = locationWorldPath(C, MY_ISLAND_REGION_ID);

  it('is reached through the generic location route', () => {
    expect(scenePath).toBe(`/island/${C}/explore/my-island`);
  });

  it('the standard harbor exit is the 3D harbor, and the in-scene exit zone leads to the same place', () => {
    expect(EXIT_POLICY.harbor.fromScene).toEqual({ kind: 'area', regionId: HUB_REGION_ID });
    const harbor = standardExits({ childId: C, pathname: scenePath }).find(
      (exit) => exit.kind === 'harbor',
    );
    expect(harbor?.href).toBe(harborHref(C, true));
    const zone = MY_ISLAND_MANIFEST.interactions.find((i) => i.id === 'exit-home');
    expect(zone?.action.kind).toBe('NAVIGATE');
    if (zone?.action.kind === 'NAVIGATE') {
      expect(threeNavigationHref(C, zone.action.to)).toBe(harbor?.href);
    }
  });

  it('the scene adds no second exit that repeats a standard one', () => {
    const hrefs = standardExits({ childId: C, pathname: scenePath }).map((exit) => exit.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(hrefs).not.toContain(scenePath);
    expect(sceneExit(C, MY_ISLAND_MANIFEST)).toBeNull();
  });

  it('every age band lands on open ground at the dock and can walk to the exit zone', () => {
    for (const band of ['SPROUT', 'PATHFINDER', 'EXPLORER'] as const) {
      const input = manifestWalkability(manifestForBand(MY_ISLAND_MANIFEST, band));
      const spawn = { x: ISLAND_SPAWN.x, z: ISLAND_SPAWN.z };
      expect(spawn).toEqual({ x: 9, z: 0 });
      expect(isReachable(input, spawn, { rect: ISLAND_EXIT_ZONE }).reachable).toBe(true);
    }
  });

  it('an unknown saved checkpoint cannot strand the child: the spawn is the only checkpoint', () => {
    expect(MY_ISLAND_MANIFEST.checkpoints.ids).toEqual(['my-island:spawn-dock']);
  });
});
