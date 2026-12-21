// @vitest-environment jsdom
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { cloneAssetScene } from '../../island-map/three/assets/cloneAsset';
import { parseRiggedTestCharacter } from '../../../test/riggedTestCharacter';
import type { NpcSpawn } from '../contracts/engine';
import type { RuntimeCharacter, RuntimeVariant } from '../contracts/types';
import { createAnimationLibrary } from './animationLibrary';
import { createNpcRuntime, type LoadedNpcModel, type NpcModelLoader } from './createNpcRuntime';
import { normaliseAttachPoint, socketsFromJointMap } from './npcCharacter';
import { JOINT_PROFILES } from './rigCompatibility';
import { ownedSkeletons } from './npcModelCache';

let gltf: GLTF;
beforeAll(async () => {
  gltf = await parseRiggedTestCharacter();
});

const HAT = { assetId: 'acc-hat', version: null };
const BAG = { assetId: 'acc-bag', version: null };

function variant(extras: RuntimeVariant['extras'] = [], map = {}): RuntimeVariant {
  return {
    variantKey: 'v',
    displayName: 'V',
    model: { assetId: 'rig-model', version: null },
    portrait: null,
    scale: 1,
    rotationOffsetY: 0,
    positionOffsetY: 0,
    animationMap: map,
    extras,
  };
}

function spawn(key: string, v: RuntimeVariant): NpcSpawn {
  const character: RuntimeCharacter = {
    npcId: `npc-${key}`,
    displayName: key,
    role: 'AMBIENT',
    ageBands: [],
    personality: {},
    dialogueMode: 'AUTHORED',
    voiceProfile: null,
    defaultVariant: 'v',
    variants: [v],
  };
  return {
    placement: {
      placementKey: key,
      npcId: character.npcId,
      variant: 'v',
      behavior: null,
      position: { x: 0, y: 0, z: 0 },
      rotationY: 0,
      scale: 1,
      interactionRadius: 2,
    },
    character,
  };
}

/** A loader over one shared source, counting releases; accessory ids load as small meshes. */
function sharedLoader(options: { failIds?: string[]; noClips?: boolean } = {}) {
  const sourceGeometry = new BoxGeometry(0.1, 0.1, 0.1);
  const geometryDispose = vi.spyOn(sourceGeometry, 'dispose');
  const stats = { released: 0, loaded: 0, accessoryReleased: 0 };
  const loadModel: NpcModelLoader = async (ref) => {
    stats.loaded += 1;
    if (options.failIds?.includes(ref.assetId)) throw new Error('missing');
    if (ref.assetId.startsWith('acc-')) {
      const scene = new Group();
      scene.add(new Mesh(sourceGeometry, new MeshStandardMaterial({ name: 'Acc' })));
      return {
        scene,
        animations: [],
        release: () => {
          stats.accessoryReleased += 1;
        },
      } satisfies LoadedNpcModel;
    }
    const scene = cloneAssetScene(gltf.scene);
    const skeletons = ownedSkeletons(scene, gltf.scene);
    return {
      scene,
      animations: options.noClips ? [] : gltf.animations,
      release: () => {
        stats.released += 1;
        for (const s of skeletons) s.dispose();
      },
    };
  };
  return { loadModel, stats, sourceGeometry, geometryDispose };
}

async function flush() {
  for (let i = 0; i < 12; i += 1) await new Promise((r) => setTimeout(r, 0));
}

function library() {
  const lib = createAnimationLibrary();
  lib.register('LAI-Humanoid-v1', {
    clips: gltf.animations,
    stateMap: { idle: 'Idle', walk: 'Walk', wave: 'Wave' },
    jointMap: JOINT_PROFILES['d21-test-rig'],
  });
  return lib;
}

function find(root: Object3D, name: string): Object3D | undefined {
  let found: Object3D | undefined;
  root.traverse((n) => {
    if (n.name === name) found = n;
  });
  return found;
}

describe('attach point names', () => {
  it('accepts the contract and the avatar spellings, and nothing else', () => {
    expect(normaliseAttachPoint('hand.left')).toBe('hand_left');
    expect(normaliseAttachPoint('Hand_Right')).toBe('hand_right');
    expect(normaliseAttachPoint('head')).toBe('head');
    expect(normaliseAttachPoint('tail')).toBeNull();
    expect(socketsFromJointMap({ head: 'Head', rightHand: 'Hand_R' })).toEqual({
      head: { node: 'Head' },
      hand_right: { node: 'Hand_R' },
    });
  });
});

