import { describe, expect, it } from 'vitest';
import { isReachable } from '@lai/game-engine/navigation';
import { ALL_CHECKPOINTS, buildSourceCheckpoints } from '../discovery/checkpoints';
import { manifestForBand } from '../island-map/three/runtime/manifestForBand';
import { manifestWalkability } from '../island-map/three/runtime/manifestWalkability';
import { SOURCE_MANIFEST_REGISTRIES } from '../island-map/three/runtime/sourceManifestRegistries';
import { validateLocationManifest } from '../island-map/three/runtime/validateLocationManifest';
import {
  SOURCE_LOCATION_MANIFESTS,
  buildSourceLocationManifests,
} from '../island-map/three/runtime/manifests';
import { SOURCE_EXTENSION_IDS, SOURCE_WORLD_EXTENSIONS } from '../island-map/three/extensions';
import { MY_ISLAND_ENABLED, MY_ISLAND_REGION_ID } from './config';
import { MY_ISLAND_SLOTS_EXTENSION_ID } from './islandSlotsExtensionId';
import { MY_ISLAND_CHECKPOINTS } from './islandCheckpoints';
import {
  ISLAND_COTTAGE_DOOR,
  ISLAND_EXIT_ZONE,
  ISLAND_PLAZA,
  ISLAND_SLOT_SITES,
  ISLAND_SPAWN,
  MY_ISLAND_EXIT_ID,
  MY_ISLAND_HALF_EXTENT_X,
  MY_ISLAND_HALF_EXTENT_Z,
  islandSlotRect,
} from './islandLayout';
import { MY_ISLAND_MANIFEST } from './islandManifest';
import { ISLAND_SLOT_IDS } from './snapshotTypes';

const BANDS = ['SPROUT', 'PATHFINDER', 'EXPLORER'] as const;
const walk = (band: (typeof BANDS)[number]) =>
  manifestWalkability(manifestForBand(MY_ISLAND_MANIFEST, band));
const startPoint = { x: ISLAND_SPAWN.x, z: ISLAND_SPAWN.z };

