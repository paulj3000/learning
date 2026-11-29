/**
 * Hazards: static volumes (water, lava) and telegraphed moving hazards (falling rocks).
 *
 * A hazard never damages the child and there are no lives. Touching one makes the engine emit a
 * `HazardRecoveryRequested` presentation event carrying the `hazardId`, a kind message key and
 * the checkpoint to return to; the host (movement) performs the recovery and the toast.
 * Hazards reference checkpoints **by id** from the one checkpoint system
 * (`gameplay.checkpoints`); there is no second checkpoint list. The target is the latest
 * checkpoint reached, else the hazard's own named checkpoint ("every hazard has a checkpoint").
 *
 * Telegraphed hazards follow a deterministic schedule of REST, then WARN (a shadow or warning
 * of at least 1.5 s), then ACTIVE, keyed to simulated time so every device agrees. They are
 * allowed on a required route only with a declared safe lane. The warning is shown as a steady
 * mark under reduced motion. No countdown is ever exposed to the child.
 */

import { defineComponent } from '../core/entities';
import type { ValidationIssue } from '../core/errors';
import { defineService } from '../core/services';
import { PLAYER_ENTITY_ID, PlayerTransformComponent, type Vec3Like } from '../contracts/player';
import { CHECKPOINTS_CAPABILITY_ID, CheckpointsService } from './checkpoints';
import {
  emitPresentation,
  entityKey,
  isReducedMotion,
  playerPosition,
  signalBoard,
} from './common';
import { rectContains, rectsOverlap, type Rect } from './geometry';
import type { GameplayCapabilityDefinition, GameplayLayout } from './layout';
import { PlatformsService, type PlatformSpec } from './platforms';
import { configRoot, Issues } from './validate';

declare module './common' {
  interface GameplayPresentationEventMap {
    /**
     * ER-09: the child entered a hazard authored `surface: 'WATER'` (once per entry), for a splash.
     * Presentation only; never a claim. The recovery that follows is the ordinary
     * `HazardRecoveryRequested` and `PlayerRecovered`.
     */
    PlayerEnteredWater: { hazardId: string; position: Readonly<Vec3Like> };
  }
}

export const MIN_TELEGRAPH_SECONDS = 1.5;

export interface StaticHazardSpec {
  id: string;
  /** WATER, LAVA, PIT or any authored kind; drives copy and sound, never damage. */
  kind: string;
  rect: Rect;
  /** Feet at or below this height inside `rect` count as in the hazard. Default 0.05. */
  belowY: number;
  /** The checkpoint beside this hazard (resolved in the checkpoint system). */
  checkpointId: string;
  messageKey: string;
  /** GE-066: the hazard is off while this signal is on (a switch that drains the lava). */
  inactiveWhenSignalId?: string;
  /**
   * ER-09, opt-in: `'WATER'` makes entering this hazard emit `PlayerEnteredWater` once per entry
   * (a splash). Absent means no event, whatever the `kind` (existing WATER hazards are unchanged).
   */
  surface?: 'WATER';
}

/**
 * ER-09: a recovery point other than a checkpoint (a bank post). It is only a candidate while
 * `NEAREST_POINT` recovery is on and its anchor checkpoint is the one recovery would use (see
 * `chooseNearestRecovery`). Ground level only; never on a moving platform.
 */
export interface RecoveryPointSpec {
  id: string;
  /** The checkpoint this point belongs after: eligible only while that is the latest (GE-L13). */
  afterCheckpointId: string;
  position: Vec3Like;
  yaw: number;
  /** Child-facing, read aloud: "the east bank post". */
  label: string;
  /** Optional world signal that must be true before this point is a candidate. */
  requiresSignalId?: string;
}

export type RecoveryMode = 'LATEST_CHECKPOINT' | 'NEAREST_POINT';

export const RECOVERY_LIMITS = { maxRecoveryPoints: 32 } as const;

export type HazardPhase = 'REST' | 'WARN' | 'ACTIVE';

