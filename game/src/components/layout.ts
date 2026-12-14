/**
 * The shapes a gameplay capability uses to cross-check one area: `GameplayLayout` (the validated
 * configs of one area) and `GameplayCapabilityDefinition` (a capability that may also check its
 * config against the others). Type-only imports, so a component file can import this module
 * without a runtime cycle. The core layer (`core/capabilities.ts`) knows none of it.
 */

import type { CapabilityDefinition } from '../core/capabilities';
import type { ValidationIssue } from '../core/errors';
import type { EnvironmentVolumesConfig } from '../environment/volumes';
import type { AbilitiesConfig } from './abilities';
import type { BreakablesConfig } from './breakables';
import type { CarryConfig } from './carry';
import type { CheckpointsConfig } from './checkpoints';
import type { CollectiblesConfig } from './collectibles';
import type { GameplayRuntime } from './common';
import type { DoorsConfig } from './doors';
import type { HazardsConfig } from './hazards';
import type { MechanismsConfig } from './mechanisms';
import type { PlatformsConfig } from './platforms';
import type { RollersConfig } from './rollers';
import type { SpawnConfig } from './spawn';
import type { ZonesConfig } from './zoneEvents';

/** Validated configs of one area, for the cross-checks. Keep the fields sorted, one per line. */
export interface GameplayLayout {
  abilities?: AbilitiesConfig;
  breakables?: BreakablesConfig;
  carry?: CarryConfig;
  checkpoints?: CheckpointsConfig;
  collectibles?: CollectiblesConfig;
  doors?: DoorsConfig;
  hazards?: HazardsConfig;
  mechanisms?: MechanismsConfig;
  platforms?: PlatformsConfig;
  rollers?: RollersConfig;
  spawn?: SpawnConfig;
  volumes?: EnvironmentVolumesConfig;
  zones?: ZonesConfig;
}

/**
 * A gameplay capability. `validateLayout` is optional: when present, `validateGameplayLayout`
 * calls it with the whole area and appends the issues it returns (return `[]` when the
 * capability's own config is absent from the layout).
 */
export type GameplayCapabilityDefinition<Config> = CapabilityDefinition<Config, GameplayRuntime> & {
  validateLayout?(layout: GameplayLayout): ValidationIssue[];
};
