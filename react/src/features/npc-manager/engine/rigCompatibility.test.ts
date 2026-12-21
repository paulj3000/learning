// @vitest-environment jsdom
import { AnimationClip, Bone, VectorKeyframeTrack, type Object3D } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { cloneAssetScene } from '../../island-map/three/assets/cloneAsset';
import { parseRiggedTestCharacter } from '../../../test/riggedTestCharacter';
import {
  JOINT_PROFILES,
  SEMANTIC_JOINTS,
  checkClipForRig,
  checkHumanoidRig,
  jointKey,
} from './rigCompatibility';

let gltf: GLTF;
beforeAll(async () => {
  gltf = await parseRiggedTestCharacter();
});

function fresh(): Object3D {
  return cloneAssetScene(gltf.scene);
}

function node(root: Object3D, name: string): Object3D {
  let found: Object3D | undefined;
  root.traverse((n) => {
    if (n.name === name) found = n;
  });
  if (!found) throw new Error(`no node ${name}`);
  return found;
}

describe('LAI-Humanoid-v1 rig check', () => {
  it('accepts the rigged fixture and finds all 17 joints by the d21-test-rig profile', () => {
    const report = checkHumanoidRig(fresh());
    expect(report.errors).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.profile).toBe('d21-test-rig');
    expect(Object.keys(report.jointMap)).toHaveLength(SEMANTIC_JOINTS.length);
    expect(report.jointMap.leftHand).toBe('Hand_L');
  });

  it('names a missing required joint and fails', () => {
    const root = fresh();
    node(root, 'Head').name = 'Skull';
    const report = checkHumanoidRig(root);
    expect(report.ok).toBe(false);
    expect(report.errors).toContainEqual({ code: 'joint_unmapped', subject: 'head' });
  });

  it('refuses a broken hierarchy (a hand that is not under its arm)', () => {
    const root = fresh();
    const hand = node(root, 'Hand_L');
    node(root, 'Hips').add(hand);
    const report = checkHumanoidRig(root);
    expect(report.errors).toContainEqual({ code: 'hierarchy', subject: 'leftHand' });
  });

  it('allows intermediate joints (a shoulder) between chest and the arm', () => {
    const root = fresh();
    const shoulder = new Bone();
    shoulder.name = 'Shoulder_L';
    const arm = node(root, 'UpperArm_L');
    arm.parent!.add(shoulder);
    shoulder.add(arm);
    expect(checkHumanoidRig(root).ok).toBe(true);
  });

  it('refuses more than 60 joints', () => {
    const root = fresh();
    const hips = node(root, 'Hips');
    for (let i = 0; i < 50; i += 1) {
      const extra = new Bone();
      extra.name = `Extra_${i}`;
      hips.add(extra);
    }
    const report = checkHumanoidRig(root);
    expect(report.errors).toContainEqual({ code: 'too_many_joints' });
  });

  it('refuses a model with no skin, a null scene and an ambiguous name', () => {
    expect(checkHumanoidRig(null).errors).toEqual([{ code: 'no_scene' }]);
    const root = fresh();
    const skinned: Object3D[] = [];
    root.traverse((n) => {
      if ((n as { isSkinnedMesh?: boolean }).isSkinnedMesh) skinned.push(n);
    });
    skinned.forEach((m) => m.removeFromParent());
    expect(checkHumanoidRig(root).errors).toContainEqual({ code: 'no_skin' });
    const twin = fresh();
    node(twin, 'Hips').add(node(twin, 'Spine').clone());
    expect(checkHumanoidRig(twin).errors.some((e) => e.code === 'joint_ambiguous')).toBe(true);
  });

  it('a stored joint map overrides the profile search', () => {
    const root = fresh();
    node(root, 'Head').name = 'Skull';
    const map = { ...JOINT_PROFILES['d21-test-rig'], head: 'Skull' };
    const report = checkHumanoidRig(root, { joints: map });
    expect(report.ok).toBe(true);
    expect(report.profile).toBe('stored');
  });

  it('folds case, punctuation and the mixamorig prefix in names', () => {
    expect(jointKey('UpperArm.L')).toBe(jointKey('upperarm_l'));
    expect(jointKey('mixamorig:Hips')).toBe('hips');
  });
});

describe('clip compatibility', () => {
  it('accepts the fixture clips, which move no root and scale no joint', () => {
    const root = fresh();
    for (const clip of gltf.animations) {
      expect(checkClipForRig(clip, root, 'Hips')).toEqual({ ok: true, errors: [] });
    }
  });

  it('rejects an empty clip, an unknown joint, a scale track and root motion', () => {
    const root = fresh();
    const v = (name: string) => new VectorKeyframeTrack(name, [0, 1], [0, 0, 0, 0, 1, 0]);
    expect(checkClipForRig(new AnimationClip('Empty', 1, []), root, 'Hips').errors[0].code).toBe(
      'clip_empty',
    );
    const unknown = new AnimationClip('U', 1, [v('Tail_9.position')]);
    expect(checkClipForRig(unknown, root, 'Hips').errors[0].code).toBe('clip_unknown_joint');
    const scaled = new AnimationClip('S', 1, [v('Head.scale')]);
    expect(checkClipForRig(scaled, root, 'Hips').errors[0].code).toBe('joint_scale_track');
    const moving = new AnimationClip('M', 1, [v('Hips.position')]);
    expect(checkClipForRig(moving, root, 'Hips').errors[0].code).toBe('root_motion');
    // Moving a non-root joint (a hand) is ordinary animation.
    const hand = new AnimationClip('H', 1, [v('Hand_L.position')]);
    expect(checkClipForRig(hand, root, 'Hips').ok).toBe(true);
  });
});
