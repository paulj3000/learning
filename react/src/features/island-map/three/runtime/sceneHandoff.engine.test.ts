// @vitest-environment jsdom
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createResourceScope, type ResourceScope } from '@lai/game-engine/core';
import { createAssetLoader, type GltfFetcher } from '../assets/assetLoader';
import type { AssetResolver } from '../assets/assetResolver';
import { preloadScene, type ScenePreloadResult } from '../assets/scenePreload';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';
import { sceneIdForHref } from './portals';
import {
  HANDOFF_TTL_MS,
  beginSceneHandoff,
  pendingSceneHandoff,
  resetSceneHandoffForTests,
  settleSceneHandoff,
} from './sceneHandoff';
import { mount } from './testing/engineHarness';

/**
 * NAV-ENGINE-PRELOAD-01: a portal transition follows the Asset Engine's pattern,
 * `await preloadScene(nextId, nextScope)`, then `previousScope.dispose()`. The handoff scope
 * holds the next scene's assets from the click until the next scene holds its own, so an asset
 * both scenes use never drops to zero handles while the route changes.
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

const HARBOR = WELCOME_HARBOR_MANIFEST.regionId;

let warn: ReturnType<typeof vi.spyOn>;
let timers: { callback: () => void; ms: number; cleared: boolean }[];
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  timers = [];
  resetSceneHandoffForTests({
    setTimeout: (callback, ms) => {
      const timer = { callback, ms, cleared: false };
      timers.push(timer);
      return timer;
    },
    clearTimeout: (handle) => {
      (handle as { cleared: boolean }).cleared = true;
    },
  });
});
afterEach(() => {
  resetSceneHandoffForTests();
  warn.mockRestore();
});

describe('scene transition preload handoff (NAV-ENGINE-PRELOAD-01)', () => {
  it('keeps an asset both scenes use held through the transition, then hands it to the next scene', async () => {
    const { loader } = realLoader();
    const { dep, results } = preloadDep(loader, {
      'castle-room': ['crate', 'lamp'],
      [HARBOR]: ['crate', 'rock'],
    });
    // The scene the child is in holds its assets.
    const leaving = createResourceScope('location-assets');
    await dep('castle-room', leaving);
    expect(loader.stats().refs).toEqual({ crate: 1, lamp: 1 });

    // The child follows a portal to the harbor: the handoff starts warming it.
    beginSceneHandoff(HARBOR, dep);
    expect(pendingSceneHandoff()).toBe(HARBOR);
    await results[1];
    // The route changes: the old scene is disposed. `crate` never reaches zero.
    leaving.dispose();
    expect(loader.stats().refs).toEqual({ crate: 1, rock: 1 });

    // The harbor scene builds, preloads into its own scope, and settles the handoff.
    const harness = mount({ preloadScene: dep });
    await results[2];
    await Promise.resolve();
    expect(pendingSceneHandoff()).toBeNull();
    expect(loader.stats().refs).toEqual({ crate: 1, rock: 1 });

    harness.engine.dispose();
    expect(loader.stats().refs).toEqual({});
  });

  it('a scene without a preload dependency settles any handoff at once', () => {
    const { loader } = realLoader();
    const { dep } = preloadDep(loader, { [HARBOR]: [] });
    beginSceneHandoff(HARBOR, dep);
    mount();
    expect(pendingSceneHandoff()).toBeNull();
  });

  it('is idempotent for the same scene and replaces a handoff for another', async () => {
    const { loader } = realLoader();
    const { dep, calls } = preloadDep(loader, { a: ['crate'], b: ['rock'] });
    beginSceneHandoff('a', dep);
    beginSceneHandoff('a', dep);
    expect(calls).toHaveLength(1);
    beginSceneHandoff('b', dep);
    expect(calls).toHaveLength(2);
    expect(calls[0]!.scope.disposed).toBe(true);
    expect(pendingSceneHandoff()).toBe('b');
    expect(timers[0]!.cleared).toBe(true);
  });

  it("a scene settles only its own handoff, never the warm-up for the child's next portal", () => {
    const { loader } = realLoader();
    const { dep, calls } = preloadDep(loader, { a: ['crate'], b: ['rock'] });
    beginSceneHandoff('b', dep);
    // Scene a's own preload finishes late, after the child already chose the portal to b.
    settleSceneHandoff('a');
    expect(pendingSceneHandoff()).toBe('b');
    expect(calls[0]!.scope.disposed).toBe(false);
    settleSceneHandoff('b');
    expect(pendingSceneHandoff()).toBeNull();
    expect(calls[0]!.scope.disposed).toBe(true);
  });

  it('frees a handoff nobody settles after its time-to-live (a cancelled transition)', async () => {
    const { loader } = realLoader();
    const { dep, calls, results } = preloadDep(loader, { a: ['crate'] });
    beginSceneHandoff('a', dep);
    await results[0];
    expect(loader.stats().refs).toEqual({ crate: 1 });
    expect(timers[0]!.ms).toBe(HANDOFF_TTL_MS);
    timers[0]!.callback();
    expect(calls[0]!.scope.disposed).toBe(true);
    expect(pendingSceneHandoff()).toBeNull();
    expect(loader.stats().refs).toEqual({});
  });

  it('only logs a rejected preload, and does nothing without a preload or a scene', async () => {
    beginSceneHandoff('a', () => Promise.reject(new Error('resolver down')));
    await Promise.resolve();
    await Promise.resolve();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('preload failed'), expect.any(Error));
    settleSceneHandoff();
    beginSceneHandoff('a', undefined);
    beginSceneHandoff('', () => Promise.resolve());
    expect(pendingSceneHandoff()).toBeNull();
    settleSceneHandoff();
  });

  it('warms only an href that opens a source 3D scene', () => {
    expect(sceneIdForHref('/island/child-1/explore/welcome-harbor')).toBe(HARBOR);
    expect(
      sceneIdForHref('/island/child-1/explore/storykeeper-castle?from=castle-writing-room'),
    ).toBe('storykeeper-castle');
    expect(sceneIdForHref('/island/child-1/explore/treasure-rush-cove')).toBeNull();
    expect(sceneIdForHref('/island/child-1/locations/storykeeper-castle')).toBeNull();
    expect(sceneIdForHref('/island/child-1/explore/../admin')).toBeNull();
    expect(sceneIdForHref('https://example.invalid/island/c/explore/welcome-harbor')).toBeNull();
  });
});
