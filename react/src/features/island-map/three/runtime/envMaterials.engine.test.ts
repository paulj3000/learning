// @vitest-environment jsdom
import { Mesh, MeshStandardMaterial } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';
import type { ThreeLocationManifest } from './locationManifest';
import type { EnvMaterialLibrary } from './visual/envMaterials';
import { mount } from './testing/engineHarness';

/**
 * LAI-ENV-04 (Trello #276, ADR-074): `materialAssetId` on the runtime's own geometry. The
 * authored colour is drawn until the library material arrives, and stays where none does;
 * collision never changes; the library is made once per scene and disposed with it.
 */
const AREA = (id: string) => ({ id, minX: 40, maxX: 48, minZ: 40, maxZ: 44 });

function withTextured(extra: Partial<ThreeLocationManifest> = {}): ThreeLocationManifest {
  return {
    ...WELCOME_HARBOR_MANIFEST,
    scenery: [
      ...WELCOME_HARBOR_MANIFEST.scenery,
      {
        kind: 'FLAT_PLANE',
        id: 'env-sand',
        color: 0xd8c08a,
        area: AREA('env-sand:area'),
        y: 0.01,
        materialAssetId: 'tr-beach-sand',
      },
      {
        kind: 'BOX',
        id: 'env-quay',
        color: 0x777777,
        area: AREA('env-quay:area'),
        minY: 0,
        maxY: 1,
        static: true,
        materialAssetId: 'tr-rock',
      },
    ],
    materials: [
      {
        id: 'planks',
        pattern: 'PLANKS',
        baseColor: 0x8a6a4a,
        metersPerRepeat: 1.5,
        materialAssetId: 'tr-wooden-dock',
      },
    ],
    surfaces: [
      {
        id: 'env-deck',
        materialId: 'planks',
        faces: [{ kind: 'FLOOR', area: AREA('env-quay:area'), y: 0.02 }],
      },
    ],
    ...extra,
  };
}

function fakeLibrary(answer: (id: string, uvMetres: number) => MeshStandardMaterial | null) {
  const calls: [string, number][] = [];
  const library: EnvMaterialLibrary = {
    get: vi.fn(async (id: string, uvMetres: number) => {
      calls.push([id, uvMetres]);
      return answer(id, uvMetres);
    }),
    image: vi.fn(async () => null),
    stats: () => ({ materials: 0, textureUses: 0, fallbacks: 0 }),
    dispose: vi.fn(),
  };
  return { library, calls };
}

const meshIn = (scene: ReturnType<ReturnType<typeof mount>['scene']>, rootName: string) => {
  let found: Mesh | undefined;
  scene.getObjectByName(rootName)?.traverse((object) => {
    if (!found && object instanceof Mesh) found = object;
  });
  return found!;
};

async function settle() {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
}

describe('LAI-ENV-04: Asset Library materials on scenery and surfaces', () => {
  it('swaps in each library material once it loads, at metre UVs or the preset scale', async () => {
    const textured = new Map<string, MeshStandardMaterial>();
    const { library, calls } = fakeLibrary((id) => {
      const material = new MeshStandardMaterial();
      material.name = `env:${id}`;
      textured.set(id, material);
      return material;
    });
    const factory = vi.fn(() => library);
    const h = mount({ manifest: withTextured(), envMaterials: factory, quality: 'HIGH' });
    h.runFrames(1);
    await settle();
    expect(factory).toHaveBeenCalledTimes(1);
    expect(factory).toHaveBeenCalledWith('HIGH');
    expect(calls).toEqual(
      expect.arrayContaining([
        ['tr-beach-sand', 1],
        ['tr-rock', 1],
        ['tr-wooden-dock', 1.5],
      ]),
    );
    const scene = h.scene();
    expect((meshIn(scene, 'env-sand').material as MeshStandardMaterial).name).toBe(
      'env:tr-beach-sand',
    );
    // A textured static box keeps its own mesh, never merged into a colour batch.
    expect((meshIn(scene, 'env-quay').material as MeshStandardMaterial).name).toBe('env:tr-rock');
    expect((meshIn(scene, 'env-deck').material as MeshStandardMaterial).name).toBe(
      'env:tr-wooden-dock',
    );
    h.engine.dispose();
    expect(library.dispose).toHaveBeenCalledTimes(1);
  });

  it('keeps the authored colour where the library has nothing, and where no library is given', async () => {
    const { library } = fakeLibrary(() => null);
    const h = mount({ manifest: withTextured(), envMaterials: () => library });
    h.runFrames(1);
    await settle();
    const plane = meshIn(h.scene(), 'env-sand').material as MeshStandardMaterial;
    expect(plane.color.getHex()).toBe(0xd8c08a);
    h.engine.dispose();

    const bare = mount({ manifest: withTextured() });
    bare.runFrames(1);
    await settle();
    expect((meshIn(bare.scene(), 'env-sand').material as MeshStandardMaterial).color.getHex()).toBe(
      0xd8c08a,
    );
    bare.engine.dispose();
  });

  it('never makes a library for a scene that names no library material', () => {
    const factory = vi.fn();
    const h = mount({ envMaterials: factory });
    h.runFrames(1);
    expect(factory).not.toHaveBeenCalled();
    h.engine.dispose();
  });

  it('a material arriving after dispose is not applied', async () => {
    let release!: (material: MeshStandardMaterial) => void;
    const library: EnvMaterialLibrary = {
      get: vi.fn(() => new Promise<MeshStandardMaterial | null>((resolve) => (release = resolve))),
      image: vi.fn(async () => null),
      stats: () => ({ materials: 0, textureUses: 0, fallbacks: 0 }),
      dispose: vi.fn(),
    };
    const h = mount({
      manifest: withTextured({
        materials: [],
        surfaces: [],
        scenery: [withTextured().scenery.at(-2)!],
      }),
      envMaterials: () => library,
    });
    h.runFrames(1);
    const plane = meshIn(h.scene(), 'env-sand');
    h.engine.dispose();
    const late = new MeshStandardMaterial();
    release(late);
    await settle();
    expect(plane.material).not.toBe(late);
  });
});
