import { describe, expect, it } from 'vitest';
import type { JsonValue } from '../../api/parse';
import { coveSceneJson } from '../../test/playFixtures';
import { EMPTY_LAYOUT, readRegionLayout, RegionLayoutError } from './regionLayout';

const plane = {
  kind: 'FLAT_PLANE',
  id: 'sea',
  color: 0x2f86b8,
  area: { id: 'sea:area', minX: -1, maxX: 1, minZ: -1, maxZ: 1 },
  y: 0,
};

function failure(layout: JsonValue): RegionLayoutError {
  try {
    readRegionLayout(layout);
  } catch (error) {
    if (error instanceof RegionLayoutError) return error;
    throw error;
  }
  throw new Error('expected a RegionLayoutError');
}

describe('readRegionLayout (TR-13)', () => {
  it('reads Treasure Cove’s library barrels and logs with their drawn height (LAI-JMP-01, layout v8)', async () => {
    const layout = readRegionLayout((await coveSceneJson()).layout as JsonValue);
    // The landing barrels are library props now; their stand-ins get derived jumpable boxes.
    expect(layout.colliders.filter((c) => c.rect.id.startsWith('cove-landing-barrel-'))).toEqual(
      [],
    );
    const barrels = layout.props.filter((p) => p.id.startsWith('cove-landing-barrel-'));
    expect(barrels).toHaveLength(4);
    for (const barrel of barrels) expect(barrel.height).toBeCloseTo(1.0);
    for (const prop of layout.props) expect(prop.height).toBeLessThanOrEqual(1.2);
    // The gate and the channel stay solid walls.
    const gate = layout.colliders.find((c) => c.rect.id === 'cove-ruins-gate:collider');
    expect(gate?.jumpable).toBeUndefined();
  });

  it('reads collider heights and refuses a jumpable flag that is not a boolean (LAI-JMP-01)', () => {
    const rect = { id: 'r', minX: 0, maxX: 1, minZ: 0, maxZ: 1 };
    expect(
      readRegionLayout({ colliders: [{ rect, minY: 0, maxY: 0.5, jumpable: true }] }).colliders,
    ).toEqual([{ rect, minY: 0, maxY: 0.5, jumpable: true }]);
    expect(readRegionLayout({ colliders: [{ rect }] }).colliders).toEqual([{ rect }]);
    expect(failure({ colliders: [{ rect, jumpable: 'yes' }] }).path).toBe(
      'scene.layout.colliders[0].jumpable',
    );
  });

  it('reads Treasure Cove’s real layout: scenery, colliders, five zones, movers, lights, placeholders', async () => {
    const layout = readRegionLayout((await coveSceneJson()).layout as JsonValue);
    expect(layout.zones.map((zone) => zone.rect.id)).toEqual([
      'cove-zone-landing',
      'cove-zone-grove',
      'cove-zone-beach',
      'cove-zone-ruins',
      'cove-zone-lookout',
    ]);
    expect(layout.scenery.length).toBeGreaterThan(40);
    expect(new Set(layout.scenery.map((item) => item.kind))).toEqual(
      new Set(['FLAT_PLANE', 'BOX', 'TILED_GROUND', 'CLUSTER', 'MODEL', 'SCATTER']),
    );
    expect(layout.colliders.map((c) => c.rect.id)).toEqual(
      expect.arrayContaining([
        'cove-channel-west:collider',
        'cove-channel-gap:collider',
        'cove-channel-east:collider',
      ]),
    );
    expect(layout.ambient).toHaveLength(4);
    expect(layout.lights).toHaveLength(2);
    expect(layout.procedural.filter((item) => item.shape === 'PALM').length).toBeGreaterThan(20);
    expect(layout.procedural.find((item) => item.id === 'cove-lookout-flag')?.color).toBe(0xf2c94c);
  });

  it('gives an empty layout for a region without one', () => {
    expect(readRegionLayout(undefined)).toEqual(EMPTY_LAYOUT);
  });

  it.each([
    ['a layout that is not an object', [], 'scene.layout'],
    [
      'an unsupported scenery kind',
      { scenery: [{ ...plane, kind: 'VOLCANO' }] },
      'scene.layout.scenery[0].kind',
    ],
    [
      'a missing colour',
      { scenery: [{ ...plane, color: 'blue' }] },
      'scene.layout.scenery[0].color',
    ],
    [
      'an inside-out rectangle',
      { colliders: [{ rect: { id: 'r', minX: 2, maxX: 1, minZ: 0, maxZ: 1 } }] },
      'scene.layout.colliders[0].rect',
    ],
    [
      'a box upside down',
      { scenery: [{ kind: 'BOX', id: 'b', color: 0, area: plane.area, minY: 2, maxY: 1 }] },
      'scene.layout.scenery[0]',
    ],
    [
      'an unknown placeholder shape',
      { procedural: [{ id: 'p', shape: 'DRAGON', x: 0, z: 0 }] },
      'scene.layout.procedural[0].shape',
    ],
    [
      'a mover with two points',
      {
        ambient: [
          {
            kind: 'SPLINE_LOOP',
            id: 'gull',
            path: [
              { x: 0, y: 1, z: 0 },
              { x: 1, y: 1, z: 0 },
            ],
            loopsPerSecond: 0.1,
            appearance: { primitive: 'CONE', color: 0 },
          },
        ],
      },
      'scene.layout.ambient[0].path',
    ],
    ['a list that is not a list', { zones: { rect: {} } }, 'scene.layout.zones'],
    [
      'a prop without a model',
      { props: [{ id: 'b', x: 0, z: 0, colliders: [] }] },
      'scene.layout.props[0].assetId',
    ],
    [
      'a prop collider inside out',
      {
        props: [
          {
            id: 'b',
            assetId: 'prop-wooden-barrel',
            x: 0,
            z: 0,
            colliders: [{ id: 'b:c', minX: 1, maxX: 0, minZ: 0, maxZ: 1 }],
          },
        ],
      },
      'scene.layout.props[0].colliders[0]',
    ],
    [
      'a prop scale of zero',
      { props: [{ id: 'b', assetId: 'x', x: 0, z: 0, scale: 0, colliders: [] }] },
      'scene.layout.props[0].scale',
    ],
    [
      'replacements that are not ids',
      { propReplaces: { barrel: [1] } },
      'scene.layout.propReplaces.barrel[0]',
    ],
  ])('refuses %s, naming where', (_name, layout, path) => {
    expect(failure(layout as JsonValue).path).toBe(path);
  });
});

