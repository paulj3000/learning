/**
 * Rolling telegraphed movers (TR2 ER-03, ADR-078): logs and barrels that roll down an authored
 * lane on a fixed, scripted schedule.
 *
 * **Scripted, deterministic and kinematic.** A roller is not simulated. Its phase, distance
 * along the lane, position and roll angle are pure functions of the runtime's simulated time
 * (`rollerStateAt`), so every device and every test agrees, and there is no physics library
 * (owner decision O-6). The lane is an authored waypoint path (a straight lane is one waypoint),
 * walked with the shared `pathMotion` leg maths.
 *
 * **The cycle** (per roller, after `startDelaySeconds`): REST (despawned, hidden, optional
 * pause), TELEGRAPH (at least 1.5 s: the roller shows at the lane start and the view plays its
 * creak and dust; a steady mark under reduced motion), ROLLING (the roller travels the lane at
 * `speed`), then REST again. Every roll is preceded by a telegraph, including the first, so a
 * child can always see it coming. No countdown is exposed to the child; `secondsToRoll` is
 * for the view's animation only.
 *
 * **Contact is a hazard contact.** Touching a rolling roller (feet below its top, inside its
 * footprint, not inside the declared `safeLane` alcove) makes the engine emit the existing
 * `HazardRecoveryRequested` with the roller's id as `hazardId`; the host recovers the child to
 * the latest checkpoint reached, else the roller's own named checkpoint. There is no damage, no
 * lives, no push-back and no new punishment, and the recovery is never a wrong answer. A child
 * who jumps clear of a low roller (feet above its top) is not touched.
 *
 * The engine emits events and state only. It never grades, awards or persists. With no
 * `gameplay.rollers` in an Area nothing changes. `enabled: false` makes a roller inert (always
 * REST), so a later platforming setting (ER-06) can switch hazards off.
 */

import { defineComponent } from '../core/entities';
import { defineService } from '../core/services';
import type { ValidationIssue } from '../core/errors';
import { CHECKPOINTS_CAPABILITY_ID, CheckpointsService } from './checkpoints';
import { emitPresentation, entityKey, isReducedMotion, playerPosition } from './common';
import { rectContains, type Rect } from './geometry';
import { MIN_TELEGRAPH_SECONDS } from './hazards';
import {
  createPathMotion,
  initialMotionState,
  motionOffset,
  type PathMotion,
  type Vec3,
} from './pathMotion';
import type { GameplayCapabilityDefinition } from './layout';
import { configRoot, Issues } from './validate';

declare module './common' {
  interface GameplayPresentationEventMap {
    /** ER-03: a roller's warning starts, at least 1.5 s before it rolls (steady under reduced motion). */
    RollerTelegraphed: {
      rollerId: string;
      laneId: string;
      kind: string;
      secondsToRoll: number;
      steadyWarning: boolean;
    };
    /** ER-03: the roller starts rolling down its lane. */
    RollerStarted: { rollerId: string; laneId: string };
    /** ER-03: the roller reached the lane end and despawned. */
    RollerEnded: { rollerId: string; laneId: string };
  }
}

export type RollerPhase = 'REST' | 'TELEGRAPH' | 'ROLLING';

export interface RollerSpec {
  id: string;
  /** Rollers may share a lane (staggered with `startDelaySeconds`). Defaults to the id. */
  laneId: string;
  /** LOG, BARREL or any authored UPPER_SNAKE kind; drives the view and copy, never damage. */
  kind: string;
  /** Where the roller touches the ground at the start of the lane (its base, not its centre). */
  start: Vec3;
  /** Waypoint offsets from `start` (the lane); one waypoint makes a straight lane. */
  path: Vec3[];
  /** Metres per second along the lane. */
  speed: number;
  /** Radius of the log or barrel; also its height is 2 x radius. */
  radius: number;
  /** Footprint across the direction of travel (the log's length), metres. */
  width: number;
  /** The warning before each roll, at least 1.5 s. */
  telegraphSeconds: number;
  /** Pause between the roller despawning and the next telegraph. */
  restSeconds: number;
  /** Time before the first cycle begins; the roller is dormant until then. */
  startDelaySeconds: number;
  route: 'REQUIRED' | 'OPTIONAL';
  /** Required routes must declare an alcove beside the lane that is always safe. */
  safeLane?: Rect;
  checkpointId: string;
  messageKey: string;
  /** `false` makes the roller inert (no phases, no events, no contact). */
  enabled: boolean;
}

export interface RollersConfig {
  rollers: RollerSpec[];
  /** Seconds before the same roller may ask for recovery again. */
  recoveryCooldownSeconds: number;
}

