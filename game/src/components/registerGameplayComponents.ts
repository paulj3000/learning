/**
 * Registers every gameplay-component capability, and validates cross-component layout rules
 * that a single capability cannot see (a hazard names a real checkpoint, a checkpoint is not on
 * a moving platform, wind never leads into a hazard). A capability may add its own cross-checks
 * through the optional `validateLayout` hook on its definition; they run after the core checks.
 */

import type { CapabilityDefinition, CapabilityRegistry } from '../core/capabilities';
import type { ValidationIssue } from '../core/errors';
import { atmosphereCapabilities } from '../environment/atmosphere';
import { environmentVolumesCapability } from '../environment/environmentVolumes';
import { forceHazardIssues } from '../environment/volumes';
import { abilitiesCapability } from './abilities';
import { breakablesCapability } from './breakables';
import { carryCapability } from './carry';
import { checkpointsCapability } from './checkpoints';
import { chestsCapability } from './chests';
import type { GameplayRuntime } from './common';
import { collectiblesCapability } from './collectibles';
import { doorsCapability } from './doors';
import { hazardsCapability } from './hazards';
import { jumpChallengesCapability } from './jumpChallenges';
import type { GameplayCapabilityDefinition, GameplayLayout } from './layout';
import { mechanismsCapability } from './mechanisms';
import { platformsCapability } from './platforms';
import { portalsCapability } from './portals';
import { puzzlesCapability } from './puzzles';
import { rollersCapability } from './rollers';
import { spawnCapability } from './spawn';
import { targetCommitsCapability } from './targetCommits';
import { triggersCapability } from './triggers';
import { zonesCapability } from './zoneEvents';
import { interactableRegistryCapability } from '../interaction/interactableRegistry';

/**
 * Every capability this package provides. One entry per line, sorted by identifier (a test
 * enforces it), so two components added in parallel never touch the same line. Install order
 * comes from an adventure's own request list and `requires`, never from this array.
 */
export const GAMEPLAY_CAPABILITIES: readonly GameplayCapabilityDefinition<never>[] = [
  abilitiesCapability,
  ...atmosphereCapabilities,
  breakablesCapability,
  carryCapability,
  checkpointsCapability,
  chestsCapability,
  collectiblesCapability,
  doorsCapability,
  environmentVolumesCapability,
  hazardsCapability,
  interactableRegistryCapability,
  jumpChallengesCapability,
  mechanismsCapability,
  platformsCapability,
  portalsCapability,
  puzzlesCapability,
  rollersCapability,
  spawnCapability,
  targetCommitsCapability,
  triggersCapability,
  zonesCapability,
] as unknown as readonly GameplayCapabilityDefinition<never>[];

export const GAMEPLAY_CAPABILITY_IDS: readonly string[] = GAMEPLAY_CAPABILITIES.map((c) => c.id);

export function registerGameplayComponents(registry: CapabilityRegistry<GameplayRuntime>): void {
  for (const capability of GAMEPLAY_CAPABILITIES) {
    registry.register(capability as unknown as CapabilityDefinition<unknown, GameplayRuntime>);
  }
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

  if (layout.volumes) {
    const rects = hazards.map((h) => h.rect);
    for (const problem of forceHazardIssues(layout.volumes.forces, rects)) {
      issues.push(problem);
    }
  }
  for (const capability of GAMEPLAY_CAPABILITIES) {
    issues.push(...(capability.validateLayout?.(layout) ?? []));
  }
  return issues;
}
