/**
 * NAV-ENGINE-04b: where a child arrives when a portal brings them into a scene.
 *
 * Every child has one saved checkpoint across the whole island
 * (`ChildWorldState.lastCheckpointId`). A scene uses it only when it belongs to
 * that scene, otherwise it falls back to the scene's first checkpoint. So
 * walking back through a door from a neighbouring scene used to put the child
 * at the far entrance instead of beside the door they came through.
 *
 * The arrival rule, in priority order:
 *
 * 1. `portal`: the child came through a portal from `fromRegionId`. They
 *    arrive at this scene's authored checkpoint nearest the exit anchor that
 *    leads back to `fromRegionId` (the door they just walked through).
 * 2. `saved`: the child's saved checkpoint, when it belongs to this scene.
 * 3. `first`: the scene's first authored checkpoint.
 *
 * Only authored checkpoint ids are ever chosen: a position never comes from
 * the URL or from saved data. The rule is pure and deterministic, so a
 * refresh in the middle of a transition (the `from` link parameter is still
 * present) arrives at the same checkpoint.
 */

/** The link parameter naming the scene a portal was taken from (a region id). */
export const ARRIVAL_FROM_PARAM = 'from';

const REGION_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** True for a value that can be a region id: lowercase slug segments only. */
export function isArrivalRegionId(value: string | null | undefined): value is string {
  return typeof value === 'string' && value.length <= 64 && REGION_ID.test(value);
}

export interface ArrivalCheckpoint {
  id: string;
  regionId: string;
  x: number;
  z: number;
}

/** A point in the arriving scene that leads back to the scene the child came from. */
export interface ReturnAnchor {
  x: number;
  z: number;
}

export type ArrivalReason = 'portal' | 'saved' | 'first';

export interface Arrival<C extends ArrivalCheckpoint> {
  checkpoint: C;
  reason: ArrivalReason;
}

/**
 * Picks the checkpoint a child arrives at in `regionId`. `checkpoints` is the
 * authored list (any regions; only this region's are considered, in authored
 * order). `returnAnchors` are the arriving scene's exits back to the scene the
 * child came from, empty when the child did not come through a portal. Throws
 * only when the region has no authored checkpoint at all, which the
 * navigation validators already forbid.
 */
export function resolveArrival<C extends ArrivalCheckpoint>(
  regionId: string,
  checkpoints: readonly C[],
  returnAnchors: readonly ReturnAnchor[],
  lastCheckpointId: string | undefined,
): Arrival<C> {
  const own = checkpoints.filter((checkpoint) => checkpoint.regionId === regionId);
  const first = own[0];
  if (!first) {
    throw new Error(`No checkpoints authored for region "${regionId}"`);
  }
  if (returnAnchors.length > 0) {
    let best = first;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const checkpoint of own) {
      for (const anchor of returnAnchors) {
        const distance = Math.hypot(checkpoint.x - anchor.x, checkpoint.z - anchor.z);
        // Strictly less: on a tie the earlier authored checkpoint wins, so the choice is stable.
        if (distance < bestDistance) {
          best = checkpoint;
          bestDistance = distance;
        }
      }
    }
    return { checkpoint: best, reason: 'portal' };
  }
  const saved = own.find((checkpoint) => checkpoint.id === lastCheckpointId);
  if (saved) return { checkpoint: saved, reason: 'saved' };
  return { checkpoint: first, reason: 'first' };
}
