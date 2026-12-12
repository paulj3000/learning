import { describe, expect, it } from 'vitest';
import { EXIT_POLICY, harborHref, standardExits } from '../../../portal/destinations/standardExits';
import { HUB_REGION_ID, SOURCE_LOCATION_MANIFESTS } from './manifests';
import { threeNavigationHref } from './navigationTarget';
import { sceneExit } from './ThreeLocationWorldView';
import { locationWorldPath } from './locationWorldPath';
import { isReachable } from '@lai/game-engine/navigation';
import { manifestSpawnPoint, manifestWalkability } from './manifestWalkability';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';

const C = 'child-1';

/**
 * D-NAV-16b (owner, 2026-12-08): inside a 3D scene, "Back to Welcome Harbor" is the 3D harbor,
 * the same place GE-077's in-scene harbor paths lead, so the two are one destination, and the
 * scene adds no exit of its own that repeats a standard one.
 */
describe('standard exits in every bundled 3D scene', () => {
  it("the scene harbor target is GE-077's 3D hub", () => {
    expect(EXIT_POLICY.harbor.fromScene).toEqual({ kind: 'area', regionId: HUB_REGION_ID });
  });

  it('an in-world harbor portal and the button resolve through the same resolver', () => {
    expect(threeNavigationHref(C, 'world')).toBe(harborHref(C, true));
  });

  for (const manifest of SOURCE_LOCATION_MANIFESTS) {
    const scenePath = locationWorldPath(C, manifest.regionId);
    const exits = standardExits({ childId: C, pathname: scenePath });
    const harbor = exits.find((exit) => exit.kind === 'harbor');

    it(`${manifest.regionId}: an in-scene path to the harbor leads where the harbor exit does`, () => {
      for (const interaction of manifest.interactions) {
        if (interaction.action.kind !== 'NAVIGATE') continue;
        const href = threeNavigationHref(C, interaction.action.to);
        if (href === locationWorldPath(C, HUB_REGION_ID) && manifest.regionId !== HUB_REGION_ID) {
          expect(harbor?.href).toBe(href);
        }
      }
    });

    it(`${manifest.regionId}: no duplicate exits, and the scene's own link repeats none`, () => {
      const hrefs = exits.map((exit) => exit.href);
      expect(new Set(hrefs).size).toBe(hrefs.length);
      expect(hrefs).not.toContain(scenePath);
      const own = sceneExit(C, manifest);
      if (own) expect(hrefs).not.toContain(own.href);
    });
  }
});

describe('landing in the 3D harbor (D-NAV-16b safe spawn)', () => {
  /*
    The harbor exit opens the 3D harbor at the child's saved harbor checkpoint, else its first
    one (`resolveSpawnCheckpoint`). Every one of them is on open ground (not the sea, a wall or
    the bridge gap), whether the bridge is broken or mended: the child can walk from it to the
    dock spawn.
  */
  const dock = manifestSpawnPoint(WELCOME_HARBOR_MANIFEST);
  for (const worldChangeKeys of [[], ['BRIDGE_REPAIRED']]) {
    it(`every harbor checkpoint is a safe landing (${worldChangeKeys.join(',') || 'bridge broken'})`, () => {
      const input = manifestWalkability(WELCOME_HARBOR_MANIFEST, { worldChangeKeys });
      for (const id of WELCOME_HARBOR_MANIFEST.checkpoints.ids) {
        const at = manifestSpawnPoint(WELCOME_HARBOR_MANIFEST, id);
        expect(isReachable(input, at, dock).reachable, id).toBe(true);
      }
    });
  }
});
