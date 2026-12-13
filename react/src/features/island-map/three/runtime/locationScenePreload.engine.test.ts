// @vitest-environment jsdom
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createResourceScope, type ResourceScope } from '@lai/game-engine/core';
import { createAssetLoader, type GltfFetcher } from '../assets/assetLoader';
import type { AssetResolver } from '../assets/assetResolver';
import { preloadScene, type ScenePreloadResult } from '../assets/scenePreload';
import { DEFAULT_LOCATION_ENGINE_DEPS } from './createLocationEngine';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';
import { WONDERWILD_FOREST_MANIFEST } from './manifests/wonderwildForest';
import { mount, pipChildHeights, standingBox } from './testing/engineHarness';

/**
 * ASSET-ADOPT-01: entering a location scene preloads its assets through
 * `preloadScene`, held by a scope the engine owns. A missing asset never throws
 * (it shows its placeholder), an unknown scene preloads nothing, and leaving
 * mid-preload cancels it and releases every handle.
 */

const resolver: AssetResolver = {
  resolve: (id) => Promise.resolve({ id, url: `/test/${id}.glb`, source: 'BUNDLED' }),
};

function gltf(): GLTF {
  const scene = new Group();
  scene.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
  return { scene, animations: [] } as unknown as GLTF;
}

/** A real loader (default `evictUnused: 'never'`) whose fetches can be held open or fail. */
function realLoader(broken: readonly string[] = []) {
  const pending: (() => void)[] = [];
  let hold = false;
  const fetchGltf = vi.fn<GltfFetcher>(async (url) => {
    if (hold) await new Promise<void>((resolve) => pending.push(resolve));
    if (broken.some((id) => url.endsWith(`/${id}.glb`))) throw new Error('404');
    return gltf();
  });
  const loader = createAssetLoader(resolver, fetchGltf);
  return {
    loader,
    fetchGltf,
    holdLoads: () => (hold = true),
    releaseLoads: () => {
      hold = false;
      pending.splice(0).forEach((resolve) => resolve());
    },
  };
}

/** A `preloadScene` dependency over `loader` and fixed scene contents, recording each result. */
function preloadDep(
  loader: ReturnType<typeof realLoader>['loader'],
  scenes: Record<string, readonly string[]>,
) {
  const results: Promise<ScenePreloadResult>[] = [];
  const calls: { sceneId: string; scope: ResourceScope }[] = [];
  const dep = (sceneId: string, scope: ResourceScope) => {
    calls.push({ sceneId, scope });
    const result = preloadScene(sceneId, scope, {
      loader,
      sceneAssets: (id) => scenes[id],
      onMissing: 'placeholder',
    });
    results.push(result);
    return result;
  };
  return { dep, results, calls };
}

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  warn.mockRestore();
});