describe('the unlock and ambience blocks (TR-17, TR-18)', () => {
  const unlock = {
    changeKey: 'TREASURE_COVE_QUEST_COMPLETE',
    openColliders: ['gate:collider', 'gap:collider'],
    showWhenOpen: ['bridge'],
    hideWhenOpen: ['planks'],
    liftGates: ['gate'],
  };

  it('reads Treasure Cove’s real unlock: the gate and the gap open, the bridge appears', async () => {
    const layout = readRegionLayout((await coveSceneJson()).layout as JsonValue);
    expect(layout.unlock).toEqual({
      changeKey: 'TREASURE_COVE_QUEST_COMPLETE',
      openColliders: ['cove-ruins-gate:collider', 'cove-channel-gap:collider'],
      showWhenOpen: ['cove-bridge', 'cove-lookout-lanterns'],
      hideWhenOpen: ['cove-broken-bridge'],
      liftGates: ['cove-ruins-gate'],
    });
    // Every id it names exists in the layout, so nothing is opened that is not there.
    const colliders = layout.colliders.map((c) => c.rect.id);
    const procedural = layout.procedural.map((p) => p.id);
    for (const id of layout.unlock?.openColliders ?? []) expect(colliders).toContain(id);
    for (const id of [
      ...(layout.unlock?.showWhenOpen ?? []),
      ...(layout.unlock?.hideWhenOpen ?? []),
      ...(layout.unlock?.liftGates ?? []),
    ]) {
      expect(procedural).toContain(id);
    }
  });

  it('reads Treasure Cove’s real ambience: four bodies of water and three clouds of fireflies', async () => {
    const layout = readRegionLayout((await coveSceneJson()).layout as JsonValue);
    // The channel, the two shallows and Crocodile Creek (#102).
    expect(layout.ambience?.water).toEqual([
      'cove-channel',
      'cove-north-shallows',
      'cove-east-shallows',
      'cove-creek',
    ]);
    expect(layout.ambience?.fireflies.map((cloud) => cloud.id)).toEqual([
      'cove-fireflies-grove',
      'cove-fireflies-ruins',
      'cove-fireflies-lookout',
    ]);
  });

  it('has neither block unless the layout says so', () => {
    const layout = readRegionLayout({ scenery: [plane] });
    expect(layout.unlock).toBeUndefined();
    expect(layout.ambience).toBeUndefined();
  });

  it('names the path of a malformed unlock', () => {
    expect(failure({ unlock: { ...unlock, changeKey: '' } }).path).toBe(
      'scene.layout.unlock.changeKey',
    );
    expect(failure({ unlock: { ...unlock, openColliders: [3] } }).path).toBe(
      'scene.layout.unlock.openColliders[0]',
    );
    expect(failure({ unlock: 'open' }).path).toBe('scene.layout.unlock');
  });

  it('names the path of malformed fireflies, and refuses a cloud that is too big', () => {
    const cloud = { id: 'f', x: 0, z: 0, radius: 3, height: 2, count: 10 };
    expect(failure({ ambience: { water: [], fireflies: [{ ...cloud, radius: 0 }] } }).path).toBe(
      'scene.layout.ambience.fireflies[0].radius',
    );
    expect(failure({ ambience: { water: [], fireflies: [{ ...cloud, count: 2.5 }] } }).path).toBe(
      'scene.layout.ambience.fireflies[0].count',
    );
    expect(failure({ ambience: { water: [], fireflies: [{ ...cloud, count: 5000 }] } }).path).toBe(
      'scene.layout.ambience.fireflies[0].count',
    );
  });
});

