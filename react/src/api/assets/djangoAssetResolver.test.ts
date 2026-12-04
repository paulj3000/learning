import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Group } from 'three';
import type { ApiClient } from '../client';
import { ApiError } from '../errors';
import { createAssetLoader } from '../../features/island-map/three/assets/assetLoader';
import { BUNDLED_ASSET_RESOLVER } from '../../features/island-map/three/assets/assetResolver';
import {
  createDjangoAssetResolver,
  reportAssetResolutionIssue,
  type AssetResolutionIssue,
} from './djangoAssetResolver';

const NOW = Date.parse('2026-10-25T12:00:00Z');
const LATER = '2026-10-25T13:00:00Z';

function resolved(
  ref: string,
  url = `/api/v1/asset-files/token-${ref}/model.glb`,
  expires = LATER,
) {
  return { ref, id: ref.split('@')[0], status: 'resolved', url, urlExpiresAt: expires };
}

function fakeClient(answer: (path: string) => unknown) {
  const request = vi.fn(async (_method: string, path: string) => ({
    status: 200,
    data: answer(path),
  }));
  return { client: { request } as unknown as ApiClient, request };
}

function idsOf(path: string): string[] {
  return decodeURIComponent(path.split('?ids=')[1] ?? '').split(',');
}

function echoAll(path: string) {
  return { assets: idsOf(path).map((id) => resolved(id)) };
}

describe('createDjangoAssetResolver', () => {
  it('resolves published assets to their delivery URL', async () => {
    const { client } = fakeClient(() => ({ assets: [resolved('npc-pip')] }));
    const resolver = createDjangoAssetResolver({ client, childId: 'child-1', now: () => NOW });
    await expect(resolver.resolve('npc-pip')).resolves.toEqual({
      id: 'npc-pip',
      url: '/api/v1/asset-files/token-npc-pip/model.glb',
      source: 'PUBLISHED',
      family: 'model',
      format: 'glb',
    });
  });

  it('batches the ids a scene asks for in one tick into one request', async () => {
    const { client, request } = fakeClient(echoAll);
    const resolver = createDjangoAssetResolver({ client, childId: 'child-1', now: () => NOW });
    const ids = ['npc-pip', 'rock', 'npc-pip', 'treasure-chest'];
    await Promise.all(ids.map((id) => resolver.resolve(id)));
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0]?.[1]).toBe(
      'children/child-1/assets/?ids=npc-pip,rock,treasure-chest',
    );
  });

  it('splits more than 100 ids into several requests', async () => {
    const { client, request } = fakeClient(echoAll);
    const resolver = createDjangoAssetResolver({ client, childId: 'c', now: () => NOW });
    const ids = Array.from({ length: 150 }, (_, i) => `prop-${i}`);
    await Promise.all(ids.map((id) => resolver.resolve(id)));
    expect(request).toHaveBeenCalledTimes(2);
    expect(idsOf(request.mock.calls[0]?.[1] ?? '')).toHaveLength(100);
  });

  it('reuses an answer until its URL is close to expiring, then resolves again', async () => {
    let clock = NOW;
    const { client, request } = fakeClient(() => ({ assets: [resolved('npc-pip')] }));
    const resolver = createDjangoAssetResolver({ client, childId: 'c', now: () => clock });
    await resolver.resolve('npc-pip');
    clock = NOW + 30 * 60_000;
    await resolver.resolve('npc-pip');
    expect(request).toHaveBeenCalledTimes(1);
    clock = Date.parse(LATER) - 30_000; // within 60 s of expiry
    await resolver.resolve('npc-pip');
    expect(request).toHaveBeenCalledTimes(2);
  });

  it.each(['unavailable', 'retired'])('falls back to the bundled file when %s', async (status) => {
    const { client } = fakeClient(() => ({ assets: [{ ref: 'npc-pip', id: 'npc-pip', status }] }));
    const resolver = createDjangoAssetResolver({ client, childId: 'c', now: () => NOW });
    const bundled = await BUNDLED_ASSET_RESOLVER.resolve('npc-pip');
    await expect(resolver.resolve('npc-pip')).resolves.toEqual(bundled);
  });

  it('rejects an id nobody knows: the loader failure path placeholders handle', async () => {
    const { client } = fakeClient(() => ({
      assets: [{ ref: 'no-such', id: 'no-such', status: 'unavailable' }],
    }));
    const resolver = createDjangoAssetResolver({ client, childId: 'c', now: () => NOW });
    await expect(resolver.resolve('no-such')).rejects.toThrow();
  });

  it('keeps the game on bundled files when the API fails, and retries later', async () => {
    const request = vi
      .fn()
      .mockRejectedValueOnce(new ApiError('network'))
      .mockResolvedValueOnce({ status: 200, data: { assets: [resolved('npc-pip')] } });
    const resolver = createDjangoAssetResolver({
      client: { request } as unknown as ApiClient,
      childId: 'c',
      now: () => NOW,
    });
    expect((await resolver.resolve('npc-pip')).source).toBe('BUNDLED');
    expect((await resolver.resolve('npc-pip')).source).toBe('PUBLISHED');
  });

  it.each([
    'javascript:alert(1)',
    'http://cdn.example.test/model.glb',
    '//evil.example/model.glb',
    'data:model/gltf-binary;base64,AAAA',
  ])('never hands the loader an unsafe URL (%s)', async (url) => {
    const { client } = fakeClient(() => ({ assets: [resolved('npc-pip', url)] }));
    const resolver = createDjangoAssetResolver({ client, childId: 'c', now: () => NOW });
    expect((await resolver.resolve('npc-pip')).source).toBe('BUNDLED');
  });

  it('accepts presigned https URLs and prefixes same-origin paths with the API base', async () => {
    const { client } = fakeClient(() => ({
      assets: [resolved('npc-pip', 'https://bucket.example/x?sig=1'), resolved('rock')],
    }));
    const resolver = createDjangoAssetResolver({
      client,
      childId: 'c',
      baseUrl: 'https://api.example.test',
      now: () => NOW,
    });
    expect((await resolver.resolve('npc-pip')).url).toBe('https://bucket.example/x?sig=1');
    expect((await resolver.resolve('rock')).url).toBe(
      'https://api.example.test/api/v1/asset-files/token-rock/model.glb',
    );
  });

  it('plugs into the existing LAI-2106 loader and its cache unchanged', async () => {
    const { client, request } = fakeClient(() => ({ assets: [resolved('npc-pip')] }));
    const resolver = createDjangoAssetResolver({ client, childId: 'c', now: () => NOW });
    const fetched: string[] = [];
    const loader = createAssetLoader(resolver, async (url) => {
      fetched.push(url);
      return { scene: new Group(), animations: [] } as unknown as GLTF;
    });
    await Promise.all([loader.loadAsset('npc-pip'), loader.loadAsset('npc-pip')]);
    await loader.loadAsset('npc-pip');
    expect(fetched).toHaveLength(1);
    expect(fetched[0]).toContain('/api/v1/asset-files/token-npc-pip/model.glb');
    expect(request).toHaveBeenCalledTimes(1);
  });
});

