// @vitest-environment jsdom
import { AnimationClip, QuaternionKeyframeTrack, type Object3D } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { cloneAssetScene } from '../../island-map/three/assets/cloneAsset';
import { parseRiggedTestCharacter } from '../../../test/riggedTestCharacter';
import { createNpcAnimator } from '../animation/npcAnimator';
import { ANIMATION_STATES } from '../contracts/vocabulary';
import { CHARACTER_ANIMATION_STATES } from '../contracts/characterVocabulary';
import { createAnimationLibrary, retargetClip } from './animationLibrary';
import { JOINT_PROFILES, checkHumanoidRig, type JointMap } from './rigCompatibility';

const SOURCE = JOINT_PROFILES['d21-test-rig'];
const MAP = { idle: 'Idle', walk: 'Walk', wave: 'Wave' } as const;

// A second rig: the same skeleton with the mixamo joint names, renamed on a clone.
const MIXAMO: JointMap = {
  ...JOINT_PROFILES.mixamo,
};

let gltf: GLTF;
beforeAll(async () => {
  gltf = await parseRiggedTestCharacter();
});

function rename(root: Object3D, from: JointMap, to: JointMap): void {
  const table = new Map<string, string>();
  for (const k of Object.keys(from) as (keyof JointMap)[]) table.set(from[k], to[k]);
  root.traverse((n) => {
    const next = table.get(n.name);
    if (next) n.name = next;
  });
}

function onSourceRig(): Object3D {
  return cloneAssetScene(gltf.scene);
}
function onMixamoRig(): Object3D {
  const root = cloneAssetScene(gltf.scene);
  rename(root, SOURCE, MIXAMO);
  return root;
}

function library() {
  const lib = createAnimationLibrary();
  lib.register('LAI-Humanoid-v1', { clips: gltf.animations, stateMap: MAP, jointMap: SOURCE });
  return lib;
}