describe('library palms, barrels and logs (TR-PALM-05, TR-ENV-06)', () => {
  it('reads every palm with its model, and the props with their colliders and replacements', async () => {
    const layout = readRegionLayout((await coveSceneJson()).layout as JsonValue);
    const palms = layout.procedural.filter((item) => item.shape === 'PALM');
    expect(palms.length).toBeGreaterThanOrEqual(33);
    expect(new Set(palms.map((palm) => palm.assetId))).toEqual(
      new Set([
        'nature-palm-tree-small',
        'nature-palm-tree-standard',
        'nature-palm-tree-tall',
        'nature-palm-tree-curved',
      ]),
    );
    expect(layout.props.length).toBe(37);
    const lying = layout.props.find((prop) => prop.id === 'cove-beach-barrel-5');
    expect(lying?.rotationZ).toBeCloseTo(Math.PI / 2);
    expect(lying?.colliders.length).toBe(2); // a 1 m barrel on its side, 0.77 m wide
    expect(layout.propReplaces['prop-wooden-barrel']).toContain('cove-beach-barrels');
  });

  it('reads the vegetation: walk-through library models with no colliders (ENV-2)', async () => {
    const layout = readRegionLayout((await coveSceneJson()).layout as JsonValue);
    expect(layout.vegetation.length).toBe(138);
    expect(layout.vegetation.every((plant) => plant.colliders.length === 0)).toBe(true);
    expect(new Set(layout.vegetation.map((plant) => plant.assetId.split('-')[1]))).toEqual(
      new Set(['bush', 'flower', 'grass']),
    );
    expect(readRegionLayout({ scenery: [plane] } as JsonValue).vegetation).toEqual([]);
  });

  it('defaults to no props for a layout written before them', () => {
    const layout = readRegionLayout({ scenery: [plane] } as JsonValue);
    expect(layout.props).toEqual([]);
    expect(layout.propReplaces).toEqual({});
    expect(EMPTY_LAYOUT.props).toEqual([]);
  });
});

/**
 * The low-detail twin contract (Trello #247, docs/ASSET_LIBRARY.md section 25.3).
 *
 * `instantiateWithLod` is the only code that draws a twin, and only `LOD_PLACEMENTS`
 * scenery calls it. A Django 3D Area cannot hold that kind, so the regions dependency
 * provider (`lai/apps/regions/dependencies.py`) follows no twin, and retiring a twin is
 * never blocked by a published region. If this test has to change, the same PR must make
 * that provider block a twin which a PUBLISHED region draws through `LOD_PLACEMENTS`.
 */
