import {
  InstancedMesh,
  LOD,
  Mesh,
  Object3D,
  type Material,
  type Skeleton,
  type SkinnedMesh,
  type Texture,
  type WebGLRenderer,
} from 'three';
import type { ResourceScope } from '@lai/game-engine/core';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getAssetManifestEntry } from './manifest';
import { BUNDLED_ASSET_RESOLVER, type AssetResolver } from './assetResolver';
import { cloneAssetScene, containsSkinnedMesh } from './cloneAsset';
import {
  createMissingModelPlaceholder,
  disposeMissingModelPlaceholder,
  type MissingModelOptions,
} from './missingAsset';
import { configureGltfLoader, describeGltfLoadError, type Ktx2LoaderOptions } from './gltfDecoders';
import { attachKtx2Renderer, beginParse, currentKtx2Loader } from './ktx2Support';

/**
 * The runtime half of `docs/ROADMAP.md` Phase 34: loads assets through the
 * real `GLTFLoader.load()` (fetch-based) path - unlike
 * `placeholderNpcGltf.ts`'s retired `.parse()`-on-an-inline-string
 * approach, this fetches real files, cached by id so placing the same
 * asset many times (kit pieces, foliage) only parses it once. `sceneKit.ts`
 * is the only caller that should reach directly into scene construction;
 * everything else goes through `loadAsset`/`instantiateAsset` here.
 *
 * Where an id's file lives is the `AssetResolver`'s business, never this
 * file's (engine Phase 10, `assetResolver.ts`). The module-level functions
 * below are one loader bound to the bundled resolver, which is what every
 * scene uses today; `createAssetLoader` builds another over a different
 * resolver without touching a single caller.
 *
 * Release (ASSET-CACHE-01): `acquireAsset`/`acquireInstancedMesh` hold an
 * asset through the engine's `ResourceScope`, and a loader created with
 * `evictUnused: 'whenUnreferenced'` evicts and disposes an asset once its last
 * scope is disposed. The default (`never`) and the legacy calls, which pin,
 * keep the cache-forever behaviour every scene relies on today.
 */

/**
 * Download progress for one fetch. `totalBytes` is `null` when the server
 * sent no usable length, which is common for compressed or chunked responses.
 */
export type ByteProgressCallback = (loadedBytes: number, totalBytes: number | null) => void;

/**
 * Fetches and parses one glTF document. Injected so a test can count fetches.
 * `onBytes` is optional to call: a fetcher that never reports progress still
 * works, and its loads simply emit no `progress` events.
 */
export type GltfFetcher = (url: string, onBytes?: ByteProgressCallback) => Promise<GLTF>;

/**
 * What one `loadAsset` request reports to its `onEvent` observer (LAI-2106).
 * Engine-level and UI-free, so a future loading screen can aggregate them.
 *
 * - `progress`: bytes downloaded so far for the shared fetch. `fraction` is
 *   in [0, 1] when the total is known, and `null` when it is not, never
 *   `NaN` or `Infinity`. Requests that share one in-flight load all see the
 *   progress events emitted after they joined.
 * - `complete`: exactly once per request that succeeded. `fromCache` is true
 *   when the asset had already finished loading before this request.
 * - `error`: exactly once per request that failed, with the same error the
 *   returned promise rejects with.
 */
export type AssetLoadEvent =
  | {
      type: 'progress';
      assetId: string;
      loadedBytes: number;
      totalBytes: number | null;
      fraction: number | null;
    }
  | { type: 'complete'; assetId: string; fromCache: boolean }
  | {
      type: 'error';
      assetId: string;
      error: Error;
      /** True when `acquireAsset` answered the failure with a stand-in (`onMissing: 'placeholder'`). */
      placeholder?: boolean;
    };

export type AssetLoadObserver = (event: AssetLoadEvent) => void;

export interface LoadAssetOptions {
  /** Observes this request's progress, completion and failure. Optional. */
  onEvent?: AssetLoadObserver;
}

