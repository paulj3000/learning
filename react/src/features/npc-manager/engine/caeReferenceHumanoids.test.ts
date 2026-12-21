// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Mesh, MeshStandardMaterial, type Object3D, type SkinnedMesh } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { cloneAssetScene } from '../../island-map/three/assets/cloneAsset';
import { createNpcAnimator } from '../animation/npcAnimator';
import { createAnimationLibrary } from './animationLibrary';
import { buildCharacter } from './npcCharacter';
import {
  JOINT_PROFILES,
  SEMANTIC_JOINTS,
  checkClipForRig,
  checkHumanoidRig,
  type JointMap,
} from './rigCompatibility';

/**
 * The two temporary reference humanoids (scripts/generate-cae-reference-humanoids.ts, licence
 * "original", docs/cae/CAE-REFERENCE-HUMANOIDS.md): one rig, one clip set, two different people.
 */
const DIR = resolve(process.cwd(), 'src/test/fixtures/models/cae');
const parse = (file: string) =>
  new GLTFLoader().parseAsync(readFileSync(resolve(DIR, file), 'utf8'), '');

let ada: GLTF;
let bo: GLTF;
beforeAll(async () => {
  [ada, bo] = await Promise.all([parse('explorer-ada.gltf'), parse('explorer-bo.gltf')]);
});

function meshes(root: Object3D): SkinnedMesh[] {
  const out: SkinnedMesh[] = [];
  root.traverse((n) => {
    if ((n as SkinnedMesh).isSkinnedMesh) out.push(n as SkinnedMesh);
  });
  return out;
}

function triangles(root: Object3D): number {
  return meshes(root).reduce((sum, m) => sum + (m.geometry.index?.count ?? 0) / 3, 0);
}

function colours(root: Object3D): Record<string, number> {
  const out: Record<string, number> = {};
  root.traverse((n) => {
    const m = (n as Mesh).material as MeshStandardMaterial | undefined;
    if (m?.name) out[m.name] = m.color.getHex();
  });
  return out;
}

function pos(root: Object3D, name: string): number[] {
  let q: number[] = [];
  root.traverse((n) => {
    if (n.name === name) q = n.quaternion.toArray().map((x) => Math.round(x * 1e4) / 1e4);
  });
  return q;
}

describe('reference humanoids', () => {
  it('both are LAI-Humanoid-v1: 17 joints, one hierarchy, the same joint map', () => {
    const a = checkHumanoidRig(ada.scene);
    const b = checkHumanoidRig(bo.scene);
    expect(a.errors).toEqual([]);
    expect(b.errors).toEqual([]);
    expect(a.jointMap).toEqual(b.jointMap);
    expect(Object.keys(a.jointMap)).toHaveLength(SEMANTIC_JOINTS.length);
  });

  it('are visibly different people: meshes, proportions and every material role colour', () => {
    expect(triangles(ada.scene)).not.toBe(triangles(bo.scene));
    const ca = colours(ada.scene);
    const cb = colours(bo.scene);
    for (const role of Object.keys(ca)) expect(cb[role]).not.toBe(ca[role]);
    expect(Object.keys(ca).sort()).toEqual(Object.keys(cb).sort());
    expect(
      Object.keys(ca).every((r) => ['body', 'accent', 'skin', 'hair', 'eyes', 'cloth'].includes(r)),
    ).toBe(true);
  });

  it('fit the contract budgets: draw calls, triangles, no textures', () => {
    for (const g of [ada, bo]) {
      expect(meshes(g.scene).length).toBeLessThanOrEqual(12); // one draw call per skinned primitive
      expect(triangles(g.scene)).toBeLessThanOrEqual(30000);
      let textures = 0;
      g.scene.traverse((n) => {
        const m = (n as Mesh).material as MeshStandardMaterial | undefined;
        if (m?.map) textures += 1;
      });
      expect(textures).toBe(0);
    }
  });

  it('the clip set is compatible with both rigs (rotations only, no root motion)', () => {
    expect(ada.animations.map((c) => c.name).sort()).toEqual([
      'Idle',
      'Jump',
      'Talk',
      'Walk',
      'Wave',
    ]);
    expect(bo.animations).toEqual([]);
    for (const clip of ada.animations) {
      expect(checkClipForRig(clip, ada.scene, 'Hips').ok).toBe(true);
      expect(checkClipForRig(clip, bo.scene, 'Hips').ok).toBe(true);
    }
  });

  it('Bo has no clips of his own, and still walks and talks through the shared library', () => {
    const library = createAnimationLibrary();
    library.register('LAI-Humanoid-v1', {
      clips: ada.animations,
      stateMap: { idle: 'Idle', walk: 'Walk', wave: 'Wave', talk: 'Talk', jump: 'Jump' },
      jointMap: JOINT_PROFILES['d21-test-rig'],
    });
    // Ada's variant maps her own clips; Bo's maps nothing, as he has none.
    const make = (g: GLTF, map: Record<string, string>) =>
      buildCharacter(
        { scene: cloneAssetScene(g.scene), animations: g.animations },
        map,
        { library },
        { reducedMotion: () => false },
      );
    const a = make(ada, { idle: 'Idle', walk: 'Walk' });
    const b = make(bo, {});
    expect(b.usedLibrary).toBe(true);
    b.instance.animator.setBase('walk');
    a.instance.animator.setBase('idle');
    for (let i = 0; i < 12; i += 1) {
      a.instance.update(0.1);
      b.instance.update(0.1);
    }
    expect(b.instance.animator.snapshot().clip).toBe('Walk');
    expect(a.instance.animator.snapshot().clip).toBe('Idle');
    expect(pos(b.instance.root, 'UpperLeg_L')).not.toEqual(pos(a.instance.root, 'UpperLeg_L'));
    for (const state of ['talk', 'wave', 'jump'] as const) {
      expect(b.instance.animator.resolveClip(state)?.name).toBeTruthy();
    }
    a.instance.dispose();
    b.instance.dispose();
  });
});

