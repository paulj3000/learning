// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Texture } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createResourceScope, type ResourceScope } from '@lai/game-engine/core';
import {
  createAssetLoader,
  type AssetLoader,
  type EvictUnusedPolicy,
  type GltfFetcher,
} from '../assets/assetLoader';
import type { AssetResolver } from '../assets/assetResolver';
import { preloadScene } from '../assets/scenePreload';
import type { ThreeLocationManifest } from './locationManifest';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';
import { PIRATE_BUILDER_BAY_MANIFEST } from './manifests/pirateBuilderBay';
import { STORYKEEPER_CASTLE_MANIFEST } from './manifests/storykeeperCastle';
import { mount, type Harness } from './testing/engineHarness';

/**
 * ASSET-EVICT-01: a measurement, not a switch. It walks a child's realistic route through the
 * bundled scenes (Harbor, Pirate Builder Bay, Storykeeper Castle, back to Harbor) with the real
 * location engine and the real asset loader, under `evictUnused: 'never'` and
 * `'whenUnreferenced'`. After each step it records `stats()` and how many assets were fetched.
 * The fetcher returns one small textured model per asset (3 GPU objects), so the counts are
 * real and the GPU figures are a lower bound.
 *
 * It runs two ways to wire the engine's own model loads:
 * - `shipped`: as `createLocationEngine`'s default deps do on `main` (`loadAsset`,
 *   `createInstancedMeshFromAsset`, `instantiateWithLod`, all of which pin the asset), plus the
 *   ASSET-ADOPT-01 scene preload, held by one scope per visit.
 * - `scoped`: a hypothetical where the engine takes every model through the visit's scope
 *   (`acquireAsset`, `acquireInstancedMesh`), so nothing is pinned.
 *
 * The default policy is not changed. `ASSET_LIBRARY.md` §33 records the numbers.
 */

const ROUTE: readonly ThreeLocationManifest[] = [
  WELCOME_HARBOR_MANIFEST,
  PIRATE_BUILDER_BAY_MANIFEST,
  STORYKEEPER_CASTLE_MANIFEST,
  WELCOME_HARBOR_MANIFEST,
];

const resolver: AssetResolver = {
  resolve: (id) => Promise.resolve({ id, url: `/measure/${id}.glb`, source: 'BUNDLED' }),
};

/** One mesh with a textured material: geometry, material and texture, 3 GPU objects. */
function smallModel(): GLTF {
  const scene = new Group();
  scene.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial({ map: new Texture() })));
  return { scene, animations: [] } as unknown as GLTF;
}

type Wiring = 'shipped' | 'scoped';

interface StepStats {
  step: number;
  scene: string;
  sceneAssets: number;
  /** Preloaded scene assets the engine did not ask for in this visit (held by the preload only). */
  preloadOnly: number;
  fetched: number;
  cached: number;
  refs: number;
  evicted: number;
  disposedGpuObjects: number;
}

type Placements = Parameters<AssetLoader['acquireInstancedMesh']>[1];

/** The engine's asset deps for one visit; `requested` collects every id the engine asks for. */
function engineAssets(
  loader: AssetLoader,
  wiring: Wiring,
  scope: ResourceScope,
  requested: Set<string>,
) {
  const note = (id: string) => requested.add(id);
  if (wiring === 'shipped') {
    return {
      loadModel: (id: string) => (note(id), loader.loadAsset(id)),
      instanced: (id: string, placements: Placements) => (
        note(id),
        loader.createInstancedMeshFromAsset(id, placements)
      ),
      withLod: (id: string) => (note(id), loader.instantiateWithLod(id)),
    };
  }
  return {
    loadModel: async (id: string) => (
      note(id),
      { scene: await loader.acquireAsset(id, scope), animations: [] }
    ),
    instanced: (id: string, placements: Placements) => (
      note(id),
      loader.acquireInstancedMesh(id, placements, scope)
    ),
    withLod: (id: string) => (note(id), loader.acquireAsset(id, scope)),
  };
}