describe('createDjangoAssetResolver: why an id fell back (TR-10)', () => {
  function collecting() {
    const issues: AssetResolutionIssue[] = [];
    return { issues, onIssue: (issue: AssetResolutionIssue) => issues.push(issue) };
  }

  it('reports a missing publication as not-published, never as a failure', async () => {
    const { client } = fakeClient(() => ({
      assets: [
        { ref: 'npc-pip', id: 'npc-pip', status: 'unavailable' },
        { ref: 'old-boat', id: 'old-boat', status: 'retired' },
        resolved('rock', 'http://insecure.example/rock.glb'),
        resolved('treasure-chest'),
      ],
    }));
    const { issues, onIssue } = collecting();
    const resolver = createDjangoAssetResolver({ client, childId: 'c', now: () => NOW, onIssue });
    await Promise.allSettled(
      ['npc-pip', 'old-boat', 'rock', 'treasure-chest'].map((id) => resolver.resolve(id)),
    );
    expect(issues).toEqual([
      { kind: 'not-published', id: 'npc-pip', status: 'unavailable' },
      { kind: 'not-published', id: 'old-boat', status: 'retired' },
      { kind: 'not-published', id: 'rock', status: 'unusable' },
    ]);
  });

  it.each([
    new ApiError('unauthenticated', { status: 401 }),
    new ApiError('not_found', { status: 404 }),
    new ApiError('network'),
  ])(
    'reports a failed request with its error, then still plays on bundled files',
    async (error) => {
      const request = vi.fn().mockRejectedValue(error);
      const { issues, onIssue } = collecting();
      const resolver = createDjangoAssetResolver({
        client: { request } as unknown as ApiClient,
        childId: 'c',
        now: () => NOW,
        onIssue,
      });
      const [pip, chest] = await Promise.all([
        resolver.resolve('npc-pip'),
        resolver.resolve('treasure-chest'),
      ]);
      expect([pip.source, chest.source]).toEqual(['BUNDLED', 'BUNDLED']);
      expect(issues).toEqual([
        { kind: 'request-failed', ids: ['npc-pip', 'treasure-chest'], error },
      ]);
    },
  );

  it('never lets a throwing reporter break resolution', async () => {
    const request = vi.fn().mockRejectedValue(new ApiError('network'));
    const resolver = createDjangoAssetResolver({
      client: { request } as unknown as ApiClient,
      childId: 'c',
      now: () => NOW,
      onIssue: () => {
        throw new Error('reporter bug');
      },
    });
    expect((await resolver.resolve('npc-pip')).source).toBe('BUNDLED');
  });
});

