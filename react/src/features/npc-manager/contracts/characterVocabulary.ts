/**
 * The 18-state CAE animation vocabulary, re-exported from its one client home
 * (`game/src/character/vocabulary.ts`, mirrored against `lai/apps/characters/vocabulary.py`).
 * The NPC list in `vocabulary.ts` (13) stays a subset: an NPC cannot select `sit climb swim
 * pickup`; only the shared animation library and the rig's clip set carry them.
 */
export {
  CHARACTER_ANIMATION_FALLBACKS,
  CHARACTER_ANIMATION_STATES,
  CHARACTER_LOOPING_STATES,
  type CharacterAnimationState,
} from '@lai/game-engine/character';
