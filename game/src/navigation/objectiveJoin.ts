/**
 * NAV-ENGINE-03 slice 2: the objective join. A quest objective's subject (`npc:pip`, named by the
 * server, NAV-ENGINE-02d) becomes the `{destinationId, entityId}` guidance points at, following
 * the five rules in docs/engineering/navigation/world-graph.md, "Objective ids (02d)":
 *
 * 1. The server names the subject; this module never reads a quest.
 * 2. Placements come from authored scene content (the host builds them; see
 *    `react/src/features/portal/destinations/objectivePlacements.ts`), never from a hand-kept table.
 * 3. One location, chosen the same way every time: the child's current destination first, then
 *    placements for the child's band, in graph order, whose destination Django says is open.
 * 4. Never guess: an unknown subject, an unregistered destination or a missing placement gives
 *    no location, and guidance stays quiet.
 * 5. The AI Engine never supplies a subject or a placement. Nothing here logs.
 *
 * Pure: no React, no router, no API client, no Django or AWS.
 */

import {
  guidanceFor,
  navigateToObjective,
  type GuidancePreference,
  type NoGuidanceReason,
  type ObjectiveGuidance,
} from './objectiveGuidance';
import type {
  ObjectiveLocation,
  ObjectivePlacement,
  ObjectivePlacementIndex,
  ObjectiveSubjectId,
} from './objectiveIds';
import {
  canAccessDestination,
  type GraphAgeBand,
  type ServerAccess,
  type WorldGraph,
} from './worldGraph';

const SUBJECT_ID = /^(npc|item|adventure|world-change|place|discovery):\S+$/;

/** A string the server sent, accepted as a subject id only when it has the 02d form. */
export function parseObjectiveSubjectId(value: unknown): ObjectiveSubjectId | null {
  return typeof value === 'string' && SUBJECT_ID.test(value) ? (value as ObjectiveSubjectId) : null;
}

export interface PlacementIndexResult {
  index: ObjectivePlacementIndex;
  /** Rows left out because their destination is not in the graph (rule 4), for tests and audits. */
  dropped: readonly ObjectivePlacement[];
}

/**
 * Groups placements by subject, keeping each subject's rows in the order given. A row whose
 * destination is not a registered node is dropped, never guessed onto another one.
 */
export function createPlacementIndex(
  graph: WorldGraph,
  placements: readonly ObjectivePlacement[],
): PlacementIndexResult {
  const index = new Map<ObjectiveSubjectId, ObjectivePlacement[]>();
  const dropped: ObjectivePlacement[] = [];
  const seen = new Set<string>();
  for (const placement of placements) {
    if (!graph.nodes.has(placement.destinationId) || !parseObjectiveSubjectId(placement.subject)) {
      dropped.push(placement);
      continue;
    }
    const key = `${placement.subject}|${placement.destinationId}|${placement.entityId ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const rows = index.get(placement.subject);
    if (rows) rows.push(placement);
    else index.set(placement.subject, [placement]);
  }
  return { index, dropped };
}

export type ObjectiveLocationResult =
  | { kind: 'location'; location: ObjectiveLocation }
  | { kind: 'none'; reason: 'no-objective' | 'no-placement' | 'locked' | 'hidden' | 'unknown' };

export interface ObjectiveJoinContext {
  band: GraphAgeBand | null;
  /** Django's destination answer; null or undefined before it arrives (fail closed). */
  access: ServerAccess | null | undefined;
  /** The destination the child is in now, or null on an app page. */
  hereDestinationId: string | null;
}

function forBand(placement: ObjectivePlacement, band: GraphAgeBand | null): boolean {
  if (!placement.bands) return true;
  return band !== null && placement.bands.includes(band);
}

function location(placement: ObjectivePlacement): ObjectiveLocationResult {
  return {
    kind: 'location',
    location: { destinationId: placement.destinationId, entityId: placement.entityId },
  };
}

/** Rule 3: where a subject is, for this child, now. Locked, hidden and unknown are never a target. */
export function resolveObjectiveLocation(
  graph: WorldGraph,
  index: ObjectivePlacementIndex,
  subject: ObjectiveSubjectId | null | undefined,
  context: ObjectiveJoinContext,
): ObjectiveLocationResult {
  if (!subject) return { kind: 'none', reason: 'no-objective' };
  const rows = (index.get(subject) ?? []).filter((row) => forBand(row, context.band));
  if (rows.length === 0) return { kind: 'none', reason: 'no-placement' };

  // Here, a row naming an entity the guide can mark wins over a scene-only row (a walk-in zone).
  const hereRows = rows.filter((row) => row.destinationId === context.hereDestinationId);
  const here = hereRows.find((row) => row.entityId !== null) ?? hereRows[0];
  if (here) return location(here);

  const order = [...graph.nodes.keys()];
  const ranked = [...rows].sort(
    (a, b) => order.indexOf(a.destinationId) - order.indexOf(b.destinationId),
  );
  let blocked: 'locked' | 'hidden' | 'unknown' | null = null;
  for (const row of ranked) {
    const access = canAccessDestination(graph, row.destinationId, context.access);
    if (access.state === 'open') return location(row);
    // The most useful reason wins: a locked place has a calm hint; hidden and unknown say nothing.
    if (access.state === 'locked') blocked = 'locked';
    else if (blocked === null || (blocked === 'unknown' && access.state === 'hidden'))
      blocked = access.state;
  }
  return { kind: 'none', reason: blocked ?? 'unknown' };
}

export type ObjectiveWaypoint =
  ObjectiveGuidance | { kind: 'none'; reason: NoGuidanceReason | 'no-placement' };

/**
 * The whole step for a host: the child's preference first (`off` asks nothing of the join), then
 * the join, then #378's `navigateToObjective` for the mark or the way in.
 */
export function guideToObjective(
  graph: WorldGraph,
  index: ObjectivePlacementIndex,
  subject: ObjectiveSubjectId | null | undefined,
  context: ObjectiveJoinContext & { preference?: GuidancePreference },
): ObjectiveWaypoint {
  if (!guidanceFor(context.band, context.preference).showMarker) {
    return { kind: 'none', reason: 'guidance-off' };
  }
  const found = resolveObjectiveLocation(graph, index, subject, context);
  if (found.kind === 'none') return found;
  return navigateToObjective(graph, found.location, context);
}
