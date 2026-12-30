// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { cloneAssetScene } from '../../island-map/three/assets/cloneAsset';
import { JOINT_PROFILES, SEMANTIC_JOINTS } from '../engine/rigCompatibility';
import { ownedSkeletons } from '../engine/npcModelCache';
import { parseServedAppearance, type LoadAsset } from '../engine/servedAppearance';
import { mountCharacterPreview, type PreviewRenderer } from './mountCharacterPreview';

const DIR = resolve(process.cwd(), 'src/test/fixtures/models/cae');
const parse = (file: string) =>
  new GLTFLoader().parseAsync(readFileSync(resolve(DIR, file), 'utf8'), '');
let ada: GLTF;
let bo: GLTF;
beforeAll(async () => {
  [ada, bo] = await Promise.all([parse('explorer-ada.gltf'), parse('explorer-bo.gltf')]);
});

const joints = Object.fromEntries(
  SEMANTIC_JOINTS.map((j) => [j, (JOINT_PROFILES['d21-test-rig'] as Record<string, string>)[j]]),
);
const served = (parts: unknown[]) =>
  parseServedAppearance({
    key: 'explorer-bo',
    baseRef: 'explorer-bo',
    rig: {
      key: 'LAI-Humanoid-v1',
      version: 1,
      joints,
      sockets: {},
      socketOffsets: { head: { position: [0, 0.3, 0] } },
      clips: { required: ['idle'], optional: ['wave'], names: {}, libraryRef: 'clips' },
    },
    parts,
  })!;
const HAT = {
  slot: 'hat',
  key: 'hat.captain',
  kind: 'MESH',
  ref: 'hat',
  colour: null,
  socket: 'head',
};

function setup(reducedMotion: boolean) {
  const stats = { baseReleased: 0, hatReleased: 0, loads: 0 };
  const load: LoadAsset = async (ref) => {
    stats.loads += 1;
    if (ref === 'hat') {
      const scene = new Group();
      scene.add(new Mesh(new BoxGeometry(0.2, 0.1, 0.2), new MeshStandardMaterial()));
      return { scene, animations: [], release: () => void (stats.hatReleased += 1) };
    }
    const src = ref === 'clips' ? ada : bo;
    const scene = cloneAssetScene(src.scene);
    const skeletons = ownedSkeletons(scene, src.scene);
    return {
      scene,
      animations: src.animations,
      release: () => {
        if (ref === 'explorer-bo') stats.baseReleased += 1;
        skeletons.forEach((s) => s.dispose());
      },
    };
  };
  const renderer = {
    setSize: vi.fn(),
    render: vi.fn(),
    dispose: vi.fn(),
    forceContextLoss: vi.fn(),
  } satisfies PreviewRenderer;
  const frames: ((t: number) => void)[] = [];
  const request = vi.fn((cb: (t: number) => void) => frames.push(cb));
  const cancel = vi.fn();
  const mount = (extra: { releaseContext?: boolean } = {}) =>
    mountCharacterPreview(
      document.createElement('canvas'),
      { baseRef: 'explorer-bo', load },
      {
        reducedMotion,
        createRenderer: () => renderer,
        requestFrame: request,
        cancelFrame: cancel,
        ...extra,
      },
    );
  return { stats, renderer, frames, request, cancel, mount };
}

describe('mountCharacterPreview', () => {
  it('shows the base model, replaces the look on each setAppearance, frees the old one', async () => {
    const t = setup(false);
    const preview = await t.mount();
    expect(t.renderer.render).toHaveBeenCalled();
    const first = await preview.setAppearance(served([HAT]));
    expect(first.applied).toEqual(['hat.captain']);
    // The base built at mount was freed when the look replaced it.
    expect(t.stats.baseReleased).toBe(1); // the mount-time character was disposed
    const second = await preview.setAppearance(served([]));
    expect(second).toEqual({ applied: [], refused: [] });
    expect(t.stats.hatReleased).toBe(1); // the hat went with the character it was worn by
    preview.dispose();
    expect(t.stats.baseReleased).toBe(3);
  });

  it('frees the GPU copies of the geometry and materials it drew when disposed', async () => {
    const t = setup(true);
    const preview = await t.mount();
    const scene = t.renderer.render.mock.calls[0]![0] as Group;
    const freed = { geometry: 0, material: 0 };
    scene.traverse((node) => {
      const mesh = node as Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.addEventListener('dispose', () => void (freed.geometry += 1));
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach((m) => m.addEventListener('dispose', () => void (freed.material += 1)));
    });
    expect(freed).toEqual({ geometry: 0, material: 0 });
    preview.dispose();
    expect(freed.geometry).toBeGreaterThan(0);
    expect(freed.material).toBeGreaterThan(0);
  });

  it('releases the WebGL context on dispose only when the mount owns its canvas', async () => {
    const plainTest = setup(true);
    (await plainTest.mount()).dispose();
    expect(plainTest.renderer.forceContextLoss).not.toHaveBeenCalled();

    const owned = setup(true);
    const preview = await owned.mount({ releaseContext: true });
    preview.dispose();
    preview.dispose();
    expect(owned.renderer.forceContextLoss).toHaveBeenCalledTimes(1);
  });

  it('animates with the shared library, runs a loop, and stops it on dispose (idempotent)', async () => {
    const t = setup(false);
    const preview = await t.mount();
    await preview.setAppearance(served([]));
    preview.setAnimation('wave');
    expect(t.request).toHaveBeenCalled();
    t.frames.shift()!(16);
    t.frames.shift()!(32);
    expect(t.renderer.render.mock.calls.length).toBeGreaterThan(2);
    preview.dispose();
    preview.dispose();
    expect(t.renderer.dispose).toHaveBeenCalledTimes(1);
    expect(t.cancel).toHaveBeenCalledTimes(1);
    const after = await preview.setAppearance(served([HAT]));
    expect(after.applied).toEqual([]);
  });

  it('reducedMotion: still frames only, no loop', async () => {
    const t = setup(true);
    const preview = await t.mount();
    expect(t.request).not.toHaveBeenCalled();
    const drawn = t.renderer.render.mock.calls.length;
    preview.setYaw(0.5);
    preview.resize(200, 300);
    expect(t.renderer.render.mock.calls.length).toBe(drawn + 2);
    expect(t.renderer.setSize).toHaveBeenCalledWith(200, 300, false);
    preview.resize(0, 0);
    expect(t.renderer.setSize).toHaveBeenCalledTimes(1);
    preview.dispose();
  });

  it('a missing base model rejects and frees the renderer', async () => {
    const t = setup(false);
    await expect(
      mountCharacterPreview(
        document.createElement('canvas'),
        {
          baseRef: 'x',
          load: async () => {
            throw new Error('404');
          },
        },
        { createRenderer: () => t.renderer },
      ),
    ).rejects.toThrow('preview_model_unavailable');
    expect(t.renderer.dispose).toHaveBeenCalledTimes(1);
  });

  it('the newest setAppearance wins when two overlap', async () => {
    const t = setup(true);
    const preview = await t.mount();
    const a = preview.setAppearance(served([HAT]));
    const b = preview.setAppearance(served([]));
    const [ra, rb] = await Promise.all([a, b]);
    expect(ra.applied).toEqual([]);
    expect(rb).toEqual({ applied: [], refused: [] });
    preview.dispose();
    expect(t.stats.hatReleased).toBe(0); // the superseded build never loaded its hat
  });
});