describe('shared animation library', () => {
  it('binds the same clip objects to every model on the rig (no copies)', () => {
    const lib = library();
    const a = lib.bind('LAI-Humanoid-v1', onSourceRig(), { joints: SOURCE });
    const b = lib.bind('LAI-Humanoid-v1', onSourceRig(), { joints: SOURCE });
    expect(a.rejected).toEqual([]);
    expect(a.animationMap).toEqual(MAP);
    expect(a.animations).toHaveLength(3);
    for (const clip of a.animations) expect(b.animations).toContain(clip);
    expect(lib.cachedRetargets()).toBe(0);
  });

  it('retargets by declared joint map: the clips drive a rig with different joint names', () => {
    const lib = library();
    const model = onMixamoRig();
    expect(checkHumanoidRig(model).profile).toBe('mixamo');
    const bound = lib.bind('LAI-Humanoid-v1', model, { joints: MIXAMO });
    expect(bound.rejected).toEqual([]);
    expect(bound.animations[0].tracks.every((t) => !t.name.startsWith('UpperArm_L'))).toBe(true);
    expect(bound.animations.some((c) => c.tracks.some((t) => t.name.startsWith('LeftArm')))).toBe(
      true,
    );
    // Both retargeted clips and the originals are cached once, however many models bind.
    lib.bind('LAI-Humanoid-v1', onMixamoRig(), { joints: MIXAMO });
    expect(lib.cachedRetargets()).toBe(3);
    // The source clips were not modified.
    expect(gltf.animations.some((c) => c.tracks.some((t) => t.name.startsWith('UpperArm_L')))).toBe(
      true,
    );
  });

  it('drops a track whose joint has no mapping instead of guessing', () => {
    const clip = new AnimationClip('X', 1, [
      new QuaternionKeyframeTrack('Hips.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
      new QuaternionKeyframeTrack('Mystery.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
    ]);
    const copy = retargetClip(clip, SOURCE, MIXAMO);
    expect(copy.tracks.map((t) => t.name)).toEqual(['Hips.quaternion']);
  });

  it('leaves out a clip that does not fit and lets the animator fall back', () => {
    const lib = createAnimationLibrary();
    const bad = new AnimationClip('Walk', 1, [
      new QuaternionKeyframeTrack('Tail_1.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
    ]);
    const idle = gltf.animations.find((c) => c.name === 'Idle')!;
    lib.register('LAI-Humanoid-v1', {
      clips: [idle, bad],
      stateMap: { idle: 'Idle', walk: 'Walk' },
    });
    const model = onSourceRig();
    const bound = lib.bind('LAI-Humanoid-v1', model, { joints: SOURCE });
    expect(bound.animationMap).toEqual({ idle: 'Idle' });
    expect(bound.rejected).toEqual([{ code: 'clip_unknown_joint', subject: 'walk' }]);
    const animator = createNpcAnimator({
      root: model,
      clips: bound.animations,
      animationMap: bound.animationMap,
      reducedMotion: () => false,
    });
    animator.setBase('walk');
    animator.update(0.1);
    expect(animator.snapshot().clip).toBe('Idle'); // walk falls back to idle, nothing throws
  });

  it('a named clip missing from the set is reported, and an unknown rig binds nothing', () => {
    const lib = createAnimationLibrary();
    lib.register('LAI-Humanoid-v1', { clips: [], stateMap: { idle: 'Idle' } });
    expect(lib.bind('LAI-Humanoid-v1', onSourceRig()).rejected).toEqual([
      { code: 'clip_empty', subject: 'idle' },
    ]);
    const none = lib.bind('other-rig', onSourceRig());
    expect(none.animations).toEqual([]);
    expect(lib.has('other-rig')).toBe(false);
  });

  it('two models on one library animate independently with the same clip objects', () => {
    const lib = library();
    const modelA = onSourceRig();
    const modelB = onMixamoRig();
    const a = lib.bind('LAI-Humanoid-v1', modelA, { joints: SOURCE });
    const b = lib.bind('LAI-Humanoid-v1', modelB, { joints: MIXAMO });
    const mk = (root: Object3D, bound: typeof a) =>
      createNpcAnimator({
        root,
        clips: bound.animations,
        animationMap: bound.animationMap,
        reducedMotion: () => false,
      });
    const animA = mk(modelA, a);
    const animB = mk(modelB, b);
    animA.setBase('walk');
    animB.setBase('idle');
    for (let i = 0; i < 10; i += 1) {
      animA.update(0.1);
      animB.update(0.1);
    }
    expect(animA.snapshot().clip).toBe('Walk');
    expect(animB.snapshot().clip).toBe('Idle');
    const q = (root: Object3D, name: string) => {
      let r: Object3D | undefined;
      root.traverse((n) => {
        if (n.name === name) r = n;
      });
      return r!.quaternion.toArray().map((x) => Math.round(x * 1e4) / 1e4);
    };
    // The walking one swings its leg; the idle one on the other rig does not.
    expect(q(modelA, 'UpperLeg_R')).not.toEqual(q(modelB, 'RightUpLeg'));
    animA.dispose();
    animB.setBase('wave');
    animB.update(0.1);
    expect(animB.snapshot().base).toBe('wave');
    animB.dispose();
  });

  it('clear forgets registrations and cached copies', () => {
    const lib = library();
    lib.bind('LAI-Humanoid-v1', onMixamoRig(), { joints: MIXAMO });
    lib.clear();
    expect(lib.has('LAI-Humanoid-v1')).toBe(false);
    expect(lib.cachedRetargets()).toBe(0);
  });
});

describe('the 18-state vocabulary', () => {
  it('keys the library on the 18 cae.v0 states; the NPC list is the original 13 plus exactly five', () => {
    expect(CHARACTER_ANIMATION_STATES).toHaveLength(18);
    for (const state of ANIMATION_STATES) expect(CHARACTER_ANIMATION_STATES).toContain(state);
    // D4 (ADR-097): the original 13 NPC states, then exactly the five added names. A sixth, or a
    // renamed one, fails here.
    expect(ANIMATION_STATES.slice(0, 13)).toEqual([
      'idle',
      'walk',
      'run',
      'talk',
      'wave',
      'point',
      'celebrate',
      'think',
      'sad',
      'laugh',
      'jump',
      'fall',
      'land',
    ]);
    expect(ANIMATION_STATES.slice(13)).toEqual(['interact', 'sit', 'climb', 'swim', 'pickup']);
    expect([...ANIMATION_STATES].sort()).toEqual([...CHARACTER_ANIMATION_STATES].sort());
  });

  it('carries a new-state clip (sit) in the library, which an NPC animator plays only when a variant maps it', () => {
    const lib = createAnimationLibrary();
    const sit = gltf.animations.find((c) => c.name === 'Idle')!.clone();
    sit.name = 'Sit';
    lib.register('LAI-Humanoid-v1', {
      clips: [...gltf.animations, sit],
      stateMap: { ...MAP, sit: 'Sit' },
      jointMap: SOURCE,
    });
    expect(lib.states('LAI-Humanoid-v1')).toContain('sit');
    const bound = lib.bind('LAI-Humanoid-v1', onSourceRig(), { joints: SOURCE });
    expect(bound.animationMap.sit).toBe('Sit');
  });
});
