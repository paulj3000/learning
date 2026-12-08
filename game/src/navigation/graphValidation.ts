/**
 * Navigation graph validation (NAV-ENGINE-01). Read-only checks over a whole set of scenes,
 * reporting what owner QA used to find by hand:
 *
 * 1. `ORPHANED_NAVIGATE_TARGET`: a NAVIGATE `to` that resolves to no known route or region.
 * 2. `SPAWN_OFF_WALKABLE` / `CHECKPOINT_OFF_WALKABLE`: a spawn or checkpoint that is not on
 *    walkable ground (inside an inflated wall, inside a hazard margin or out of bounds).
 * 3. `REQUIRED_INTERACTION_UNREACHABLE`: a required interaction no walking path from the spawn
 *    reaches, in any of the scene's world states.
 * 4. `REQUIRED_STEP_NO_WALK_ROUTE`: in a scene that enables jumping, a required adventure step
 *    with no non-jump route from the spawn (jumping standard rule 3).
 *
 * Pure and host-agnostic: no React, no Three.js, no Django. A host adapter turns its own scene
 * data into {@link NavigationGraphScene}; the rules are the existing ones (`buildWalkGrid` for
 * walkable ground, `unreachableTargets` over `floodReachable` for walking links), never a copy.
 * Walking links never include a jump, so "reachable" here is also "has a non-jump route".
 * Documented in `docs/engineering/navigation/graph-validation.md`.
 */

import { unreachableTargets } from './reachability';
import {
  buildWalkGrid,
  type WalkGrid,
  type WalkGridOptions,
  type WalkabilityInput,
} from './walkGrid';

/** A named point on the ground plane (a spawn or a checkpoint). */
export interface NavigationGraphPoint {
  id: string;
  x: number;
  z: number;
}

/** One world state of a scene: its geometry as the walk grid reads it. */
export interface NavigationGraphState {
  /** Short label, e.g. `start` or `all-gates-open`. */
  label: string;
  input: WalkabilityInput;
}

/** A NAVIGATE action (or an equivalent exit link) and where it came from. */
export interface NavigationGraphLink {
  /** The interaction or copy field that holds it, e.g. `harbor-exit` or `copy.altNav`. */
  sourceId: string;
  /** The `to`: a path relative to the host's route root; `''` is the root itself. */
  to: string;
}

/** A required adventure step answered by walking to a target. */
export interface NavigationGraphStep {
  /** Stable id, e.g. `<templateSlug>:<stepId>:<optionId>`. */
  id: string;
  /** A target id in the scene's walk targets. */
  targetId: string;
}

export interface NavigationGraphScene {
  /** Stable id, unique across the run (a region id, or `<region>@<band>` for a band variant). */
  id: string;
  /**
   * World states to test, the first being the state a child starts a visit in. Spawns and
   * checkpoints are tested against the first; a target counts as reachable when any state
   * reaches it (a mended bridge is progression, not a defect).
   */
  states: readonly NavigationGraphState[];
  spawn: NavigationGraphPoint;
  checkpoints?: readonly NavigationGraphPoint[];
  /** Target ids (in each state's `input.targets`) a child must be able to walk to. */
  requiredInteractionIds?: readonly string[];
  /** Required adventure steps; checked only when `jumpingEnabled`. */
  requiredSteps?: readonly NavigationGraphStep[];
  /** Whether the scene lets the child jump (the standard's non-jump route rule then applies). */
  jumpingEnabled: boolean;
  links?: readonly NavigationGraphLink[];
}

/** A route pattern such as `locations/:locationSlug`, relative to the route root. */
export interface NavigationRoutePattern {
  pattern: string;
  /** Allowed values per `:param`. A param with no list matches any non-empty segment. */
  params?: Readonly<Record<string, readonly string[]>>;
}

export interface NavigationDestinations {
  routes: readonly NavigationRoutePattern[];
  /**
   * The host's own region resolution, tried first (e.g. a Phaser `world/<slug>` that the 3D
   * runtime sends to a 3D region). A non-null answer must be a known region id.
   */
  regionFor?: (to: string) => string | null;
  regionIds?: ReadonlySet<string>;
}

export type NavigationFindingKind =
  | 'ORPHANED_NAVIGATE_TARGET'
  | 'SPAWN_OFF_WALKABLE'
  | 'CHECKPOINT_OFF_WALKABLE'
  | 'REQUIRED_INTERACTION_UNREACHABLE'
  | 'REQUIRED_STEP_NO_WALK_ROUTE';

export interface NavigationFinding {
  kind: NavigationFindingKind;
  sceneId: string;
  /** The link source, spawn, checkpoint, interaction or step the finding is about. */
  subjectId: string;
  /** Plain-language detail for a test failure or a report. */
  detail: string;
}

/** The stable key an allowlist records: `<kind>|<sceneId>|<subjectId>`. */
export function navigationFindingKey(finding: NavigationFinding): string {
  return `${finding.kind}|${finding.sceneId}|${finding.subjectId}`;
}