export const ROLLER_LIMITS = {
  maxCount: 16,
  minSpeed: 0.5,
  maxSpeed: 4,
  minRadius: 0.15,
  maxRadius: 0.8,
  minWidth: 0.5,
  maxWidth: 8,
  maxWaypoints: 8,
  maxLegReach: 60,
  minLaneLength: 1,
  maxLaneLength: 120,
  maxTelegraphSeconds: 10,
  maxRestSeconds: 60,
  maxStartDelaySeconds: 120,
} as const;

/** How far past the roller's edge the child's body counts as touching it, metres. */
const BODY_MARGIN = 0.25;
/** A child whose feet clear the roller's top by this much has jumped over it. */
const TOP_FORGIVENESS = 0.05;
/** Lane sampling step for the alcove overlap check, metres. */
const SAMPLE_STEP = 0.25;

/** The pure, derived state of one roller at a simulated time. */
export interface RollerState {
  phase: RollerPhase;
  /** Seconds until the roll starts (0 while rolling). View animation only. */
  secondsToRoll: number;
  /** Metres travelled along the lane (0 unless ROLLING). */
  distance: number;
  /** World position of the roller's base (the lane start while resting or telegraphing). */
  position: Vec3;
  /** Yaw of the direction of travel, radians; `atan2(dx, dz)` (the controller's yaw, +x at pi/2). */
  heading: number;
  /** Roll angle about the axis across the lane, radians: `distance / radius`. */
  rollAngle: number;
  /** The view draws the roller while TELEGRAPH or ROLLING. */
  visible: boolean;
}

/** A roller's compiled lane (leg lengths via the shared path maths). */
export interface RollerLane {
  motion: PathMotion;
  length: number;
}

export function createRollerLane(spec: Pick<RollerSpec, 'path'>): RollerLane {
  const motion = createPathMotion(spec.path, 'ONCE', 0);
  return { motion, length: motion.legs.reduce((sum, leg) => sum + leg, 0) };
}

/** Seconds spent rolling for one lane at `speed`. */
export function rollSecondsOf(lane: RollerLane, speed: number): number {
  return lane.length / speed;
}

/** One full cycle, seconds. */
export function cycleSecondsOf(
  spec: Pick<RollerSpec, 'restSeconds' | 'telegraphSeconds' | 'speed'>,
  lane: RollerLane,
): number {
  return spec.restSeconds + spec.telegraphSeconds + rollSecondsOf(lane, spec.speed);
}

/** The yaw of the first non-empty leg (the lane's opening direction). */
function headingOfLeg(lane: RollerLane, leg: number): number {
  const a = lane.motion.points[leg]!;
  const b = lane.motion.points[leg + 1]!;
  return Math.atan2(b.x - a.x, b.z - a.z);
}

function firstLeg(lane: RollerLane): number {
  const leg = lane.motion.legs.findIndex((length) => length > 1e-9);
  return leg < 0 ? 0 : leg;
}

/** Position offset and heading at `distance` metres along the lane (clamped to its ends). */
export function laneAt(lane: RollerLane, distance: number): { offset: Vec3; heading: number } {
  const legs = lane.motion.legs;
  let remaining = Math.min(Math.max(0, distance), lane.length);
  let leg = firstLeg(lane);
  for (let i = 0; i < legs.length; i += 1) {
    if (legs[i]! <= 1e-9) continue;
    leg = i;
    if (remaining <= legs[i]! || i === legs.length - 1) break;
    remaining -= legs[i]!;
  }
  const state = initialMotionState();
  state.from = leg;
  state.along = Math.min(remaining, legs[leg] ?? 0);
  const offset = motionOffset(lane.motion, state, { x: 0, y: 0, z: 0 });
  return { offset, heading: headingOfLeg(lane, leg) };
}

/**
 * The roller's state at simulated `time` (pure and deterministic: the same inputs always give
 * the same result, with no history). A disabled roller is always REST.
 */
