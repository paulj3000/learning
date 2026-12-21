// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BoxGeometry, Mesh, MeshStandardMaterial } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { resolvePlayerAvatar } from '@lai/game-engine/camera';
import { createAnimationLibrary } from '../../npc-manager/engine/animationLibrary';
import { JOINT_PROFILES, SEMANTIC_JOINTS } from '../../npc-manager/engine/rigCompatibility';
import { createPlayerAvatar } from './playerAvatar';
import { parsePlayerAvatar, type PlayerAvatarModel } from './playerAvatarCatalog';

/**
 * The served appearance reaching the player: a clip-less player model (Bo) takes the rig's
 * shared animation file (Ada's clips, served by reference), wears the chosen hat at the rig's
 * socket offset, and the whole thing is one parse of the real answer shape.
 */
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

const ANSWER = {
  avatarKey: 'FOX',
  displayName: 'Fox',
  reason: null,
  model: {
    ref: 'explorer-bo',
    assetId: 'explorer-bo',
    version: 1,
    clips: [],
    scale: 1,
    rotationOffset: 0,
    animationMap: {},
    customization: { colorMaterials: {}, attachPoints: {} },
  },
  appearance: {
    key: 'explorer-bo',
    baseRef: 'explorer-bo',
    rig: {
      key: 'LAI-Humanoid-v1',
      version: 1,
      joints,
      sockets: {},
      socketOffsets: { head: { position: [0, 0.3, 0], rotation: [0, 0, 0], scale: [1, 1, 1] } },
      clips: {
        required: ['idle', 'walk'],
        optional: ['wave'],
        names: {},
        libraryRef: 'clips',
      },
    },
    parts: [
      { slot: 'hat', key: 'hat.captain', kind: 'MESH', ref: 'hat', colour: null, socket: 'head' },
    ],
  },
};

function loader() {
  return vi.fn(async (ref: string) => {
    if (ref === 'explorer-bo') return { scene: bo.scene, animations: bo.animations };
    if (ref === 'clips') return { scene: ada.scene, animations: ada.animations };
    if (ref === 'hat') {
      return {
        scene: new Mesh(new BoxGeometry(0.2, 0.1, 0.2), new MeshStandardMaterial()),
        animations: [],
      };
    }
    throw new Error('404');
  });
}

describe('the served appearance on the player avatar', () => {
  it('parses the answer shape onto the model, and ignores a malformed appearance', () => {
    expect(parsePlayerAvatar(ANSWER)?.model?.appearance?.rig.key).toBe('LAI-Humanoid-v1');
    const bad = parsePlayerAvatar({ ...ANSWER, appearance: { key: 1 } });
    expect(bad?.model).not.toBeNull();
    expect(bad?.model?.appearance).toBeUndefined();
  });

  it('flag on: library clips from the served file, hat at the served offset', async () => {
    const model = parsePlayerAvatar(ANSWER)!.model as PlayerAvatarModel;
    const library = createAnimationLibrary();
    const avatar = createPlayerAvatar({
      avatarKey: 'FOX',
      config: resolvePlayerAvatar({}),
      loadModel: loader(),
      published: model,
      reducedMotion: () => false,
      character: { library },
    });
    await avatar.ready;
    const character = avatar.character()!;
    // Only the states the rig declares (required idle walk, optional wave): Talk is not served.
    expect(character.clips.map((c) => c.name).sort()).toEqual(['Idle', 'Walk', 'Wave']);
    expect(library.has('LAI-Humanoid-v1')).toBe(true);
    expect(character.worn()).toEqual({ head: 'hat.captain' });
    expect(character.animator.snapshot().clip).toBe('Idle');
    avatar.dispose();
  });

  it('flag off: the appearance is ignored and the model is drawn as before', async () => {
    const model = parsePlayerAvatar(ANSWER)!.model as PlayerAvatarModel;
    const avatar = createPlayerAvatar({
      avatarKey: 'FOX',
      config: resolvePlayerAvatar({}),
      loadModel: loader(),
      published: model,
      reducedMotion: () => false,
    });
    await avatar.ready;
    expect(avatar.character()).toBeNull();
    avatar.dispose();
  });
});
