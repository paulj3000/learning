import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_CHECKPOINTS, resolveSpawnCheckpoint } from '../../../../discovery/checkpoints';
import { getIslandLocation } from '../../../../island/locations';
import { BOLTS_WORKSHOP_INTERACTIONS } from '../../../worldObjects';
import {
  BOLT,
  GROUND_HALF_EXTENT_X,
  GROUND_HALF_EXTENT_Z,
  HARBOR_EXIT_ZONE,
  SPARE_PARTS,
  WORKSHOP_DOOR,
  solidFootprints,
  type Rect,
} from '../../boltsWorkshopRegion';
import { RAYCAST_RANGE_METERS } from '../../sceneKit';
import { SOURCE_MANIFEST_REGISTRIES } from '../sourceManifestRegistries';
import { validateLocationManifest } from '../validateLocationManifest';
import type { ThreeLocationManifest } from '../locationManifest';
import { SOURCE_LOCATION_MANIFESTS } from './index';
import { BOLTS_WORKSHOP_MANIFEST as MANIFEST } from './boltsWorkshop';

/** The controller footprint (jumping standard: 0.35 m radius plus 0.02 m skin). */
const BODY_RADIUS = 0.37;
const GRID_STEP = 0.25;
/** Generous stand-ins for the colliders the runtime derives from the two kit pieces. */
const CRATE_HALF = 0.5;
const TOOLBOX_HALF = 0.4;

/**
 * The Phaser workshop's decor (`boltsWorkshopDecor.ts`), copied here because Three.js code may
 * not import Phaser-only modules (ADR-020 ratchet, `src/test/phaserRetirement.test.ts`).
 */
const PHASER_DECOR = [
  { id: 'bolt', interactionId: 'meet-bolt' },
  { id: 'bolts-workshop-toolbox', interactionId: 'bolts-workshop-toolbox' },
] as const;

const inside = (rect: Omit<Rect, 'id'>, x: number, z: number, pad = 0) =>
  x >= rect.minX - pad && x <= rect.maxX + pad && z >= rect.minZ - pad && z <= rect.maxZ + pad;

const around = (x: number, z: number, half: number): Omit<Rect, 'id'> => ({
  minX: x - half,
  maxX: x + half,
  minZ: z - half,
  maxZ: z + half,
});

const SOLIDS: Omit<Rect, 'id'>[] = [
  ...solidFootprints(),
  around(BOLT.x, BOLT.z, CRATE_HALF),
  around(SPARE_PARTS.x, SPARE_PARTS.z, TOOLBOX_HALF),
];

function isWalkable(x: number, z: number): boolean {
  if (Math.abs(x) > GROUND_HALF_EXTENT_X - BODY_RADIUS) return false;
  if (Math.abs(z) > GROUND_HALF_EXTENT_Z - BODY_RADIUS) return false;
  return !SOLIDS.some((rect) => inside(rect, x, z, BODY_RADIUS));
}