describe('reportAssetResolutionIssue', () => {
  afterEach(() => vi.restoreAllMocks());

  it('warns about a failed request with the kind and status only', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    reportAssetResolutionIssue({
      kind: 'request-failed',
      ids: ['npc-pip', 'treasure-chest'],
      error: new ApiError('forbidden', { status: 403, code: 'secret-detail' }),
    });
    expect(warn).toHaveBeenCalledWith(
      '[assets] the asset library request failed (forbidden 403); using bundled models for: npc-pip, treasure-chest',
    );
  });

  it('words an unpublished id as expected, not as a failure', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    reportAssetResolutionIssue({ kind: 'not-published', id: 'npc-pip', status: 'unavailable' });
    expect(warn).toHaveBeenCalledWith(
      '[assets] "npc-pip" is unavailable in the asset library (expected until it is published); using the bundled model',
    );
  });
});

describe('createDjangoAssetResolver: images and audio (AM-13)', () => {
  const image = {
    ref: 'sand-texture',
    id: 'sand-texture',
    status: 'resolved',
    kind: 'texture',
    family: 'image',
    format: 'png',
    url: 'https://assets.example/sand.png?sig=1',
    urlExpiresAt: LATER,
    cache: { key: 'sand-texture@v1', immutable: true, ttl: 300 },
    media: { width: 256, height: 128 },
    clips: [],
    dimensions: null,
  };
  const audio = {
    ref: 'wave-loop',
    id: 'wave-loop',
    status: 'resolved',
    kind: 'audio',
    family: 'audio',
    format: 'ogg',
    url: '/api/v1/asset-files/tok/audio.ogg',
    urlExpiresAt: LATER,
    cache: { key: 'wave-loop@v2', immutable: true, ttl: 300 },
    media: { durationSeconds: 3.5, sampleRate: 44100, channels: 2 },
  };
  const make = (entry: Record<string, unknown>, issues: AssetResolutionIssue[] = []) => {
    const { client } = fakeClient(() => ({ assets: [entry] }));
    return createDjangoAssetResolver({
      client,
      childId: 'c',
      now: () => NOW,
      onIssue: (i) => issues.push(i),
      fallback: BUNDLED_ASSET_RESOLVER,
    });
  };

  it('resolves an image with its cache key and dimensions', async () => {
    await expect(make(image).resolve('sand-texture', 'image')).resolves.toMatchObject({
      source: 'PUBLISHED',
      family: 'image',
      format: 'png',
      cacheKey: 'sand-texture@v1',
      media: { width: 256, height: 128 },
    });
  });

  it('resolves audio with its duration and prefixes a same-origin path', async () => {
    const resolver = createDjangoAssetResolver({
      client: fakeClient(() => ({ assets: [audio] })).client,
      childId: 'c',
      baseUrl: 'https://lai.example',
      now: () => NOW,
    });
    await expect(resolver.resolve('wave-loop', 'audio')).resolves.toMatchObject({
      url: 'https://lai.example/api/v1/asset-files/tok/audio.ogg',
      media: { durationSeconds: 3.5, sampleRate: 44100, channels: 2 },
    });
  });

  it('never hands an image or sound to a caller that needs a model', async () => {
    const issues: AssetResolutionIssue[] = [];
    await expect(make(image, issues).resolve('sand-texture')).rejects.toThrow();
    expect(issues[0]).toMatchObject({ kind: 'not-published', id: 'sand-texture' });
  });

  it.each([
    ['unknown family', { ...image, family: 'video' }],
    ['format of another family', { ...image, format: 'mp3' }],
    ['kind of another family', { ...image, kind: 'prop' }],
  ])('refuses an answer with an %s', async (_name, entry) => {
    await expect(make(entry).resolve('sand-texture', 'image')).rejects.toThrow();
  });
});