/** `acquireAsset`'s options (ASSET-FALLBACK-01). */
export interface AcquireAssetOptions extends LoadAssetOptions {
  /**
   * What a failed resolve or load gives. `reject` (default): the promise
   * rejects, as before. `placeholder`: it resolves to the TR-7a stand-in
   * (`missingAsset.ts`), owned by the scope; no asset reference is held, so a
   * later acquire retries the real model.
   */
  onMissing?: 'reject' | 'placeholder';
  /** The stand-in's size, anchor and colour; defaults to TR-7a's. */
  placeholder?: MissingModelOptions;
}

/** Resolves a url to an absolute URL when a `window.location` is available (browser and jsdom tests alike), so `GLTFLoader.load()` never depends on an implicit relative-URL base. */
function resolveUrl(url: string): string {
  if (typeof window !== 'undefined' && window.location) {
    return new URL(url, window.location.href).href;
  }
  return url;
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

/**
 * One `GLTFLoader` per fetcher, configured with the decoders this build ships
 * (`gltfDecoders.ts`, ADR-070). Uncompressed models never touch a decoder.
 */
/** A load that has not settled after this long is failed (and so evicted from the cache). */
export const DEFAULT_LOAD_TIMEOUT_MS = 120_000;

export interface GltfFetcherOptions {
  /** Fail a load that has neither finished nor failed after this many ms. */
  timeoutMs?: number;
}

export function createGltfFetcher(
  loader: GLTFLoader = configureGltfLoader(new GLTFLoader()),
  options: GltfFetcherOptions = {},
): GltfFetcher {
  const timeoutMs = options.timeoutMs ?? DEFAULT_LOAD_TIMEOUT_MS;
  return (url, onBytes) =>
    new Promise<GLTF>((resolve, reject) => {
      // The app-wide KTX2 loader (null when no renderer is attached), for this load.
      loader.setKTX2Loader(currentKtx2Loader());
      const endParse = beginParse();
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error(`asset load did not finish within ${timeoutMs} ms`));
      }, timeoutMs);
      const finish = (action: () => void) => {
        endParse();
        clearTimeout(timer);
        if (settled) return;
        settled = true;
        action();
      };
      loader.load(
        resolveUrl(url),
        (gltf) => finish(() => resolve(gltf)),
        onBytes
          ? (event: ProgressEvent) =>
              onBytes(event.loaded, event.lengthComputable ? event.total : null)
          : undefined,
        (error: unknown) => finish(() => reject(describeGltfLoadError(toError(error)))),
      );
    });
}

/** Never lets a throwing observer break a load or the other observers. */
function notify(observer: AssetLoadObserver, event: AssetLoadEvent): void {
  try {
    observer(event);
  } catch (error) {
    console.warn(`asset load observer failed for "${event.assetId}"`, error);
  }
}

function progressEvent(
  assetId: string,
  loadedBytes: number,
  totalBytes: number | null,
): AssetLoadEvent {
  const known = totalBytes !== null && Number.isFinite(totalBytes) && totalBytes > 0;
  return {
    type: 'progress',
    assetId,
    loadedBytes,
    totalBytes: known ? totalBytes : null,
    // Clamped: a compressed response's Content-Length counts compressed bytes
    // while the stream counts decoded ones, so loaded can pass total.
    fraction: known ? Math.min(1, Math.max(0, loadedBytes / totalBytes)) : null,
  };
}

function findFirstMesh(root: Object3D): Mesh | undefined {
  let found: Mesh | undefined;
  root.traverse((child) => {
    if (!found && (child as Mesh).isMesh) {
      found = child as Mesh;
    }
  });
  return found;
}

export interface InstancePlacement {
  position: { x: number; y: number; z: number };
  rotationY?: number;
  /** Non-uniform scale, e.g. stretching one `wall` kit piece to match different buildings' widths/heights. Defaults to 1 on every axis. */
  scale?: { x?: number; y?: number; z?: number };
}

