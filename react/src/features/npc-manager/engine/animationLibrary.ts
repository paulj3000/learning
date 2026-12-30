import { AnimationClip, type Object3D } from 'three';
import {
  CHARACTER_ANIMATION_STATES,
  type CharacterAnimationState as AnimationState,
} from '../contracts/characterVocabulary';
import {
  HUMANOID_RIG_ID,
  checkClipForRig,
  jointKey,
  trackTarget,
  type JointMap,
  type RigFinding,
} from './rigCompatibility';

/**
 * The shared animation library (cae.v0 rev 2, section 4 "Animation compatibility").
 *
 * One set of clips per rig id, authored once and played by every character on that rig. A clip
 * is data: each character gets its own `AnimationMixer` from the existing `NpcAnimator`, so
 * sharing clips never shares playback. This module only chooses which clips a given model may
 * play and, where a joint map is declared for both rigs, renames the clip's tracks to the model's
 * joint names. No joint map, no retargeting: a clip that does not fit is rejected, never guessed.
 *
 * Retargeted clips are cached per (clip, target joint map), so ten characters on one rig share
 * one retargeted copy. The library owns no GPU resources (clips are CPU data), so it has nothing
 * to dispose; `clear()` just forgets the registrations.
 *
 * Keyed on the 18-state CAE vocabulary (`contracts/characterVocabulary.ts`). A character's own
 * animator only selects the NPC subset (`buildCharacter` filters), so `sit climb swim pickup`
 * stay in the library for hosts that play them.
 *
 * Pure Three.js: no React, no network.
 */

export interface LibrarySource {
  clips: readonly AnimationClip[];
  /** Semantic state to clip name, for the source rig. */
  stateMap: Partial<Record<AnimationState, string>>;
  /** The joint names the clips target. The default is the target model's own names. */
  jointMap?: JointMap;
}

export interface LibraryBinding {
  /** The clips this model may play, already named for its joints. */
  animations: AnimationClip[];
  /** State to clip name: feeds `createNpcAnimator({ animationMap })`. */
  animationMap: Partial<Record<AnimationState, string>>;
  /** States left out because the clip does not fit this model. Child-safe: names a state only. */
  rejected: RigFinding[];
}

export interface AnimationLibrary {
  register(rigId: string, source: LibrarySource): void;
  has(rigId: string): boolean;
  /** States with a registered clip for the rig. */
  states(rigId: string): AnimationState[];
  /**
   * The clips and state map for a model on this rig. Missing or incompatible states are simply
   * absent, so the animator's own fallbacks (`ANIMATION_FALLBACKS`, then idle, then procedural
   * motion) apply.
   */
  bind(
    rigId: string,
    model: Object3D,
    options?: { joints?: JointMap; overrides?: Partial<Record<AnimationState, string>> },
  ): LibraryBinding;
  /** How many retargeted copies are cached (for tests). */
  cachedRetargets(): number;
  clear(): void;
}

/**
 * A copy of `clip` whose tracks name the target rig's joints. A track whose joint is not in the
 * source map is kept only if the target already has a node of that name; otherwise it is dropped.
 */
export function retargetClip(
  clip: AnimationClip,
  source: JointMap,
  target: JointMap,
): AnimationClip {
  const rename = new Map<string, string>();
  for (const key of Object.keys(source) as (keyof JointMap)[]) {
    rename.set(jointKey(source[key]), target[key]);
  }
  const tracks = [];
  for (const track of clip.tracks) {
    const node = trackTarget(track.name);
    const to = rename.get(jointKey(node));
    if (!to) continue;
    const copy = track.clone();
    copy.name = `${to}${track.name.slice(node.length)}`;
    tracks.push(copy);
  }
  return new AnimationClip(clip.name, clip.duration, tracks, clip.blendMode);
}

function sameMap(a: JointMap, b: JointMap): boolean {
  return (Object.keys(a) as (keyof JointMap)[]).every((k) => jointKey(a[k]) === jointKey(b[k]));
}

export function createAnimationLibrary(): AnimationLibrary {
  const sources = new Map<string, LibrarySource[]>();
  const retargets = new Map<AnimationClip, Map<string, AnimationClip>>();

  function findings(
    clip: AnimationClip,
    model: Object3D,
    hips: string | null,
    state: AnimationState,
  ): RigFinding[] {
    const report = checkClipForRig(clip, model, hips);
    return report.errors.map((e) => ({ code: e.code, subject: state }));
  }

  return {
    register(rigId, source) {
      const list = sources.get(rigId) ?? [];
      list.push(source);
      sources.set(rigId, list);
    },
    has: (rigId) => sources.has(rigId),
    states(rigId) {
      const seen = new Set<AnimationState>();
      for (const source of sources.get(rigId) ?? []) {
        for (const state of CHARACTER_ANIMATION_STATES) if (source.stateMap[state]) seen.add(state);
      }
      return [...seen];
    },
    bind(rigId, model, options = {}) {
      const animations: AnimationClip[] = [];
      const animationMap: Partial<Record<AnimationState, string>> = {};
      const rejected: RigFinding[] = [];
      const target = options.joints;
      const hips = target ? target.hips : null;
      const used = new Set<string>();
      // Later registrations win a state: a rig may layer a specific set over a general one.
      for (const source of sources.get(rigId) ?? []) {
        for (const state of CHARACTER_ANIMATION_STATES) {
          const name = options.overrides?.[state] ?? source.stateMap[state];
          if (!name) continue;
          const clip = source.clips.find((c) => c.name === name);
          if (!clip) {
            rejected.push({ code: 'clip_empty', subject: state });
            continue;
          }
          let fitted = clip;
          if (target && source.jointMap && !sameMap(source.jointMap, target)) {
            const cacheKey = JSON.stringify(target);
            const perTarget = retargets.get(clip) ?? new Map<string, AnimationClip>();
            retargets.set(clip, perTarget);
            let copy = perTarget.get(cacheKey);
            if (!copy) {
              copy = retargetClip(clip, source.jointMap, target);
              perTarget.set(cacheKey, copy);
            }
            fitted = copy;
          }
          const problems = findings(fitted, model, hips, state);
          if (problems.length > 0) {
            rejected.push(...problems);
            delete animationMap[state];
            continue;
          }
          if (!used.has(fitted.name)) {
            used.add(fitted.name);
            animations.push(fitted);
          }
          animationMap[state] = fitted.name;
        }
      }
      return { animations, animationMap, rejected };
    },
    cachedRetargets() {
      let n = 0;
      for (const per of retargets.values()) n += per.size;
      return n;
    },
    clear() {
      sources.clear();
      retargets.clear();
    },
  };
}

export { HUMANOID_RIG_ID };
