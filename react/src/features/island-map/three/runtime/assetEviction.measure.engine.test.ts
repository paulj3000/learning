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
import { preloadScene, sceneAssetIds } from '../assets/scenePreload';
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
 * Each step disposes the previous engine, then mounts the next, as the world view does. The
 * engine preloads its own scene on its `location-assets` scope (ASSET-ADOPT-01) and disposes
 * that scope on leave. Three wirings of the engine's model loads:
 * - `shipped`: `createLocationEngine`'s default deps on `main`. `loadAsset` and
 *   `instantiateWithLod` pin the asset; instanced meshes are held by the engine's scope (#385).
 * - `scoped`: a hypothetical where models and LOD copies are also scope-held (`acquireAsset` on
 *   a per-visit scope disposed with the engine), so nothing is pinned.
 * - `handover`: `scoped`, plus the section 32 transition: the next scene is preloaded on a
 *   hand-over scope before the previous engine is disposed, and released once it has mounted.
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

type Wiring = 'shipped' | 'scoped' | 'handover';

interface StepStats {
  step: number;
  scene: string;
  sceneAssets: number;
  /** Scene assets the engine's build did not ask for in this visit (held by the preload only). */
  preloadOnly: number;
  fetched: number;
  cached: number;
  refs: number;
  evicted: number;
  disposedGpuObjects: number;
}

type Placements = Parameters<AssetLoader['acquireInstancedMesh']>[1];

/** The engine's asset deps for one visit; `requested` collects every id the build asks for. */
function engineAssets(
  loader: AssetLoader,
  wiring: Wiring,
  visit: ResourceScope,
  requested: Set<string>,
) {
  const note = (id: string) => requested.add(id);
  const shared = {
    instanced: (id: string, placements: Placements, scope: ResourceScope) => (
      note(id),
      loader.acquireInstancedMesh(id, placements, scope)
    ),
    preloadScene: (sceneId: string, scope: ResourceScope) =>
      preloadScene(sceneId, scope, { loader, onMissing: 'placeholder' }),
  };
  if (wiring === 'shipped') {
    return {
      ...shared,
      loadModel: (id: string) => (note(id), loader.loadAsset(id)),
      withLod: (id: string) => (note(id), loader.instantiateWithLod(id)),
    };
  }
  return {
    ...shared,
    loadModel: async (id: string) => (
      note(id),
      { scene: await loader.acquireAsset(id, visit), animations: [] }
    ),
    withLod: (id: string) => (note(id), loader.acquireAsset(id, visit)),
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
  let previous: { harness: Harness; visit: ResourceScope } | null = null;

  for (const [index, manifest] of ROUTE.entries()) {
    const sceneId = manifest.locationSlug ?? manifest.regionId;
    const ids = sceneAssetIds(sceneId);
    const before = fetchGltf.mock.calls.length;
    const handover = createResourceScope(`handover-${index}`);
    if (wiring === 'handover') {
      await preloadScene(sceneId, handover, { loader, onMissing: 'placeholder' });
    }
    previous?.harness.engine.dispose();
    previous?.visit.dispose();
    const visit = createResourceScope(`visit-${index}`);
    const requested = new Set<string>();
    const harness = mount({ manifest, ...engineAssets(loader, wiring, visit, requested) });
    await settle(harness, loader, () => fetchGltf.mock.calls.length);
    handover.dispose();
    const stats = loader.stats();
    rows.push({
      step: index + 1,
      scene: sceneId,
      sceneAssets: ids.length,
      preloadOnly: ids.filter((id) => !requested.has(id)).length,
      fetched: fetchGltf.mock.calls.length - before,
      cached: stats.cached,
      refs: Object.values(stats.refs).reduce((sum, count) => sum + count, 0),
      evicted: stats.evicted,
      disposedGpuObjects: stats.disposedGpuObjects,
    });
    previous = { harness, visit };
  }
  previous?.harness.engine.dispose();
  previous?.visit.dispose();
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
    ['whenUnreferenced', 'handover'],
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

  it('pinned models keep the shipped wiring from evicting as much as the scoped one, and the hand-over avoids re-fetching shared assets', () => {
    const shipped = results['whenUnreferenced/shipped'];
    const scoped = results['whenUnreferenced/scoped'];
    const handover = results['whenUnreferenced/handover'];
    const never = results['never/shipped'];
    expect(shipped && scoped && handover && never).toBeTruthy();
    expect(scoped!.at(-1)!.evicted).toBeGreaterThan(shipped!.at(-1)!.evicted);
    // Bay shares assets with Harbor: without a hand-over they are evicted and fetched again.
    expect(scoped![1]!.fetched).toBeGreaterThan(never![1]!.fetched);
    expect(handover![1]!.fetched).toBe(never![1]!.fetched);
  });
});
