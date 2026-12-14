import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createResourceScope } from '@lai/game-engine/core';
import { createAssetLoader, type GltfFetcher } from './assetLoader';
import type { AssetResolver } from './assetResolver';
import { getAssetManifestEntry } from './manifest';
import { missingAssetIdOf } from './missingAsset';
import {
  preloadScene,
  sceneAssetIds,
  sourceSceneAssets,
  type SceneAssetResolver,
} from './scenePreload';

/**
 * ASSET-PRELOAD-01: scene asset preload and unload on realm transitions,
 * held by a `ResourceScope`, with the missing-asset recovery path.
 */

const resolver: AssetResolver = {
  resolve: (id) => Promise.resolve({ id, url: `/test/${id}.glb`, source: 'BUNDLED' }),
};

function gltf(): GLTF {
  const scene = new Group();
  scene.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
  return { scene, animations: [] } as unknown as GLTF;
}

/** A fetcher whose loads can be held open, and which fails for `broken` ids. */
function fetcher(broken: readonly string[] = []) {
  const pending: (() => void)[] = [];
  let hold = false;
  let active = 0;
  let peak = 0;
  const fetchGltf = vi.fn<GltfFetcher>(async (url) => {
    active += 1;
    peak = Math.max(peak, active);
    try {
      if (hold) await new Promise<void>((resolve) => pending.push(resolve));
      if (broken.some((id) => url.endsWith(`/${id}.glb`))) throw new Error('404');
      return gltf();
    } finally {
      active -= 1;
    }
  });
  return {
    fetchGltf,
    holdLoads: () => (hold = true),
    releaseLoads: () => {
      hold = false;
      pending.splice(0).forEach((resolve) => resolve());
    },
    peak: () => peak,
  };
}

const SCENES: Record<string, readonly string[]> = {
  harbour: ['crate', 'rock', 'rope', 'rock'],
  forest: ['rock', 'tree'],
  broken: ['rock', 'gone'],
};
const sceneAssets: SceneAssetResolver = (id) => SCENES[id];

function setup(
  broken: readonly string[] = [],
  evictUnused: 'never' | 'whenUnreferenced' = 'whenUnreferenced',
) {
  const f = fetcher(broken);
  const loader = createAssetLoader(resolver, f.fetchGltf, { evictUnused });
  return { ...f, loader, opts: { loader, sceneAssets } };
}

afterEach(() => vi.restoreAllMocks());

