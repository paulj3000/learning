import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ASSET_MANIFEST, getAssetManifestEntry } from './manifest';

/**
 * ASSET-LIC-07 (owner decision OD-18): Treasure Cove's bushes, flowers and grass are generated
 * by `scripts/generate-world-assets.ts`, replacing the Quaternius nature pack, which has no
 * verifiable licence (licence audit C2).
 *
 * The cove's placements must not change, so each stand-in has the height of the model it
 * replaces (`docs/ASSET_LIBRARY.md`) and a footprint no wider than the radius
 * `lai/apps/regions/treasure_cove_vegetation.py` spaces it by. That file is read here, so the
 * two languages cannot drift apart. Vegetation has no collider; these tests are about looks
 * and spacing only.
 */

const PUBLIC_DIR = resolve(process.cwd(), 'public');
const VEGETATION_PY = resolve(process.cwd(), '..', 'lai/apps/regions/treasure_cove_vegetation.py');

/** id: [height in metres, the model it replaces]. */
const REPLACEMENTS: Record<string, readonly [number, string]> = {
  'foliage-bush-small': [0.8, 'nature-bush-small'],
  'foliage-bush-medium': [1.0, 'nature-bush-medium'],
  'foliage-bush-large': [1.3, 'nature-bush-large'],
  'foliage-flower-yellow': [0.55, 'nature-flower-tropical-yellow'],
  'foliage-flower-blue': [0.55, 'nature-flower-tropical-blue'],
  'foliage-flower-pink': [0.6, 'nature-flower-tropical-pink'],
  'foliage-flower-purple': [0.55, 'nature-flower-tropical-purple'],
  'foliage-grass-short': [0.35, 'nature-grass-short'],
  'foliage-grass-medium': [0.5, 'nature-grass-medium'],
  'foliage-grass-tall': [0.9, 'nature-grass-tall'],
};

interface GltfDocument {
  asset: { generator?: string };
  nodes: { mesh?: number; translation?: number[]; rotation?: number[]; scale?: number[] }[];
  meshes: { primitives: { attributes: Record<string, number> }[] }[];
  accessors: { min?: number[]; max?: number[] }[];
  images?: unknown[];
  animations?: unknown[];
}

function readGltf(id: string): GltfDocument {
  const entry = getAssetManifestEntry(id);
  return JSON.parse(
    readFileSync(join(PUBLIC_DIR, entry.url.replace(/^\//, '')), 'utf8'),
  ) as GltfDocument;
}

/** World bounds of a document whose nodes only translate (asserted). */
function bounds(document: GltfDocument) {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const node of document.nodes) {
    if (node.mesh === undefined) continue;
    expect(node.rotation ?? [0, 0, 0, 1]).toEqual([0, 0, 0, 1]);
    expect(node.scale ?? [1, 1, 1]).toEqual([1, 1, 1]);
    const offset = node.translation ?? [0, 0, 0];
    for (const primitive of document.meshes[node.mesh]!.primitives) {
      const position = document.accessors[primitive.attributes.POSITION!]!;
      for (let axis = 0; axis < 3; axis++) {
        lo[axis] = Math.min(lo[axis]!, position.min![axis]! + offset[axis]!);
        hi[axis] = Math.max(hi[axis]!, position.max![axis]! + offset[axis]!);
      }
    }
  }
  return { lo, hi };
}

/** The `{id: radius}` dicts in `treasure_cove_vegetation.py` (BUSHES, FLOWERS, GRASS). */
function pythonRadii(): Record<string, number> {
  const source = readFileSync(VEGETATION_PY, 'utf8');
  const radii: Record<string, number> = {};
  for (const match of source.matchAll(/"((?:foliage|nature)-[a-z-]+)":\s*([0-9.]+)/g)) {
    radii[match[1]!] = Number(match[2]);
  }
  return radii;
}

describe('Treasure Cove generated vegetation (ASSET-LIC-07, OD-18)', () => {
  const ids = Object.keys(REPLACEMENTS);

  it('is in the bundled registry as original kit pieces, and the Quaternius ids are not', () => {
    for (const id of ids) {
      const entry = getAssetManifestEntry(id);
      expect(entry.kind).toBe('kit-piece');
      expect(entry.licence ?? 'original').toBe('original');
    }
    expect(ASSET_MANIFEST.some((entry) => /^nature-(bush|flower|grass)/.test(entry.id))).toBe(
      false,
    );
  });

  it('is the generator output: stamped, untextured, unanimated', () => {
    for (const id of ids) {
      const document = readGltf(id);
      expect(document.asset.generator).toBe('learning-adventure-island world-asset-pipeline');
      expect(document.images ?? []).toEqual([]);
      expect(document.animations ?? []).toEqual([]);
    }
  });

  it('stands on the ground at the height of the model it replaces', () => {
    for (const [id, [height]] of Object.entries(REPLACEMENTS)) {
      const { lo, hi } = bounds(readGltf(id));
      expect(lo[1], id).toBeCloseTo(0, 4);
      expect(hi[1], id).toBeCloseTo(height, 4);
    }
  });

  it('fits the footprint the cove spaces it by, and the cove plants exactly these', () => {
    const radii = pythonRadii();
    expect(Object.keys(radii).sort()).toEqual([...ids].sort());
    for (const id of ids) {
      const { lo, hi } = bounds(readGltf(id));
      const reach = Math.max(-lo[0]!, hi[0]!, -lo[2]!, hi[2]!);
      expect(reach, id).toBeLessThanOrEqual(radii[id]! + 1e-4);
      expect(reach, id).toBeGreaterThan(radii[id]! * 0.75); // not visibly smaller either
    }
  });

  it('sorts like the ids it replaces, so the seeded layout picks the same plant per spot', () => {
    for (const category of ['bush', 'flower', 'grass']) {
      const pairs = Object.entries(REPLACEMENTS).filter(([id]) => id.includes(`-${category}-`));
      const byNew = [...pairs].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, [, old]]) => old);
      const byOld = pairs.map(([, [, old]]) => old).sort();
      expect(byNew, category).toEqual(byOld);
    }
  });
});