export function rollerStateAt(spec: RollerSpec, lane: RollerLane, time: number): RollerState {
  const openingHeading = headingOfLeg(lane, firstLeg(lane));
  const rest: RollerState = {
    phase: 'REST',
    secondsToRoll: 0,
    distance: 0,
    position: { ...spec.start },
    heading: openingHeading,
    rollAngle: 0,
    visible: false,
  };
  if (!spec.enabled) {
    return rest;
  }
  const rollSeconds = rollSecondsOf(lane, spec.speed);
  const cycle = spec.restSeconds + spec.telegraphSeconds + rollSeconds;
  const u = time - spec.startDelaySeconds;
  if (u < 0) {
    rest.secondsToRoll = -u + spec.restSeconds + spec.telegraphSeconds;
    return rest;
  }
  const t = u % cycle;
  if (t < spec.restSeconds) {
    rest.secondsToRoll = spec.restSeconds - t + spec.telegraphSeconds;
    return rest;
  }
  if (t < spec.restSeconds + spec.telegraphSeconds) {
    return {
      ...rest,
      phase: 'TELEGRAPH',
      secondsToRoll: spec.restSeconds + spec.telegraphSeconds - t,
      visible: true,
    };
  }
  const distance = Math.min(
    lane.length,
    (t - spec.restSeconds - spec.telegraphSeconds) * spec.speed,
  );
  const { offset, heading } = laneAt(lane, distance);
  return {
    phase: 'ROLLING',
    secondsToRoll: 0,
    distance,
    position: {
      x: spec.start.x + offset.x,
      y: spec.start.y + offset.y,
      z: spec.start.z + offset.z,
    },
    heading,
    rollAngle: distance / spec.radius,
    visible: true,
  };
}

/**
 * Does a child with feet at `feet` touch a roller at `state`? Only while ROLLING; the child's
 * feet must be below the roller's top (a jump clears a low log) and inside its oriented
 * footprint (radius along the lane, `width` across it), grown by the body margin.
 */
export function rollerTouches(
  spec: RollerSpec,
  state: RollerState,
  feet: { x: number; y: number; z: number },
): boolean {
  if (state.phase !== 'ROLLING') return false;
  const base = state.position.y;
  if (feet.y >= base + spec.radius * 2 - TOP_FORGIVENESS || feet.y < base - 1) return false;
  const dx = feet.x - state.position.x;
  const dz = feet.z - state.position.z;
  const forward = Math.sin(state.heading) * dx + Math.cos(state.heading) * dz;
  const across = Math.cos(state.heading) * dx - Math.sin(state.heading) * dz;
  return (
    Math.abs(forward) <= spec.radius + BODY_MARGIN &&
    Math.abs(across) <= spec.width / 2 + BODY_MARGIN
  );
}

export interface RollerEntityState {
  spec: RollerSpec;
  lane: RollerLane;
  /** The latest derived state; the renderer reads this each frame. */
  state: RollerState;
  cooldown: number;
}
export const RollerComponent = defineComponent<RollerEntityState>('gameplay.roller');

export interface RollersApi {
  /** The current derived state of every roller, for the view. */
  states(): {
    id: string;
    laneId: string;
    spec: Readonly<RollerSpec>;
    state: Readonly<RollerState>;
  }[];
  stateOf(rollerId: string): Readonly<RollerState> | undefined;
  specOf(rollerId: string): Readonly<RollerSpec> | undefined;
}
export const RollersService = defineService<RollersApi>('gameplay.rollers');

