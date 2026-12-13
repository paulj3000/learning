// @vitest-environment jsdom
import { Box3, Vector3, type Bone, type SkinnedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import {
  D21_REQUIRED_SEMANTIC_JOINTS,
  RIGGED_TEST_CHARACTER_CLIPS,
  RIGGED_TEST_CHARACTER_JOINT_MAP,
  RIGGED_TEST_CHARACTER_JOINTS,
  parseRiggedTestCharacter,
  readRiggedTestCharacter,
} from './riggedTestCharacter';

interface Document {
  nodes: { name?: string; scale?: number[]; children?: number[] }[];
  skins: { joints: number[]; skeleton?: number }[];
  meshes: { primitives: { attributes: Record<string, number> }[] }[];
  accessors: { type: string }[];
}

const document = JSON.parse(readRiggedTestCharacter()) as Document;

/**
 * The rigged test character conforms to the D21 character skeleton standard (OD-8, section 2), so
 * it can serve as the test model for joint-map profiles and the compatibility checks.
 */
describe('rigged test character — D21 skeleton conformance', () => {
  it('has one skin of 60 joints or fewer, exactly the 17 required ones here', () => {
    expect(document.skins).toHaveLength(1);
    expect(document.skins[0]!.joints).toHaveLength(RIGGED_TEST_CHARACTER_JOINTS);
    expect(RIGGED_TEST_CHARACTER_JOINTS).toBeLessThanOrEqual(60);
  });

  it('resolves every required semantic joint through its joint map, each exactly once', () => {
    const jointNames = document.skins[0]!.joints.map((index) => document.nodes[index]!.name);
    expect(Object.keys(RIGGED_TEST_CHARACTER_JOINT_MAP).sort()).toEqual(
      [...D21_REQUIRED_SEMANTIC_JOINTS].sort(),
    );
    const mapped = Object.values(RIGGED_TEST_CHARACTER_JOINT_MAP);
    expect(new Set(mapped).size).toBe(mapped.length);
    for (const name of mapped) {
      expect(
        jointNames.filter((joint) => joint === name),
        name,
      ).toHaveLength(1);
    }
  });

  it('roots the skeleton at the hips and has no joint scale', () => {
    const skin = document.skins[0]!;
    expect(document.nodes[skin.skeleton!]!.name).toBe(RIGGED_TEST_CHARACTER_JOINT_MAP.hips);
    for (const index of skin.joints) expect(document.nodes[index]!.scale).toBeUndefined();
  });

  it('binds at most 4 weights per vertex', () => {
    for (const mesh of document.meshes) {
      for (const primitive of mesh.primitives) {
        expect(document.accessors[primitive.attributes.JOINTS_0!]!.type).toBe('VEC4');
        expect(primitive.attributes.JOINTS_1).toBeUndefined();
      }
    }
  });

  it('stands on y = 0 facing +Z, with the left side at +X and the arms horizontal', async () => {
    const gltf = await parseRiggedTestCharacter();
    gltf.scene.updateMatrixWorld(true);
    const box = new Box3().setFromObject(gltf.scene);
    expect(box.min.y).toBeCloseTo(0, 5);
    expect(box.max.y - box.min.y).toBeGreaterThan(1.4);

    const at = (semantic: keyof typeof RIGGED_TEST_CHARACTER_JOINT_MAP) =>
      (
        gltf.scene.getObjectByName(RIGGED_TEST_CHARACTER_JOINT_MAP[semantic]) as Bone
      ).getWorldPosition(new Vector3());
    expect(at('leftHand').x).toBeGreaterThan(at('rightHand').x);
    expect(at('leftFoot').x).toBeGreaterThan(0);
    // T-pose: each arm within 45 degrees of horizontal (D21 section 2).
    for (const [shoulder, hand] of [
      ['leftUpperArm', 'leftHand'],
      ['rightUpperArm', 'rightHand'],
    ] as const) {
      const arm = at(hand).sub(at(shoulder));
      expect(Math.abs(Math.atan2(arm.y, Math.abs(arm.x)))).toBeLessThan(Math.PI / 4);
    }
  });

  it('carries only vocabulary clips, each animating its own joints', async () => {
    const gltf = await parseRiggedTestCharacter();
    expect(gltf.animations.map((clip) => clip.name).sort()).toEqual(
      [...RIGGED_TEST_CHARACTER_CLIPS].sort(),
    );
    const jointNames = new Set(Object.values(RIGGED_TEST_CHARACTER_JOINT_MAP));
    for (const clip of gltf.animations) {
      for (const track of clip.tracks) {
        expect(jointNames.has(track.name.split('.')[0]!), `${clip.name}: ${track.name}`).toBe(true);
      }
    }
    const skinned: SkinnedMesh[] = [];
    gltf.scene.traverse((child) => {
      if ((child as SkinnedMesh).isSkinnedMesh) skinned.push(child as SkinnedMesh);
    });
    expect(skinned).toHaveLength(2);
  });
});
