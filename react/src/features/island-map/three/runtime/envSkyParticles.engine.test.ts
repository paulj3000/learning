// @vitest-environment jsdom
import { Color, PointsMaterial, Texture } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { ImageRender } from '../assets/envAssets';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';
import type { ThreeLocationManifest } from './locationManifest';
import type { EnvMaterialLibrary } from './visual/envMaterials';
import { mount } from './testing/engineHarness';

/**
 * LAI-ENV-06 (Trello #278): `environment.skyAssetId` (and a variant's) and a `MOTES` effect's
 * `particleAssetId`. The colour and the plain points stay until the image loads, and for good
 * when it is unpublished or the wrong role.
 */
const SKY: ImageRender = {
  role: 'SKY',
  colourSpace: 'srgb',
  alphaMode: 'OPAQUE',
  alphaCutoff: 0.5,
  sky: { layout: 'EQUIRECTANGULAR' },
};
const EMBER: ImageRender = {
  role: 'PARTICLE',
  colourSpace: 'srgb',
  alphaMode: 'BLEND',
  alphaCutoff: 0.5,
  particle: { blending: 'ADDITIVE', opacity: 0.7 },
};

function withSkyAndEmbers(extra: Partial<ThreeLocationManifest['environment']> = {}) {
  return {
    ...WELCOME_HARBOR_MANIFEST,
    environment: { ...WELCOME_HARBOR_MANIFEST.environment, skyAssetId: 'tr-sky-day', ...extra },
    effects: [
      {
        kind: 'MOTES' as const,
        id: 'env-embers',
        area: { id: 'env-embers:area', minX: 0, maxX: 2, minZ: 0, maxZ: 2 },
        minY: 0,
        maxY: 2,
        color: 0xff8800,
        count: 20,
        riseSpeed: 0.3,
        particleAssetId: 'tr-ember',
      },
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
      texture.image = { width: 2048, height: 1024 };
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

const embers = (h: ReturnType<typeof mount>) =>
  h.scene().getObjectByName('effect:env-embers') as { material: PointsMaterial } | undefined;

describe('LAI-ENV-06: sky and particle images', () => {
  it('replaces the background colour with the sky and draws the embers with their image', async () => {
    const lib = library({ 'tr-sky-day': SKY, 'tr-ember': EMBER });
    const h = mount({ manifest: withSkyAndEmbers(), envMaterials: () => lib, quality: 'HIGH' });
    h.runFrames(1);
    await settle();
    expect(lib.image).toHaveBeenCalledWith('tr-sky-day', ['SKY']);
    expect(lib.image).toHaveBeenCalledWith('tr-ember', ['PARTICLE']);
    expect(h.scene().background).toBeInstanceOf(Texture);
    const material = embers(h)!.material;
    expect(material.map).not.toBeNull();
    expect(material.opacity).toBeCloseTo(0.7);
    h.engine.dispose();
    expect(lib.dispose).toHaveBeenCalledTimes(1);
  });

  it('keeps the colour and plain points when the images are unpublished or the wrong role', async () => {
    const lib = library({ 'tr-sky-day': EMBER, 'tr-ember': null });
    const h = mount({ manifest: withSkyAndEmbers(), envMaterials: () => lib, quality: 'HIGH' });
    h.runFrames(1);
    await settle();
    expect(h.scene().background).toBeInstanceOf(Color);
    expect(embers(h)!.material.map).toBeNull();
    h.engine.dispose();
  });

  it("a variant's sky wins over the base one when its requirements hold", async () => {
    const lib = library({ 'tr-sky-day': SKY, 'tr-sky-night': SKY, 'tr-ember': EMBER });
    const h = mount({
      manifest: withSkyAndEmbers({ variants: [{ skyAssetId: 'tr-sky-night' }] }),
      envMaterials: () => lib,
    });
    h.runFrames(1);
    await settle();
    expect(lib.image).toHaveBeenCalledWith('tr-sky-night', ['SKY']);
    expect(lib.image).not.toHaveBeenCalledWith('tr-sky-day', expect.anything());
    h.engine.dispose();
  });
});