export function validateRollersConfig(input: unknown) {
  const issues = new Issues();
  const root = configRoot(input, issues);
  const message = (value: unknown, path: string) => {
    if (typeof value !== 'string' || !/^[a-z][a-zA-Z0-9_.]{0,80}$/.test(value)) {
      issues.add(path, 'must be a localizable message key (letters, digits, dots)');
      return '';
    }
    return value;
  };
  const rollers = issues.records(
    root.rollers,
    'rollers',
    (item, path): RollerSpec => {
      const id = issues.id(item.id, `${path}.id`);
      const kind =
        item.kind === undefined
          ? 'LOG'
          : typeof item.kind === 'string' && /^[A-Z][A-Z0-9_]{0,31}$/.test(item.kind)
            ? item.kind
            : (issues.add(`${path}.kind`, 'must be UPPER_SNAKE_CASE'), 'LOG');
      const rawPath = Array.isArray(item.path) ? item.path : [];
      if (rawPath.length < 1 || rawPath.length > ROLLER_LIMITS.maxWaypoints) {
        issues.add(`${path}.path`, `needs 1 to ${ROLLER_LIMITS.maxWaypoints} waypoints`);
      }
      const points = rawPath
        .slice(0, ROLLER_LIMITS.maxWaypoints)
        .map((p, i) => issues.vec3(p, `${path}.path[${i}]`, ROLLER_LIMITS.maxLegReach));
      const lane = createRollerLane({ path: points });
      if (points.length > 0 && !(lane.length >= ROLLER_LIMITS.minLaneLength)) {
        issues.add(
          `${path}.path`,
          `the lane must be at least ${ROLLER_LIMITS.minLaneLength} m long`,
        );
      }
      if (lane.length > ROLLER_LIMITS.maxLaneLength) {
        issues.add(`${path}.path`, `the lane is longer than ${ROLLER_LIMITS.maxLaneLength} m`);
      }
      const route = issues.oneOf<'REQUIRED' | 'OPTIONAL'>(
        item.route,
        `${path}.route`,
        ['REQUIRED', 'OPTIONAL'],
        'OPTIONAL',
      );
      const safeLane =
        item.safeLane === undefined ? undefined : issues.rect(item.safeLane, `${path}.safeLane`);
      if (route === 'REQUIRED' && !safeLane) {
        issues.add(
          `${path}.safeLane`,
          'a rolling hazard on a required route must declare a safe lane (an alcove)',
        );
      }
      const start = issues.vec3(item.start, `${path}.start`);
      const width = issues.num(
        item.width,
        `${path}.width`,
        ROLLER_LIMITS.minWidth,
        ROLLER_LIMITS.maxWidth,
        3,
      );
      if (safeLane && laneTouchesRect(start, points, width, safeLane)) {
        issues.add(`${path}.safeLane`, 'the safe lane must not overlap the roller lane');
      }
      return {
        id,
        laneId: item.laneId === undefined ? id : issues.id(item.laneId, `${path}.laneId`),
        kind,
        start,
        path: points,
        speed: issues.num(
          item.speed,
          `${path}.speed`,
          ROLLER_LIMITS.minSpeed,
          ROLLER_LIMITS.maxSpeed,
          2,
        ),
        radius: issues.num(
          item.radius,
          `${path}.radius`,
          ROLLER_LIMITS.minRadius,
          ROLLER_LIMITS.maxRadius,
          0.3,
        ),
        width,
        telegraphSeconds: issues.num(
          item.telegraphSeconds,
          `${path}.telegraphSeconds`,
          MIN_TELEGRAPH_SECONDS,
          ROLLER_LIMITS.maxTelegraphSeconds,
          2,
        ),
        restSeconds: issues.num(
          item.restSeconds,
          `${path}.restSeconds`,
          0,
          ROLLER_LIMITS.maxRestSeconds,
          2,
        ),
        startDelaySeconds: issues.num(
          item.startDelaySeconds,
          `${path}.startDelaySeconds`,
          0,
          ROLLER_LIMITS.maxStartDelaySeconds,
          0,
        ),
        route,
        safeLane,
        checkpointId: issues.id(item.checkpointId, `${path}.checkpointId`),
        messageKey: message(item.messageKey, `${path}.messageKey`),
        enabled: issues.bool(item.enabled, `${path}.enabled`, true),
      };
    },
    (r) => r.id,
    ROLLER_LIMITS.maxCount,
  );
  return issues.result<RollersConfig>({
    rollers,
    recoveryCooldownSeconds: issues.num(
      root.recoveryCooldownSeconds,
      'recoveryCooldownSeconds',
      0.5,
      10,
      1.5,
    ),
  });
}

/** Does the lane's footprint (centre line grown by half the width) touch `rect`? Sampled. */
function laneTouchesRect(start: Vec3, path: readonly Vec3[], width: number, rect: Rect): boolean {
  const lane = createRollerLane({ path: [...path] });
  if (!(lane.length > 0)) return false;
  for (let d = 0; d <= lane.length + 1e-9; d += SAMPLE_STEP) {
    const { offset } = laneAt(lane, d);
    if (rectContains(rect, start.x + offset.x, start.z + offset.z, width / 2)) return true;
  }
  const end = laneAt(lane, lane.length).offset;
  return rectContains(rect, start.x + end.x, start.z + end.z, width / 2);
}

/**
 * Cross-checks one area's validated configs: every roller names an existing checkpoint (every
 * hazard has a checkpoint) and its id is not also a hazard id (the recovery report names one
 * `hazardId`).
 */
export function validateRollersAgainstLayout(layout: {
  rollers?: RollersConfig;
  checkpointIds: ReadonlySet<string>;
  hazardIds: ReadonlySet<string>;
}): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const roller of layout.rollers?.rollers ?? []) {
    if (!layout.checkpointIds.has(roller.checkpointId)) {
      issues.push({
        path: `rollers.${roller.id}.checkpointId`,
        message: `checkpoint "${roller.checkpointId}" does not exist (every hazard has a checkpoint)`,
      });
    }
    if (layout.hazardIds.has(roller.id)) {
      issues.push({
        path: `rollers.${roller.id}.id`,
        message: `"${roller.id}" is also a hazard id`,
      });
    }
  }
  return issues;
}