/** Flood fill on walking links only: there is no jump in the workshop. */
function reachableFrom(start: { x: number; z: number }): Set<string> {
  const key = (i: number, j: number) => `${i}:${j}`;
  const seen = new Set<string>();
  const queue: [number, number][] = [
    [Math.round(start.x / GRID_STEP), Math.round(start.z / GRID_STEP)],
  ];
  while (queue.length > 0) {
    const [i, j] = queue.pop()!;
    if (seen.has(key(i, j)) || !isWalkable(i * GRID_STEP, j * GRID_STEP)) continue;
    seen.add(key(i, j));
    queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  return seen;
}

const REACHED = reachableFrom(WORKSHOP_DOOR);
const reachedCells = [...REACHED].map((cell) => {
  const [i, j] = cell.split(':').map(Number);
  return { x: i! * GRID_STEP, z: j! * GRID_STEP };
});

function canReachWithin(target: { x: number; z: number }, range: number): boolean {
  return reachedCells.some((cell) => Math.hypot(cell.x - target.x, cell.z - target.z) <= range);
}

describe("Bolt's Workshop manifest (LAI-NAV-04B)", () => {
  it('is valid against the real content registries', () => {
    expect(validateLocationManifest(MANIFEST, SOURCE_MANIFEST_REGISTRIES)).toEqual([]);
  });

  it('survives a JSON round trip unchanged', () => {
    const reloaded = JSON.parse(JSON.stringify(MANIFEST)) as ThreeLocationManifest;
    expect(reloaded).toEqual(MANIFEST);
    expect(validateLocationManifest(reloaded, SOURCE_MANIFEST_REGISTRIES)).toEqual([]);
  });

  it('is registered once, under the same id and slug as the Phaser location', () => {
    expect(SOURCE_LOCATION_MANIFESTS.filter((m) => m.regionId === 'bolts-workshop')).toHaveLength(
      1,
    );
    expect(getIslandLocation('bolts-workshop')?.slug).toBe(MANIFEST.locationSlug);
  });

  it('is a server Area: Django decides entry, with no client unlock rule (D1 option B)', () => {
    expect(MANIFEST.serverArea).toBe(true);
    // The server's 200 is the only gate: no client-side requirement that could drift from it.
    expect(MANIFEST.entryRequirements).toBeUndefined();
  });

  it('reuses the Phaser workshop interactions by identity: the same three ids and lines', () => {
    expect(MANIFEST.interactions).toBe(BOLTS_WORKSHOP_INTERACTIONS);
    expect(MANIFEST.interactions.map((interaction) => interaction.id)).toEqual([
      'meet-bolt',
      'bolts-workshop-toolbox',
      'bolts-workshop-harbor-exit',
    ]);
  });

  it('places each Phaser decor piece as a prop with the same entity and interaction', () => {
    for (const decor of PHASER_DECOR) {
      const prop = MANIFEST.props.find((candidate) => candidate.entityId === decor.id);
      expect(prop?.interactionId).toBe(decor.interactionId);
    }
    expect(MANIFEST.props).toHaveLength(PHASER_DECOR.length);
  });

  it('talking to Bolt is the Phaser conversation with the same NPC', () => {
    const meet = BOLTS_WORKSHOP_INTERACTIONS.find((interaction) => interaction.id === 'meet-bolt');
    expect(meet?.action).toEqual({ kind: 'TALK_TO', npcId: 'bolt' });
    expect(SOURCE_MANIFEST_REGISTRIES.npcIds).toContain('bolt');
  });

  it('opens the exit by walking into the west strip, back toward Welcome Harbor', () => {
    expect(MANIFEST.zones.map((zone) => zone.rect.id)).toEqual(['bolts-workshop-harbor-exit']);
    const exit = BOLTS_WORKSHOP_INTERACTIONS.find(
      (interaction) => interaction.id === HARBOR_EXIT_ZONE.id,
    );
    expect(exit?.trigger).toBe('APPROACH');
    expect(exit?.action).toEqual({ kind: 'NAVIGATE', to: 'world' });
  });

  it('has no collectible, puzzle, adventure, timer or jump', () => {
    expect(MANIFEST.collectibles).toEqual([]);
    expect(MANIFEST.adventureBindings).toEqual([]);
    expect(MANIFEST.extensions).toEqual([]);
    expect(MANIFEST.platforming).toBeUndefined();
  });
});

describe('the workshop door is a safe arrival (D1: verify the spawn)', () => {
  it('is the one checkpoint, in the catalogue, and the first-visit spawn', () => {
    expect(MANIFEST.checkpoints.ids).toEqual(['bolts-workshop:door']);
    expect(ALL_CHECKPOINTS.filter((c) => c.id === 'bolts-workshop:door')).toHaveLength(1);
    expect(resolveSpawnCheckpoint('bolts-workshop', undefined)).toMatchObject({
      x: WORKSHOP_DOOR.x,
      z: WORKSHOP_DOOR.z,
    });
  });

  it('stands on open floor, clear of every collider by the body radius', () => {
    expect(isWalkable(WORKSHOP_DOOR.x, WORKSHOP_DOOR.z)).toBe(true);
  });

  it('is outside the exit strip, so arriving never sends the child straight back', () => {
    const triggerHalf = MANIFEST.checkpoints.triggerHalfSize;
    expect(inside(HARBOR_EXIT_ZONE, WORKSHOP_DOOR.x, WORKSHOP_DOOR.z, BODY_RADIUS)).toBe(false);
    expect(WORKSHOP_DOOR.x - triggerHalf).toBeGreaterThan(HARBOR_EXIT_ZONE.maxX);
  });

  it('faces into the room, toward Bolt', () => {
    // Yaw pi/2 looks along +X, as the camp's trailhead does.
    expect(WORKSHOP_DOOR.yaw).toBeCloseTo(Math.PI / 2);
    expect(BOLT.x).toBeGreaterThan(WORKSHOP_DOOR.x);
  });

  it('reaches Bolt, his spare parts and the exit on foot, with nothing to jump', () => {
    expect(canReachWithin(BOLT, RAYCAST_RANGE_METERS)).toBe(true);
    expect(canReachWithin(SPARE_PARTS, RAYCAST_RANGE_METERS)).toBe(true);
    expect(reachedCells.some((cell) => inside(HARBOR_EXIT_ZONE, cell.x, cell.z))).toBe(true);
  });

  it('keeps every collider solid at child height, so nothing invites a jump', () => {
    for (const collider of MANIFEST.colliders) {
      expect(collider.minY).toBe(0);
      expect(collider.maxY).toBeGreaterThanOrEqual(2);
    }
  });

  it('lies inside the walls, as does every prop', () => {
    for (const point of [WORKSHOP_DOOR, ...MANIFEST.props.map((prop) => prop.position)]) {
      expect(Math.abs(point.x)).toBeLessThan(GROUND_HALF_EXTENT_X);
      expect(Math.abs(point.z)).toBeLessThan(GROUND_HALF_EXTENT_Z);
    }
  });
});

describe("Django's seed names the same door (LAI 06, #318 @ 10853474)", () => {
  /**
   * The server's create-only seed (`lai/apps/regions/bolts_workshop_seed.py`). The client does not
   * read the server spawn for a bundled Area, but the two must say the same place, so an
   * administrator or the parent view never names a different arrival.
   */
  const seed = readFileSync(
    resolve(__dirname, '../../../../../../../lai/apps/regions/bolts_workshop_seed.py'),
    'utf8',
  );
  const pick = (pattern: RegExp) => seed.match(pattern)?.[1];

  it('is the Area this manifest serves, with this manifest named as its layout', () => {
    expect(pick(/^REGION_ID = "([^"]+)"/m)).toBe(MANIFEST.regionId);
    expect(seed).toMatch(/"bundledManifest": REGION_ID/);
  });

  it("the seed's default spawn is the manifest's door checkpoint, at the same spot and facing", () => {
    const spawnId = pick(/^SPAWN_ID = "([^"]+)"/m);
    // SpawnPoint ids are stored without the region prefix: "door" is "bolts-workshop:door".
    expect(`${MANIFEST.regionId}:${spawnId}`).toBe(WORKSHOP_DOOR.id);
    expect(pick(/"label": "([^"]+)"/)).toBe(WORKSHOP_DOOR.label);
    expect(Number(pick(/"x": (-?[\d.]+)/))).toBe(WORKSHOP_DOOR.x);
    expect(Number(pick(/"z": (-?[\d.]+)/))).toBe(WORKSHOP_DOOR.z);
    expect(Number(pick(/"yaw": (-?[\d.]+)/))).toBeCloseTo(WORKSHOP_DOOR.yaw, 4);
  });

  it('the seeded spawn resolves to the door checkpoint in the engine catalogue', () => {
    const seeded = `${MANIFEST.regionId}:${pick(/^SPAWN_ID = "([^"]+)"/m)}`;
    expect(resolveSpawnCheckpoint(MANIFEST.regionId, seeded)).toBe(WORKSHOP_DOOR);
    expect(MANIFEST.checkpoints.ids).toContain(seeded);
  });
});
