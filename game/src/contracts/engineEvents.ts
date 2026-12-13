/**
 * Presentation events the engine emits on its runtime bus: for sound, animation, HUD and
 * diagnostics only. Nothing about progress depends on them (that is `gameplayEvents.ts`).
 *
 * The names and payloads match the island-map runtime's `WorldEngineEventMap`
 * (`react/src/features/island-map/three/worldEngineEvents.ts`) for every event both define,
 * so a host can forward one to the other unchanged during migration. A test in that
 * directory keeps them identical (`engineEventParity.test.ts`).
 */

import type { PlayerGait } from './player';

/** How a platform or hazard warns the child: a blink, or a steady dim under reduced motion. */
export type SteadyOrBlink = 'BLINK' | 'STEADY_DIM';

export type RecoveryReason =
  'FELL_OUT_OF_WORLD' | 'LEFT_PLAYABLE_AREA' | 'INVALID_POSITION' | 'HAZARD';

export type EnginePresentationEventMap = {
  PlayerJumped: { airJump: boolean };
  PlayerLanded: { impactSpeed: number };
  PlayerGaitChanged: { gait: PlayerGait };
  PlayerFootstep: { gait: Exclude<PlayerGait, 'idle'> };
  /** `hazardId` names the hazard that sent the child back (Firepeak requirement 7), when one did. */
  PlayerRecovered: {
    reason: RecoveryReason;
    checkpointId?: string | null;
    hazardId?: string | null;
  };
  PlayerEnteredZone: { zoneId: string };
  PlayerLeftZone: { zoneId: string };
  CourseCheckpointReached: { checkpointId: string; label: string };
  PlatformGoalReached: { goalId: string };
  PlayerBounced: { platformId: string; cue?: string };
  /**
   * TR2 ER-01 (opt-in `gameplay.targets`): the child arrived on a target under their own movement
   * and stayed grounded on it for the commit dwell. One per arrival. The engine never grades.
   */
  PlayerLandedOn: { entityId: string; platformId: string; commitMethod: 'LAND' };
  /** TR2 ER-01: a bounce launch from a target that is a bounce pad (also `PlayerBounced`). */
  PlayerBouncedFrom: { entityId: string; platformId: string };
  /** TR2 ER-01: the child's head hit the underside of a `BUMP` target while rising. */
  PlayerBumpedHead: { entityId: string; platformId: string };
  PressurePlatePressed: { plateId: string };
  PressurePlateReleased: { plateId: string };
  /** GE-066: a telegraphed hazard changed phase. `steadyWarning` is true under reduced motion. */
  HazardTelegraph: {
    hazardId: string;
    phase: 'WARN' | 'ACTIVE' | 'REST';
    secondsToImpact: number;
    steadyWarning: boolean;
  };
  /** GE-066: an engine platform changed phase (crumble, blink, gone, back). */
  PlatformPhaseChanged: { platformId: string; phase: string; warning: SteadyOrBlink | null };
  /**
   * GE-069: a moving platform's activation turned on (at start when it has no `activeSignalId`),
   * it left a pause or the start, and it arrived and paused or stopped. Same names, payloads and
   * semantics as the live platform system, so a host's platform sounds work for either runtime.
   * `cue` is the platform's own sound cue (`sounds.activated`, `.moving`, `.stopped`), if any.
   */
  PlatformActivated: { platformId: string; cue?: string };
  PlatformMoving: { platformId: string; cue?: string };
  PlatformStopped: { platformId: string; cue?: string };
  /** GE-066: the child stepped on a surface; `footstepCue` is the surface's own sound cue, if any. */
  SurfaceFootstep: { surfaceId: string; footstepCue: string | null };
};

export type EnginePresentationEventName = keyof EnginePresentationEventMap;

/** ER-10: why a carried or deposited object went back to its spawn. */
export type ObjectReturnReason =
  /**
   * The child was recovered while holding it: a `PlayerRecovered` (a fall or a hazard) or a
   * `HazardRecoveryRequested`. A host respawn that emits neither leaves the object held.
   */
  | 'RECOVERY'
  /** The host asked (`CarryApi.returnToSpawn`), e.g. Django ruled a plank does not fit. */
  | 'HOST'
  /** The child let go outside a zone that could take it. */
  | 'DROPPED';

/**
 * ER-10 carry and deposit (opt-in `gameplay.carry`, `components/carry.ts`). Presentation events:
 * world facts for sound, animation, HUD and the host's own forwarding. The engine never grades,
 * awards or emits a claim for them; whether a deposit was right is the host's and Django's call.
 *
 * Kept apart from `EnginePresentationEventMap`, whose every event must also exist on the
 * island-map bus (`engineEventParity.test.ts`): no island-map runtime carries objects. The carry
 * component adds these to `GameplayPresentationEventMap`, so a host forwards them like any other
 * component event; `contracts/carryEvents.test.ts` keeps the two declarations identical.
 */
export type EngineCarryEventMap = {
  /** The child picked the object up; it now rides on the avatar. Once per pick-up. */
  ObjectPickedUp: { objectId: string };
  /** The held object went into a zone. Exactly once per deposit; never re-sent while it stays. */
  ObjectDeposited: { objectId: string; zoneId: string };
  /** The object is back at its spawn and may be picked up again. Once per return. */
  ObjectReturned: { objectId: string; reason: ObjectReturnReason };
};

export type EngineCarryEventName = keyof EngineCarryEventMap;

/** Every carry event name, for hosts that forward them and for the parity test. */
export const ENGINE_CARRY_EVENT_NAMES = [
  'ObjectPickedUp',
  'ObjectDeposited',
  'ObjectReturned',
] as const satisfies readonly EngineCarryEventName[];