describe('location scene entry preload (ASSET-ADOPT-01)', () => {
  it('preloads by the region id on entry, in a live scope the engine owns', () => {
    const { loader } = realLoader();
    const { dep, calls } = preloadDep(loader, { [WELCOME_HARBOR_MANIFEST.regionId]: [] });
    mount({ preloadScene: dep });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.sceneId).toBe(WELCOME_HARBOR_MANIFEST.regionId);
    expect(calls[0]!.scope.disposed).toBe(false);
  });

  it("preloads by the manifest's IslandLocation slug when it has one", () => {
    const { loader } = realLoader();
    const slug = WONDERWILD_FOREST_MANIFEST.locationSlug!;
    const { dep, calls } = preloadDep(loader, { [slug]: [] });
    mount({ manifest: WONDERWILD_FOREST_MANIFEST, preloadScene: dep });
    expect(calls[0]!.sceneId).toBe(slug);
  });

  it('holds the preloaded assets until the child leaves, then releases them and keeps the cache', async () => {
    const { loader } = realLoader();
    const id = WELCOME_HARBOR_MANIFEST.regionId;
    const { dep, results } = preloadDep(loader, { [id]: ['crate', 'rock'] });
    const harness = mount({ preloadScene: dep });
    await expect(results[0]).resolves.toEqual({
      sceneId: id,
      loaded: ['crate', 'rock'],
      missing: [],
      cancelled: false,
    });
    expect(loader.stats().refs).toEqual({ crate: 1, rock: 1 });

    harness.engine.dispose();
    // `'never'` eviction (the shared loader's default): handles released, assets still cached.
    expect(loader.stats()).toMatchObject({ cached: 2, evicted: 0 });
    expect(loader.stats().refs).toEqual({}); // toMatchObject's {} matches any refs
  });

  // The only test whose scene resolver does not know the region: the warning is once per id.
  it('an unknown scene preloads nothing, warns once and the scene still builds', async () => {
    const { loader, fetchGltf } = realLoader();
    const { dep, results } = preloadDep(loader, {});
    const harness = mount({ preloadScene: dep });
    await expect(results[0]).resolves.toMatchObject({ loaded: [], missing: [], cancelled: false });
    expect(fetchGltf).not.toHaveBeenCalled();
    expect(
      warn.mock.calls.filter(([message]: unknown[]) =>
        String(message).includes('has no asset manifest'),
      ),
    ).toHaveLength(1);
    await expect(harness.engine.ready).resolves.toBeUndefined();
  });

  it('a missing asset never throws: it is listed and the scene shows its placeholder', async () => {
    const { loader } = realLoader(['npc-pip']);
    const id = WELCOME_HARBOR_MANIFEST.regionId;
    const { dep, results } = preloadDep(loader, { [id]: ['npc-pip', 'rock'] });
    const harness = mount({
      preloadScene: dep,
      loadModel: async (assetId) => {
        if (assetId === 'npc-pip') throw new Error('404');
        return standingBox();
      },
    });
    await expect(results[0]).resolves.toMatchObject({
      loaded: ['rock'],
      missing: ['npc-pip'],
      cancelled: false,
    });
    await expect(harness.engine.ready).resolves.toBeUndefined();
    harness.runFrames(1);
    // The NPC keeps its 0.6 m placeholder (the AS3 path), and nothing is held for the failure.
    expect(pipChildHeights(harness.scene())).toEqual([0.6]);
    expect(loader.stats().refs).toEqual({ rock: 1 });
  });

  it('leaving mid-preload cancels it and releases late loads', async () => {
    const { loader, holdLoads, releaseLoads } = realLoader();
    const id = WELCOME_HARBOR_MANIFEST.regionId;
    const { dep, results, calls } = preloadDep(loader, { [id]: ['crate', 'rock', 'rope'] });
    holdLoads();
    const harness = mount({ preloadScene: dep });
    await Promise.resolve();

    harness.engine.dispose();
    expect(calls[0]!.scope.disposed).toBe(true);
    releaseLoads();

    const result = await results[0]!;
    expect(result.cancelled).toBe(true);
    expect(result.loaded).toEqual([]);
    expect(loader.stats().refs).toEqual({});
  });

  it('a preload that rejects is only logged while the scene is live, and the scene still builds', async () => {
    const harness = mount({ preloadScene: () => Promise.reject(new Error('resolver down')) });
    await expect(harness.engine.ready).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('preload failed'), expect.any(Error));
  });

  it('without a preloadScene dependency the engine preloads nothing (test doubles, older hosts)', async () => {
    const harness = mount();
    await expect(harness.engine.ready).resolves.toBeUndefined();
    harness.engine.dispose();
  });
});

describe('DEFAULT_LOCATION_ENGINE_DEPS.assets.preloadScene', () => {
  it("uses onMissing 'placeholder': an unknown scene resolves empty instead of throwing", async () => {
    const preload = DEFAULT_LOCATION_ENGINE_DEPS.assets.preloadScene;
    expect(preload).toBeTypeOf('function');
    const scope = createResourceScope('test');
    await expect(preload!('asset-adopt-01-no-such-scene', scope)).resolves.toMatchObject({
      loaded: [],
      missing: [],
      cancelled: false,
    });
    scope.dispose();
  });
});
