import {
  Bone,
  BoxGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Skeleton,
  SkinnedMesh,
  Texture,
} from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it, vi } from 'vitest';
import { createResourceScope } from '@lai/game-engine/core';
import { createAssetLoader, type AssetLoaderOptions, type GltfFetcher } from './assetLoader';
import type { AssetResolver } from './assetResolver';

/**
 * Item 9 of the LAI-13 asset engine audit: scope-held handles, reference
 * counts, opt-in eviction with GPU disposal, stats and `disposeAll`, built on
 * the engine's `ResourceScope` (game/src/core/resources.ts).
 */

const resolver: AssetResolver = {
  resolve: (id) => Promise.resolve({ id, url: `/test/${id}.glb`, source: 'BUNDLED' }),
};

interface GpuSpies {
  geometry: ReturnType<typeof vi.spyOn>;
  material: ReturnType<typeof vi.spyOn>;
  texture: ReturnType<typeof vi.spyOn>;
}

/** A one-mesh asset with a textured material, with spies on every `dispose`. */
function texturedGltf(): { gltf: GLTF; spies: GpuSpies } {
  const geometry = new BoxGeometry();
  const texture = new Texture();
  const material = new MeshStandardMaterial({ map: texture });
  const scene = new Group();
  // Two meshes share the geometry and material: each must still be disposed once.
  scene.add(new Mesh(geometry, material), new Mesh(geometry, material));
  const spies = {
    geometry: vi.spyOn(geometry, 'dispose'),
    material: vi.spyOn(material, 'dispose'),
    texture: vi.spyOn(texture, 'dispose'),
  };
  return { gltf: { scene, animations: [] } as unknown as GLTF, spies };
}

/** A fetcher that returns a fresh textured asset per call and remembers each one. */
function countingFetcher() {
  const loads: { url: string; spies: GpuSpies; gltf: GLTF }[] = [];
  const fetchGltf = vi.fn<GltfFetcher>((url) => {
    const { gltf, spies } = texturedGltf();
    loads.push({ url, spies, gltf });
    return Promise.resolve(gltf);
  });
  return { fetchGltf, loads };
}

function setup(options: AssetLoaderOptions = {}) {
  const { fetchGltf, loads } = countingFetcher();
  return { loader: createAssetLoader(resolver, fetchGltf, options), fetchGltf, loads };
}

function expectDisposedTimes(spies: GpuSpies, times: number) {
  expect(spies.geometry).toHaveBeenCalledTimes(times);
  expect(spies.material).toHaveBeenCalledTimes(times);
  expect(spies.texture).toHaveBeenCalledTimes(times);
}

describe('defaults: nothing about existing behaviour changes', () => {
  it("a realm unmount (scope dispose) under 'never' leaves the cache intact", async () => {
    const { loader, fetchGltf, loads } = setup(); // the default policy
    const realm = createResourceScope('realm');
    const clone = await loader.acquireAsset('rock', realm);
    const parent = new Group();
    parent.add(clone);
    expect(loader.stats().refs).toEqual({ rock: 1 });

    realm.dispose();

    expect(clone.parent).toBeNull(); // the handle let go of its clone
    expect(loader.stats()).toEqual({
      cached: 1,
      inflight: 0,
      refs: {},
      evicted: 0,
      disposedGpuObjects: 0,
      placeholders: 0,
    });
    expectDisposedTimes(loads[0].spies, 0);
    // The same parsed asset is served again without a second fetch.
    await expect(loader.loadAsset('rock')).resolves.toBe(loads[0].gltf);
    expect(fetchGltf).toHaveBeenCalledTimes(1);
  });

  it('legacy calls pin permanently, even under whenUnreferenced', async () => {
    const { loader, loads } = setup({ evictUnused: 'whenUnreferenced' });
    await loader.instantiateAsset('rock'); // legacy: pins
    const scope = createResourceScope('realm');
    await loader.acquireAsset('rock', scope);
    scope.dispose();
    expect(loader.stats().cached).toBe(1);
    expect(loader.stats().evicted).toBe(0);
    expectDisposedTimes(loads[0].spies, 0);
  });

  it.each([
    ['loadAsset', (l: ReturnType<typeof setup>['loader']) => l.loadAsset('rock')],
    [
      'createInstancedMeshFromAsset',
      (l: ReturnType<typeof setup>['loader']) =>
        l.createInstancedMeshFromAsset('rock', [{ position: { x: 0, y: 0, z: 0 } }]),
    ],
  ])('%s pins too', async (_name, legacy) => {
    const { loader } = setup({ evictUnused: 'whenUnreferenced' });
    await legacy(loader);
    const scope = createResourceScope('realm');
    await loader.acquireAsset('rock', scope);
    scope.dispose();
    expect(loader.stats().cached).toBe(1);
  });
});

