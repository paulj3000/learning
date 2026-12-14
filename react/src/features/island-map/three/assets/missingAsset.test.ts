import { Group as ThreeGroup } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createResourceScope } from '@lai/game-engine/core';
import { createAssetLoader, type AssetLoadEvent, type GltfFetcher } from './assetLoader';
import type { AssetResolver } from './assetResolver';
import {
  createMissingModelPlaceholder,
  disposeMissingModelPlaceholder,
  MISSING_MODEL_COLOR,
  MISSING_MODEL_SIZE,
  missingAssetIdOf,
} from './missingAsset';
import {
  MISSING_MODEL_COLOR as ENGINE_MISSING_MODEL_COLOR,
  MISSING_MODEL_SIZE as ENGINE_MISSING_MODEL_SIZE,
} from '../runtime/createLocationEngine';

/**
 * ASSET-FALLBACK-01 (item 7 of the LAI 13 asset engine audit): one shared
 * TR-7a stand-in, and `acquireAsset`'s opt-in `onMissing: 'placeholder'`.
 */

const resolver: AssetResolver = {
  resolve: (id) => Promise.resolve({ id, url: `/test/${id}.glb`, source: 'BUNDLED' }),
};

const failing = () => vi.fn<GltfFetcher>(() => Promise.reject(new Error('404 not found')));

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  warn.mockRestore();
});

describe('createMissingModelPlaceholder', () => {
  it("is TR-7a's box: named, loud, standing on the origin and marked", () => {
    const box = createMissingModelPlaceholder('crate');
    expect(box.name).toBe('missing-model:crate');
    expect(box.material.color.getHex()).toBe(MISSING_MODEL_COLOR);
    expect(box.geometry.parameters).toMatchObject(MISSING_MODEL_SIZE);
    expect(box.position.y).toBeCloseTo(MISSING_MODEL_SIZE.height / 2);
    expect(missingAssetIdOf(box)).toBe('crate');
  });

  it('takes a size, a centre anchor and a colour', () => {
    const box = createMissingModelPlaceholder('npc', {
      size: { width: 0.4, height: 0.6, depth: 0.2 },
      anchor: 'CENTRE',
      color: 0x123456,
    });
    expect(box.geometry.parameters).toMatchObject({ width: 0.4, height: 0.6, depth: 0.2 });
    expect(box.position.y).toBe(0);
    expect(box.material.color.getHex()).toBe(0x123456);
  });

  it('is the one placeholder: the location engine re-exports the same constants', () => {
    expect(ENGINE_MISSING_MODEL_SIZE).toBe(MISSING_MODEL_SIZE);
    expect(ENGINE_MISSING_MODEL_COLOR).toBe(MISSING_MODEL_COLOR);
  });

  it('disposing frees its own geometry and material and detaches it', () => {
    const parent = new ThreeGroup();
    const box = createMissingModelPlaceholder('crate');
    parent.add(box);
    const geometry = vi.spyOn(box.geometry, 'dispose');
    const material = vi.spyOn(box.material, 'dispose');
    disposeMissingModelPlaceholder(box);
    expect(box.parent).toBeNull();
    expect(geometry).toHaveBeenCalledTimes(1);
    expect(material).toHaveBeenCalledTimes(1);
  });

  it('only marks its own boxes', () => {
    expect(missingAssetIdOf(new ThreeGroup())).toBeUndefined();
  });
});

describe("acquireAsset({ onMissing: 'placeholder' })", () => {
  it('resolves a failed load to the stand-in, owned by the scope', async () => {
    const loader = createAssetLoader(resolver, failing());
    const scope = createResourceScope('realm');
    const stand = await loader.acquireAsset('crate', scope, { onMissing: 'placeholder' });
    expect(missingAssetIdOf(stand)).toBe('crate');
    expect(loader.stats()).toMatchObject({ placeholders: 1, cached: 0 });
    expect(loader.stats().refs).toEqual({}); // toMatchObject's {} matches any refs
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toBe(
      'asset "crate" could not be loaded; showing its placeholder',
    );

    const box = stand as ReturnType<typeof createMissingModelPlaceholder>;
    const geometry = vi.spyOn(box.geometry, 'dispose');
    scope.dispose();
    expect(geometry).toHaveBeenCalledTimes(1);
    expect(loader.stats().placeholders).toBe(0);
  });

  it('passes the size, anchor and colour through', async () => {
    const loader = createAssetLoader(resolver, failing());
    const stand = await loader.acquireAsset('npc', createResourceScope('realm'), {
      onMissing: 'placeholder',
      placeholder: { size: { width: 0.4, height: 0.6, depth: 0.2 }, anchor: 'CENTRE' },
    });
    expect(stand.position.y).toBe(0);
  });

  it('flags the error event the observer receives', async () => {
    const loader = createAssetLoader(resolver, failing());
    const events: AssetLoadEvent[] = [];
    await loader.acquireAsset('crate', createResourceScope('realm'), {
      onMissing: 'placeholder',
      onEvent: (event) => events.push(event),
    });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: 'error', assetId: 'crate', placeholder: true });
  });

  it('retries the real model on the next acquire', async () => {
    const real = { scene: new ThreeGroup(), animations: [] } as unknown as GLTF;
    const fetchGltf = vi
      .fn<GltfFetcher>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(real);
    const loader = createAssetLoader(resolver, fetchGltf);
    const scope = createResourceScope('realm');
    const first = await loader.acquireAsset('crate', scope, { onMissing: 'placeholder' });
    const second = await loader.acquireAsset('crate', scope, { onMissing: 'placeholder' });
    expect(missingAssetIdOf(first)).toBe('crate');
    expect(missingAssetIdOf(second)).toBeUndefined();
    expect(fetchGltf).toHaveBeenCalledTimes(2);
    expect(loader.stats()).toMatchObject({ placeholders: 1, refs: { crate: 1 } });
  });

  it('still rejects for a disposed scope, with no stand-in', async () => {
    const loader = createAssetLoader(resolver, failing());
    const scope = createResourceScope('gone');
    scope.dispose();
    await expect(
      loader.acquireAsset('crate', scope, { onMissing: 'placeholder' }),
    ).rejects.toMatchObject({ code: 'DISPOSED' });
    expect(loader.stats().placeholders).toBe(0);
  });

  it('the default still rejects', async () => {
    const loader = createAssetLoader(resolver, failing());
    await expect(loader.acquireAsset('crate', createResourceScope('realm'))).rejects.toThrow(
      '404 not found',
    );
    expect(loader.stats().placeholders).toBe(0);
  });

  it('legacy calls still reject', async () => {
    const loader = createAssetLoader(resolver, failing());
    await expect(loader.instantiateAsset('crate')).rejects.toThrow('404 not found');
  });
});
