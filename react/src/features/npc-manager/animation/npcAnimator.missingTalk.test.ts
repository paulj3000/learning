import { AnimationClip, Group, NumberKeyframeTrack, Object3D } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { ANIMATION_PRIORITY } from '../contracts/vocabulary';
import { PROCEDURAL_ONE_SHOT_SECONDS, createNpcAnimator } from './npcAnimator';

/**
 * OD-8 "needed for function" (2026-12-12), the client half of
 * `lai/apps/npcs/tests/test_talk_clip_not_needed_for_function.py`: an NPC whose model has no
 * `Talk` still talks, reacts and goes back to its behaviour. A fallback to idle counts as working.
 *
 * The models are the shapes the 15 Firepeak and North Pole NPCs and Professor Orion can have:
 * the Firepeak/North Pole clip set without `Talk`, Orion's `main` stand-in (Idle, Walk, Wave), and
 * no clips at all (an undelivered model).
 */

function clip(name: string, duration = 1): AnimationClip {
  return new AnimationClip(name, duration, [
    new NumberKeyframeTrack('Body.position[x]', [0, duration], [0, 1]),
  ]);
}

function model(): Object3D {
  const root = new Group();
  const body = new Object3D();
  body.name = 'Body';
  root.add(body);
  return root;
}

/** `firepeak_content.ANIMATION_MAP` / `north_pole_content.ANIMATION_MAP`, `talk` included. */
const REALM_MAP = {
  idle: 'Idle',
  walk: 'Walk',
  talk: 'Talk',
  wave: 'Wave',
  point: 'Point',
  celebrate: 'Celebrate',
  laugh: 'ReactHappy',
  sad: 'ReactConcerned',
} as const;
const REALM_CLIPS_WITHOUT_TALK = ['Idle', 'Walk', 'Wave', 'Point', 'Celebrate', 'ReactHappy']
  .map((name) => clip(name, name === 'Idle' || name === 'Walk' ? 1 : 0.5))
  .concat(clip('ReactConcerned', 0.5));

const MODELS = {
  'Firepeak and North Pole clip set without Talk': {
    clips: REALM_CLIPS_WITHOUT_TALK,
    map: REALM_MAP,
  },
  'Firepeak and North Pole, map with talk removed': {
    clips: REALM_CLIPS_WITHOUT_TALK,
    map: Object.fromEntries(Object.entries(REALM_MAP).filter(([state]) => state !== 'talk')),
  },
  "Orion's main stand-in (Idle, Walk, Wave)": {
    clips: [clip('Idle'), clip('Walk'), clip('Wave', 0.5)],
    map: { idle: 'Idle', wave: 'Wave' },
  },
} as const;

function run(animator: { update(dt: number): void }, seconds: number, frame = 1 / 30) {
  for (let t = 0; t < seconds - 1e-9; t += frame) animator.update(Math.min(frame, seconds - t));
}

describe('an NPC with no Talk clip', () => {
  for (const [label, { clips, map }] of Object.entries(MODELS)) {
    describe(label, () => {
      it('talks on idle, then returns to its behaviour when the line ends', () => {
        const animator = createNpcAnimator({
          root: model(),
          clips,
          animationMap: map,
          reducedMotion: () => false,
        });
        expect(animator.resolveClip('talk')?.name).toBe('Idle');
        // What `useNpcSceneHost` and the voice coordinator send for a talk line.
        expect(animator.play('talk', { mode: 'loop', priority: ANIMATION_PRIORITY.dialogue })).toBe(
          true,
        );
        run(animator, 2);
        expect(animator.snapshot().overlay?.state).toBe('talk');
        expect(animator.snapshot().clip).toBe('Idle');
        animator.stop(ANIMATION_PRIORITY.dialogue);
        animator.setBase('walk');
        run(animator, 0.5);
        expect(animator.snapshot().overlay).toBeNull();
        // Orion's map has no walk, so walking also falls back to idle; the others walk.
        expect(animator.snapshot().clip).toBe(animator.resolveClip('walk')?.name);
        expect(animator.snapshot().clip).toBe('walk' in map ? 'Walk' : 'Idle');
        animator.dispose();
      });

      it('finishes every reaction a dialogue or event plays, so nothing waits on a clip', () => {
        const onFinished = vi.fn();
        const animator = createNpcAnimator({
          root: model(),
          clips,
          animationMap: map,
          reducedMotion: () => false,
          onFinished,
        });
        // The one-shot states (`think` loops, like `talk`, and is stopped by its sender).
        for (const state of ['wave', 'point', 'celebrate', 'laugh', 'sad'] as const) {
          expect(animator.play(state, { priority: ANIMATION_PRIORITY.reaction })).toBe(true);
          run(animator, 3);
          expect(onFinished, state).toHaveBeenLastCalledWith(state);
          expect(animator.snapshot().overlay, state).toBeNull();
        }
        animator.dispose();
      });
    });
  }

  it('an undelivered model (no clips) still ends a one-shot on time, reduced motion or not', () => {
    for (const reduced of [false, true]) {
      const onFinished = vi.fn();
      const animator = createNpcAnimator({
        root: model(),
        clips: [],
        animationMap: REALM_MAP,
        reducedMotion: () => reduced,
        onFinished,
      });
      animator.play('talk', { mode: 'loop', priority: ANIMATION_PRIORITY.dialogue });
      run(animator, 1);
      animator.stop(ANIMATION_PRIORITY.dialogue);
      expect(animator.snapshot().overlay).toBeNull();
      animator.play('wave', { priority: ANIMATION_PRIORITY.reaction });
      run(animator, PROCEDURAL_ONE_SHOT_SECONDS + 0.1);
      expect(onFinished).toHaveBeenCalledWith('wave');
      animator.dispose();
    }
  });
});
