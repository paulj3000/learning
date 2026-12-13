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
 * One skin with seven joints, two skinned meshes (`Body`, `Arms`), and the clips `Idle`, `Walk`
 * and `Wave`.
 */
export const RIGGED_TEST_CHARACTER_ID = 'rigged-test-character';
export const RIGGED_TEST_CHARACTER_PATH = resolve(
  process.cwd(),
  'src/test/fixtures/models/rigged-test-character.gltf',
);
export const RIGGED_TEST_CHARACTER_JOINTS = 7;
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
