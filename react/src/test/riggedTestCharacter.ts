import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  createAssetLoader,
  type AssetLoader,
} from '../features/island-map/three/assets/assetLoader';
import type { AssetResolver } from '../features/island-map/three/assets/assetResolver';

/**
 * The rigged test character (ASSET-LIC-09, owner decision OD-22): an original, skinned figure
 * written by `scripts/generate-rigged-test-character.ts`, for tests that need a real rig. It
 * replaced the Quaternius `npc-harbor-master` and `npc-professor-ticktock`, which were removed
 * (licence audit C1). A test fixture only: not in `ASSET_MANIFEST`, never in `react/public`.
 *
 * One skin with the 17 required semantic joints of the D21 character skeleton standard (OD-8,
 * `docs/adventures/character-animation-standard.md` section 2.1), in a T-pose; two skinned meshes
 * (`Body`, `Arms`); and the clips `Idle`, `Walk` and `Wave`. It is the conforming test rig for
 * that standard's joint-map profiles and compatibility checks.
 */
export const RIGGED_TEST_CHARACTER_ID = 'rigged-test-character';
export const RIGGED_TEST_CHARACTER_PATH = resolve(
  process.cwd(),
  'src/test/fixtures/models/rigged-test-character.gltf',
);
export const RIGGED_TEST_CHARACTER_JOINTS = 17;
export const RIGGED_TEST_CHARACTER_REST_POSE = 'T-pose';

/** D21 section 2.1: the 17 required semantic joints. Game labels, not names a file must use. */
export const D21_REQUIRED_SEMANTIC_JOINTS = [
  'hips',
  'spine',
  'chest',
  'neck',
  'head',
  'leftUpperArm',
  'leftLowerArm',
  'leftHand',
  'rightUpperArm',
  'rightLowerArm',
  'rightHand',
  'leftUpperLeg',
  'leftLowerLeg',
  'leftFoot',
  'rightUpperLeg',
  'rightLowerLeg',
  'rightFoot',
] as const;
export type D21SemanticJoint = (typeof D21_REQUIRED_SEMANTIC_JOINTS)[number];

/** The fixture's joint map (D21 section 2.2): semantic joint to the file's own joint name. */
export const RIGGED_TEST_CHARACTER_JOINT_MAP: Readonly<Record<D21SemanticJoint, string>> = {
  hips: 'Hips',
  spine: 'Spine',
  chest: 'Chest',
  neck: 'Neck',
  head: 'Head',
  leftUpperArm: 'UpperArm_L',
  leftLowerArm: 'LowerArm_L',
  leftHand: 'Hand_L',
  rightUpperArm: 'UpperArm_R',
  rightLowerArm: 'LowerArm_R',
  rightHand: 'Hand_R',
  leftUpperLeg: 'UpperLeg_L',
  leftLowerLeg: 'LowerLeg_L',
  leftFoot: 'Foot_L',
  rightUpperLeg: 'UpperLeg_R',
  rightLowerLeg: 'LowerLeg_R',
  rightFoot: 'Foot_R',
};
export const RIGGED_TEST_CHARACTER_CLIPS = ['Idle', 'Walk', 'Wave'] as const;

export function readRiggedTestCharacter(): string {
  return readFileSync(RIGGED_TEST_CHARACTER_PATH, 'utf8');
}

/** A fresh parse through the real `GLTFLoader` (no cache). */
export function parseRiggedTestCharacter(): Promise<GLTF> {
  return new GLTFLoader().parseAsync(readRiggedTestCharacter(), '');
}

/**
 * A real `createAssetLoader` whose catalogue knows only the rigged test character, so tests reach
 * `loadAsset`, `instantiateAsset` and the cache exactly as a bundled model would.
 */
export function riggedTestCharacterLoader(): AssetLoader {
  const resolver: AssetResolver = {
    resolve: async (id) => {
      if (id !== RIGGED_TEST_CHARACTER_ID) throw new Error(`no test asset "${id}"`);
      return { id, url: `/test-fixtures/${id}.gltf`, source: 'BUNDLED' };
    },
  };
  return createAssetLoader(resolver, () => parseRiggedTestCharacter());
}