describe('low-detail twins in a Django 3D Area', () => {
  it('refuses LOD_PLACEMENTS scenery, so no Django region ever draws a twin', () => {
    const error = failure({
      scenery: [
        {
          kind: 'LOD_PLACEMENTS',
          id: 'trees',
          assetId: 'foliage-tree',
          positions: [{ x: 0, z: 0 }],
        },
      ],
    });
    expect(error.path).toBe('scene.layout.scenery[0].kind');
    expect(error.message).toContain('unsupported scenery kind "LOD_PLACEMENTS"');
  });
});

describe('readRegionLayout: materialAssetId (LAI-ENV-04, ADR-074 E-7)', () => {
  it('carries an Asset Library material id on a plane and a box, and leaves it off otherwise', () => {
    const layout = readRegionLayout({
      scenery: [
        { ...plane, materialAssetId: 'tr-beach-sand' },
        {
          kind: 'BOX',
          id: 'quay',
          color: 0,
          area: plane.area,
          minY: 0,
          maxY: 1,
          materialAssetId: 'tr-rock',
        },
        { ...plane, id: 'sea-2' },
      ],
    });
    expect(
      layout.scenery.map((item) => ('materialAssetId' in item ? item.materialAssetId : null)),
    ).toEqual(['tr-beach-sand', 'tr-rock', null]);
  });

  it('refuses an id that is not an asset library slug', () => {
    expect(
      failure({ scenery: [{ ...plane, materialAssetId: 'https://cdn.example/sand.png' }] }).message,
    ).toMatch(/asset library id/);
  });
});

describe('readRegionLayout: SPRITES and DECALS (LAI-ENV-05)', () => {
  it('reads library sprites and decals with optional size and placement', () => {
    const layout = readRegionLayout({
      scenery: [
        {
          kind: 'SPRITES',
          id: 'starfish',
          spriteAssetId: 'tr-starfish',
          positions: [{ x: 1, z: 2 }],
          widthM: 0.3,
          placement: 'GROUND',
        },
        { kind: 'DECALS', id: 'x', decalAssetId: 'tr-treasure-x', positions: [{ x: 0, z: 0 }] },
      ],
    });
    expect(layout.scenery).toEqual([
      {
        kind: 'SPRITES',
        id: 'starfish',
        spriteAssetId: 'tr-starfish',
        positions: [{ x: 1, z: 2 }],
        widthM: 0.3,
        placement: 'GROUND',
      },
      { kind: 'DECALS', id: 'x', decalAssetId: 'tr-treasure-x', positions: [{ x: 0, z: 0 }] },
    ]);
  });

  it('refuses a missing id, a bad placement and a non-positive size', () => {
    expect(failure({ scenery: [{ kind: 'DECALS', id: 'x', positions: [] }] }).message).toMatch(
      /required/,
    );
    expect(
      failure({
        scenery: [
          { kind: 'SPRITES', id: 's', spriteAssetId: 'a', positions: [], placement: 'SIDEWAYS' },
        ],
      }).message,
    ).toMatch(/placement/);
    expect(
      failure({
        scenery: [{ kind: 'SPRITES', id: 's', spriteAssetId: 'a', positions: [], widthM: 0 }],
      }).message,
    ).toMatch(/positive/);
  });
});

describe('readRegionLayout: effects (LAI-ENV-06)', () => {
  it('reads MOTES with an optional particle image and rise, and none when absent', () => {
    expect(readRegionLayout({}).effects).toEqual([]);
    const layout = readRegionLayout({
      effects: [
        {
          kind: 'MOTES',
          id: 'embers',
          area: { id: 'embers:area', minX: 0, maxX: 1, minZ: 0, maxZ: 1 },
          minY: 0,
          maxY: 2,
          color: 0xff8800,
          count: 20,
          riseSpeed: 0.3,
          particleAssetId: 'tr-ember',
        },
      ],
    });
    expect(layout.effects[0]).toMatchObject({ riseSpeed: 0.3, particleAssetId: 'tr-ember' });
  });

  it('refuses another effect kind', () => {
    expect(failure({ effects: [{ kind: 'LASERS', id: 'x' }] }).message).toMatch(/MOTES/);
  });
});