describe('collision profiles from the asset resolver (Asset Manager)', () => {
  const crateBoxes = [{ minX: -0.4, minY: 0, minZ: -0.4, maxX: 0.4, maxY: 0.8, maxZ: 0.4 }];

  it('reads profiles from the same batched request the models use, published or not', async () => {
    const { client, request } = fakeClient(() => ({
      assets: [
        {
          ...resolved('crate'),
          collision: { behavior: 'JUMPABLE', shape: 'BOX', boxes: crateBoxes },
        },
        {
          ref: 'path',
          id: 'path',
          status: 'unavailable',
          collision: { behavior: 'WALKABLE', shape: 'BOX', boxes: [] },
        },
        resolved('rock'),
        { ...resolved('bad'), collision: { behavior: 'SOLID', boxes: [{ minX: 1, maxX: 0 }] } },
      ],
    }));
    const resolver = createDjangoAssetResolver({
      client,
      childId: 'c1',
      now: () => NOW,
      onIssue: () => {},
    });
    const [profiles] = await Promise.all([
      resolver.collisionProfiles(['crate', 'path', 'rock', 'bad']),
      resolver.resolve('crate'),
    ]);
    expect(request).toHaveBeenCalledTimes(1);
    expect(profiles.get('crate')).toEqual({
      behavior: 'JUMPABLE',
      shape: 'BOX',
      boxes: crateBoxes,
    });
    expect(profiles.get('path')).toEqual({ behavior: 'WALKABLE', shape: 'BOX', boxes: [] });
    expect(profiles.has('rock')).toBe(false); // no profile: built-in defaults
    expect(profiles.has('bad')).toBe(false); // malformed: built-in defaults
    // The model load after it is answered from the cache.
    await resolver.resolve('crate');
    expect(request).toHaveBeenCalledTimes(1);
  });

  // GE-247: a retired asset that a shipped scene still draws from the bundle keeps its profile.
  it('keeps the profile of a retired asset and still loads the bundled model', async () => {
    const archway = [{ minX: -1, minY: 2, minZ: -0.2, maxX: 1, maxY: 2.6, maxZ: 0.2 }];
    const { client } = fakeClient(() => ({
      assets: [
        {
          ref: 'archway',
          id: 'archway',
          status: 'retired',
          collision: { behavior: 'SOLID', shape: 'COMPOUND', boxes: archway },
        },
        { ref: 'rock', id: 'rock', status: 'retired' },
      ],
    }));
    const resolver = createDjangoAssetResolver({
      client,
      childId: 'c1',
      now: () => NOW,
      onIssue: () => {},
    });
    const profiles = await resolver.collisionProfiles(['archway', 'rock']);
    expect(profiles.get('archway')).toEqual({
      behavior: 'SOLID',
      shape: 'COMPOUND',
      boxes: archway,
    });
    // Retired with no profile: the engine's built-in footprint applies.
    expect(profiles.has('rock')).toBe(false);
    // The model never comes from the retired record: the bundled file is drawn.
    await expect(resolver.resolve('archway')).resolves.toEqual(
      await BUNDLED_ASSET_RESOLVER.resolve('archway'),
    );
  });

  it('answers no profiles when the request fails, so every default stays', async () => {
    const client = {
      request: vi.fn(async () => {
        throw new ApiError('network');
      }),
    } as unknown as ApiClient;
    const resolver = createDjangoAssetResolver({
      client,
      childId: 'c1',
      now: () => NOW,
      onIssue: () => {},
    });
    expect((await resolver.collisionProfiles(['crate'])).size).toBe(0);
  });
});

