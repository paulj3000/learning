/**
 * Registers every gameplay-component capability, and validates cross-component layout rules
 * that a single capability cannot see (a hazard names a real checkpoint, a checkpoint is not on
 * a moving platform, wind never leads into a hazard).
 */

import type { CapabilityDefinition, CapabilityRegistry } from '../core/capabilities';
import type { ValidationIssue } from '../core/errors';
import { atmosphereCapabilities } from '../environment/atmosphere';
import { environmentVolumesCapability } from '../environment/environmentVolumes';
import { forceHazardIssues, type EnvironmentVolumesConfig } from '../environment/volumes';
import {
  abilitiesCapability,
  validateAbilitiesAgainstLayout,
  type AbilitiesConfig,
} from './abilities';
import {
  breakablesCapability,
  validateBreakablesAgainstLayout,
  type BreakablesConfig,
} from './breakables';
import { checkpointsCapability, type CheckpointsConfig } from './checkpoints';
import { chestsCapability } from './chests';
import type { GameplayRuntime } from './common';
import { collectiblesCapability, type CollectiblesConfig } from './collectibles';
import { doorsCapability, type DoorsConfig } from './doors';
import { hazardsCapability, type HazardsConfig, type RecoveryPointSpec } from './hazards';
import { jumpChallengesCapability } from './jumpChallenges';
import { platformsCapability, type PlatformsConfig, type PlatformSpec } from './platforms';
import { portalsCapability } from './portals';
import { puzzlesCapability } from './puzzles';
import { rollersCapability, validateRollersAgainstLayout, type RollersConfig } from './rollers';
import { targetCommitsCapability } from './targetCommits';
import { triggersCapability } from './triggers';

/** Every capability this package provides, in a stable order. */
export const GAMEPLAY_CAPABILITIES: readonly CapabilityDefinition<never, GameplayRuntime>[] = [
  checkpointsCapability,
  collectiblesCapability,
  chestsCapability,
  doorsCapability,
  portalsCapability,
  triggersCapability,
  platformsCapability,
  hazardsCapability,
  puzzlesCapability,
  jumpChallengesCapability,
  breakablesCapability,
  rollersCapability,
  targetCommitsCapability,
  abilitiesCapability,
  environmentVolumesCapability,
  ...atmosphereCapabilities,
] as unknown as readonly CapabilityDefinition<never, GameplayRuntime>[];

export const GAMEPLAY_CAPABILITY_IDS: readonly string[] = GAMEPLAY_CAPABILITIES.map((c) => c.id);

export function registerGameplayComponents(registry: CapabilityRegistry<GameplayRuntime>): void {
  for (const capability of GAMEPLAY_CAPABILITIES) {
    registry.register(capability as unknown as CapabilityDefinition<unknown, GameplayRuntime>);
  }
}

/** Validated configs of one area, for the cross-checks below. */
export interface GameplayLayout {
  checkpoints?: CheckpointsConfig;
  hazards?: HazardsConfig;
  platforms?: PlatformsConfig;
  volumes?: EnvironmentVolumesConfig;
  breakables?: BreakablesConfig;
  abilities?: AbilitiesConfig;
  rollers?: RollersConfig;
  collectibles?: CollectiblesConfig;
  doors?: DoorsConfig;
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

export function validateGameplayLayout(layout: GameplayLayout): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const checkpoints = layout.checkpoints?.checkpoints ?? [];
  const checkpointIds = new Set(checkpoints.map((c) => c.id));

  const hazards = [...(layout.hazards?.hazards ?? []), ...(layout.hazards?.telegraphed ?? [])];
  for (const hazard of hazards) {
    if (!checkpointIds.has(hazard.checkpointId)) {
      issues.push({
        path: `hazards.${hazard.id}.checkpointId`,
        message: `checkpoint "${hazard.checkpointId}" does not exist (every hazard has a checkpoint)`,
      });
    }
  }

  // Checkpoints sit at ground level, never on a moving, spinning, falling or bouncing platform.
  for (const checkpoint of checkpoints) {
    for (const platform of layout.platforms?.platforms ?? []) {
      if (
        platform.route === 'REQUIRED' &&
        !platform.moving &&
        !platform.falling &&
        platform.bounceHeight === undefined &&
        !platform.spinDegreesPerSecond
      ) {
        continue;
      }
      const points = [{ x: 0, z: 0 }, ...(platform.moving?.path ?? [])];
      const top = platform.position.y + platform.size.y;
      const unstable =
        platform.moving ||
        platform.falling ||
        platform.bounceHeight !== undefined ||
        platform.spinDegreesPerSecond;
      if (!unstable) {
        continue;
      }
      const onIt = points.some(
        (p) =>
          Math.abs(checkpoint.position.x - (platform.position.x + p.x)) <= platform.size.x / 2 &&
          Math.abs(checkpoint.position.z - (platform.position.z + p.z)) <= platform.size.z / 2 &&
          Math.abs(checkpoint.position.y - top) <= 0.5,
      );
      if (onIt) {
        issues.push({
          path: `checkpoints.${checkpoint.id}`,
          message: `stands on unstable platform "${platform.id}"; checkpoints must be at ground level`,
        });
      }
    }
  }

  if (layout.rollers) {
    issues.push(
      ...validateRollersAgainstLayout({
        rollers: layout.rollers,
        checkpointIds,
        hazardIds: new Set(hazards.map((h) => h.id)),
      }),
    );
  }
  issues.push(...recoveryPointIssues(layout.hazards?.recoveryPoints ?? [], layout, checkpointIds));

  if (layout.volumes) {
    const rects = hazards.map((h) => h.rect);
    for (const problem of forceHazardIssues(layout.volumes.forces, rects)) {
      issues.push(problem);
    }
  }
  if (layout.breakables) {
    issues.push(
      ...validateBreakablesAgainstLayout({
        breakables: layout.breakables,
        collectibleIds: new Set((layout.collectibles?.collectibles ?? []).map((c) => c.id)),
        doorIds: new Set((layout.doors?.doors ?? []).map((d) => d.id)),
        requiredPlatformIds: new Set(
          (layout.platforms?.platforms ?? [])
            .filter((p) => p.route === 'REQUIRED')
            .map((p) => p.id),
        ),
      }),
    );
  }
  if (layout.abilities) {
    issues.push(
      ...validateAbilitiesAgainstLayout({
        abilities: layout.abilities,
        collectibleIds: new Set((layout.collectibles?.collectibles ?? []).map((c) => c.id)),
      }),
    );
  }
  return issues;
}
