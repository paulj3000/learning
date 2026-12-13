// @vitest-environment jsdom
/**
 * LAI-16: every server-built realm, entered, left and entered again, the way region play loads it
 * (`LocationWorldPage` -> `regionAssetsFor` -> `engineAssetsFrom`): one resolver and one real
 * asset loader per visit, the manifest built from the realm's own seed data (`SERVER_REALMS`), and
 * the region-play scene extension.
 *
 * `realmLeaveRevisit.engine.test.ts` (#436) covers the 8 source-controlled realms, which share
 * the bundled loader and preload by scene id. A server-built realm does neither: it has no scene
 * asset index entry, and each visit gets a fresh loader so a newly published default is picked up
 * on re-entry. So, per realm:
 * - Enter: the realm's models load, and its instanced pieces are held by the engine.
 * - Leave: every handle is released, nothing is in flight, and the scene is empty.
 * - Revisit: the new visit's loader fetches the realm again (nothing comes from the old visit),
 *   the old loader is not touched, and leaving again releases everything.
 * - Leave mid-load: models that arrive after the child left are released, not kept.
 *
 * This file builds each visit's loader itself. That `regionAssetsFor` makes a new one on every call
 * is covered by `regionAssets.test.ts` ("gives every visit its own loader").
 */
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  publishRegionCheckpoints,
  unpublishRegionCheckpoints,
} from '../../features/discovery/checkpoints';
import { regionPlaySceneExtension } from '../../features/island-map/three/extensions/regionPlay/regionPlayScene';
import {
  createAssetLoader,
  type GltfFetcher,
} from '../../features/island-map/three/assets/assetLoader';
import type { AssetResolver } from '../../features/island-map/three/assets/assetResolver';
import { mount } from '../../features/island-map/three/runtime/testing/engineHarness';
import { engineAssetsFrom } from '../../features/region-play/regionAssets';
import type { BuiltRegion } from '../../features/region-play/regionManifest';
import { SERVER_REALMS } from './serverRealms';

const resolver: AssetResolver = {
  resolve: (id) => Promise.resolve({ id, url: `/test/${id}.glb`, source: 'PUBLISHED' }),
};

const idOf = (url: string) => url.slice('/test/'.length, -'.glb'.length);

function gltf(): GLTF {
  const scene = new Group();
  scene.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
  return { scene, animations: [] } as unknown as GLTF;
}

/** One visit: its own loader, as `regionAssetsFor` makes per visit. `hold` defers every fetch. */
function visit(built: BuiltRegion, options: { hold?: boolean } = {}) {
  const waiting: (() => void)[] = [];
  const fetchGltf = vi.fn<GltfFetcher>(
    () =>
      new Promise<GLTF>((resolve) => {
        if (options.hold) waiting.push(() => resolve(gltf()));
        else resolve(gltf());
      }),
  );
  const loader = createAssetLoader(resolver, fetchGltf);
  const assets = engineAssetsFrom(loader);
  const harness = mount({
    manifest: built.manifest,
    extensions: [regionPlaySceneExtension],
    loadModel: assets.loadModel,
    instanced: assets.instanced,
    withLod: assets.withLod,
  });
  harness.runFrames(1);
  const scene = harness.scene(); // the engine's scene, kept to inspect it after leaving
  const fetched = () => new Set(fetchGltf.mock.calls.map(([url]) => idOf(url)));
  const release = async () => {
    for (const resolve of waiting.splice(0)) resolve();
    await harness.engine.ready.catch(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return { harness, scene, loader, fetchGltf, fetched, release };
}

/** Exact: `toMatchObject({ refs: {} })` would accept any `refs` (#436). */
function expectReleased(loader: ReturnType<typeof createAssetLoader>) {
  expect(loader.stats().refs).toEqual({});
  expect(loader.stats().inflight).toBe(0);
}

const built = new Map<string, BuiltRegion>();

beforeAll(async () => {
  const regions = await Promise.all(SERVER_REALMS.map((realm) => realm.build()));
  SERVER_REALMS.forEach((realm, index) => built.set(realm.id, regions[index]!));
}, 60_000);

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(() => {
  for (const regionId of new Set(SERVER_REALMS.map((realm) => realm.regionId))) {
    unpublishRegionCheckpoints(regionId);
  }
});

describe.each(SERVER_REALMS.map((realm) => [realm.id, realm] as const))(
  'server realm %s: enter, leave and revisit',
  (_id, realm) => {
    const region = () => {
      const result = built.get(realm.id)!;
      publishRegionCheckpoints(realm.regionId, result.checkpoints);
      return result;
    };

    it('loads its models, holds its instanced pieces, and releases everything on leaving', async () => {
      const first = visit(region());
      await first.harness.engine.ready;
      expect(first.fetched().size).toBeGreaterThan(0);
      expect(first.scene.children.length).toBeGreaterThan(0);
      const held = Object.keys(first.loader.stats().refs);
      expect(held.length).toBeGreaterThan(0); // the ground tiles, at least, are instanced

      first.harness.engine.dispose();
      expectReleased(first.loader);
      expect(first.scene.children).toEqual([]);
    });

    it('a revisit loads the realm again through its own loader and releases again', async () => {
      const first = visit(region());
      await first.harness.engine.ready;
      first.harness.engine.dispose();
      const firstFetches = first.fetchGltf.mock.calls.length;

      const second = visit(region());
      await second.harness.engine.ready;
      // A fresh loader per visit: everything is asked for again, so a newly published default
      // shows on re-entry, and the left visit's loader is never used.
      expect([...second.fetched()].sort()).toEqual([...first.fetched()].sort());
      expect(first.fetchGltf.mock.calls.length).toBe(firstFetches);
      expectReleased(first.loader);

      second.harness.engine.dispose();
      expectReleased(second.loader);
      expect(second.scene.children).toEqual([]);
    });

    it('models that arrive after the child left are released, not kept', async () => {
      const early = visit(region(), { hold: true });
      await vi.waitFor(() => expect(early.fetchGltf).toHaveBeenCalled());
      early.harness.engine.dispose();
      await early.release();

      expectReleased(early.loader);
      expect(early.scene.children).toEqual([]);
    });
  },
);