describe('My Island manifest (MLI-06)', () => {
  it('is a valid location manifest against the source registries', () => {
    // The live checkpoint list has no island with the flag off, so validate against the flag-on one.
    const registries = {
      ...SOURCE_MANIFEST_REGISTRIES,
      checkpoints: buildSourceCheckpoints(true),
      extensionIds: [...SOURCE_MANIFEST_REGISTRIES.extensionIds, MY_ISLAND_SLOTS_EXTENSION_ID],
    };
    expect(validateLocationManifest(MY_ISLAND_MANIFEST, registries)).toEqual([]);
  });

  it('keeps the contract ids: region, spawn checkpoint, exit zone and the five slots', () => {
    expect(MY_ISLAND_MANIFEST.regionId).toBe('my-island');
    expect(MY_ISLAND_CHECKPOINTS.map((c) => c.id)).toEqual(['my-island:spawn-dock']);
    expect(MY_ISLAND_MANIFEST.checkpoints.ids).toEqual(['my-island:spawn-dock']);
    expect(ISLAND_EXIT_ZONE.id).toBe('exit-home');
    expect(MY_ISLAND_MANIFEST.zones.map((zone) => zone.rect.id)).toEqual(['exit-home']);
    expect(ISLAND_SLOT_SITES.map((site) => site.slotId)).toEqual([...ISLAND_SLOT_IDS]);
  });

  it('has one solid thing, the cottage; no site, path or dock is a collider', () => {
    expect(MY_ISLAND_MANIFEST.colliders.map((c) => c.rect.id)).toEqual(['collider:island-cottage']);
    expect(MY_ISLAND_MANIFEST.colliders.every((c) => c.jumpable !== true)).toBe(true);
  });

  it('has five sites inside the bounds that neither overlap each other nor the cottage', () => {
    const rects = ISLAND_SLOT_SITES.map((site) => islandSlotRect(site.slotId));
    expect(rects).toHaveLength(5);
    for (const r of rects) {
      expect(r.minX).toBeGreaterThan(-MY_ISLAND_HALF_EXTENT_X);
      expect(r.maxX).toBeLessThan(MY_ISLAND_HALF_EXTENT_X);
      expect(r.minZ).toBeGreaterThan(-MY_ISLAND_HALF_EXTENT_Z);
      expect(r.maxZ).toBeLessThan(MY_ISLAND_HALF_EXTENT_Z);
    }
    const overlaps = (a: (typeof rects)[number], b: (typeof rects)[number]) =>
      a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;
    const cottage = MY_ISLAND_MANIFEST.colliders[0]!.rect;
    for (let i = 0; i < rects.length; i += 1) {
      expect(overlaps(rects[i]!, cottage)).toBe(false);
      for (let j = i + 1; j < rects.length; j += 1) {
        expect(overlaps(rects[i]!, rects[j]!)).toBe(false);
      }
    }
  });

  it.each(BANDS)(
    '%s: every site, the door, the plaza and the exit are a walk from the spawn',
    (band) => {
      const input = walk(band);
      const goals = [
        ...ISLAND_SLOT_SITES.map((site) => islandSlotRect(site.slotId)),
        ISLAND_COTTAGE_DOOR,
        ISLAND_PLAZA,
        ISLAND_EXIT_ZONE,
      ];
      for (const goal of goals) {
        expect(isReachable(input, startPoint, { rect: goal }).reachable, goal.id).toBe(true);
      }
    },
  );

  it.each(BANDS)('%s: the dock end is not a trap, the way back to the plaza stays open', (band) => {
    const fromDockEnd = { x: ISLAND_EXIT_ZONE.minX + 0.2, z: 0 };
    expect(isReachable(walk(band), fromDockEnd, { rect: ISLAND_PLAZA }).reachable).toBe(true);
  });

  it('has exactly one exit, to Welcome Harbor through the shared resolver, with no requirement', () => {
    expect(MY_ISLAND_MANIFEST.interactions).toHaveLength(1);
    const exit = MY_ISLAND_MANIFEST.interactions![0]!;
    expect(exit.id).toBe(MY_ISLAND_EXIT_ID);
    expect(exit.action).toEqual({ kind: 'NAVIGATE', to: 'world' });
    expect(exit.requirements ?? []).toEqual([]);
    expect(MY_ISLAND_MANIFEST.copy.altNav?.to).toBe('world');
  });

  it('draws no model in the manifest: sites are flat plates, lighting is fixed daytime', () => {
    expect(MY_ISLAND_MANIFEST.scenery.some((s) => s.kind === 'MODEL' || s.kind === 'CLUSTER')).toBe(
      false,
    );
    // The one extension is the landmark-site drawer; it draws from the snapshot, not from config.
    expect(MY_ISLAND_MANIFEST.extensions).toEqual([
      { extensionId: MY_ISLAND_SLOTS_EXTENSION_ID, config: {} },
    ]);
    expect(MY_ISLAND_MANIFEST.props).toEqual([]);
    expect(MY_ISLAND_MANIFEST.npcs).toEqual([]);
    expect(MY_ISLAND_MANIFEST.environment?.variants).toBeUndefined();
  });
});

describe('My Island registration is flag-conditional (MLI-06, flag off is regression-free)', () => {
  it('flag off: the manifest list and the checkpoint list are exactly the shipped ones', () => {
    const off = buildSourceLocationManifests(false);
    expect(off.map((m) => m.regionId)).not.toContain(MY_ISLAND_REGION_ID);
    expect(off).toHaveLength(9);
    expect(buildSourceCheckpoints(false).some((c) => c.regionId === MY_ISLAND_REGION_ID)).toBe(
      false,
    );
  });

  it('flag on: only the island is added, after the nine, and every manifest id stays unique', () => {
    const on = buildSourceLocationManifests(true);
    const off = buildSourceLocationManifests(false);
    expect(on.slice(0, off.length)).toEqual(off);
    expect(on).toHaveLength(off.length + 1);
    expect(on.at(-1)).toBe(MY_ISLAND_MANIFEST);
    expect(new Set(on.map((m) => m.regionId)).size).toBe(on.length);
    expect(buildSourceCheckpoints(true).slice(0, buildSourceCheckpoints(false).length)).toEqual(
      buildSourceCheckpoints(false),
    );
    expect(buildSourceCheckpoints(true).at(-1)!.id).toBe('my-island:spawn-dock');
  });

  it('the live lists agree with the build flag: the island and its extension are there only when it is on', () => {
    const on = MY_ISLAND_ENABLED;
    expect(SOURCE_EXTENSION_IDS.includes(MY_ISLAND_SLOTS_EXTENSION_ID)).toBe(on);
    expect(SOURCE_WORLD_EXTENSIONS.get(MY_ISLAND_SLOTS_EXTENSION_ID) !== undefined).toBe(on);
    expect(SOURCE_LOCATION_MANIFESTS.map((m) => m.regionId).includes(MY_ISLAND_REGION_ID)).toBe(on);
    expect(ALL_CHECKPOINTS.some((c) => c.regionId === MY_ISLAND_REGION_ID)).toBe(on);
  });
});
