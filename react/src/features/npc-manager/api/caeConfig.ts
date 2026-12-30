import { createAnimationLibrary, type AnimationLibrary } from '../engine/animationLibrary';
import type { NpcCharacterOptions } from '../engine/npcCharacter';

/**
 * Whether this build renders characters through the Character and Avatar Engine (CAE-02,
 * cae.v0). Off unless `VITE_LAI_CAE_ENABLED=true`, the browser's mirror of the server's
 * `LAI_CAE_ENABLED`. Off means today's rendering exactly: NPCs and the player take the code
 * paths they had before CAE, and nothing below is created.
 *
 * This is the one place a realm learns about the engine: every NPC scene and the player avatar
 * read `CAE_CHARACTER_OPTIONS` and pass it on. No realm builds characters, loads clips or
 * attaches accessories itself.
 */
export interface CaeEnv {
  VITE_LAI_CAE_ENABLED?: string;
}

export function readCaeEnabled(env: CaeEnv): boolean {
  return env.VITE_LAI_CAE_ENABLED === 'true';
}

export const CAE_ENABLED: boolean = readCaeEnabled(import.meta.env as CaeEnv);

/**
 * The animation library every character shares. Rig clip sets are registered into it when the
 * rig registry (LAI-09's backend) serves them; until then it is empty and each model plays the
 * clips it carries.
 */
export const SHARED_ANIMATION_LIBRARY: AnimationLibrary = createAnimationLibrary();

export function characterOptionsFor(
  enabled: boolean,
  library: AnimationLibrary = SHARED_ANIMATION_LIBRARY,
): NpcCharacterOptions | undefined {
  return enabled ? { library } : undefined;
}

/** Passed to `createNpcRuntime` and `createPlayerAvatar`; undefined when the flag is off. */
export const CAE_CHARACTER_OPTIONS: NpcCharacterOptions | undefined =
  characterOptionsFor(CAE_ENABLED);
