// @vitest-environment jsdom
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createAssetLoader,
  type AssetLoaderOptions,
  type GltfFetcher,
} from '../assets/assetLoader';
import type { AssetResolver } from '../assets/assetResolver';
import { preloadScene, sourceSceneAssets, type ScenePreloadResult } from '../assets/scenePreload';
import type { ThreeLocationManifest } from './locationManifest';
import { SOURCE_LOCATION_MANIFESTS } from './manifests';
import { MY_ISLAND_REGION_ID } from '../../../my-island/config';
import { mount, standingBox } from './testing/engineHarness';

/**
 * Engine Completion Directive (2026-12-13), LAI-16: every source-controlled realm, entered, left and
 * entered again, through one real asset loader. Each realm preloads its own committed asset list
 * (`sourceSceneAssets`, the scene asset index) and draws its instanced pieces through
 * `acquireInstancedMesh`, both held by the engine's `location-assets` scope (#385, #390). Leaving
 * releases every handle, and a revisit loads the realm again and releases again:
 * - under `'never'` (the shipped default) the revisit reuses the cache and fetches nothing new;
 * - under `'whenUnreferenced'` leaving evicts the realm's assets and a revisit fetches them again.
 */

const resolver: AssetResolver = {
  resolve: (id) => Promise.resolve({ id, url: `/test/${id}.glb`, source: 'BUNDLED' }),
};

function setup(options: AssetLoaderOptions = {}) {
  const fetchGltf = vi.fn<GltfFetcher>(async () => {
    const scene = new Group();
    scene.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
    return { scene, animations: [] } as unknown as GLTF;
  });
  const loader = createAssetLoader(resolver, fetchGltf, options);
  const preloads: Promise<ScenePreloadResult>[] = [];
  const enter = async (manifest: ThreeLocationManifest) => {
    const harness = mount({
      manifest,
      loadModel: async () => standingBox(),
      instanced: (assetId, placements, scope) =>
        loader.acquireInstancedMesh(assetId, placements, scope),
      preloadScene: (sceneId, scope) => {
        const result = preloadScene(sceneId, scope, { loader, onMissing: 'placeholder' });
        preloads.push(result);
        return result;
      },
    });
    await harness.engine.ready;
    const preload = await preloads.at(-1)!;
    return { harness, preload };
  };
  return { loader, fetchGltf, enter };
}

/**
 * Every handle released. Exact: `toMatchObject({ refs: {} })` would accept any `refs`, since an
 * empty object matches every object.
 */
function expectReleased(loader: { stats(): { refs: Record<string, number> } }) {
  expect(loader.stats().refs).toEqual({});
}

/** The scene id the engine preloads by: the IslandLocation slug, else the region id. */
const sceneIdOf = (manifest: ThreeLocationManifest) => manifest.locationSlug ?? manifest.regionId;

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(SOURCE_LOCATION_MANIFESTS.map((m) => [m.regionId, m] as const))(
  'realm %s: enter, leave and revisit',
  (_regionId, manifest) => {
    const ids = sourceSceneAssets(sceneIdOf(manifest)) ?? [];

    it('preloads its own asset list, holds it while there and releases all of it on leaving', async () => {
      const { loader, enter } = setup();
      // The scene index lists this realm's assets. My Island (MLI-06) draws no static model: its
      // landmark models load lazily from the child's snapshot, so its preload list is empty.
      if (manifest.regionId === MY_ISLAND_REGION_ID) expect(ids).toEqual([]);
      else expect(ids.length).toBeGreaterThan(0);
      const { harness, preload } = await enter(manifest);
      expect(preload.cancelled).toBe(false);
      expect(preload.missing).toEqual([]);
      expect([...preload.loaded].sort()).toEqual([...new Set(ids)].sort());
      for (const id of preload.loaded) expect(loader.stats().refs[id], id).toBeGreaterThan(0);

      harness.engine.dispose();
      expectReleased(loader);
      expect(loader.stats()).toMatchObject({ inflight: 0, evicted: 0 });
    });

    it("revisiting under 'never' reuses the cache, fetches nothing new and releases again", async () => {
      const { loader, fetchGltf, enter } = setup();
      const first = await enter(manifest);
      first.harness.engine.dispose();
      const fetched = fetchGltf.mock.calls.length;
      const cached = loader.stats().cached;

      const second = await enter(manifest);
      expect([...second.preload.loaded].sort()).toEqual([...first.preload.loaded].sort());
      expect(fetchGltf.mock.calls.length).toBe(fetched);
      second.harness.engine.dispose();
      expectReleased(loader);
      expect(loader.stats()).toMatchObject({ inflight: 0, cached, evicted: 0 });
    });

    it("under 'whenUnreferenced' leaving evicts the realm's assets and a revisit loads them again", async () => {
      const { loader, fetchGltf, enter } = setup({ evictUnused: 'whenUnreferenced' });
      const first = await enter(manifest);
      const held = loader.stats().cached;
      first.harness.engine.dispose();
      expectReleased(loader);
      expect(loader.stats()).toMatchObject({ inflight: 0, cached: 0, evicted: held });
      if (held > 0) expect(loader.stats().disposedGpuObjects).toBeGreaterThan(0);
      const fetched = fetchGltf.mock.calls.length;

      const second = await enter(manifest);
      expect([...second.preload.loaded].sort()).toEqual([...first.preload.loaded].sort());
      expect(fetchGltf.mock.calls.length).toBe(fetched * 2);
      second.harness.engine.dispose();
      expectReleased(loader);
      expect(loader.stats()).toMatchObject({ inflight: 0, cached: 0 });
    });
  },
);