export const ROLLERS_CAPABILITY_ID = 'gameplay.rollers';

export const rollersCapability: GameplayCapabilityDefinition<RollersConfig> = {
  id: ROLLERS_CAPABILITY_ID,
  version: '1.0.0',
  description:
    'Scripted, deterministic rolling logs and barrels with a telegraph before every roll; contact requests hazard recovery. No physics library, no damage, no lives.',
  requires: [CHECKPOINTS_CAPABILITY_ID],
  defaults: { rollers: [], recoveryCooldownSeconds: 1.5 },
  validate: validateRollersConfig,
  validateLayout(layout) {
    if (!layout.rollers) {
      return [];
    }
    return validateRollersAgainstLayout({
      rollers: layout.rollers,
      checkpointIds: new Set((layout.checkpoints?.checkpoints ?? []).map((c) => c.id)),
      hazardIds: new Set(
        [...(layout.hazards?.hazards ?? []), ...(layout.hazards?.telegraphed ?? [])].map(
          (h) => h.id,
        ),
      ),
    });
  },
  install(runtime, config) {
    const { world } = runtime;
    const checkpoints = runtime.services.require(CheckpointsService);
    for (const spec of config.rollers) {
      if (!checkpoints.has(spec.checkpointId)) {
        runtime.diagnostics.warn('ROLLER_UNKNOWN_CHECKPOINT', {
          roller: spec.id,
          checkpoint: spec.checkpointId,
        });
      }
      const lane = createRollerLane(spec);
      world.add(world.create(entityKey('roller', spec.id)), RollerComponent, {
        spec,
        lane,
        // Dormant until the first step, so the first telegraph is always announced.
        state: rollerStateAt({ ...spec, enabled: false }, lane, 0),
        cooldown: 0,
      });
    }
    const all = () => world.query(RollerComponent).map((e) => world.get(e, RollerComponent)!);
    const find = (id: string) => {
      const entity = world.bySemanticId(entityKey('roller', id));
      return entity === undefined ? undefined : world.get(entity, RollerComponent);
    };
    const removeService = runtime.services.provide(RollersService, {
      states: () =>
        all().map((r) => ({ id: r.spec.id, laneId: r.spec.laneId, spec: r.spec, state: r.state })),
      stateOf: (id) => find(id)?.state,
      specOf: (id) => find(id)?.spec,
    });

    runtime.systems.add({
      id: 'gameplay.rollers',
      phase: 'simulation',
      update(context) {
        const player = playerPosition(runtime);
        const steady = isReducedMotion(runtime);
        for (const roller of all()) {
          const { spec } = roller;
          roller.cooldown = Math.max(0, roller.cooldown - context.dt);
          const next = rollerStateAt(spec, roller.lane, context.time);
          const previous = roller.state.phase;
          roller.state = next;
          if (next.phase !== previous) {
            // A roll always closes with RollerEnded, also when the next warning follows at once
            // (restSeconds 0: ROLLING straight to TELEGRAPH).
            if (previous === 'ROLLING') {
              emitPresentation(runtime, 'RollerEnded', {
                rollerId: spec.id,
                laneId: spec.laneId,
              });
            }
            if (next.phase === 'TELEGRAPH') {
              emitPresentation(runtime, 'RollerTelegraphed', {
                rollerId: spec.id,
                laneId: spec.laneId,
                kind: spec.kind,
                secondsToRoll: next.secondsToRoll,
                steadyWarning: steady,
              });
            } else if (next.phase === 'ROLLING') {
              emitPresentation(runtime, 'RollerStarted', {
                rollerId: spec.id,
                laneId: spec.laneId,
              });
            }
          }
          if (
            player === undefined ||
            roller.cooldown > 0 ||
            (spec.safeLane !== undefined && rectContains(spec.safeLane, player.x, player.z)) ||
            !rollerTouches(spec, next, player)
          ) {
            continue;
          }
          const target = checkpoints.resolveRecovery(spec.checkpointId);
          if (!target) {
            runtime.diagnostics.warn('ROLLER_NO_RECOVERY_TARGET', { roller: spec.id });
            continue;
          }
          emitPresentation(runtime, 'HazardRecoveryRequested', {
            hazardId: spec.id,
            hazardKind: spec.kind,
            reason: 'HAZARD',
            checkpointId: target.id,
            position: target.position,
            yaw: target.yaw,
            messageKey: spec.messageKey,
          });
          roller.cooldown = config.recoveryCooldownSeconds;
        }
      },
    });
    return () => {
      runtime.systems.remove('gameplay.rollers');
      removeService();
    };
  },
};
