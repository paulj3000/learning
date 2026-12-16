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
import { mount, standingBox } from './testing/engineHarness';

/**
 * LAI-16 queue item 3: the location engine's instanced meshes (building pieces, tiled ground,
 * scenery clusters) are held by the engine's asset scope through `acquireInstancedMesh`
 * (ASSET-CACHE-01). Before this, a mesh whose load settled after `dispose` was never registered,
 * so its geometry clone leaked; now the scope frees it whenever it settles. Measured in the
 * loader's `stats()` shape.
 */

const resolver: AssetResolver = {
  resolve: (id) => Promise.resolve({ id, url: `/test/${id}.glb`, source: 'BUNDLED' }),
};

/**
 * A fetcher whose loads wait for `settle()` (after which every load resolves at once), recording
 * every geometry clone the loader makes.
 */
function heldFetcher() {
  const waiting: (() => void)[] = [];
  let open = false;
  const clones: { dispose: ReturnType<typeof vi.spyOn> }[] = [];
  const sources: ReturnType<typeof vi.spyOn>[] = [];
  const fetchGltf = vi.fn<GltfFetcher>(
    () =>
      new Promise<GLTF>((resolve) => {
        const load = () => {
          const geometry = new BoxGeometry();
          const clone = geometry.clone.bind(geometry);
          vi.spyOn(geometry, 'clone').mockImplementation(() => {
            const copy = clone();
            clones.push({ dispose: vi.spyOn(copy, 'dispose') });
            return copy;
          });
          sources.push(vi.spyOn(geometry, 'dispose'));
          const scene = new Group();
          scene.add(new Mesh(geometry, new MeshStandardMaterial()));
          resolve({ scene, animations: [] } as unknown as GLTF);
        };
        if (open) load();
        else waiting.push(load);
      }),
  );
  const settle = () => {
    open = true;
    for (const run of waiting.splice(0)) run();
  };
  return { fetchGltf, settle, clones, sources };
}

function setup(options: AssetLoaderOptions = {}) {
  const fetcher = heldFetcher();
  const loader = createAssetLoader(resolver, fetcher.fetchGltf, options);
  const harness = mount({
    loadModel: async () => standingBox(),
    instanced: (assetId, placements, scope) =>
      loader.acquireInstancedMesh(assetId, placements, scope),
  });
  return { ...fetcher, loader, harness };
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('instanced meshes on location dispose', () => {
  it('frees a mesh whose load settles after dispose, and holds no handle', async () => {
    const { harness, loader, settle, clones, fetchGltf } = setup();
    await vi.waitFor(() => expect(fetchGltf).toHaveBeenCalled());
    harness.engine.dispose();
    settle();
    await harness.engine.ready;

    expect(clones.length).toBeGreaterThan(0);
    for (const { dispose } of clones) expect(dispose).toHaveBeenCalledTimes(1);
    expect(loader.stats().refs).toEqual({}); // exact: toMatchObject accepts any refs
    expect(loader.stats().inflight).toBe(0);
  });

  it('frees every mesh placed before dispose, and keeps the cached source', async () => {
    const { harness, loader, settle, clones, sources } = setup();
    await vi.waitFor(() => expect(loader.stats().inflight).toBeGreaterThan(0));
    settle();
    await harness.engine.ready;
    const held = loader.stats();
    expect(Object.keys(held.refs).length).toBeGreaterThan(0);
    for (const { dispose } of clones) expect(dispose).not.toHaveBeenCalled();

    harness.engine.dispose();

    for (const { dispose } of clones) expect(dispose).toHaveBeenCalledTimes(1);
    for (const source of sources) expect(source).not.toHaveBeenCalled(); // `evictUnused: 'never'`
    expect(loader.stats().refs).toEqual({});
    expect(loader.stats()).toMatchObject({ evicted: 0, disposedGpuObjects: 0 });
  });

  it("evicts and disposes the sources on dispose when the loader opts in ('whenUnreferenced')", async () => {
    const { harness, loader, settle, sources } = setup({ evictUnused: 'whenUnreferenced' });
    await vi.waitFor(() => expect(loader.stats().inflight).toBeGreaterThan(0));
    settle();
    await harness.engine.ready;
    const cached = loader.stats().cached;
    expect(cached).toBeGreaterThan(0);

    harness.engine.dispose();

    const after = loader.stats();
    expect(after.refs).toEqual({});
    expect(after).toMatchObject({ cached: 0, evicted: cached });
    expect(after.disposedGpuObjects).toBeGreaterThan(0);
    for (const source of sources) expect(source).toHaveBeenCalled();
  });
});
