/**
 * Zones (GE-ZONE-01): named trigger volumes the child walks into and out of.
 *
 * The engine half of the React runtime's `WorldTriggerTracker` zone logic, so an engine-native
 * host emits the `PlayerEnteredZone` and `PlayerLeftZone` events `contracts/engineEvents.ts`
 * declares. The rules match that tracker, so a realm moving onto this component keeps identical
 * behaviour:
 *
 * - a zone is an axis-aligned box; the child's feet are inside when within it on every axis,
 *   edges included;
 * - edge-triggered: one `PlayerEnteredZone` on entry and one `PlayerLeftZone` on exit, never
 *   once per frame while nothing changes; a child who starts inside gets one entry on the first
 *   step; overlapping zones are independent;
 * - in one step every entry comes out first, then every exit, each in authored order, as the
 *   runtime's `createLocationEngine` emits the tracker's `enteredZoneIds` then `leftZoneIds`
 *   (walking from one zone straight into the next gives the entry, then the exit);
 * - disposing emits nothing, even while the child is inside a zone.
 *
 * A zone with an `areaId` also claims `exploration.area.entered` on its first entry per visit;
 * the engine never grades. Each zone is a `TRIGGER` collider (`zone.<id>`) in the physics
 * provider when there is one, so the one collider list and the collision debug view show it.
 */

import type { CapabilityDefinition } from '../core/capabilities';
import { defineComponent } from '../core/entities';
import { defineService } from '../core/services';
import type { Vec3Like } from '../contracts/player';
import { PhysicsProviderService } from '../contracts/physics';
import {
  emitClaim,
  emitPresentation,
  entityKey,
  playerPosition,
  type GameplayRuntime,
} from './common';
import { configRoot, Issues } from './validate';

export interface ZoneSpec {
  id: string;
  /** Lower corner, metres. Strictly below `max` on every axis. */
  min: Vec3Like;
  max: Vec3Like;
  /** When set, the first entry per visit claims `exploration.area.entered { areaId }`. */
  areaId?: string;
}

export interface ZonesConfig {
  zones: ZoneSpec[];
}

export interface ZoneState {
  spec: ZoneSpec;
  inside: boolean;
  claimed: boolean;
}
export const ZoneComponent = defineComponent<ZoneState>('gameplay.zone');

export interface ZonesApi {
  /** Ids of the zones the child is in now, in authored order. */
  inside(): string[];
  isInside(zoneId: string): boolean;
  has(zoneId: string): boolean;
}
export const ZonesService = defineService<ZonesApi>('gameplay.zones');

export const ZONE_LIMITS = { maxZones: 128 } as const;

/** The physics collider id of a zone. */
export function zoneColliderId(zoneId: string): string {
  return `zone.${zoneId}`;
}

/** Inclusive on every axis, as `WorldTriggerTracker` (`boxContains`) decides it. */
export function zoneContains(spec: ZoneSpec, p: Readonly<Vec3Like>): boolean {
  return (
    p.x >= spec.min.x &&
    p.x <= spec.max.x &&
    p.y >= spec.min.y &&
    p.y <= spec.max.y &&
    p.z >= spec.min.z &&
    p.z <= spec.max.z
  );
}

export function validateZonesConfig(input: unknown) {
  const issues = new Issues();
  const root = configRoot(input, issues);
  const zones = issues.records(
    root.zones,
    'zones',
    (item, path): ZoneSpec => {
      const min = issues.vec3(item.min, `${path}.min`);
      const max = issues.vec3(item.max, `${path}.max`);
      if (min.x >= max.x || min.y >= max.y || min.z >= max.z) {
        issues.add(path, 'min must be less than max on every axis');
      }
      const areaId = issues.optionalId(item.areaId, `${path}.areaId`);
      return {
        id: issues.id(item.id, `${path}.id`),
        min,
        max,
        ...(areaId ? { areaId } : {}),
      };
    },
    (z) => z.id,
    ZONE_LIMITS.maxZones,
  );
  return issues.result<ZonesConfig>({ zones });
}

export const ZONES_CAPABILITY_ID = 'gameplay.zones';

export const zonesCapability: CapabilityDefinition<ZonesConfig, GameplayRuntime> = {
  id: ZONES_CAPABILITY_ID,
  version: '1.0.0',
  description:
    'Named trigger volumes: one PlayerEnteredZone on entry and one PlayerLeftZone on exit.',
  defaults: { zones: [] },
  validate: validateZonesConfig,
  install(runtime, config) {
    const { world } = runtime;
    const physics = runtime.services.get(PhysicsProviderService);
    const states: ZoneState[] = [];
    for (const spec of config.zones) {
      const state: ZoneState = { spec, inside: false, claimed: false };
      world.add(world.create(entityKey('zone', spec.id)), ZoneComponent, state);
      states.push(state);
      physics?.addCollider({
        id: zoneColliderId(spec.id),
        kind: 'TRIGGER',
        min: { ...spec.min },
        max: { ...spec.max },
      });
    }
    const byId = new Map(states.map((state) => [state.spec.id, state]));

    const api: ZonesApi = {
      inside: () => states.filter((s) => s.inside).map((s) => s.spec.id),
      isInside: (id) => byId.get(id)?.inside === true,
      has: (id) => byId.has(id),
    };
    const removeService = runtime.services.provide(ZonesService, api);

    runtime.systems.add({
      id: ZONES_CAPABILITY_ID,
      phase: 'simulation',
      update() {
        const player = playerPosition(runtime);
        if (!player) {
          return;
        }
        // As the runtime's tracker: every entry first, then every exit, each in authored order.
        const left: ZoneState[] = [];
        for (const state of states) {
          const inside = zoneContains(state.spec, player);
          if (inside === state.inside) {
            continue;
          }
          state.inside = inside;
          if (!inside) {
            left.push(state);
            continue;
          }
          emitPresentation(runtime, 'PlayerEnteredZone', { zoneId: state.spec.id });
          if (state.spec.areaId && !state.claimed) {
            state.claimed = true;
            emitClaim(runtime, 'exploration.area.entered', { areaId: state.spec.areaId });
          }
        }
        for (const state of left) {
          emitPresentation(runtime, 'PlayerLeftZone', { zoneId: state.spec.id });
        }
      },
    });

    return () => {
      runtime.systems.remove(ZONES_CAPABILITY_ID);
      for (const state of states) {
        physics?.removeCollider(zoneColliderId(state.spec.id));
      }
      removeService();
    };
  },
};