/**
 * What happens to a cached asset when no scope holds it any more (item 9 of
 * the LAI-13 asset engine audit).
 *
 * - `never` (the default): the asset stays cached for the loader's lifetime,
 *   exactly as before. Disposing a scope releases its handles and nothing else.
 * - `whenUnreferenced`: when the last scope that acquired an asset is disposed,
 *   and no legacy call pinned it, the cache entry is evicted and its geometries,
 *   materials and textures are disposed. A later request loads it again.
 */
export type EvictUnusedPolicy = 'never' | 'whenUnreferenced';

export interface AssetLoaderOptions {
  evictUnused?: EvictUnusedPolicy;
}

/** A snapshot of the loader's cache, for leak measurement and diagnostics. */
export interface AssetLoaderStats {
  /** Loaded entries still cached. */
  cached: number;
  /** Loads still in flight. */
  inflight: number;
  /** Live scope handles per asset id; ids with none are left out. */
  refs: Record<string, number>;
  /** Entries evicted because no scope held them (`whenUnreferenced` only). */
  evicted: number;
  /** Geometries, materials and textures this loader has disposed. */
  disposedGpuObjects: number;
  /** Live missing-asset stand-ins handed out by `acquireAsset` (`onMissing: 'placeholder'`). */
  placeholders: number;
}

export interface PreloadAssetsOptions {
  /**
   * What a failed asset does. `'placeholder'` (the default, for child-facing
   * scenes) records its id in `missing`, warns once and carries on: the scene
   * later gets the TR-7a stand-in from `acquireAsset(id, scope, { onMissing:
   * 'placeholder' })`. `'reject'` rejects with the first failure; what had
   * loaded stays held by the scope until it is disposed.
   */
  onMissing?: 'placeholder' | 'reject';
  /** How many loads run at once; default 4. */
  concurrency?: number;
}

export interface AssetPreloadResult {
  /** Ids now held by the scope, sorted. */
  loaded: string[];
  /** Ids that failed to load, sorted (`onMissing: 'placeholder'`). Nothing is cached for them. */
  missing: string[];
  /** The scope was disposed before the preload finished; anything that loaded after was released. */
  cancelled: boolean;
}

export interface AssetLoader {
  /**
   * Loads (and caches) the raw parsed `GLTF` result for an asset id.
   * Concurrent requests share one load; a failed load is evicted so the next
   * request retries it. The asset is pinned: it is never evicted.
   */
  loadAsset(id: string, options?: LoadAssetOptions): Promise<GLTF>;
  /** A fresh, independently placeable clone of an asset's scene graph, skeleton-safe for rigged models. Pins the asset. */
  instantiateAsset(id: string, options?: LoadAssetOptions): Promise<Object3D>;
  /** Pins the asset; the caller owns the returned mesh and its cloned geometry. */
  createInstancedMeshFromAsset(
    id: string,
    placements: readonly InstancePlacement[],
  ): Promise<InstancedMesh>;
  /** Pins the asset and its low-detail variant. */
  instantiateWithLod(id: string): Promise<Object3D>;
  /**
   * A clone of the asset's scene, held by `scope`. Disposing the scope
   * releases the handle exactly once: the clone leaves its parent and a
   * rigged clone's own skeleton is disposed, while the shared geometry,
   * materials and textures stay with the cache. Under `whenUnreferenced` the
   * last release of an unpinned asset evicts and disposes it.
   *
   * Rejects without holding anything when the load fails or the scope is
   * already disposed (an `EngineError` with code `DISPOSED` from the scope).
   * With `onMissing: 'placeholder'` a failed load resolves to the TR-7a
   * stand-in instead, which the scope disposes; a disposed scope still rejects.
   */
  acquireAsset(id: string, scope: ResourceScope, options?: AcquireAssetOptions): Promise<Object3D>;
  /**
   * `createInstancedMeshFromAsset`, held by `scope`: disposing the scope
   * disposes the mesh and its cloned geometry and releases the handle.
   */
  acquireInstancedMesh(
    id: string,
    placements: readonly InstancePlacement[],
    scope: ResourceScope,
  ): Promise<InstancedMesh>;
  /**
   * Warms the cache with `ids` (deduped) and holds each one for `scope`, with
   * no clone: disposing the scope releases them, so under `whenUnreferenced`
   * an asset no other scope holds is evicted. Holding the next scene's assets
   * before disposing the previous scope keeps the shared ones loaded.
   * Never rejects for a disposed scope: it resolves with `cancelled: true`.
   */
  preloadAssets(
    ids: readonly string[],
    scope: ResourceScope,
    options?: PreloadAssetsOptions,
  ): Promise<AssetPreloadResult>;
  stats(): AssetLoaderStats;
  /**
   * Disposes every cached asset's geometries, materials and textures and
   * empties the cache, pinned or not (loader or engine teardown). Handles
   * released afterwards are harmless. Loads in flight are left to finish and
   * are cached as usual.
   */
  disposeAll(): void;
}