describe('ready for Finn (a per-joint map and arbitrary joint names)', () => {
  // Finn's real joint names are unknown until the commissioned model is inspected. This pins the
  // path: a recorded per-joint map (D21 section 2.2) is enough, with no change to the engine.
  const FINN_LIKE: JointMap = {
    hips: 'Fn_Pelvis',
    spine: 'Fn_Spine_A',
    chest: 'Fn_Spine_B',
    neck: 'Fn_Neck',
    head: 'Fn_Head',
    leftUpperArm: 'Fn_Arm_Upper_L',
    leftLowerArm: 'Fn_Arm_Lower_L',
    leftHand: 'Fn_Hand_L',
    rightUpperArm: 'Fn_Arm_Upper_R',
    rightLowerArm: 'Fn_Arm_Lower_R',
    rightHand: 'Fn_Hand_R',
    leftUpperLeg: 'Fn_Leg_Upper_L',
    leftLowerLeg: 'Fn_Leg_Lower_L',
    leftFoot: 'Fn_Foot_L',
    rightUpperLeg: 'Fn_Leg_Upper_R',
    rightLowerLeg: 'Fn_Leg_Lower_R',
    rightFoot: 'Fn_Foot_R',
  };

  function finnLike(): Object3D {
    const root = cloneAssetScene(bo.scene);
    const table = new Map<string, string>();
    const source = JOINT_PROFILES['d21-test-rig'];
    for (const key of SEMANTIC_JOINTS) table.set(source[key], FINN_LIKE[key]);
    root.traverse((n) => {
      const to = table.get(n.name);
      if (to) n.name = to;
    });
    return root;
  }

  it('is refused without a map, and accepted with the recorded one', () => {
    const root = finnLike();
    expect(checkHumanoidRig(root).ok).toBe(false);
    const report = checkHumanoidRig(root, { joints: FINN_LIKE });
    expect(report.errors).toEqual([]);
    expect(report.ok).toBe(true);
  });

  it('plays the shared clips by retargeting through the two declared maps', () => {
    const library = createAnimationLibrary();
    library.register('LAI-Humanoid-v1', {
      clips: ada.animations,
      stateMap: { idle: 'Idle', walk: 'Walk', wave: 'Wave' },
      jointMap: JOINT_PROFILES['d21-test-rig'],
    });
    const root = finnLike();
    const bound = library.bind('LAI-Humanoid-v1', root, { joints: FINN_LIKE });
    expect(bound.rejected).toEqual([]);
    const animator = createNpcAnimator({
      root,
      clips: bound.animations,
      animationMap: bound.animationMap,
      reducedMotion: () => false,
    });
    animator.setBase('walk');
    for (let i = 0; i < 6; i += 1) animator.update(0.1);
    expect(animator.snapshot().clip).toBe('Walk');
    expect(pos(root, 'Fn_Leg_Upper_L')).not.toEqual(pos(finnLike(), 'Fn_Leg_Upper_L'));
    animator.dispose();
  });
});