describe('whenUnreferenced: eviction and GPU release', () => {
  it('keeps the asset while any scope holds it, then disposes every GPU object exactly once', async () => {
    const { loader, fetchGltf, loads } = setup({ evictUnused: 'whenUnreferenced' });
    const a = createResourceScope('a');
    const b = createResourceScope('b');
    await loader.acquireAsset('rock', a);
    await loader.acquireAsset('rock', b);
    expect(fetchGltf).toHaveBeenCalledTimes(1);
    expect(loader.stats().refs).toEqual({ rock: 2 });

    a.dispose();
    expect(loader.stats().cached).toBe(1);
    expectDisposedTimes(loads[0].spies, 0);

    b.dispose();
    expect(loader.stats()).toEqual({
      cached: 0,
      inflight: 0,
      refs: {},
      evicted: 1,
      disposedGpuObjects: 3, // one geometry, one material, one texture
      placeholders: 0,
    });
    expectDisposedTimes(loads[0].spies, 1);

    b.dispose(); // a second dispose is a no-op
    expectDisposedTimes(loads[0].spies, 1);
  });

  it('reloads an evicted asset on the next request', async () => {
    const { loader, fetchGltf, loads } = setup({ evictUnused: 'whenUnreferenced' });
    const first = createResourceScope('first');
    await loader.acquireAsset('rock', first);
    first.dispose();
    const second = createResourceScope('second');
    await loader.acquireAsset('rock', second);
    expect(fetchGltf).toHaveBeenCalledTimes(2);
    expect(loads[1].gltf).not.toBe(loads[0].gltf);
    expect(loader.stats().refs).toEqual({ rock: 1 });
  });

  it('acquires made during a load join it and each hold a reference', async () => {
    let finish: (gltf: GLTF) => void = () => undefined;
    const fetchGltf = vi.fn<GltfFetcher>(
      () =>
        new Promise<GLTF>((resolve) => {
          finish = resolve;
        }),
    );
    const loader = createAssetLoader(resolver, fetchGltf, { evictUnused: 'whenUnreferenced' });
    const a = createResourceScope('a');
    const b = createResourceScope('b');
    const pending = [loader.acquireAsset('rock', a), loader.acquireAsset('rock', b)];
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(loader.stats()).toMatchObject({ inflight: 1, refs: { rock: 2 } });
    finish(texturedGltf().gltf);
    const [cloneA, cloneB] = await Promise.all(pending);
    expect(cloneA).not.toBe(cloneB);
    expect(fetchGltf).toHaveBeenCalledTimes(1);
    a.dispose();
    expect(loader.stats().cached).toBe(1);
    b.dispose();
    expect(loader.stats().cached).toBe(0);
  });

  it('only evicts the asset whose last handle went', async () => {
    const { loader } = setup({ evictUnused: 'whenUnreferenced' });
    const rock = createResourceScope('rock');
    const tree = createResourceScope('tree');
    await loader.acquireAsset('rock', rock);
    await loader.acquireAsset('tree', tree);
    rock.dispose();
    expect(loader.stats()).toMatchObject({ cached: 1, refs: { tree: 1 }, evicted: 1 });
  });
});

