import { DoubleSide, Texture } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { MediaAssetLoader } from '../../assets/mediaAssets';
import type { EnvImageEntry, EnvMaterial, ImageRender } from '../../assets/envAssets';
import { DEFAULT_FACTORS } from '../../assets/envAssets';
import { createEnvMaterialLibrary, repeatFor } from './envMaterials';

const SURFACE: ImageRender = {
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
const NORMAL: ImageRender = {
  role: 'MATERIAL_MAP',
  colourSpace: 'linear',
  dataChannel: 'NORMAL',
  alphaMode: 'OPAQUE',
  alphaCutoff: 0.5,
};
const ORM: ImageRender = { ...NORMAL, dataChannel: 'ORM' };

const entry = (id: string, render: ImageRender): EnvImageEntry => ({
  id,
  url: `/f/${id}.webp`,
  expiresAtMs: Number.MAX_SAFE_INTEGER,
  cacheKey: `${id}@v1`,
  render,
});

function dock(overrides: Partial<EnvMaterial> = {}): EnvMaterial {
  return {
    id: 'tr-wooden-dock',
    cacheKey: 'tr-wooden-dock@rev-3',
    factors: { ...DEFAULT_FACTORS, roughness: 0.7 },
    alphaMode: 'OPAQUE',
    alphaCutoff: 0.5,
    doubleSided: false,
    uv: { metresPerRepeat: 2, repeat: [1, 1], rotationDegrees: 90, offset: [0, 0] },
    normalScale: 0.5,
    maps: {
      baseColor: entry('planks', SURFACE),
      normal: entry('planks-normal', NORMAL),
      orm: entry('planks-orm', ORM),
    },
    expiresAtMs: Number.MAX_SAFE_INTEGER,
    ...overrides,
  };
}

function fakeMedia(
  options: {
    textures?: Record<string, Texture | null>;
    renders?: Record<string, ImageRender>;
    failEntries?: string[];
  } = {},
) {
  const shared = new Map<string, Texture>();
  const sharedFor = (key: string) => {
    let texture = shared.get(key);
    if (!texture) shared.set(key, (texture = new Texture()));
    return texture;
  };
  const media: MediaAssetLoader = {
    loadTexture: vi.fn(async (id: string) =>
      options.textures && id in options.textures ? options.textures[id]! : null,
    ),
    renderOf: (id: string) => options.renders?.[id],
    loadImageEntry: vi.fn(async (image: EnvImageEntry) =>
      options.failEntries?.includes(image.id) ? null : sharedFor(image.cacheKey),
    ),
    resolveSound: vi.fn(async () => null),
    dispose: vi.fn(),
  };
  return { media, shared };
}

describe('repeatFor (E-1)', () => {
  it('repeats uvMetres / metresPerRepeat, else the authored repeat', () => {
    expect(
      repeatFor({ metresPerRepeat: 2, repeat: [1, 1], rotationDegrees: 0, offset: [0, 0] }, 1),
    ).toEqual([0.5, 0.5]);
    expect(repeatFor({ repeat: [3, 4], rotationDegrees: 0, offset: [0, 0] }, 1)).toEqual([3, 4]);
  });
});

describe('createEnvMaterialLibrary (LAI-ENV-04)', () => {
  it('builds a material from its maps with glTF packing, per-use repeat and rotation', async () => {
    const { media, shared } = fakeMedia();
    const library = createEnvMaterialLibrary({
      media,
      materials: { resolveEnvMaterial: async () => dock() },
      quality: 'HIGH',
    });
    const material = (await library.get('tr-wooden-dock', 1))!;
    expect(material.name).toBe('env-material:tr-wooden-dock');
    expect(material.roughness).toBe(0.7);
    expect(material.map).not.toBe(shared.get('planks@v1')); // a per-use clone ...
    expect(material.map!.source).toBe(shared.get('planks@v1')!.source); // ... of the same image
    expect(material.map!.repeat.x).toBeCloseTo(0.5);
    expect(material.map!.rotation).toBeCloseTo(Math.PI / 2);
    expect(material.normalMap).not.toBeNull();
    expect(material.normalScale.x).toBe(0.5);
    expect(material.aoMap).toBe(material.roughnessMap);
    expect(material.metalnessMap).toBe(material.roughnessMap);
    expect(library.stats()).toEqual({ materials: 1, textureUses: 3, fallbacks: 0 });
    // Same id and span: shared; another span: its own material.
    expect(await library.get('tr-wooden-dock', 1)).toBe(material);
    const wall = (await library.get('tr-wooden-dock', 4))!;
    expect(wall).not.toBe(material);
    expect(wall.map!.repeat.x).toBeCloseTo(2);
  });

  it('LOW quality draws base colour only (no normal or ORM sampling)', async () => {
    const { media } = fakeMedia();
    const library = createEnvMaterialLibrary({
      media,
      materials: { resolveEnvMaterial: async () => dock() },
      quality: 'LOW',
    });
    const material = (await library.get('tr-wooden-dock', 1))!;
    expect(material.map).not.toBeNull();
    expect(material.normalMap).toBeNull();
    expect(material.roughnessMap).toBeNull();
    expect(media.loadImageEntry).toHaveBeenCalledTimes(1);
  });

  it('draws a slot whose file fails from its factor', async () => {
    const { media } = fakeMedia({ failEntries: ['planks'] });
    const library = createEnvMaterialLibrary({
      media,
      materials: {
        resolveEnvMaterial: async () =>
          dock({ factors: { ...DEFAULT_FACTORS, baseColor: 0x336699 } }),
      },
      quality: 'MEDIUM',
    });
    const material = (await library.get('tr-wooden-dock', 1))!;
    expect(material.map).toBeNull();
    expect(material.color.getHex()).toBe(0x336699);
    expect(material.normalMap).not.toBeNull();
  });

  it('maps alpha modes and double-sidedness', async () => {
    const { media } = fakeMedia();
    const masked = createEnvMaterialLibrary({
      media,
      materials: {
        resolveEnvMaterial: async () =>
          dock({ alphaMode: 'MASK', alphaCutoff: 0.3, doubleSided: true }),
      },
      quality: 'MEDIUM',
    });
    const material = (await masked.get('m', 1))!;
    expect(material.alphaTest).toBe(0.3);
    expect(material.transparent).toBe(false);
    expect(material.side).toBe(DoubleSide);
    const blended = createEnvMaterialLibrary({
      media,
      materials: { resolveEnvMaterial: async () => dock({ alphaMode: 'BLEND' }) },
      quality: 'MEDIUM',
    });
    expect((await blended.get('m', 1))!.transparent).toBe(true);
  });

  it('uses a plain SURFACE texture when the id is not a material', async () => {
    const sand = new Texture();
    const { media } = fakeMedia({
      textures: { 'tr-beach-sand': sand },
      renders: { 'tr-beach-sand': SURFACE },
    });
    const library = createEnvMaterialLibrary({
      media,
      materials: { resolveEnvMaterial: async () => null },
      quality: 'MEDIUM',
    });
    const material = (await library.get('tr-beach-sand', 1))!;
    expect(material.name).toBe('env-surface:tr-beach-sand');
    expect(material.map!.source).toBe(sand.source);
    expect(material.map!.repeat.x).toBeCloseTo(0.5);
  });

  it('answers null (keep the authored fallback) for a missing asset, a data map and a failed decode', async () => {
    const { media } = fakeMedia({
      textures: { normal: new Texture(), broken: null },
      renders: { normal: NORMAL },
    });
    const library = createEnvMaterialLibrary({ media, quality: 'MEDIUM' });
    expect(await library.get('unpublished', 1)).toBeNull();
    expect(await library.get('normal', 1)).toBeNull();
    expect(await library.get('broken', 1)).toBeNull();
    const throwing = createEnvMaterialLibrary({
      media,
      materials: { resolveEnvMaterial: async () => Promise.reject(new Error('down')) },
      quality: 'MEDIUM',
    });
    expect(await throwing.get('x', 1)).toBeNull();
    expect(library.stats().fallbacks).toBe(3);
  });

  it('dispose frees its materials and texture clones (and its own media), then answers null', async () => {
    const { media } = fakeMedia();
    const library = createEnvMaterialLibrary({
      media,
      materials: { resolveEnvMaterial: async () => dock() },
      quality: 'HIGH',
      ownsMedia: true,
    });
    const material = (await library.get('tr-wooden-dock', 1))!;
    const materialDisposed = vi.fn();
    const mapDisposed = vi.fn();
    material.addEventListener('dispose', materialDisposed);
    material.map!.addEventListener('dispose', mapDisposed);
    library.dispose();
    expect(materialDisposed).toHaveBeenCalledTimes(1);
    expect(mapDisposed).toHaveBeenCalledTimes(1);
    expect(media.dispose).toHaveBeenCalledTimes(1);
    expect(library.stats()).toEqual({ materials: 0, textureUses: 0, fallbacks: 0 });
    expect(await library.get('tr-wooden-dock', 1)).toBeNull();
  });

  it('a library that does not own its media leaves the shared textures alone', async () => {
    const { media } = fakeMedia();
    const library = createEnvMaterialLibrary({ media, quality: 'MEDIUM' });
    library.dispose();
    expect(media.dispose).not.toHaveBeenCalled();
  });

  it('a material resolved after dispose is never built', async () => {
    const { media } = fakeMedia();
    let release!: (value: EnvMaterial) => void;
    const library = createEnvMaterialLibrary({
      media,
      materials: { resolveEnvMaterial: () => new Promise((resolve) => (release = resolve)) },
      quality: 'MEDIUM',
    });
    const pending = library.get('tr-wooden-dock', 1);
    library.dispose();
    release(dock());
    expect(await pending).toBeNull();
    expect(media.loadImageEntry).not.toHaveBeenCalled();
  });
});