export interface TelegraphedHazardSpec {
  id: string;
  kind: string;
  /** The impact area (the shadow on the ground). */
  rect: Rect;
  route: 'REQUIRED' | 'OPTIONAL';
  /** Required routes must declare a lane outside `rect` that is always safe. */
  safeLane?: Rect;
  checkpointId: string;
  messageKey: string;
  telegraphSeconds: number;
  activeSeconds: number;
  restSeconds: number;
  offsetSeconds: number;
  /** GE-066: the hazard is off while this signal is on. Shown as REST, never recovering. */
  inactiveWhenSignalId?: string;
}

export interface HazardsConfig {
  hazards: StaticHazardSpec[];
  telegraphed: TelegraphedHazardSpec[];
  /** Seconds before the same hazard may ask for recovery again. */
  recoveryCooldownSeconds: number;
  /** ER-09: `LATEST_CHECKPOINT` (default, unchanged) or `NEAREST_POINT` among `recoveryPoints`. */
  recovery?: RecoveryMode;
  recoveryPoints?: RecoveryPointSpec[];
}

export interface HazardState {
  kind: 'STATIC' | 'TELEGRAPHED';
  spec: StaticHazardSpec | TelegraphedHazardSpec;
  inside: boolean;
  phase: HazardPhase;
  cooldown: number;
}
export const HazardComponent = defineComponent<HazardState>('gameplay.hazard');

/** The footprint of every hazard, for other systems (force volumes must not push into these). */
export interface HazardRegionsApi {
  regions(): readonly { id: string; rect: Rect }[];
}
export const HazardRegionsService = defineService<HazardRegionsApi>('gameplay.hazardRegions');

/** The phase of a telegraphed hazard at simulated `time` (pure, deterministic). */
export function telegraphPhaseAt(
  spec: Pick<
    TelegraphedHazardSpec,
    'telegraphSeconds' | 'activeSeconds' | 'restSeconds' | 'offsetSeconds'
  >,
  time: number,
): { phase: HazardPhase; secondsToImpact: number } {
  const cycle = spec.restSeconds + spec.telegraphSeconds + spec.activeSeconds;
  const t = (((time + spec.offsetSeconds) % cycle) + cycle) % cycle;
  if (t < spec.restSeconds) {
    return { phase: 'REST', secondsToImpact: spec.restSeconds - t + spec.telegraphSeconds };
  }
  if (t < spec.restSeconds + spec.telegraphSeconds) {
    return { phase: 'WARN', secondsToImpact: spec.restSeconds + spec.telegraphSeconds - t };
  }
  return { phase: 'ACTIVE', secondsToImpact: 0 };
}

/** One candidate for `chooseNearestRecovery`. */
export interface RecoveryCandidate {
  id: string;
  position: Readonly<Vec3Like>;
}

/**
 * ER-09: the candidate nearest to `from` on the ground plane (x/z), ties to the earlier one.
 * Horizontal distance from the last grounded position is the right measure: the child fell in
 * from there, so the nearest bank is the one they jumped from or toward, and the water's depth
 * (y) says nothing about which bank is closer. `isSafe` drops points a moving platform could
 * carry away. Returns null when nothing is left.
 */