describe('NPC runtime through the Character and Avatar Engine', () => {
  it('without the option the runtime is unchanged: no instance, variant clips only', async () => {
    const { loadModel } = sharedLoader();
    const runtime = createNpcRuntime({
      parent: new Group(),
      loadModel,
      reducedMotion: () => false,
      loadTimeoutMs: 0,
    });
    runtime.mount([spawn('a', variant([{ role: 'ACCESSORY', asset: HAT, attachPoint: 'head' }]))]);
    await flush();
    const root = runtime.rootOf('a')!;
    expect(find(root, 'Head')!.children.some((c) => (c as Mesh).isMesh)).toBe(false);
    runtime.dispose();
  });

  it('wears an accessory on the head and a pack on the back, and fills missing states from the library', async () => {
    const { loadModel } = sharedLoader();
    const diagnostics: string[] = [];
    const runtime = createNpcRuntime({
      parent: new Group(),
      loadModel,
      reducedMotion: () => false,
      loadTimeoutMs: 0,
      character: { library: library(), onDiagnostic: (c) => diagnostics.push(c) },
    });
    // The variant maps only idle; walk comes from the shared library.
    runtime.mount([
      spawn(
        'a',
        variant(
          [
            { role: 'ACCESSORY', asset: HAT, attachPoint: 'head' },
            { role: 'ACCESSORY', asset: BAG, attachPoint: 'back' },
          ],
          { idle: 'Idle' },
        ),
      ),
    ]);
    await flush();
    const root = runtime.rootOf('a')!;
    expect(
      find(root, 'Head')!.children.some((c) => c.name === '' && (c.children[0] as Mesh)?.isMesh),
    ).toBe(true);
    expect(find(root, 'Chest')!.children.some((c) => (c.children[0] as Mesh)?.isMesh)).toBe(true);
    expect(diagnostics).toEqual([]);
    runtime.dispose();
  });

  it('a model with no clips of its own still walks, using the shared library', async () => {
    const { loadModel } = sharedLoader({ noClips: true });
    const runtime = createNpcRuntime({
      parent: new Group(),
      loadModel,
      reducedMotion: () => false,
      loadTimeoutMs: 0,
      character: { library: library() },
    });
    runtime.mount([spawn('a', variant([], {}))]);
    await flush();
    const probe = runtime.rootOf('a')!.userData.npcDiagnostics as () => {
      animation: { clip: string | null };
    };
    runtime.update(0.1, null);
    expect(probe().animation.clip).toBe('Idle');
    runtime.dispose();
  });

  it('skips a bad extra and keeps the NPC: unknown socket, failed load', async () => {
    const { loadModel } = sharedLoader({ failIds: ['acc-bag'] });
    const diagnostics: string[] = [];
    const runtime = createNpcRuntime({
      parent: new Group(),
      loadModel,
      reducedMotion: () => false,
      loadTimeoutMs: 0,
      character: { onDiagnostic: (c) => diagnostics.push(c) },
    });
    runtime.mount([
      spawn(
        'a',
        variant([
          { role: 'ACCESSORY', asset: HAT, attachPoint: 'tail' },
          { role: 'ACCESSORY', asset: BAG, attachPoint: 'back' },
          { role: 'TEXTURE', asset: HAT, attachPoint: 'head' },
        ]),
      ),
    ]);
    await flush();
    expect(runtime.rootOf('a')!.visible).toBe(true);
    expect(diagnostics).toEqual(['extra_unknown_socket', 'extra_load_failed']);
    runtime.dispose();
  });

  it("an incompatible rig keeps the model's own clips and reports once", async () => {
    const lib = library();
    const diagnostics: string[] = [];
    const loadModel: NpcModelLoader = async () => {
      const scene = new Group();
      scene.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
      return { scene, animations: [] };
    };
    const runtime = createNpcRuntime({
      parent: new Group(),
      loadModel,
      reducedMotion: () => false,
      loadTimeoutMs: 0,
      character: { library: lib, onDiagnostic: (c) => diagnostics.push(c) },
    });
    runtime.mount([spawn('a', variant())]);
    await flush();
    expect(diagnostics).toEqual(['rig_incompatible']);
    expect(runtime.rootOf('a')!.visible).toBe(true);
    runtime.update(0.1, null);
    runtime.dispose();
  });

  it('two NPCs on one rig and one library look different and animate independently', async () => {
    const { loadModel } = sharedLoader();
    const runtime = createNpcRuntime({
      parent: new Group(),
      loadModel,
      reducedMotion: () => false,
      loadTimeoutMs: 0,
      character: { library: library() },
    });
    runtime.mount([
      spawn(
        'a',
        variant([{ role: 'ACCESSORY', asset: HAT, attachPoint: 'head' }], { idle: 'Idle' }),
      ),
      spawn('b', variant([], { idle: 'Idle' })),
    ]);
    await flush();
    const a = runtime.rootOf('a')!;
    const b = runtime.rootOf('b')!;
    expect(find(a, 'Head')!.children.length).toBeGreaterThan(find(b, 'Head')!.children.length);
    runtime.send({ type: 'animate', placementKey: 'a', state: 'wave', mode: 'loop' });
    for (let i = 0; i < 5; i += 1) runtime.update(0.1, null);
    const snap = (r: Object3D) =>
      (r.userData.npcDiagnostics as () => { animation: { overlay: unknown } })().animation.overlay;
    expect(snap(a)).toMatchObject({ state: 'wave' });
    expect(snap(b)).toBeNull();
    runtime.dispose();
  });

  it('repeated unmount, remount and realm transitions release every clone once and spare the shared source', async () => {
    const { loadModel, stats, geometryDispose } = sharedLoader();
    const runtime = createNpcRuntime({
      parent: new Group(),
      loadModel,
      reducedMotion: () => false,
      loadTimeoutMs: 0,
      character: { library: library() },
    });
    const extras: RuntimeVariant['extras'] = [
      { role: 'ACCESSORY', asset: HAT, attachPoint: 'head' },
    ];
    for (let round = 0; round < 5; round += 1) {
      runtime.mount([spawn('a', variant(extras)), spawn('b', variant(extras))]);
      await flush();
      runtime.mount([]); // leaving the realm
      await flush();
    }
    expect(stats.released).toBe(10);
    expect(stats.accessoryReleased).toBe(10);
    runtime.dispose();
    expect(stats.released).toBe(10);
    expect(geometryDispose).not.toHaveBeenCalled();
  });

  it('an NPC removed while its accessory loads releases the late accessory', async () => {
    const stats = { acc: 0, model: 0 };
    let finishAccessory: (m: LoadedNpcModel) => void = () => {};
    const loadModel: NpcModelLoader = (ref) => {
      if (ref.assetId.startsWith('acc-')) {
        return new Promise((resolve) => {
          finishAccessory = resolve;
        });
      }
      const scene = cloneAssetScene(gltf.scene);
      return Promise.resolve({
        scene,
        animations: gltf.animations,
        release: () => {
          stats.model += 1;
        },
      });
    };
    const runtime = createNpcRuntime({
      parent: new Group(),
      loadModel,
      reducedMotion: () => false,
      loadTimeoutMs: 0,
      character: {},
    });
    runtime.mount([spawn('a', variant([{ role: 'ACCESSORY', asset: HAT, attachPoint: 'head' }]))]);
    await flush();
    runtime.mount([]);
    finishAccessory({
      scene: new Group(),
      animations: [],
      release: () => {
        stats.acc += 1;
      },
    });
    await flush();
    expect(stats).toEqual({ acc: 1, model: 1 });
    runtime.dispose();
  });
});

describe('reduced motion through the engine', () => {
  // A model with no clip to play gets a small procedural motion; reduced motion turns it off. The
  // rig here is incompatible on purpose, so no library clip can fill in.
  async function travelled(reduced: boolean): Promise<number> {
    const loadModel: NpcModelLoader = async () => {
      const scene = new Group();
      scene.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
      return { scene, animations: [] };
    };
    const runtime = createNpcRuntime({
      parent: new Group(),
      loadModel,
      reducedMotion: () => reduced,
      loadTimeoutMs: 0,
      character: { library: library() },
    });
    runtime.mount([spawn('a', variant())]);
    await flush();
    const model = runtime.rootOf('a')!.children[0]!;
    let low = Infinity;
    let high = -Infinity;
    for (let i = 0; i < 90; i += 1) {
      runtime.update(1 / 60, null);
      low = Math.min(low, model.position.y);
      high = Math.max(high, model.position.y);
    }
    runtime.dispose();
    return high - low;
  }

  it('moves a clip-less model normally and keeps it still when reduced', async () => {
    expect(await travelled(false)).toBeGreaterThan(0.001);
    expect(await travelled(true)).toBe(0);
  });
});