function stripQuery(to: string): string {
  const cut = to.search(/[?#]/);
  return cut === -1 ? to : to.slice(0, cut);
}

function segmentsOf(path: string): string[] {
  return path.split('/').filter((segment) => segment.length > 0);
}

function matchesPattern(segments: readonly string[], route: NavigationRoutePattern): boolean {
  const parts = segmentsOf(route.pattern);
  if (parts.length !== segments.length) return false;
  return parts.every((part, index) => {
    const segment = segments[index];
    if (!part.startsWith(':')) return part === segment;
    const allowed = route.params?.[part.slice(1)];
    return allowed === undefined ? segment.length > 0 : allowed.includes(segment);
  });
}

/** Whether `to` resolves to a known region or route. */
export function resolvesNavigationTarget(
  to: string,
  destinations: NavigationDestinations,
): boolean {
  const region = destinations.regionFor?.(to) ?? null;
  if (region !== null) return destinations.regionIds?.has(region) ?? true;
  const segments = segmentsOf(stripQuery(to));
  return destinations.routes.some((route) => matchesPattern(segments, route));
}

function targetIds(input: WalkabilityInput): Set<string> {
  return new Set((input.targets ?? []).map((target) => target.id));
}

/**
 * Ids among `wanted` that no state reaches from `start`. An id absent from a state's targets
 * (not placed in that state) is unreachable there.
 */
function unreachableInEveryState(
  states: readonly NavigationGraphState[],
  start: NavigationGraphPoint,
  wanted: readonly string[],
  options?: WalkGridOptions,
): string[] {
  let remaining = [...new Set(wanted)];
  for (const state of states) {
    if (remaining.length === 0) break;
    const placed = targetIds(state.input);
    const present = remaining.filter((id) => placed.has(id));
    const missed = new Set(unreachableTargets(state.input, start, present, options));
    remaining = remaining.filter((id) => !placed.has(id) || missed.has(id));
  }
  return remaining;
}

function pointDetail(grid: WalkGrid, point: NavigationGraphPoint): string {
  return (
    `(${point.x}, ${point.z}) is not walkable: inside a wall (${grid.wallInflation.toFixed(2)} m ` +
    `inflation), a hazard margin or outside the bounds`
  );
}

/** Runs every check over one scene. */
export function validateNavigationScene(
  scene: NavigationGraphScene,
  destinations: NavigationDestinations,
  options?: WalkGridOptions,
): NavigationFinding[] {
  const findings: NavigationFinding[] = [];
  const report = (kind: NavigationFindingKind, subjectId: string, detail: string) =>
    findings.push({ kind, sceneId: scene.id, subjectId, detail });

  for (const link of scene.links ?? []) {
    if (!resolvesNavigationTarget(link.to, destinations)) {
      report('ORPHANED_NAVIGATE_TARGET', link.sourceId, `"${link.to}" is no known route or region`);
    }
  }

  const [first] = scene.states;
  if (!first) return findings;
  const grid = buildWalkGrid(first.input, options);
  if (!grid.isFreeAt(scene.spawn.x, scene.spawn.z)) {
    report('SPAWN_OFF_WALKABLE', scene.spawn.id, pointDetail(grid, scene.spawn));
  }
  for (const checkpoint of scene.checkpoints ?? []) {
    if (!grid.isFreeAt(checkpoint.x, checkpoint.z)) {
      report('CHECKPOINT_OFF_WALKABLE', checkpoint.id, pointDetail(grid, checkpoint));
    }
  }

  const required = scene.requiredInteractionIds ?? [];
  const steps = scene.jumpingEnabled ? (scene.requiredSteps ?? []) : [];
  const unreachable = new Set(
    unreachableInEveryState(
      scene.states,
      scene.spawn,
      [...required, ...steps.map((step) => step.targetId)],
      options,
    ),
  );
  const states = scene.states.map((state) => state.label).join(', ');
  for (const id of required) {
    if (unreachable.has(id)) {
      report(
        'REQUIRED_INTERACTION_UNREACHABLE',
        id,
        `no walking path from spawn "${scene.spawn.id}" in any state (${states})`,
      );
    }
  }
  for (const step of steps) {
    if (unreachable.has(step.targetId)) {
      report(
        'REQUIRED_STEP_NO_WALK_ROUTE',
        step.id,
        `target "${step.targetId}" has no non-jump route from spawn "${scene.spawn.id}" (${states})`,
      );
    }
  }
  return findings;
}

/** Runs every check over every scene, in scene order. */
export function validateNavigationGraph(
  scenes: readonly NavigationGraphScene[],
  destinations: NavigationDestinations,
  options?: WalkGridOptions,
): NavigationFinding[] {
  return scenes.flatMap((scene) => validateNavigationScene(scene, destinations, options));
}