describe('preloadScene', () => {
  it('warms the cache and holds every asset for the scope, deduped and sorted', async () => {
    const { loader, fetchGltf, opts } = setup();
    const scope = createResourceScope('harbour');
    const result = await preloadScene('harbour', scope, opts);
    expect(result).toEqual({
      sceneId: 'harbour',
      loaded: ['crate', 'rock', 'rope'],
      missing: [],
      cancelled: false,
    });
    expect(fetchGltf).toHaveBeenCalledTimes(3);
    expect(loader.stats().refs).toEqual({ crate: 1, rock: 1, rope: 1 });
    // The scene's own acquire is a cache hit.
    await loader.acquireAsset('rock', scope);
    expect(fetchGltf).toHaveBeenCalledTimes(3);
  });

  it('releases on scope dispose, evicting under whenUnreferenced', async () => {
    const { loader, opts } = setup();
    const scope = createResourceScope('harbour');
    await preloadScene('harbour', scope, opts);
    scope.dispose();
    expect(loader.stats()).toMatchObject({ cached: 0, evicted: 3 });
    expect(loader.stats().refs).toEqual({}); // toMatchObject's {} matches any refs
  });

  it("under 'never' a dispose releases the handles but keeps the cache", async () => {
    const { loader, opts } = setup([], 'never');
    const scope = createResourceScope('harbour');
    await preloadScene('harbour', scope, opts);
    scope.dispose();
    expect(loader.stats()).toMatchObject({ cached: 3, evicted: 0 });
    expect(loader.stats().refs).toEqual({}); // toMatchObject's {} matches any refs
  });

  it('a transition (preload next, then dispose previous) keeps shared assets loaded', async () => {
    const { loader, fetchGltf, opts } = setup();
    const harbour = createResourceScope('harbour');
    await preloadScene('harbour', harbour, opts);
    const forest = createResourceScope('forest');
    await preloadScene('forest', forest, opts);
    harbour.dispose();

    expect(loader.stats().refs).toEqual({ rock: 1, tree: 1 });
    expect(fetchGltf).toHaveBeenCalledTimes(4); // crate, rock, rope, tree: rock once
    expect(loader.stats().evicted).toBe(2); // crate and rope only
  });

  it('a missing asset is listed, warned once by id, and shows its placeholder later', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { loader, fetchGltf, opts } = setup(['gone']);
    const scope = createResourceScope('broken');
    const result = await preloadScene('broken', scope, opts);
    expect(result).toMatchObject({ loaded: ['rock'], missing: ['gone'], cancelled: false });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('"gone"');
    expect(loader.stats().refs).toEqual({ rock: 1 }); // nothing held or cached for the failure

    const standIn = await loader.acquireAsset('gone', scope, { onMissing: 'placeholder' });
    expect(missingAssetIdOf(standIn)).toBe('gone');
    expect(fetchGltf.mock.calls.filter(([url]) => url.endsWith('/gone.glb'))).toHaveLength(2); // retried
  });

  it("onMissing 'reject' rejects with the failure; loaded assets stay with the scope", async () => {
    const { loader, opts } = setup(['gone']);
    const scope = createResourceScope('broken');
    await expect(
      preloadScene('broken', scope, { ...opts, onMissing: 'reject', concurrency: 1 }),
    ).rejects.toThrow();
    scope.dispose();
    expect(loader.stats().refs).toEqual({});
  });

  it('an unknown scene id resolves with empty loaded and missing lists and does not throw', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { fetchGltf, opts } = setup();
    const scope = createResourceScope('nowhere');
    await expect(preloadScene('no-such-scene', scope, opts)).resolves.toEqual({
      sceneId: 'no-such-scene',
      loaded: [],
      missing: [],
      cancelled: false,
    });
    expect(fetchGltf).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('a scope disposed mid-preload resolves cancelled and releases late loads', async () => {
    const { loader, holdLoads, releaseLoads, opts } = setup();
    holdLoads();
    const scope = createResourceScope('harbour');
    const pending = preloadScene('harbour', scope, opts);
    await Promise.resolve();
    scope.dispose();
    releaseLoads();
    const result = await pending;
    expect(result.cancelled).toBe(true);
    expect(result.loaded).toEqual([]);
    expect(loader.stats().refs).toEqual({});
  });

  it('an already disposed scope resolves cancelled without loading', async () => {
    const { fetchGltf, opts } = setup();
    const scope = createResourceScope('harbour');
    scope.dispose();
    const result = await preloadScene('harbour', scope, opts);
    expect(result).toMatchObject({ loaded: [], missing: [], cancelled: true });
    expect(fetchGltf).not.toHaveBeenCalled();
  });

  it('runs at most `concurrency` loads at once', async () => {
    const { holdLoads, releaseLoads, peak, opts } = setup();
    holdLoads();
    const pending = preloadScene('harbour', createResourceScope('harbour'), {
      ...opts,
      concurrency: 2,
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    releaseLoads();
    // Loads queued after the release are not held.
    await pending;
    expect(peak()).toBeLessThanOrEqual(2);
  });
});

describe('sceneAssetIds over the shipped manifests', () => {
  it.each(['welcome-harbor', 'pirate-builder-bay', 'castle-writing-room'])(
    '%s has a non-empty, sorted set of manifest ids',
    (sceneId) => {
      const ids = sceneAssetIds(sceneId);
      expect(ids.length).toBeGreaterThan(0);
      expect([...ids]).toEqual([...new Set(ids)].sort());
      for (const id of ids) expect(() => getAssetManifestEntry(id)).not.toThrow();
    },
  );

  it('includes the low-detail twin of an asset a scene places as a LOD', () => {
    // Welcome Harbor's trees are LOD placements; a plain placement never loads the twin.
    const ids = new Set(sourceSceneAssets('welcome-harbor'));
    const lodSources = [...ids].filter((id) => getAssetManifestEntry(id).lod);
    expect(lodSources.length).toBeGreaterThan(0);
    expect(lodSources.some((id) => ids.has(getAssetManifestEntry(id).lod!.lowDetailId))).toBe(true);
  });
});