/** Every geometry, material and texture under `root`, each once. */
function gpuObjectsOf(root: Object3D): Set<{ dispose(): void }> {
  const found = new Set<{ dispose(): void }>();
  root.traverse((child) => {
    const mesh = child as Mesh;
    if (mesh.geometry) found.add(mesh.geometry);
    if (!mesh.material) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      found.add(material);
      for (const value of Object.values(material)) {
        if (value && (value as Texture).isTexture) found.add(value as Texture);
      }
    }
  });
  return found;
}

/** Releases what belongs to one clone only: its place in the scene and a rigged clone's own skeletons. */
function releaseClone(clone: Object3D): void {
  clone.removeFromParent();
  if (!containsSkinnedMesh(clone)) return; // a plain clone shares everything with the cache
  const skeletons = new Set<Skeleton>();
  clone.traverse((child) => {
    const skinned = child as SkinnedMesh;
    if (skinned.isSkinnedMesh && skinned.skeleton) skeletons.add(skinned.skeleton);
  });
  for (const skeleton of skeletons) skeleton.dispose();
}

export function createAssetLoader(
  resolver: AssetResolver,
  fetchGltf: GltfFetcher = createGltfFetcher(),
  loaderOptions: AssetLoaderOptions = {},
): AssetLoader {
  const evictUnused = loaderOptions.evictUnused ?? 'never';
  /**
   * One load per id (LAI-2106). A successful load stays cached until it is
   * evicted (`whenUnreferenced`, unpinned, no live handle) or `disposeAll`.
   * A failed one is removed before any caller sees the rejection, so a caller
   * that retries from its `catch` starts a fresh load. Removal only happens
   * while the map still holds *this* entry, so a stale failure or release can
   * never evict a newer entry for the same id, and nothing touches another
   * id's entry.
   */
  interface CacheEntry {
    promise: Promise<GLTF>;
    loaded: boolean;
    gltf: GLTF | null;
    /** Observers of requests still waiting on this load; cleared when it settles. */
    observers: Set<AssetLoadObserver>;
    /** Live scope handles. */
    refs: number;
    /** A legacy (scope-less) request used this entry: it is never evicted. */
    pinned: boolean;
  }
  const entriesById = new Map<string, CacheEntry>();
  let evicted = 0;
  let disposedGpuObjects = 0;
  let placeholders = 0;

  function startLoad(id: string): CacheEntry {
    const observers = new Set<AssetLoadObserver>();
    const onBytes: ByteProgressCallback = (loadedBytes, totalBytes) => {
      const event = progressEvent(id, loadedBytes, totalBytes);
      for (const observer of observers) notify(observer, event);
    };
    // The callbacks below run asynchronously, after `entry` exists.
    const promise = Promise.resolve()
      .then(() => resolver.resolve(id))
      .then((resolved) => fetchGltf(resolved.url, onBytes))
      .then(
        (gltf) => {
          entry.loaded = true;
          entry.gltf = gltf;
          observers.clear();
          return gltf;
        },
        (error: unknown) => {
          observers.clear();
          if (entriesById.get(id) === entry) entriesById.delete(id);
          throw toError(error);
        },
      );
    const entry: CacheEntry = {
      promise,
      loaded: false,
      gltf: null,
      observers,
      refs: 0,
      pinned: false,
    };
    entriesById.set(id, entry);
    return entry;
  }

  function disposeGltf(gltf: GLTF): void {
    for (const object of gpuObjectsOf(gltf.scene)) {
      object.dispose();
      disposedGpuObjects += 1;
    }
  }

  function release(id: string, entry: CacheEntry): void {
    entry.refs = Math.max(0, entry.refs - 1);
    if (
      evictUnused !== 'whenUnreferenced' ||
      entry.refs > 0 ||
      entry.pinned ||
      !entry.gltf ||
      entriesById.get(id) !== entry
    ) {
      return;
    }
    entriesById.delete(id);
    evicted += 1;
    disposeGltf(entry.gltf);
  }

  /** The shared request path. `pin` marks a legacy request, whose asset is never evicted. */
  function request(
    id: string,
    options: LoadAssetOptions | undefined,
    pin: boolean,
  ): { entry: CacheEntry; promise: Promise<GLTF> } {
    const cached = entriesById.get(id);
    const entry = cached ?? startLoad(id);
    if (pin) entry.pinned = true;
    const observer = options?.onEvent;
    if (!observer) return { entry, promise: entry.promise };

    const fromCache = cached?.loaded === true;
    if (!entry.loaded) entry.observers.add(observer);
    const promise = entry.promise.then(
      (gltf) => {
        notify(observer, { type: 'complete', assetId: id, fromCache });
        return gltf;
      },
      (error: unknown) => {
        const failure = toError(error);
        notify(observer, { type: 'error', assetId: id, error: failure });
        throw failure;
      },
    );
    return { entry, promise };
  }

  function loadAsset(id: string, options?: LoadAssetOptions): Promise<GLTF> {
    return request(id, options, true).promise;
  }

  async function instantiateAsset(id: string, options?: LoadAssetOptions): Promise<Object3D> {
    const gltf = await loadAsset(id, options);
    return cloneAssetScene(gltf.scene);
  }

  /**
   * Takes a handle on `id` for `scope`, runs `build` on the loaded asset and
   * has the scope track `teardown` plus the release, exactly once. Holds
   * nothing if the scope is already disposed, the load fails or `build` throws.
   */
  async function acquire<T>(
    id: string,
    scope: ResourceScope,
    options: LoadAssetOptions | undefined,
    build: (gltf: GLTF) => T,
    teardown: (built: T) => void,
  ): Promise<T> {
    if (scope.disposed) {
      // Let the scope raise its own DISPOSED error, without touching the cache.
      scope.track(() => undefined);
    }
    const { entry, promise } = request(id, options, false);
    entry.refs += 1;
    let built: T;
    try {
      built = build(await promise);
    } catch (error) {
      release(id, entry);
      throw error;
    }
    let released = false;
    // If the scope was disposed during the load, `track` runs this at once and throws.
    scope.track(() => {
      if (released) return;
      released = true;
      teardown(built);
      release(id, entry);
    });
    return built;
  }

  async function acquireAsset(
    id: string,
    scope: ResourceScope,
    options?: AcquireAssetOptions,
  ): Promise<Object3D> {
    const clone = (gltf: GLTF) => cloneAssetScene(gltf.scene);
    if (options?.onMissing !== 'placeholder') {
      return acquire(id, scope, options, clone, releaseClone);
    }
    const observer = options.onEvent;
    const flagged: LoadAssetOptions | undefined = observer
      ? {
          onEvent: (event) =>
            observer(event.type === 'error' ? { ...event, placeholder: true } : event),
        }
      : undefined;
    try {
      return await acquire(id, scope, flagged, clone, releaseClone);
    } catch (error) {
      if (scope.disposed) throw error; // nothing to show in a scene that is gone
      // The asset id only: never a URL, token or child data.
      console.warn(`asset "${id}" could not be loaded; showing its placeholder`);
      const box = createMissingModelPlaceholder(id, options.placeholder);
      placeholders += 1;
      let released = false;
      scope.track(() => {
        if (released) return;
        released = true;
        placeholders -= 1;
        disposeMissingModelPlaceholder(box);
      });
      return box;
    }
  }

  /**
   * Builds one `InstancedMesh` from a single-mesh kit piece placed at many
   * positions (roadmap: "instancing for repeated props") - one draw call
   * instead of one per placement, the same win the crate cluster already
   * proved with an inline `BoxGeometry` (`welcomeHarborScene.ts`), now
   * sourced from a loaded asset instead.
   *
   * Bakes the source mesh's authored node transform into the geometry
   * (`geometry.applyMatrix4(mesh.matrixWorld)`) before instancing: an
   * `InstancedMesh` consumes raw vertex data, so a non-identity transform on
   * the glTF node would otherwise be silently dropped.
   */
  function buildInstancedMesh(
    id: string,
    gltf: GLTF,
    placements: readonly InstancePlacement[],
  ): InstancedMesh {
    const sourceMesh = findFirstMesh(gltf.scene);
    if (!sourceMesh) {
      throw new Error(`asset "${id}" has no mesh to instance`);
    }
    sourceMesh.updateMatrixWorld(true);
    const geometry = sourceMesh.geometry.clone();
    geometry.applyMatrix4(sourceMesh.matrixWorld);
    const material = (
      Array.isArray(sourceMesh.material) ? sourceMesh.material[0] : sourceMesh.material
    ) as Material;

    const instanced = new InstancedMesh(geometry, material, placements.length);
    const transform = new Object3D();
    placements.forEach((placement, index) => {
      transform.position.set(placement.position.x, placement.position.y, placement.position.z);
      transform.rotation.set(0, placement.rotationY ?? 0, 0);
      transform.scale.set(
        placement.scale?.x ?? 1,
        placement.scale?.y ?? 1,
        placement.scale?.z ?? 1,
      );
      transform.updateMatrix();
      instanced.setMatrixAt(index, transform.matrix);
    });
    instanced.instanceMatrix.needsUpdate = true;
    return instanced;
  }

  async function createInstancedMeshFromAsset(
    id: string,
    placements: readonly InstancePlacement[],
  ): Promise<InstancedMesh> {
    const gltf = await loadAsset(id);
    return buildInstancedMesh(id, gltf, placements);
  }

  function acquireInstancedMesh(
    id: string,
    placements: readonly InstancePlacement[],
    scope: ResourceScope,
  ): Promise<InstancedMesh> {
    return acquire(
      id,
      scope,
      undefined,
      (gltf) => buildInstancedMesh(id, gltf, placements),
      (instanced) => {
        instanced.removeFromParent();
        instanced.geometry.dispose(); // the clone made for this mesh; the material stays shared
        instanced.dispose();
      },
    );
  }

  /**
   * Builds a `THREE.LOD` from a manifest entry's `lod` declaration (roadmap:
   * "LOD variants"), falling back to a plain instantiated asset when the
   * entry declares no lower-detail variant. Only `foliage-tree` declares one
   * in the first pack - proving the mechanism on one real case rather than
   * inventing detail levels for assets too small to benefit.
   */
  async function instantiateWithLod(id: string): Promise<Object3D> {
    const entry = getAssetManifestEntry(id);
    if (!entry.lod) {
      return instantiateAsset(id);
    }
    const [highDetail, lowDetail] = await Promise.all([
      instantiateAsset(id),
      instantiateAsset(entry.lod.lowDetailId),
    ]);
    const lod = new LOD();
    lod.addLevel(highDetail, 0);
    lod.addLevel(lowDetail, entry.lod.distanceMeters);
    return lod;
  }

  async function preloadAssets(
    ids: readonly string[],
    scope: ResourceScope,
    options: PreloadAssetsOptions = {},
  ): Promise<AssetPreloadResult> {
    const onMissing = options.onMissing ?? 'placeholder';
    const concurrency = Math.max(1, Math.floor(options.concurrency ?? 4));
    const queue = [...new Set(ids)];
    const loaded: string[] = [];
    const missing: string[] = [];
    let cancelled = false;
    let failure: { error: unknown } | undefined;
    let next = 0;
    const worker = async (): Promise<void> => {
      while (!cancelled && !failure && next < queue.length) {
        const id = queue[next++];
        try {
          // A handle with nothing built: the scope's release is the only teardown.
          await acquire(
            id,
            scope,
            undefined,
            () => undefined,
            () => undefined,
          );
          loaded.push(id);
        } catch (error) {
          if (scope.disposed) {
            cancelled = true; // acquire already released anything that finished late
          } else if (onMissing === 'reject') {
            failure = { error };
          } else {
            // The asset id only: never a URL, token or child data.
            console.warn(`asset "${id}" could not be preloaded; it will show its placeholder`);
            missing.push(id);
          }
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker));
    if (failure) throw toError(failure.error);
    return {
      loaded: loaded.sort(),
      missing: missing.sort(),
      cancelled: cancelled || scope.disposed,
    };
  }

  function stats(): AssetLoaderStats {
    let cached = 0;
    let inflight = 0;
    const refs: Record<string, number> = {};
    for (const [id, entry] of entriesById) {
      if (entry.loaded) cached += 1;
      else inflight += 1;
      if (entry.refs > 0) refs[id] = entry.refs;
    }
    return { cached, inflight, refs, evicted, disposedGpuObjects, placeholders };
  }

  function disposeAll(): void {
    for (const [id, entry] of [...entriesById]) {
      if (!entry.gltf) continue; // in flight: left to finish
      entriesById.delete(id);
      disposeGltf(entry.gltf);
    }
  }

  return {
    loadAsset,
    instantiateAsset,
    createInstancedMeshFromAsset,
    instantiateWithLod,
    acquireAsset,
    acquireInstancedMesh,
    preloadAssets,
    stats,
    disposeAll,
  };
}

/** The one `GLTFLoader` behind the bundled asset loader (shared cache below). */
const bundledGltfLoader = configureGltfLoader(new GLTFLoader());
const bundledLoader = createAssetLoader(
  BUNDLED_ASSET_RESOLVER,
  createGltfFetcher(bundledGltfLoader),
);

/**
 * Gives every game loader KTX2 support for `renderer` (ADR-070). Returns the
 * detach. A thin name over `ktx2Support.attachKtx2Renderer`: the KTX2 loader
 * is app-wide and reference counted, so the bundled loader, every
 * `createAssetLoader` (region play, published Django models) and the NPC
 * loader all decode KTX2 while any renderer is attached.
 */
export function enableKtx2Textures(
  renderer: WebGLRenderer | unknown,
  options: Ktx2LoaderOptions = {},
): () => void {
  return attachKtx2Renderer(renderer, options);
}

export const loadAsset = bundledLoader.loadAsset;
export const instantiateAsset = bundledLoader.instantiateAsset;
export const createInstancedMeshFromAsset = bundledLoader.createInstancedMeshFromAsset;
export const instantiateWithLod = bundledLoader.instantiateWithLod;
/** Scope-held handles on the bundled loader (its policy is `never`, so nothing is evicted). */
export const acquireAsset = bundledLoader.acquireAsset;
export const acquireInstancedMesh = bundledLoader.acquireInstancedMesh;
/** Scope-held cache warming on the bundled loader; `scenePreload.ts` builds `preloadScene` on it. */
export const preloadAssets = bundledLoader.preloadAssets;
/** The bundled loader's cache snapshot, for leak measurement. */
export const assetLoaderStats = bundledLoader.stats;
