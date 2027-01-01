/**
 * The client's mirror of the one CAE animation vocabulary (cae.v0). The source of truth is
 * `lai/apps/characters/vocabulary.py` (docs/cae/CAE-ANIMATION-VOCABULARY.md); `vocabulary.test.ts`
 * fails when this file drifts from it. The NPC list (react npc-manager contracts, 18 since D4) and
 * the player list (8) are separate mirrors that stay where they are.
 */

export const CHARACTER_ANIMATION_STATES = [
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
  'interact',
  'sit',
  'climb',
  'swim',
  'pickup',
] as const;
export type CharacterAnimationState = (typeof CHARACTER_ANIMATION_STATES)[number];

/** Which states loop; the rest are one-shot and return to the base state. */
export const CHARACTER_LOOPING_STATES: ReadonlySet<CharacterAnimationState> = new Set([
  'idle',
  'walk',
  'run',
  'talk',
  'think',
  'fall',
  'sit',
  'climb',
  'swim',
]);

/** Tried in order when a rig has no clip for a state; then `idle`. */
export const CHARACTER_ANIMATION_FALLBACKS: Readonly<
  Record<CharacterAnimationState, readonly CharacterAnimationState[]>
> = {
  idle: [],
  walk: ['idle'],
  run: ['walk', 'idle'],
  talk: ['idle'],
  wave: ['talk', 'idle'],
  point: ['wave', 'talk', 'idle'],
  celebrate: ['laugh', 'wave', 'jump', 'idle'],
  think: ['idle'],
  sad: ['idle'],
  laugh: ['celebrate', 'talk', 'idle'],
  jump: ['celebrate', 'idle'],
  fall: ['jump', 'idle'],
  land: ['idle'],
  interact: ['point', 'wave', 'idle'],
  sit: ['idle'],
  climb: ['walk', 'idle'],
  swim: ['walk', 'idle'],
  pickup: ['interact', 'point', 'idle'],
};
