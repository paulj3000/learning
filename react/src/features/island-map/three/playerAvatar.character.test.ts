// @vitest-environment jsdom
import { BoxGeometry, Color, Group, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { resolvePlayerAvatar } from '@lai/game-engine/camera';
import { parseRiggedTestCharacter } from '../../../test/riggedTestCharacter';
import { createAnimationLibrary } from '../../npc-manager/engine/animationLibrary';
import { JOINT_PROFILES } from '../../npc-manager/engine/rigCompatibility';
import { createPlayerAvatar } from './playerAvatar';
import type { PlayerAvatarModel } from './playerAvatarCatalog';

let gltf: GLTF;
beforeAll(async () => {
  gltf = await parseRiggedTestCharacter();
});

const PUBLISHED: PlayerAvatarModel = {
  ref: 'avatar-rig',
  assetId: 'avatar-rig',
  version: 1,
  clips: ['Idle', 'Walk', 'Wave'],
  scale: 1,
  rotationOffset: 0,
  animationMap: { idle: 'Idle', walk: 'Walk' },
  customization: { colorMaterials: { Body: 'body' }, attachPoints: { head: 'Head' } },
};

function colour(root: Object3D, name: string): Color {
  let found: Color | undefined;
  root.traverse((n) => {
    const m = (n as Mesh).material as MeshStandardMaterial | undefined;
    if (m?.name === name) found = m.color;
  });
  return found!;
}

function make(options: { character?: object; clips?: boolean } = {}) {
  const loadModel = vi.fn(async () => ({
    scene: gltf.scene,
    animations: options.clips === false ? [] : gltf.animations,
  }));
  const avatar = createPlayerAvatar({
    avatarKey: 'FOX',
    config: resolvePlayerAvatar({}),
    loadModel,
    published: PUBLISHED,
    reducedMotion: () => false,
    ...(options.character ? { character: options.character } : {}),
  });
  return avatar;
}

describe('player avatar through the Character and Avatar Engine', () => {
  it('flag off: no engine character, and the existing paths behave as before', async () => {
    const avatar = make();
    await avatar.ready;
    expect(avatar.source()).toBe('model');
    expect(avatar.character()).toBeNull();
    expect(avatar.wear('head', { id: 'hat', object: new Group() })).toBe(false);
    avatar.dispose();
  });

  it('flag on: recolours on a private copy, wears a hat on the head, disposes once', async () => {
    const sourceBody = colour(gltf.scene, 'Body').getHex();
    const avatar = make({ character: {} });
    await avatar.ready;
    expect(avatar.source()).toBe('model');
    const character = avatar.character()!;
    expect(character).not.toBeNull();
    expect(character.ownedMaterialCount()).toBe(1);
    expect(colour(gltf.scene, 'Body').getHex()).toBe(sourceBody); // the shared source is untouched

    const hat = new Group();
    hat.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
    const hatDispose = vi.fn();
    expect(avatar.wear('head', { id: 'hat', object: hat, dispose: hatDispose })).toBe(true);
    expect(hat.parent?.name).toBe('Head');
    expect(avatar.remove('head')).toBe('hat');
    expect(hatDispose).toHaveBeenCalledTimes(1);

    avatar.wear('head', { id: 'hat2', object: new Group(), dispose: hatDispose });
    avatar.dispose();
    avatar.dispose();
    expect(hatDispose).toHaveBeenCalledTimes(2);
    expect(avatar.character()).toBeNull();
    expect(avatar.wear('head', { id: 'x', object: new Group() })).toBe(false);
  });

  it('flag on: library supplies a jump clip the model lacks, and the player can use it', async () => {
    const lib = createAnimationLibrary();
    const hop = gltf.animations.find((c) => c.name === 'Wave')!.clone();
    hop.name = 'Hop';
    lib.register('LAI-Humanoid-v1', {
      clips: [hop],
      stateMap: { jump: 'Hop' },
      jointMap: JOINT_PROFILES['d21-test-rig'],
    });
    const avatar = make({ character: { library: lib } });
    await avatar.ready;
    const snapshot = avatar.character()!.animator.resolveClip('jump');
    expect(snapshot?.name).toBe('Hop');
    expect(avatar.character()!.animator.resolveClip('walk')?.name).toBe('Walk'); // own clip kept
    avatar.dispose();
  });

  it('flag on: a model with no clips still loads and every movement state is safe', async () => {
    const avatar = make({ character: {}, clips: false });
    await avatar.ready;
    expect(avatar.source()).toBe('model');
    for (const state of ['IDLE', 'WALK', 'RUN', 'JUMP_START', 'FALLING', 'LANDING'] as const) {
      expect(() => avatar.animate(0.016, state, 2, 4)).not.toThrow();
    }
    avatar.dispose();
  });
});
