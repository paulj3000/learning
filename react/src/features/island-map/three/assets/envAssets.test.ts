import { describe, expect, it } from 'vitest';
import {
  isMaterialEntry,
  parseImageEntry,
  parseImageRender,
  parseMaterialEntry,
} from './envAssets';

const SAFE = (url: string) => (url.startsWith('/') && !url.startsWith('//') ? url : null);
const NOW = Date.parse('2026-12-04T12:00:00Z');
const LATER = '2026-12-04T13:00:00Z';
const SOONER = '2026-12-04T12:30:00Z';

const surface = (overrides: Record<string, unknown> = {}) => ({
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
  ...overrides,
});

const image = (id: string, render: unknown, expires = LATER) => ({
  ref: id,
  id,
  status: 'resolved',
  family: 'image',
  url: `/api/v1/asset-files/t-${id}/file.webp`,
  urlExpiresAt: expires,
  cache: { key: `${id}@v1` },
  render,
});

const dataMap = (channel: string, overrides: Record<string, unknown> = {}) => ({
  schema: 'env-assets/1',
  role: 'MATERIAL_MAP',
  colourSpace: 'linear',
  dataChannel: channel,
  alphaMode: 'OPAQUE',
  ...overrides,
});

function material(maps: Record<string, unknown>, body: Record<string, unknown> = {}) {
  return {
    ref: 'tr-wooden-dock',
    id: 'tr-wooden-dock',
    status: 'resolved',
    kind: 'material',
    family: 'material',
    cache: { key: 'tr-wooden-dock@rev-3', immutable: true, ttl: 3600 },
    material: {
      schema: 'env-assets/1',
      factors: { baseColor: 0xffeedd, roughness: 0.8 },
      alphaMode: 'OPAQUE',
      doubleSided: false,
      uv: { metresPerRepeat: 2, repeat: [1, 1], rotationDegrees: 90, offset: [0, 0] },
      maps,
      ...body,
    },
  };
}

describe('parseImageRender (env-assets/1)', () => {
  it('reads a surface profile with its sampling', () => {
    expect(parseImageRender(surface())).toEqual({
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
    });
  });

  it('ignores no profile, another schema and an unknown role', () => {
    expect(parseImageRender(undefined)).toBeUndefined();
    expect(parseImageRender({ ...surface(), schema: 'env-assets/2' })).toBeUndefined();
    expect(parseImageRender({ ...surface(), role: 'HOLOGRAM' })).toBeUndefined();
  });

  it('never treats a data map as colour, whatever its colourSpace says (E-8)', () => {
    expect(parseImageRender(dataMap('NORMAL', { colourSpace: 'srgb' }))?.colourSpace).toBe(
      'linear',
    );
  });

  it('defaults a sprite to a bottom-centre anchor and clamps bad numbers', () => {
    const render = parseImageRender({
      schema: 'env-assets/1',
      role: 'SPRITE',
      alphaMode: 'BLEND',
      alphaCutoff: 7,
      sprite: { widthM: 0.3, heightM: -1, placement: 'GROUND' },
    });
    expect(render?.sprite).toEqual({
      widthM: 0.3,
      heightM: undefined,
      anchor: [0.5, 1],
      placement: 'GROUND',
    });
    expect(render?.alphaCutoff).toBe(0.5);
  });
});

describe('parseImageEntry', () => {
  it('reads a resolved image and refuses unsafe or unresolved ones', () => {
    expect(parseImageEntry(image('tr-beach-sand', surface()), SAFE)).toMatchObject({
      id: 'tr-beach-sand',
      cacheKey: 'tr-beach-sand@v1',
      render: { role: 'SURFACE' },
    });
    expect(
      parseImageEntry({ ...image('x', surface()), url: 'http://evil/x.webp' }, SAFE),
    ).toBeUndefined();
    expect(parseImageEntry({ id: 'x', status: 'unavailable' }, SAFE)).toBeUndefined();
    expect(parseImageEntry({ ...image('x', surface()), family: 'model' }, SAFE)).toBeUndefined();
  });
});

describe('parseMaterialEntry', () => {
  it('reads factors, uv and the maps, bounded by the earliest map expiry', () => {
    const parsed = parseMaterialEntry(
      material({
        baseColor: image('tr-dock-planks-albedo', surface()),
        normal: {
          ...image(
            'tr-dock-planks-normal',
            dataMap('NORMAL', { normalConvention: 'OPENGL' }),
            SOONER,
          ),
          scale: 0.5,
        },
      }),
      SAFE,
      NOW,
    );
    expect(parsed).toMatchObject({
      id: 'tr-wooden-dock',
      cacheKey: 'tr-wooden-dock@rev-3',
      factors: { baseColor: 0xffeedd, roughness: 0.8, metalness: 0, opacity: 1 },
      uv: { metresPerRepeat: 2, rotationDegrees: 90 },
      normalScale: 0.5,
      expiresAtMs: Date.parse(SOONER),
    });
    expect(Object.keys(parsed!.maps).sort()).toEqual(['baseColor', 'normal']);
  });

  it('leaves out unavailable maps, colour in a data slot, data in a colour slot and DirectX normals', () => {
    const parsed = parseMaterialEntry(
      material({
        baseColor: image('albedo-as-data', dataMap('ROUGHNESS')),
        roughness: image('rough-as-colour', surface()),
        normal: image('dx-normal', dataMap('NORMAL', { normalConvention: 'DIRECTX' })),
        emissive: { id: 'glow', status: 'unavailable' },
      }),
      SAFE,
      NOW,
    );
    expect(parsed?.maps).toEqual({});
    // No maps: the body's own TTL bounds it.
    expect(parsed?.expiresAtMs).toBe(NOW + 3600_000);
  });

  it('keeps a packed ORM map and drops the separate channels', () => {
    const parsed = parseMaterialEntry(
      material({
        orm: image('orm', dataMap('ORM')),
        roughness: image('rough', dataMap('ROUGHNESS')),
      }),
      SAFE,
      NOW,
    );
    expect(Object.keys(parsed!.maps)).toEqual(['orm']);
  });

  it('answers undefined for an unresolved or foreign material', () => {
    expect(parseMaterialEntry({ ...material({}), status: 'retired' }, SAFE, NOW)).toBeUndefined();
    expect(
      parseMaterialEntry({ ...material({}), material: { schema: 'env-assets/9' } }, SAFE, NOW),
    ).toBeUndefined();
    expect(isMaterialEntry(image('x', surface()))).toBe(false);
    expect(isMaterialEntry({ kind: 'material' })).toBe(true);
  });
});