describe('the shared animation file and the reference hat', () => {
  it('explorer-clips has the rig, Ada’s five clips and one tiny anchor triangle; every clip fits the rig', async () => {
    const lib = await parse('explorer-clips.gltf');
    // Nothing skinned to draw; one 1 cm static triangle only, because the Asset Library validator
    // requires known geometry bounds in a default scene.
    expect(meshes(lib.scene)).toHaveLength(0);
    const plain: Mesh[] = [];
    lib.scene.traverse((n) => {
      if ((n as Mesh).isMesh) plain.push(n as Mesh);
    });
    expect(plain).toHaveLength(1);
    expect(lib.animations.map((c) => c.name).sort()).toEqual([
      'Idle',
      'Jump',
      'Talk',
      'Walk',
      'Wave',
    ]);
    const adaClips = ada.animations.map((c) => c.name).sort();
    expect(adaClips).toEqual(lib.animations.map((c) => c.name).sort());
    const report = checkHumanoidRig(lib.scene);
    // A library file has the skeleton and no skin, so `no_skin` is the one finding it is expected to have.
    expect(report.errors.map((e) => e.code)).toEqual(['no_skin']);
    for (const clip of lib.animations) {
      expect(checkClipForRig(clip, lib.scene, report.jointMap?.hips ?? null).errors).toEqual([]);
    }
  });

  it('a clip-less Bo animates from the file the rig serves', async () => {
    const lib = await parse('explorer-clips.gltf');
    const library = createAnimationLibrary();
    library.register('LAI-Humanoid-v1', {
      clips: lib.animations,
      stateMap: { idle: 'Idle', walk: 'Walk', wave: 'Wave', talk: 'Talk', jump: 'Jump' },
    });
    const built = buildCharacter(
      { scene: cloneAssetScene(bo.scene), animations: [] },
      {},
      { library },
      { reducedMotion: () => false },
    );
    expect(built.usedLibrary).toBe(true);
    built.instance.animator.play('wave');
    expect(built.instance.animator.snapshot().clip).toBe('Wave');
    built.instance.dispose();
  });

  it('the hat is one static mesh with its own material', async () => {
    const hat = await parse('hat-captain.gltf');
    const found: Mesh[] = [];
    hat.scene.traverse((n) => {
      if ((n as Mesh).isMesh) found.push(n as Mesh);
    });
    expect(found).toHaveLength(1);
    expect(meshes(hat.scene)).toHaveLength(0);
    expect((found[0]!.material as MeshStandardMaterial).name).toBe('accent');
  });
});

describe('a model whose own clips are named like the library’s', () => {
  it('plays its own clip for a state its map leaves out (Ada, empty variant map, library registered)', () => {
    const library = createAnimationLibrary();
    library.register('LAI-Humanoid-v1', {
      clips: ada.animations,
      stateMap: { idle: 'Idle', walk: 'Walk', wave: 'Wave', talk: 'Talk' },
    });
    const built = buildCharacter(
      { scene: cloneAssetScene(ada.scene), animations: ada.animations },
      {},
      { library },
      { reducedMotion: () => false },
    );
    // Nothing from the library was needed, so it is not reported as used...
    expect(built.usedLibrary).toBe(false);
    // ...yet idle is not dropped: the model's own `Idle` plays.
    expect(built.instance.animator.snapshot().clip).toBe('Idle');
    built.instance.animator.play('wave');
    expect(built.instance.animator.snapshot().clip).toBe('Wave');
    built.instance.dispose();
  });
});