describe('failures hold nothing', () => {
  it('a failed load leaves no reference and no entry', async () => {
    const fetchGltf = vi.fn<GltfFetcher>(() => Promise.reject(new Error('missing')));
    const loader = createAssetLoader(resolver, fetchGltf, { evictUnused: 'whenUnreferenced' });
    const scope = createResourceScope('realm');
    await expect(loader.acquireAsset('rock', scope)).rejects.toThrow('missing');
    expect(loader.stats()).toMatchObject({ cached: 0, inflight: 0 });
    expect(loader.stats().refs).toEqual({}); // toMatchObject's {} matches any refs
    expect(scope.count()).toBe(0);
  });

  it('an already-disposed scope is refused before any load starts', async () => {
    const { loader, fetchGltf } = setup();
    const scope = createResourceScope('gone');
    scope.dispose();
    await expect(loader.acquireAsset('rock', scope)).rejects.toMatchObject({ code: 'DISPOSED' });
    expect(fetchGltf).not.toHaveBeenCalled();
    expect(loader.stats().refs).toEqual({});
  });

  it('a scope disposed during the load releases the handle as soon as the load lands', async () => {
    let finish: (gltf: GLTF) => void = () => undefined;
    const fetchGltf = vi.fn<GltfFetcher>(
      () =>
        new Promise<GLTF>((resolve) => {
          finish = resolve;
        }),
    );
    const loader = createAssetLoader(resolver, fetchGltf, { evictUnused: 'whenUnreferenced' });
    const scope = createResourceScope('realm');
    const pending = loader.acquireAsset('rock', scope);
    for (let i = 0; i < 5; i++) await Promise.resolve();
    scope.dispose();
    const { gltf, spies } = texturedGltf();
    finish(gltf);
    await expect(pending).rejects.toMatchObject({ code: 'DISPOSED' });
    expect(loader.stats()).toMatchObject({ cached: 0, evicted: 1 });
    expect(loader.stats().refs).toEqual({}); // toMatchObject's {} matches any refs
    expectDisposedTimes(spies, 1);
  });
});

describe('acquireInstancedMesh', () => {
  it('disposes its own geometry clone and mesh, never the shared material', async () => {
    const { loader, loads } = setup(); // 'never'
    const scope = createResourceScope('realm');
    const instanced = await loader.acquireInstancedMesh(
      'rock',
      [{ position: { x: 0, y: 0, z: 0 } }, { position: { x: 1, y: 0, z: 0 } }],
      scope,
    );
    const ownGeometry = vi.spyOn(instanced.geometry, 'dispose');
    const mesh = vi.spyOn(instanced, 'dispose');
    expect(instanced.count).toBe(2);
    scope.dispose();
    expect(ownGeometry).toHaveBeenCalledTimes(1);
    expect(mesh).toHaveBeenCalledTimes(1);
    expectDisposedTimes(loads[0].spies, 0); // the cached source is untouched
    expect(loader.stats().refs).toEqual({});
  });
});

describe('rigged clones', () => {
  it("disposes a skinned clone's own skeleton and never the cached one", async () => {
    const bone = new Bone();
    const sourceSkeleton = new Skeleton([bone]);
    const skinned = new SkinnedMesh(new BoxGeometry(), new MeshStandardMaterial());
    skinned.add(bone);
    skinned.bind(sourceSkeleton);
    const scene = new Group();
    scene.add(skinned);
    const fetchGltf = vi.fn<GltfFetcher>(() =>
      Promise.resolve({ scene, animations: [] } as unknown as GLTF),
    );
    const loader = createAssetLoader(resolver, fetchGltf);
    const sourceDispose = vi.spyOn(sourceSkeleton, 'dispose');
    const scope = createResourceScope('realm');
    const clone = await loader.acquireAsset('npc', scope);
    let cloneSkeleton: Skeleton | undefined;
    clone.traverse((child) => {
      if ((child as SkinnedMesh).isSkinnedMesh) cloneSkeleton = (child as SkinnedMesh).skeleton;
    });
    expect(cloneSkeleton).toBeDefined();
    expect(cloneSkeleton).not.toBe(sourceSkeleton);
    const cloneDispose = vi.spyOn(cloneSkeleton as Skeleton, 'dispose');
    scope.dispose();
    expect(cloneDispose).toHaveBeenCalledTimes(1);
    expect(sourceDispose).not.toHaveBeenCalled();
  });
});

describe('disposeAll', () => {
  it('disposes every cached asset, pinned or held, and later releases are harmless', async () => {
    const { loader, loads } = setup({ evictUnused: 'whenUnreferenced' });
    await loader.loadAsset('rock'); // pinned
    const scope = createResourceScope('realm');
    await loader.acquireAsset('tree', scope); // held
    loader.disposeAll();
    expect(loader.stats()).toMatchObject({ cached: 0, disposedGpuObjects: 6 });
    expectDisposedTimes(loads[0].spies, 1);
    expectDisposedTimes(loads[1].spies, 1);
    scope.dispose(); // the entry is gone: nothing is disposed twice
    expectDisposedTimes(loads[1].spies, 1);
    expect(loader.stats().evicted).toBe(0);
  });
});
