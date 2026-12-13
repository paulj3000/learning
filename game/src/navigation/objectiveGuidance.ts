/**
 * NAV-ENGINE-03 (slice 1): objective waypoints and age-appropriate guidance profiles.
 *
 * `navigateToObjective` turns an objective the server has already verified into one of three
 * things a host can draw with #234's `guide` prop (`setTarget`, `pulse`):
 * - `mark`: the child is in the objective's own destination, so mark its entity in the scene;
 * - `travel`: the objective is somewhere else that Django says is open, so this is the way in
 *   (the band's own entry, from the world graph; never a second route table);
 * - `none`: nothing to show, with why. A locked, hidden or unknown destination is never a target
 *   (contract R5, docs/engineering/navigation/world-graph.md).
 *
 * It never chooses the objective. The target comes from verified server quest and objective
 * context (NAV-ENGINE-02 objective ids; `ObjectiveTarget` is the shape that join must produce).
 * The AI Engine may read the result but never supplies a target. Guidance is opt-in and calm:
 * no timers, no countdowns, nothing that ends. Words stay the accessible route (the Hint), as in
 * #234.
 *
 * Pure: no React, no router, no API client.
 */
import type { ObjectiveLocation } from './objectiveIds';
import {
  travelTo,
  type DestinationNode,
  type GraphAgeBand,
  type GraphEntry,
  type ServerAccess,
  type WorldGraph,
} from './worldGraph';

/** How much guidance a band gets by default. Configured here only, never per Realm. */
export type GuidanceLevel = 'frequent' | 'moderate' | 'optional';

export interface GuidanceProfile {
  level: GuidanceLevel;
  /** Whether the marker shows without being asked for. */
  markerByDefault: boolean;
  /** Whether the marker briefly brightens when the next step changes (#234's 3 s pulse). */
  pulseOnChange: boolean;
}

/**
 * The central guidance profiles. Owner decision OD-12 (2026-12-12) swapped the card's order:
 * Sprouts keep their existing support (frequent), Pathfinders get moderate guidance and Explorers
 * optional guidance. Every band stays supportive, non-punitive and accessible: guidance only adds
 * a marker, never removes a way forward, and `on` always shows it.
 */
export const GUIDANCE_PROFILES: Readonly<Record<GraphAgeBand, GuidanceProfile>> = {
  SPROUT: { level: 'frequent', markerByDefault: true, pulseOnChange: true },
  PATHFINDER: { level: 'moderate', markerByDefault: true, pulseOnChange: false },
  EXPLORER: { level: 'optional', markerByDefault: false, pulseOnChange: false },
};

/** The child's or parent's choice. `off` always wins; `on` asks for the marker. */
export type GuidancePreference = 'default' | 'on' | 'off';

export interface GuidanceSettings {
  showMarker: boolean;
  pulseOnChange: boolean;
}

/** What guidance this child gets: the band's profile, then the preference. */
export function guidanceFor(
  band: GraphAgeBand | null,
  preference: GuidancePreference = 'default',
): GuidanceSettings {
  if (preference === 'off') return { showMarker: false, pulseOnChange: false };
  // An unknown band gets the least intrusive profile until it is known.
  const profile = band ? GUIDANCE_PROFILES[band] : GUIDANCE_PROFILES.EXPLORER;
  if (preference === 'on') return { showMarker: true, pulseOnChange: profile.pulseOnChange };
  return { showMarker: profile.markerByDefault, pulseOnChange: profile.pulseOnChange };
}

/**
 * Where a verified objective is: a world-graph destination, and the scene entity to mark there
 * (null when the objective is the destination itself). The 02d `ObjectiveLocation`, produced by the
 * objective join (`objectiveJoin.ts`) from server quest state, never by the client or the AI Engine.
 */
export type ObjectiveTarget = ObjectiveLocation;

export type NoGuidanceReason =
  | 'guidance-off'
  | 'no-objective'
  | 'unregistered'
  | 'locked'
  | 'hidden'
  | 'unknown'
  | 'nothing-to-mark';

export type ObjectiveGuidance =
  | { kind: 'mark'; entityId: string; pulseOnChange: boolean }
  | { kind: 'travel'; node: DestinationNode; entry: GraphEntry }
  | { kind: 'none'; reason: NoGuidanceReason };

export interface ObjectiveGuidanceContext {
  band: GraphAgeBand | null;
  /** Django's destination answer; null or undefined before it arrives (fail closed). */
  access: ServerAccess | null | undefined;
  /** The destination the child is in now, or null on an app page. */
  hereDestinationId: string | null;
  preference?: GuidancePreference;
}

/**
 * The waypoint for a verified objective. Inside the objective's own destination the entity is
 * marked without re-asking access: the child is already there (a resume is never refused,
 * LAI-NAV-06), and marking a step there points into nothing locked. Anywhere else, the way in is
 * offered only when Django says open.
 */
export function navigateToObjective(
  graph: WorldGraph,
  target: ObjectiveTarget | null | undefined,
  context: ObjectiveGuidanceContext,
): ObjectiveGuidance {
  const settings = guidanceFor(context.band, context.preference);
  if (!settings.showMarker) return { kind: 'none', reason: 'guidance-off' };
  if (!target) return { kind: 'none', reason: 'no-objective' };
  if (!graph.nodes.has(target.destinationId)) return { kind: 'none', reason: 'unregistered' };

  if (target.destinationId === context.hereDestinationId) {
    return target.entityId
      ? { kind: 'mark', entityId: target.entityId, pulseOnChange: settings.pulseOnChange }
      : { kind: 'none', reason: 'nothing-to-mark' };
  }

  const travel = travelTo(graph, target.destinationId, context.band, context.access);
  if (travel.kind === 'enter') return { kind: 'travel', node: travel.node, entry: travel.entry };
  if (travel.kind === 'locked') return { kind: 'none', reason: 'locked' };
  return { kind: 'none', reason: travel.access.state === 'hidden' ? 'hidden' : 'unknown' };
}