/** Lets the engine's asset loads settle: no load in flight and no new fetch for a few turns. */
async function settle(harness: Harness, loader: AssetLoader, fetches: () => number) {
  let quiet = 0;
  let last = -1;
  for (let turn = 0; turn < 200 && quiet < 5; turn += 1) {
    harness.runFrames(1);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const now = fetches();
    quiet = now === last && loader.stats().inflight === 0 ? quiet + 1 : 0;
    last = now;
  }
}

async function walkRoute(policy: EvictUnusedPolicy, wiring: Wiring): Promise<StepStats[]> {
  const fetchGltf = vi.fn<GltfFetcher>(() => Promise.resolve(smallModel()));
  const loader = createAssetLoader(resolver, fetchGltf, { evictUnused: policy });
  const rows: StepStats[] = [];
  let previous: { harness: Harness; scope: ResourceScope } | null = null;

  for (const [index, manifest] of ROUTE.entries()) {
    const sceneId = manifest.locationSlug ?? manifest.regionId;
    const before = fetchGltf.mock.calls.length;
    // The ASSET-PRELOAD-01 transition: hold the next scene, then let the last one go.
    const scope = createResourceScope(`visit-${index}`);
    const preload = await preloadScene(sceneId, scope, { loader, onMissing: 'placeholder' });
    previous?.harness.engine.dispose();
    previous?.scope.dispose();
    const requested = new Set<string>();
    const harness = mount({ manifest, ...engineAssets(loader, wiring, scope, requested) });
    await settle(harness, loader, () => fetchGltf.mock.calls.length);
    const stats = loader.stats();
    rows.push({
      step: index + 1,
      scene: sceneId,
      sceneAssets: preload.loaded.length + preload.missing.length,
      preloadOnly: preload.loaded.filter((id) => !requested.has(id)).length,
      fetched: fetchGltf.mock.calls.length - before,
      cached: stats.cached,
      refs: Object.values(stats.refs).reduce((sum, count) => sum + count, 0),
      evicted: stats.evicted,
      disposedGpuObjects: stats.disposedGpuObjects,
    });
    previous = { harness, scope };
  }
  previous?.harness.engine.dispose();
  previous?.scope.dispose();
  return rows;
}

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  warn.mockRestore();
});

describe('ASSET-EVICT-01: Harbor, Bay, Castle, Harbor under both eviction policies', () => {
  const results: Record<string, StepStats[]> = {};

  it.each([
    ['never', 'shipped'],
    ['whenUnreferenced', 'shipped'],
    ['never', 'scoped'],
    ['whenUnreferenced', 'scoped'],
  ] as const)(
    '%s, engine loads %s',
    async (policy, wiring) => {
      const rows = await walkRoute(policy, wiring);
      results[`${policy}/${wiring}`] = rows;
      // eslint-disable-next-line no-console -- the measurement prints its rows for ASSET_LIBRARY §33
      console.info(`ASSET-EVICT-01 ${policy}/${wiring}\n${JSON.stringify(rows)}`);

      expect(rows).toHaveLength(ROUTE.length);
      for (const row of rows) expect(row.sceneAssets).toBeGreaterThan(0);
      if (policy === 'never') {
        // Nothing is ever evicted, so returning to Harbor fetches nothing.
        expect(rows.every((row) => row.evicted === 0 && row.disposedGpuObjects === 0)).toBe(true);
        expect(rows.at(-1)?.fetched).toBe(0);
      }
    },
    60_000,
  );

  it("the shipped wiring pins what the engine loads, so 'whenUnreferenced' frees no more than the preload alone held", () => {
    const shipped = results['whenUnreferenced/shipped'];
    const scoped = results['whenUnreferenced/scoped'];
    expect(shipped).toBeDefined();
    expect(scoped).toBeDefined();
    // Recorded, not asserted as a target: the doc compares these two rows.
    expect(scoped!.at(-1)!.evicted).toBeGreaterThanOrEqual(shipped!.at(-1)!.evicted);
  });
});
