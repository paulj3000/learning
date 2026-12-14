import { isReachable, type GroundXZ, type WalkabilityInput } from '@lai/game-engine/navigation';
import {
  ALL_CHECKPOINTS,
  findCheckpoint,
  type RegionCheckpoint,
} from '../../../discovery/checkpoints';
import { nearestStandableSpot } from './nearestStandableSpot';

/**
 * LAI-ADV-LIFECYCLE-01c: where a returning child may safely continue. The saved checkpoint
 * (`worldState.lastCheckpointId`) was valid when it was saved. Since then, a collider may cover
 * it, or the route to it may now be locked: a gate that was open is closed again, or the
 * checkpoint was retired. Continuing never puts a child inside a collider, and never past a
 * locked route. Any doubt falls back to the region's entry checkpoint.
 *
 * Pure: the engine hands in its own footprint test and live walk grid input, so the answer
 * agrees with what walking allows. It never writes anything. A flagged checkpoint stays saved
 * until the child reaches another one; nothing here deletes it.
 */

/** Why a saved checkpoint was not used. `null` when it was used, or when none applied here. */
export type SpawnFallbackReason =
  /** The saved id names no checkpoint any more (retired or malformed). */
  | 'UNKNOWN_CHECKPOINT'
  /** A collider now covers the checkpoint: the child would start inside it. */
  | 'BLOCKED'
  /** From the entry, the checkpoint is behind something solid: a locked gate or a new wall. */
  | 'UNREACHABLE';

export interface SpawnDecision {
  /** The checkpoint the child starts at. */
  checkpoint: RegionCheckpoint;
  /** Where exactly: the checkpoint, or the nearest clear spot to it when a collider covers it. */
  position: GroundXZ;
  /** The saved id that was asked for, as given. */
  requestedCheckpointId: string | undefined;
  /** Set when the requested checkpoint belonged here but was not safe, or was unknown. */
  fallback: SpawnFallbackReason | null;
}

export interface SpawnSafetyDeps {
  /** The movement controller's footprint test. */
  canStandAt(x: number, z: number): boolean;
  /** The live walk-grid input (colliders, platforms, hazards, bounds) at build. */
  walkability(): WalkabilityInput;
  /**
   * The child is arriving through a portal at this checkpoint (a return anchor): the portal put
   * them there, so no walking route from the entry is needed. It must still be clear to stand on.
   */
  arrivedByPortal?: boolean;
}

/** The region's first authored checkpoint: where every new visit starts. */
export function entryCheckpoint(regionId: string): RegionCheckpoint {
  const entry = ALL_CHECKPOINTS.find((checkpoint) => checkpoint.regionId === regionId);
  if (!entry) throw new Error(`No checkpoints authored for region "${regionId}"`);
  return entry;
}

/**
 * The route test: solid walls and gates block, while a low obstacle the child may hop over does
 * not. A progression gate is never jumpable (`solidColliders`), so this blocks exactly the routes
 * a closed gate or a wall closes.
 */
function routeInput(input: WalkabilityInput): WalkabilityInput {
  return {
    ...input,
    colliders: input.colliders.filter(
      (collider) => collider.kind !== 'JUMPABLE' && collider.jumpable !== true,
    ),
  };
}

/** The entry checkpoint, nudged off a collider if one covers it (it never falls back further). */
function entryDecision(
  entry: RegionCheckpoint,
  requestedCheckpointId: string | undefined,
  fallback: SpawnFallbackReason | null,
  deps: SpawnSafetyDeps,
): SpawnDecision {
  const position = deps.canStandAt(entry.x, entry.z)
    ? { x: entry.x, z: entry.z }
    : (nearestStandableSpot(entry.x, entry.z, deps.canStandAt) ?? { x: entry.x, z: entry.z });
  return { checkpoint: entry, position, requestedCheckpointId, fallback };
}

export function chooseSafeSpawn(
  regionId: string,
  requestedCheckpointId: string | undefined,
  deps: SpawnSafetyDeps,
): SpawnDecision {
  const entry = entryCheckpoint(regionId);
  if (requestedCheckpointId === undefined || requestedCheckpointId === '') {
    return entryDecision(entry, requestedCheckpointId, null, deps);
  }
  const saved = findCheckpoint(requestedCheckpointId);
  if (!saved) return entryDecision(entry, requestedCheckpointId, 'UNKNOWN_CHECKPOINT', deps);
  // The last save was in another region: an ordinary first visit here, not a bad checkpoint.
  if (saved.regionId !== regionId) return entryDecision(entry, requestedCheckpointId, null, deps);
  if (saved.id === entry.id) return entryDecision(entry, requestedCheckpointId, null, deps);
  if (!deps.canStandAt(saved.x, saved.z)) {
    return entryDecision(entry, requestedCheckpointId, 'BLOCKED', deps);
  }
  if (deps.arrivedByPortal)
    return {
      checkpoint: saved,
      position: { x: saved.x, z: saved.z },
      requestedCheckpointId,
      fallback: null,
    };
  const route = isReachable(
    routeInput(deps.walkability()),
    { x: entry.x, z: entry.z },
    { x: saved.x, z: saved.z },
  );
  if (!route.reachable) return entryDecision(entry, requestedCheckpointId, 'UNREACHABLE', deps);
  return {
    checkpoint: saved,
    position: { x: saved.x, z: saved.z },
    requestedCheckpointId,
    fallback: null,
  };
}

/** How the child came into this scene (LAI-ADV-LIFECYCLE-01b's entry gate decision). */
export type EntryDecision = 'start' | 'continue' | 'start-over' | 'play-again';

export interface StartCheckpointInputs {
  /** The gate's decision. Absent: an ordinary visit, the same as 'start'. */
  decision?: EntryDecision;
  /** The open attempt's own checkpoint, from the lifecycle body (used on 'continue' only). */
  attemptCheckpointId?: string | null;
  /** NAV-ENGINE-04b: beside the door back to where the child came from. */
  portalArrivalId?: string;
  /** ADR-077: the checkpoint reached this visit, when the scene is rebuilt mid-visit. */
  visitCheckpointId?: string;
  /** The child's saved place checkpoint (`worldState.lastCheckpointId`). */
  savedCheckpointId?: string;
}

/**
 * LAI-ADV-LIFECYCLE-01c: which checkpoint to ask the engine for. This is the one definition of
 * the precedence agreed with LAI-12. The engine then checks the result (`chooseSafeSpawn`).
 * - 'start-over' and 'play-again' start the attempt at the region's entry: no attempt checkpoint
 *   and no saved place. World state is untouched, so a mended bridge stays mended.
 * - 'continue' prefers the attempt's own checkpoint, then the 'start' order.
 * - 'start' (or no decision): the checkpoint reached this visit (a mid-visit rebuild), then the
 *   portal arrival, then the saved place.
 * `undefined` means the region's entry.
 */
export function chooseStartCheckpoint(inputs: StartCheckpointInputs): string | undefined {
  const decision = inputs.decision ?? 'start';
  if (decision === 'start-over' || decision === 'play-again') return undefined;
  const ordinary =
    inputs.visitCheckpointId ?? inputs.portalArrivalId ?? inputs.savedCheckpointId ?? undefined;
  if (decision === 'continue') return inputs.attemptCheckpointId ?? ordinary;
  return ordinary;
}
