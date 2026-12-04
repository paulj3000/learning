// @vitest-environment jsdom
import { InstancedMesh, Texture } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { ImageRender } from '../assets/envAssets';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';
import type { ThreeLocationManifest } from './locationManifest';
import type { EnvMaterialLibrary } from './visual/envMaterials';
import { mount } from './testing/engineHarness';

/**
 * LAI-ENV-05 (Trello #277): `SPRITES` and `DECALS` scenery. Nothing is drawn until the image
 * loads, and nothing for an unpublished one; one instanced draw call per item; thinned at LOW;
 * decorative (no new colliders); freed with the scene.
 */
const SPRITE: ImageRender = {
  role: 'SPRITE',
  colourSpace: 'srgb',
  alphaMode: 'BLEND',
  alphaCutoff: 0.5,
  sprite: { widthM: 0.3, anchor: [0.5, 1], placement: 'GROUND' },
};
const DECAL: ImageRender = {
  role: 'DECAL',
  colourSpace: 'srgb',
  alphaMode: 'BLEND',
  alphaCutoff: 0.5,
  decal: { widthM: 1, heightM: 1, depthM: 0.1, opacity: 1, rotationDegrees: 0 },
};
const POSITIONS = [0, 1, 2, 3].map((i) => ({ x: 40 + i, z: 40 }));

function decorated(): ThreeLocationManifest {
  return {
    ...WELCOME_HARBOR_MANIFEST,
    scenery: [
      ...WELCOME_HARBOR_MANIFEST.scenery,
      { kind: 'SPRITES', id: 'env-starfish', spriteAssetId: 'tr-starfish', positions: POSITIONS },
      { kind: 'DECALS', id: 'env-x', decalAssetId: 'tr-treasure-x', positions: [{ x: 44, z: 44 }] },
    ],
  };
}

function library(images: Record<string, ImageRender | null>) {
  const lib: EnvMaterialLibrary = {
    get: vi.fn(async () => null),
    image: vi.fn(async (id: string, roles: readonly ImageRender['role'][]) => {
      const render = images[id];
      if (!render || !roles.includes(render.role)) return null;
      const texture = new Texture();
      texture.image = { width: 64, height: 64 };
      return { texture, render };
    }),
    stats: () => ({ materials: 0, textureUses: 0, fallbacks: 0 }),
    dispose: vi.fn(),
  };
  return lib;
}

async function settle() {
  for (let i = 0; i < 6; i += 1) await Promise.resolve();
}

const batchIn = (h: ReturnType<typeof mount>, id: string) =>
  h
    .scene()
    .getObjectByName(id)
    ?.children.find((c): c is InstancedMesh => c instanceof InstancedMesh);

describe('LAI-ENV-05: SPRITES and DECALS scenery', () => {
  it('draws each item as one instanced mesh, asking for the right roles', async () => {
    const lib = library({ 'tr-starfish': SPRITE, 'tr-treasure-x': DECAL });
    const h = mount({ manifest: decorated(), envMaterials: () => lib, quality: 'HIGH' });
    h.runFrames(1);
    await settle();
    expect(lib.image).toHaveBeenCalledWith('tr-starfish', ['SPRITE', 'BACKDROP', 'PICTURE']);
    expect(lib.image).toHaveBeenCalledWith('tr-treasure-x', ['DECAL']);
    expect(batchIn(h, 'env-starfish')?.count).toBe(4);
    expect(batchIn(h, 'env-x')?.name).toBe('env-decals:env-x');
    h.runFrames(2); // billboards and sheets update without error
    h.engine.dispose();
    expect(lib.dispose).toHaveBeenCalledTimes(1);
  });

  it('thins sprites at LOW, like other decor', async () => {
    const lib = library({ 'tr-starfish': SPRITE, 'tr-treasure-x': DECAL });
    const h = mount({ manifest: decorated(), envMaterials: () => lib, quality: 'LOW' });
    h.runFrames(1);
    await settle();
    expect(batchIn(h, 'env-starfish')?.count).toBe(2);
    h.engine.dispose();
  });

  it('draws nothing for an unpublished image, a wrong role, or with no library', async () => {
    const lib = library({ 'tr-starfish': null, 'tr-treasure-x': SPRITE });
    const h = mount({ manifest: decorated(), envMaterials: () => lib });
    h.runFrames(1);
    await settle();
    expect(batchIn(h, 'env-starfish')).toBeUndefined();
    expect(batchIn(h, 'env-x')).toBeUndefined();
    h.engine.dispose();
    const bare = mount({ manifest: decorated() });
    bare.runFrames(1);
    await settle();
    expect(batchIn(bare, 'env-starfish')).toBeUndefined();
    bare.engine.dispose();
  });

  it('is decorative: never raycast, so never focused or blocking', async () => {
    const lib = library({ 'tr-starfish': SPRITE, 'tr-treasure-x': DECAL });
    const h = mount({ manifest: decorated(), envMaterials: () => lib });
    h.runFrames(1);
    await settle();
    const batch = batchIn(h, 'env-starfish')!;
    expect(batch.userData.decorative).toBe(true);
    const hits: unknown[] = [];
    batch.raycast({} as never, hits as never);
    expect(hits).toEqual([]);
    h.engine.dispose();
  });
});