export function chooseNearestRecovery<T extends RecoveryCandidate>(
  from: { x: number; z: number },
  candidates: readonly T[],
  isSafe: (position: Readonly<Vec3Like>) => boolean = () => true,
): T | null {
  let best: T | null = null;
  let bestDistance = Infinity;
  for (const candidate of candidates) {
    if (!isSafe(candidate.position)) {
      continue;
    }
    const distance = Math.hypot(candidate.position.x - from.x, candidate.position.z - from.z);
    if (distance < bestDistance - 1e-9) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

export function validateHazardsConfig(input: unknown) {
  const issues = new Issues();
  const root = configRoot(input, issues);
  const message = (value: unknown, path: string) => {
    if (typeof value !== 'string' || !/^[a-z][a-zA-Z0-9_.]{0,80}$/.test(value)) {
      issues.add(path, 'must be a localizable message key (letters, digits, dots)');
      return '';
    }
    return value;
  };
  const kind = (value: unknown, path: string, fallback: string) =>
    value === undefined
      ? fallback
      : typeof value === 'string' && /^[A-Z][A-Z0-9_]{0,31}$/.test(value)
        ? value
        : (issues.add(path, 'must be UPPER_SNAKE_CASE'), fallback);
  const hazards = issues.records(
    root.hazards,
    'hazards',
    (item, path): StaticHazardSpec => ({
      id: issues.id(item.id, `${path}.id`),
      kind: kind(item.kind, `${path}.kind`, 'WATER'),
      rect: issues.rect(item.rect, `${path}.rect`),
      belowY: issues.num(item.belowY, `${path}.belowY`, -50, 5, 0.05),
      checkpointId: issues.id(item.checkpointId, `${path}.checkpointId`),
      messageKey: message(item.messageKey, `${path}.messageKey`),
      inactiveWhenSignalId: issues.optionalId(
        item.inactiveWhenSignalId,
        `${path}.inactiveWhenSignalId`,
      ),
      surface:
        item.surface === undefined
          ? undefined
          : issues.oneOf<'WATER'>(item.surface, `${path}.surface`, ['WATER']),
    }),
    (h) => h.id,
    64,
  );
  const recovery = issues.oneOf<RecoveryMode>(
    root.recovery,
    'recovery',
    ['LATEST_CHECKPOINT', 'NEAREST_POINT'],
    'LATEST_CHECKPOINT',
  );
  const recoveryPoints = issues.records(
    root.recoveryPoints,
    'recoveryPoints',
    (item, path): RecoveryPointSpec => ({
      id: issues.id(item.id, `${path}.id`),
      afterCheckpointId: issues.id(item.afterCheckpointId, `${path}.afterCheckpointId`),
      position: issues.vec3(item.position, `${path}.position`),
      yaw: issues.num(item.yaw, `${path}.yaw`, -Math.PI * 2, Math.PI * 2, 0),
      label:
        typeof item.label === 'string' && item.label.trim() !== ''
          ? item.label
          : (issues.add(`${path}.label`, 'must be a non-empty child-facing label'), ''),
      requiresSignalId: issues.optionalId(item.requiresSignalId, `${path}.requiresSignalId`),
    }),
    (p) => p.id,
    RECOVERY_LIMITS.maxRecoveryPoints,
  );
  if (recovery === 'LATEST_CHECKPOINT' && recoveryPoints.length > 0) {
    issues.add('recoveryPoints', 'recovery points are used only when recovery is "NEAREST_POINT"');
  }
  const telegraphed = issues.records(
    root.telegraphed,
    'telegraphed',
    (item, path): TelegraphedHazardSpec => {
      const route = issues.oneOf<'REQUIRED' | 'OPTIONAL'>(
        item.route,
        `${path}.route`,
        ['REQUIRED', 'OPTIONAL'],
        'OPTIONAL',
      );
      const rect = issues.rect(item.rect, `${path}.rect`);
      const safeLane =
        item.safeLane === undefined ? undefined : issues.rect(item.safeLane, `${path}.safeLane`);
      if (route === 'REQUIRED') {
        if (!safeLane) {
          issues.add(
            `${path}.safeLane`,
            'a moving hazard on a required route must declare a safe lane',
          );
        } else if (rectsOverlap(safeLane, rect)) {
          issues.add(`${path}.safeLane`, 'the safe lane must not overlap the impact area');
        }
      }
      return {
        id: issues.id(item.id, `${path}.id`),
        kind: kind(item.kind, `${path}.kind`, 'FALLING_ROCK'),
        rect,
        route,
        safeLane,
        checkpointId: issues.id(item.checkpointId, `${path}.checkpointId`),
        messageKey: message(item.messageKey, `${path}.messageKey`),
        telegraphSeconds: issues.num(
          item.telegraphSeconds,
          `${path}.telegraphSeconds`,
          MIN_TELEGRAPH_SECONDS,
          10,
          2,
        ),
        activeSeconds: issues.num(item.activeSeconds, `${path}.activeSeconds`, 0.1, 3, 0.5),
        restSeconds: issues.num(item.restSeconds, `${path}.restSeconds`, 1, 60, 3),
        offsetSeconds: issues.num(item.offsetSeconds, `${path}.offsetSeconds`, 0, 120, 0),
        inactiveWhenSignalId: issues.optionalId(
          item.inactiveWhenSignalId,
          `${path}.inactiveWhenSignalId`,
        ),
      };
    },
    (h) => h.id,
    32,
  );
  const ids = new Set<string>();
  for (const h of [...hazards, ...telegraphed]) {
    if (ids.has(h.id)) {
      issues.add('', `hazard id "${h.id}" is used by a static and a telegraphed hazard`);
    }
    ids.add(h.id);
  }
  return issues.result<HazardsConfig>({
    hazards,
    telegraphed,
    recoveryCooldownSeconds: issues.num(
      root.recoveryCooldownSeconds,
      'recoveryCooldownSeconds',
      0.5,
      10,
      1.5,
    ),
    recovery,
    recoveryPoints,
  });
}

/** Sampling step along a moving platform's path, metres (finer than any platform's half size). */
const PATH_SAMPLE_STEP = 0.25;

/**
 * ER-09: true when `point` is on a moving, falling, bouncing or spinning platform, at any place
 * along the whole path of a moving one (every segment is sampled, not only the waypoints). "On"
 * is inside the swept footprint with the feet within 0.5 m above the top.
 */
export function pointOnUnstablePlatform(
  point: { x: number; y: number; z: number },
  platform: PlatformSpec,
): boolean {
  const unstable =
    platform.moving ||
    platform.falling ||
    platform.bounceHeight !== undefined ||
    platform.spinDegreesPerSecond;
  if (!unstable) {
    return false;
  }
  const offsets = [{ x: 0, y: 0, z: 0 }];
  const path = [{ x: 0, y: 0, z: 0 }, ...(platform.moving?.path ?? [])];
  for (let i = 1; i < path.length; i += 1) {
    const from = path[i - 1]!;
    const to = path[i]!;
    const length = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    const steps = Math.max(1, Math.min(400, Math.ceil(length / PATH_SAMPLE_STEP)));
    for (let k = 1; k <= steps; k += 1) {
      const t = k / steps;
      offsets.push({
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t,
        z: from.z + (to.z - from.z) * t,
      });
    }
  }
  return offsets.some(
    (o) =>
      Math.abs(point.x - (platform.position.x + o.x)) <= platform.size.x / 2 &&
      Math.abs(point.z - (platform.position.z + o.z)) <= platform.size.z / 2 &&
      Math.abs(point.y - (platform.position.y + platform.size.y + o.y)) <= 0.5,
  );
}

function recoveryPointIssues(
  points: readonly RecoveryPointSpec[],
  layout: GameplayLayout,
  checkpointIds: ReadonlySet<string>,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const point of points) {
    if (!checkpointIds.has(point.afterCheckpointId)) {
      issues.push({
        path: `hazards.recoveryPoints.${point.id}.afterCheckpointId`,
        message: `checkpoint "${point.afterCheckpointId}" does not exist`,
      });
    }
    for (const platform of layout.platforms?.platforms ?? []) {
      if (pointOnUnstablePlatform(point.position, platform)) {
        issues.push({
          path: `hazards.recoveryPoints.${point.id}`,
          message: `lies on the path of unstable platform "${platform.id}"; recovery points must be on solid ground`,
        });
      }
    }
    for (const hazard of layout.hazards?.hazards ?? []) {
      if (
        point.position.x >= hazard.rect.minX &&
        point.position.x <= hazard.rect.maxX &&
        point.position.z >= hazard.rect.minZ &&
        point.position.z <= hazard.rect.maxZ &&
        point.position.y <= hazard.belowY
      ) {
        issues.push({
          path: `hazards.recoveryPoints.${point.id}`,
          message: `lies inside hazard "${hazard.id}"; a recovery point must be safe`,
        });
      }
    }
  }
  return issues;
}
export const HAZARDS_CAPABILITY_ID = 'gameplay.hazards';

export const hazardsCapability: GameplayCapabilityDefinition<HazardsConfig> = {
  id: HAZARDS_CAPABILITY_ID,
  version: '1.0.0',
  description:
    'Static and telegraphed hazards that request recovery to a checkpoint. No damage, no lives.',
  requires: [CHECKPOINTS_CAPABILITY_ID],
  defaults: {
    hazards: [],
    telegraphed: [],
    recoveryCooldownSeconds: 1.5,
    recovery: 'LATEST_CHECKPOINT',
    recoveryPoints: [],
  },
  validate: validateHazardsConfig,
  validateLayout(layout) {
    const checkpointIds = new Set((layout.checkpoints?.checkpoints ?? []).map((c) => c.id));
    return recoveryPointIssues(layout.hazards?.recoveryPoints ?? [], layout, checkpointIds);
  },
  install(runtime, config) {
    const { world } = runtime;
    const checkpoints = runtime.services.require(CheckpointsService);
    for (const spec of config.hazards) {
      if (!checkpoints.has(spec.checkpointId)) {
        runtime.diagnostics.warn('HAZARD_UNKNOWN_CHECKPOINT', {
          hazard: spec.id,
          checkpoint: spec.checkpointId,
        });
      }
      world.add(world.create(entityKey('hazard', spec.id)), HazardComponent, {
        kind: 'STATIC',
        spec,
        inside: false,
        phase: 'ACTIVE',
        cooldown: 0,
      });
    }
    for (const spec of config.telegraphed) {
      if (!checkpoints.has(spec.checkpointId)) {
        runtime.diagnostics.warn('HAZARD_UNKNOWN_CHECKPOINT', {
          hazard: spec.id,
          checkpoint: spec.checkpointId,
        });
      }
      world.add(world.create(entityKey('hazard', spec.id)), HazardComponent, {
        kind: 'TELEGRAPHED',
        spec,
        inside: false,
        phase: 'REST',
        cooldown: 0,
      });
    }
    const removeRegions = runtime.services.provide(HazardRegionsService, {
      regions: () =>
        [...config.hazards, ...config.telegraphed].map((h) => ({ id: h.id, rect: h.rect })),
    });

    const signals = signalBoard(runtime);
    const inactive = (spec: { inactiveWhenSignalId?: string }) =>
      spec.inactiveWhenSignalId !== undefined && signals.get(spec.inactiveWhenSignalId);

    /** Last x/z the child stood on firm ground, outside every hazard (ER-09 distance origin). */
    let lastGrounded: { x: number; z: number } | undefined;

    /**
     * ER-09. The anchor is what LATEST_CHECKPOINT would use (GE-L13 furthest reached checkpoint,
     * else the hazard's own). Candidates are the anchor and the recovery points anchored after
     * it, so the nearest choice never goes backwards within a course and never skips ahead to
     * an unreached stretch.
     */
    const resolveTarget = (spec: { checkpointId: string }, player: Readonly<Vec3Like>) => {
      const anchor = checkpoints.resolveRecovery(spec.checkpointId);
      if (!anchor) {
        return null;
      }
      const latest = {
        id: anchor.id,
        position: anchor.position,
        yaw: anchor.yaw,
        recoveryPointId: undefined as string | undefined,
      };
      if (config.recovery !== 'NEAREST_POINT') {
        return latest;
      }
      const board = signalBoard(runtime);
      const candidates = [
        latest,
        ...(config.recoveryPoints ?? [])
          .filter(
            (p) =>
              p.afterCheckpointId === anchor.id &&
              (p.requiresSignalId === undefined || board.get(p.requiresSignalId)),
          )
          .map((p) => ({
            id: anchor.id,
            position: p.position,
            yaw: p.yaw,
            recoveryPointId: p.id as string | undefined,
          })),
      ];
      const api = runtime.services.get(PlatformsService);
      return (
        chooseNearestRecovery(lastGrounded ?? player, candidates, (at) =>
          api ? api.isSafeGround(at.x, at.y, at.z) : true,
        ) ?? latest
      );
    };

    const request = (state: HazardState, player: Readonly<Vec3Like>) => {
      const spec = state.spec;
      const target = resolveTarget(spec, player);
      if (!target) {
        runtime.diagnostics.warn('HAZARD_NO_RECOVERY_TARGET', { hazard: spec.id });
        return;
      }
      emitPresentation(runtime, 'HazardRecoveryRequested', {
        hazardId: spec.id,
        hazardKind: spec.kind,
        reason: 'HAZARD',
        checkpointId: target.id,
        position: target.position,
        yaw: target.yaw,
        messageKey: spec.messageKey,
        ...(target.recoveryPointId === undefined
          ? {}
          : { recoveryPointId: target.recoveryPointId }),
      });
      state.cooldown = config.recoveryCooldownSeconds;
    };

    runtime.systems.add({
      id: 'gameplay.hazards',
      phase: 'simulation',
      update(context) {
        const player = playerPosition(runtime);
        const steady = isReducedMotion(runtime);
        if (player && config.recovery === 'NEAREST_POINT') {
          const body = world.get(world.bySemanticId(PLAYER_ENTITY_ID)!, PlayerTransformComponent);
          const inHazard = config.hazards.some(
            (h) => rectContains(h.rect, player.x, player.z) && player.y <= h.belowY,
          );
          if (body?.grounded && !inHazard) {
            lastGrounded = { x: player.x, z: player.z };
          }
        }
        for (const entity of world.query(HazardComponent)) {
          const state = world.get(entity, HazardComponent)!;
          state.cooldown = Math.max(0, state.cooldown - context.dt);
          if (state.kind === 'STATIC') {
            const spec = state.spec as StaticHazardSpec;
            if (inactive(spec)) {
              state.inside = false;
              continue;
            }
            const inside =
              player !== undefined &&
              rectContains(spec.rect, player.x, player.z) &&
              player.y <= spec.belowY;
            if (inside && !state.inside && spec.surface === 'WATER' && player) {
              emitPresentation(runtime, 'PlayerEnteredWater', {
                hazardId: spec.id,
                position: { x: player.x, y: player.y, z: player.z },
              });
            }
            if (inside && state.cooldown === 0 && player) {
              request(state, player);
            }
            state.inside = inside;
            continue;
          }
          const spec = state.spec as TelegraphedHazardSpec;
          if (inactive(spec)) {
            // Off: the view sees REST once, and nothing recovers the child.
            if (state.phase !== 'REST') {
              state.phase = 'REST';
              emitPresentation(runtime, 'HazardTelegraph', {
                hazardId: spec.id,
                phase: 'REST',
                secondsToImpact: spec.telegraphSeconds,
                steadyWarning: steady,
              });
            }
            state.inside = false;
            continue;
          }
          const { phase, secondsToImpact } = telegraphPhaseAt(spec, context.time);
          if (phase !== state.phase) {
            state.phase = phase;
            emitPresentation(runtime, 'HazardTelegraph', {
              hazardId: spec.id,
              phase,
              secondsToImpact,
              steadyWarning: steady,
            });
          }
          const inside = player !== undefined && rectContains(spec.rect, player.x, player.z);
          if (phase === 'ACTIVE' && inside && state.cooldown === 0 && player) {
            request(state, player);
          }
          state.inside = inside;
        }
      },
    });
    return () => {
      runtime.systems.remove('gameplay.hazards');
      removeRegions();
    };
  },
};