describe('env-assets/1 (ADR-074, LAI-ENV-04)', () => {
  const RENDER = {
    schema: 'env-assets/1',
    role: 'SURFACE',
    colourSpace: 'srgb',
    alphaMode: 'OPAQUE',
    alphaCutoff: 0.5,
    sampling: {
      wrap: 'REPEAT',
      seamless: true,
      metresPerRepeat: 2,
      repeat: [1, 1],
      rotationDegrees: 0,
    },
  };
  const sand = {
    ...resolved('tr-beach-sand', '/api/v1/asset-files/t-sand/sand.webp'),
    family: 'image',
    kind: 'texture',
    format: 'webp',
    cache: { key: 'tr-beach-sand@v2' },
    render: RENDER,
  };
  const dock = {
    ref: 'tr-wooden-dock',
    id: 'tr-wooden-dock',
    status: 'resolved',
    kind: 'material',
    family: 'material',
    cache: { key: 'tr-wooden-dock@rev-3', immutable: true, ttl: 3600 },
    material: {
      schema: 'env-assets/1',
      factors: { baseColor: 16777215, roughness: 0.9 },
      alphaMode: 'OPAQUE',
      doubleSided: false,
      uv: { metresPerRepeat: 2, repeat: [1, 1], rotationDegrees: 0, offset: [0, 0] },
      maps: { baseColor: { ...sand, ref: undefined, id: 'tr-dock-planks-albedo' } },
    },
  };

  it('passes an image render profile through, and none for a model', async () => {
    const { client } = fakeClient(() => ({ assets: [sand] }));
    const resolver = createDjangoAssetResolver({ client, childId: 'c', now: () => NOW });
    const image = await resolver.resolve('tr-beach-sand', 'image');
    expect(image.render).toMatchObject({ role: 'SURFACE', colourSpace: 'srgb' });
    const model = createDjangoAssetResolver({
      client: fakeClient(() => ({ assets: [{ ...resolved('npc-pip'), render: RENDER }] })).client,
      childId: 'c',
      now: () => NOW,
    });
    expect((await model.resolve('npc-pip')).render).toBeUndefined();
  });

  it('resolves a material with its inlined maps, without reporting it as unpublished', async () => {
    const onIssue = vi.fn();
    const { client, request } = fakeClient(() => ({ assets: [dock] }));
    const resolver = createDjangoAssetResolver({ client, childId: 'c', now: () => NOW, onIssue });
    const material = await resolver.resolveEnvMaterial('tr-wooden-dock');
    expect(material).toMatchObject({
      id: 'tr-wooden-dock',
      cacheKey: 'tr-wooden-dock@rev-3',
      maps: { baseColor: { id: 'tr-dock-planks-albedo', cacheKey: 'tr-beach-sand@v2' } },
    });
    expect(onIssue).not.toHaveBeenCalled();
    // Cached until its map URL is about to expire.
    await resolver.resolveEnvMaterial('tr-wooden-dock');
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('a material is never usable as a file, and a texture is not a material (no second request)', async () => {
    const { client, request } = fakeClient((path) => ({
      assets: idsOf(path).map((id) => (id === 'tr-wooden-dock' ? dock : sand)),
    }));
    const resolver = createDjangoAssetResolver({
      client,
      childId: 'c',
      now: () => NOW,
      fallback: { resolve: async () => Promise.reject(new Error('not bundled')) },
      onIssue: () => undefined,
    });
    await expect(resolver.resolve('tr-wooden-dock', 'image')).rejects.toThrow('not bundled');
    await resolver.resolve('tr-beach-sand', 'image');
    const calls = request.mock.calls.length;
    expect(await resolver.resolveEnvMaterial('tr-beach-sand')).toBeNull();
    expect(request).toHaveBeenCalledTimes(calls);
  });

  it('an unpublished or retired material answers null', async () => {
    const onIssue = vi.fn();
    const { client } = fakeClient(() => ({
      assets: [
        { ref: 'gone', id: 'gone', status: 'retired', kind: 'material', family: 'material' },
      ],
    }));
    const resolver = createDjangoAssetResolver({ client, childId: 'c', now: () => NOW, onIssue });
    expect(await resolver.resolveEnvMaterial('gone')).toBeNull();
    expect(onIssue).toHaveBeenCalledWith({ kind: 'not-published', id: 'gone', status: 'retired' });
  });

  it('a failed request answers null and asks again next time', async () => {
    let fail = true;
    const request = vi.fn(async () => {
      if (fail) throw new ApiError('network');
      return { status: 200, data: { assets: [dock] } };
    });
    const resolver = createDjangoAssetResolver({
      client: { request } as unknown as ApiClient,
      childId: 'c',
      now: () => NOW,
      onIssue: () => undefined,
    });
    expect(await resolver.resolveEnvMaterial('tr-wooden-dock')).toBeNull();
    fail = false;
    expect(await resolver.resolveEnvMaterial('tr-wooden-dock')).not.toBeNull();
  });
});
