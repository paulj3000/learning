/**
 * Spawn points (GE-SPAWN-01): where the child starts in an area, and where a host can put them
 * back on purpose.
 *
 * Authored, named points with one default. `SpawnService.resolve(id?)` gives the named point,
 * else the default, so a stale or unknown start id never strands the child. The engine host
 * (`createStandardEngine`) starts the child at the resolved spawn when no explicit
 * `startPosition` is given, emits one `PlayerSpawned { reason: 'START' }`, and offers
 * `handle.respawn(id?)` (`reason: 'RESPAWN'`).
 *
 * Spawning is not recovery. Falling out of the world or a hazard still goes to the latest
 * checkpoint, else the last safe ground (`PlayerRecovered`); a spawn never costs anything and the
 * engine never grades. Points are authored walkable ground (the controller's `teleport` does not
 * consult colliders).
 */

import type { CapabilityDefinition } from '../core/capabilities';
import { defineService } from '../core/services';
import type { Vec3Like } from '../contracts/player';
import type { GameplayRuntime } from './common';
import { configRoot, Issues } from './validate';

declare module './common' {
  interface GameplayPresentationEventMap {
    /** GE-SPAWN-01: the child was placed at a spawn point (area start or a host respawn). */
    PlayerSpawned: { spawnId: string; reason: 'START' | 'RESPAWN' };
  }
}

export interface SpawnPointSpec {
  id: string;
  /** Feet position: authored walkable ground. */
  position: Vec3Like;
  /** Radians, in the controller's convention (the same as checkpoint yaw). */
  yaw: number;
  /** Optional child-facing name, read aloud: "the harbour steps". */
  label?: string;
}

export interface SpawnConfig {
  points: SpawnPointSpec[];
  /**
   * The point used when no start id is given or the given one does not exist. Required when
   * there are points; with none the capability is inert.
   */
  defaultId: string;
}

export interface SpawnTarget {
  id: string;
  position: Readonly<Vec3Like>;
  yaw: number;
  label?: string;
}

export interface SpawnApi {
  /** The named point, else the default; null only when no points are configured. */
  resolve(spawnId?: string | null): SpawnTarget | null;
  has(spawnId: string): boolean;
  points(): readonly SpawnTarget[];
}
export const SpawnService = defineService<SpawnApi>('gameplay.spawn');

export const SPAWN_LIMITS = { maxPoints: 32 } as const;

export function validateSpawnConfig(input: unknown) {
  const issues = new Issues();
  const root = configRoot(input, issues);
  const points = issues.records(
    root.points,
    'points',
    (item, path): SpawnPointSpec => {
      const label = item.label;
      if (label !== undefined && (typeof label !== 'string' || label.trim() === '')) {
        issues.add(`${path}.label`, 'must be a non-empty child-facing label when given');
      }
      return {
        id: issues.id(item.id, `${path}.id`),
        position: issues.vec3(item.position, `${path}.position`),
        yaw: issues.num(item.yaw, `${path}.yaw`, -Math.PI * 2, Math.PI * 2, 0),
        ...(typeof label === 'string' && label.trim() !== '' ? { label } : {}),
      };
    },
    (p) => p.id,
    SPAWN_LIMITS.maxPoints,
  );
  let defaultId = '';
  if (points.length > 0) {
    defaultId = issues.id(root.defaultId, 'defaultId');
    if (defaultId && !points.some((p) => p.id === defaultId)) {
      issues.add('defaultId', `unknown spawn point "${defaultId}"`);
    }
  }
  return issues.result<SpawnConfig>({ points, defaultId });
}

export const SPAWN_CAPABILITY_ID = 'gameplay.spawn';

export const spawnCapability: CapabilityDefinition<SpawnConfig, GameplayRuntime> = {
  id: SPAWN_CAPABILITY_ID,
  version: '1.0.0',
  description: 'Named spawn points with a default: where the child starts and can be respawned.',
  defaults: { points: [], defaultId: '' },
  validate: validateSpawnConfig,
  install(runtime, config) {
    const targets: SpawnTarget[] = config.points.map((spec) => ({
      id: spec.id,
      position: { ...spec.position },
      yaw: spec.yaw,
      ...(spec.label ? { label: spec.label } : {}),
    }));
    const byId = new Map(targets.map((target) => [target.id, target]));
    const fallback = byId.get(config.defaultId) ?? null;
    const api: SpawnApi = {
      resolve: (spawnId) => (spawnId ? byId.get(spawnId) : undefined) ?? fallback,
      has: (spawnId) => byId.has(spawnId),
      points: () => targets,
    };
    return runtime.services.provide(SpawnService, api);
  },
};
