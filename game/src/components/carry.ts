/**
 * Carry and deposit (TR2 ER-10, first slice; opt-in `gameplay.carry`): pick up a world object,
 * hold it on the avatar and deposit it into a zone. Shared by Pirate Builder Bay J2/J3, TR2
 * Shipwreck, Castle Phase 3, Firepeak Phase 4 and North Pole Phase 4.
 *
 * Built on the movable world objects (`WorldObjectComponent`, `components/triggers.ts`): every
 * carriable is one, so pressure plates and `SOCKETS` puzzles sense it where it rests. While it is
 * held it rides on the avatar (`held: true`) and presses no plate and fills no socket.
 *
 * Rules (each is tested):
 * - One object at a time. `pickUp(id)` needs the child within the object's `pickupRadius`; an
 *   object already deposited cannot be picked up (only the host releases it, see below).
 * - Deposit counts once. Entering a zone that takes the held object (or `drop()` inside it)
 *   deposits it: the object rests at the zone's position and `ObjectDeposited{objectId, zoneId}`
 *   is emitted exactly once. It stays deposited, with no second event, until it is returned.
 * - Recovery never loses the object. A `PlayerRecovered` or `HazardRecoveryRequested` while
 *   holding puts the held object back at its spawn (`ObjectReturned{reason: 'RECOVERY'}`).
 *   Letting go outside a zone that can take it does the same (`'DROPPED'`): an object never
 *   rests anywhere but its spawn or a zone, so it can never fall into a hazard or out of reach.
 * - The engine never decides correctness. A zone's `accepts` is an authored fit (like a socket's
 *   `accepts`), not an answer check. The host asks `returnToSpawn(objectId)` when Django rules a
 *   deposit wrong (PBB J3: "the plank does not fit"); it emits `ObjectReturned{reason: 'HOST'}`.
 *   No event here is a claim, nothing is awarded, and nothing calls Django or AI.
 * - A non-jump route exists while carrying. Carrying changes no movement setting (no override,
 *   no slow-down, no jump lock): the child walks, steps and jumps exactly as before. Content
 *   proves a walking route from the area start to every object and on to a zone that takes it
 *   with `carryRouteIssues` (the same no-jump search a guided tap uses).
 * - No standing on a carried object. The component adds no collider, held or resting; the host
 *   draws the object. "Stand on a carried crate" is a collision-model change and needs its own
 *   engine decision.
 *
 * The state lives for the visit. A host that persists deposits passes them back as
 * `alreadyDeposited` (silent: no event).
 */

import { defineService } from '../core/services';
import type { ValidationIssue } from '../core/errors';
import type { EngineCarryEventMap, ObjectReturnReason } from '../contracts/engineEvents';
import type { Vec3Like } from '../contracts/player';
import { InteractableRegistryService } from '../interaction/interactableRegistry';
import { isReachable } from '../navigation/reachability';
import {
  buildWalkGrid,
  type GroundXZ,
  type WalkabilityInput,
  type WalkGridOptions,
} from '../navigation/walkGrid';
import { emitPresentation, playerPosition } from './common';
import { rectAround, rectContains, rectsOverlap, type Rect } from './geometry';
import type { GameplayCapabilityDefinition } from './layout';
import { ensureWorldObject, type WorldObjectState } from './triggers';
import { configRoot, Issues, isRecord } from './validate';

declare module './common' {
  // The carry events are declared once, in `contracts/engineEvents.ts`; this merges them in.
  interface GameplayPresentationEventMap extends EngineCarryEventMap {}
}

export interface CarriableSpec {
  id: string;
  /** Where the object starts and returns to (feet-level position of its base). */
  spawn: Vec3Like;
  /** How close the child's feet must be to pick it up, metres on x/z. */
  pickupRadius: number;
}

export interface DepositZoneSpec {
  id: string;
  /** Bottom centre of the zone; a deposited object rests here. */
  position: Vec3Like;
  halfX: number;
  halfZ: number;
  /** The zone spans feet heights from 0.5 m below `position.y` to this far above it. */
  height: number;
  /** Object ids the zone takes (an authored fit, never a grade). Empty: any carriable. */
  accepts: string[];
  /** How many objects it holds at once. */
  capacity: number;
  /** Walking in with a held object deposits it. Off: only `drop()` inside the zone does. */
  autoDeposit: boolean;
}

export interface CarryConfig {
  objects: CarriableSpec[];
  zones: DepositZoneSpec[];
  /** Height above the child's feet a held object rides at (presentation and plate clearance). */
  holdHeight: number;
  /** Deposits restored by the host from earlier in the visit; silent, no event. */
  alreadyDeposited: { objectId: string; zoneId: string }[];
}

export type CarryStatus = 'AT_SPAWN' | 'HELD' | 'DEPOSITED';

export type PickUpResult = 'PICKED_UP' | 'TOO_FAR' | 'HANDS_FULL' | 'DEPOSITED' | 'UNKNOWN';
export type DropResult = 'DEPOSITED' | 'RETURNED' | 'NOT_HOLDING';
export type ReturnResult = 'RETURNED' | 'ALREADY_AT_SPAWN' | 'UNKNOWN';

export interface CarryApi {
  /** The host's action on a focused object: picks it up when free and in reach. */
  pickUp(objectId: string): PickUpResult;
  /** Lets go: deposits into the zone the child stands in when it takes the object, else returns it. */
  drop(): DropResult;
  /** Host request (e.g. Django ruled the deposit wrong): back to spawn, from held or deposited. */
  returnToSpawn(objectId: string): ReturnResult;
  heldObjectId(): string | null;
  statusOf(objectId: string): { status: CarryStatus; zoneId: string | null } | undefined;
  /** Objects in a zone, in deposit order. */
  depositedIn(zoneId: string): string[];
  /** Free objects the child can pick up now, nearest first (for the host's focus prompt). */
  objectsInReach(): string[];
}
export const CarryService = defineService<CarryApi>('gameplay.carry');

export const CARRY_LIMITS = {
  maxObjects: 32,
  maxZones: 16,
  maxAccepts: 32,
  maxCapacity: 12,
} as const;

/** Feet may be this far above or below an object and still reach it. */
const VERTICAL_REACH = 1.5;
/** A zone reaches this far below its position (feet on a slightly lower step still count). */
const ZONE_BELOW = 0.5;

export function zoneRect(zone: DepositZoneSpec): Rect {
  return rectAround(zone.position.x, zone.position.z, zone.halfX, zone.halfZ);
}

function zoneTakes(zone: DepositZoneSpec, objectId: string): boolean {
  return zone.accepts.length === 0 || zone.accepts.includes(objectId);
}

export function validateCarryConfig(input: unknown) {
  const issues = new Issues();
  const root = configRoot(input, issues);
  const objects = issues.records(
    root.objects,
    'objects',
    (item, path): CarriableSpec => ({
      id: issues.id(item.id, `${path}.id`),
      spawn: issues.vec3(item.spawn, `${path}.spawn`),
      pickupRadius: issues.num(item.pickupRadius, `${path}.pickupRadius`, 0.5, 4, 1.5),
    }),
    (o) => o.id,
    CARRY_LIMITS.maxObjects,
  );
  const objectIds = new Set(objects.map((o) => o.id));
  const zones = issues.records(
    root.zones,
    'zones',
    (item, path): DepositZoneSpec => {
      let accepts: string[] = [];
      if (item.accepts !== undefined) {
        if (!Array.isArray(item.accepts) || item.accepts.length > CARRY_LIMITS.maxAccepts) {
          issues.add(`${path}.accepts`, `must list up to ${CARRY_LIMITS.maxAccepts} object ids`);
        } else {
          accepts = item.accepts.map((v, i) => issues.id(v, `${path}.accepts[${i}]`));
          accepts.forEach((id, i) => {
            if (id && !objectIds.has(id)) {
              issues.add(`${path}.accepts[${i}]`, `no carriable object "${id}"`);
            }
          });
          if (new Set(accepts).size !== accepts.length) {
            issues.add(`${path}.accepts`, 'lists an id twice');
          }
        }
      }
      return {
        id: issues.id(item.id, `${path}.id`),
        position: issues.vec3(item.position, `${path}.position`),
        halfX: issues.num(item.halfX, `${path}.halfX`, 0.3, 6, 1),
        halfZ: issues.num(item.halfZ, `${path}.halfZ`, 0.3, 6, 1),
        height: issues.num(item.height, `${path}.height`, 0.5, 6, 2.5),
        accepts,
        capacity: issues.num(item.capacity, `${path}.capacity`, 1, CARRY_LIMITS.maxCapacity, 1),
        autoDeposit: issues.bool(item.autoDeposit, `${path}.autoDeposit`, true),
      };
    },
    (z) => z.id,
    CARRY_LIMITS.maxZones,
  );
  zones.forEach((zone, i) => {
    if (!Number.isInteger(zone.capacity)) {
      issues.add(`zones[${i}].capacity`, 'must be a whole number');
    }
  });
  objects.forEach((object, i) => {
    if (!zones.some((z) => zoneTakes(z, object.id))) {
      issues.add(`objects[${i}]`, 'no zone takes this object; it could never be deposited');
    }
    // LAI-14 review: a spawn inside an auto-deposit zone that takes the object would deposit it
    // the moment it is picked up, with no carrying in between.
    for (const zone of zones) {
      if (
        zone.autoDeposit &&
        zoneTakes(zone, object.id) &&
        rectContains(zoneRect(zone), object.spawn.x, object.spawn.z)
      ) {
        issues.add(
          `objects[${i}].spawn`,
          `is inside auto-deposit zone "${zone.id}"; picking it up would deposit it at once`,
        );
      }
    }
  });
  const alreadyDeposited: CarryConfig['alreadyDeposited'] = [];
  if (root.alreadyDeposited !== undefined && !Array.isArray(root.alreadyDeposited)) {
    issues.add('alreadyDeposited', 'must be a list of { objectId, zoneId }');
  }
  const fill = new Map<string, number>();
  const seen = new Set<string>();
  (Array.isArray(root.alreadyDeposited) ? root.alreadyDeposited : []).forEach((item, i) => {
    const path = `alreadyDeposited[${i}]`;
    if (!isRecord(item)) {
      issues.add(path, 'must be { objectId, zoneId }');
      return;
    }
    const objectId = issues.id(item.objectId, `${path}.objectId`);
    const zoneId = issues.id(item.zoneId, `${path}.zoneId`);
    const zone = zones.find((z) => z.id === zoneId);
    if (!objectIds.has(objectId)) {
      issues.add(`${path}.objectId`, `no carriable object "${objectId}"`);
    } else if (seen.has(objectId)) {
      issues.add(`${path}.objectId`, `"${objectId}" is deposited twice`);
    } else if (!zone) {
      issues.add(`${path}.zoneId`, `no zone "${zoneId}"`);
    } else if (!zoneTakes(zone, objectId)) {
      issues.add(path, `zone "${zoneId}" does not take "${objectId}"`);
    } else if ((fill.get(zoneId) ?? 0) >= zone.capacity) {
      issues.add(path, `zone "${zoneId}" is already full`);
    } else {
      seen.add(objectId);
      fill.set(zoneId, (fill.get(zoneId) ?? 0) + 1);
      alreadyDeposited.push({ objectId, zoneId });
    }
  });
  return issues.result<CarryConfig>({
    objects,
    zones,
    holdHeight: issues.num(root.holdHeight, 'holdHeight', 0.5, 2.5, 1.2),
    alreadyDeposited,
  });
}

/** Cross-checks: no spawn and no zone sits in a hazard, so neither a return nor a deposit lands in one. */
export function validateCarryAgainstLayout(layout: {
  carry?: CarryConfig;
  hazardRects: readonly { id: string; rect: Rect }[];
}): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const object of layout.carry?.objects ?? []) {
    for (const hazard of layout.hazardRects) {
      if (rectContains(hazard.rect, object.spawn.x, object.spawn.z)) {
        issues.push({
          path: `carry.objects.${object.id}.spawn`,
          message: `is inside hazard "${hazard.id}"; a returned object must land somewhere safe`,
        });
      }
    }
  }
  for (const zone of layout.carry?.zones ?? []) {
    for (const hazard of layout.hazardRects) {
      if (rectsOverlap(hazard.rect, zoneRect(zone))) {
        issues.push({
          path: `carry.zones.${zone.id}`,
          message: `overlaps hazard "${hazard.id}"; a deposit zone must be safe to walk into`,
        });
      }
    }
  }
  return issues;
}

/**
 * Realm-test helper for "a non-jump route exists while carrying": from `start` (the area entry),
 * every carriable must be reachable on walking links (within its pickup radius) and so must at
 * least one zone that takes it. `walk` is the area's colliders, platforms and hazards as the
 * navigation grid takes them (`navigation/walkGrid.ts`); flat-ground limits apply.
 */
export function carryRouteIssues(
  config: CarryConfig,
  walk: WalkabilityInput,
  start: GroundXZ,
  options?: WalkGridOptions,
): ValidationIssue[] {
  const grid = buildWalkGrid(walk, options);
  const issues: ValidationIssue[] = [];
  for (const object of config.objects) {
    const toObject = isReachable(grid, start, {
      x: object.spawn.x,
      z: object.spawn.z,
      approachRange: object.pickupRadius,
    });
    if (!toObject.reachable) {
      issues.push({
        path: `carry.objects.${object.id}`,
        message: 'cannot be reached by walking from the start',
      });
      continue;
    }
    const zones = config.zones.filter((z) => zoneTakes(z, object.id));
    if (!zones.some((z) => isReachable(grid, start, { rect: zoneRect(z) }).reachable)) {
      issues.push({
        path: `carry.objects.${object.id}`,
        message: 'no zone that takes it can be reached by walking while carrying',
      });
    }
  }
  return issues;
}

interface CarriedObject {
  spec: CarriableSpec;
  object: WorldObjectState;
  status: CarryStatus;
  zoneId: string | null;
}

export const CARRY_CAPABILITY_ID = 'gameplay.carry';

export const carryCapability: GameplayCapabilityDefinition<CarryConfig> = {
  id: CARRY_CAPABILITY_ID,
  version: '1.0.0',
  description:
    'Carry and deposit: pick up a world object, hold it on the avatar, deposit it into a zone; recovery returns it to its spawn. Never grades.',
  defaults: { objects: [], zones: [], holdHeight: 1.2, alreadyDeposited: [] },
  validate: validateCarryConfig,
  validateLayout(layout) {
    if (!layout.carry) {
      return [];
    }
    const hazards = [...(layout.hazards?.hazards ?? []), ...(layout.hazards?.telegraphed ?? [])];
    return validateCarryAgainstLayout({ carry: layout.carry, hazardRects: hazards });
  },
  install(runtime, config) {
    const zones = config.zones;
    const oie = runtime.services.get(InteractableRegistryService);
    const objects: CarriedObject[] = config.objects.map((spec) => {
      const object = ensureWorldObject(runtime, spec.id, spec.spawn);
      object.held = false;
      return { spec, object, status: 'AT_SPAWN', zoneId: null };
    });
    const find = (id: string) => objects.find((o) => o.spec.id === id);
    const zoneById = (id: string) => zones.find((z) => z.id === id);
    const depositedIn = (zoneId: string) =>
      objects.filter((o) => o.status === 'DEPOSITED' && o.zoneId === zoneId);

    const restAt = (carried: CarriedObject, position: Vec3Like) => {
      carried.object.held = false;
      carried.object.position = { ...position };
    };
    const place = (carried: CarriedObject, zone: DepositZoneSpec) => {
      carried.status = 'DEPOSITED';
      carried.zoneId = zone.id;
      restAt(carried, zone.position);
    };
    for (const { objectId, zoneId } of config.alreadyDeposited) {
      const carried = find(objectId);
      const zone = zoneById(zoneId);
      if (carried && zone) {
        place(carried, zone);
      }
    }
    for (const carried of objects) {
      if (carried.status === 'AT_SPAWN') {
        oie?.register({
          id: carried.spec.id,
          type: 'CARRIABLE',
          position: carried.spec.spawn,
          focusRadius: carried.spec.pickupRadius,
          verb: 'Pick Up',
          label: 'Object',
        });
      }
    }

    let held: CarriedObject | null = null;

    const sendHome = (carried: CarriedObject, reason: ObjectReturnReason) => {
      if (held === carried) {
        held = null;
      }
      carried.status = 'AT_SPAWN';
      carried.zoneId = null;
      restAt(carried, carried.spec.spawn);
      oie?.register({
        id: carried.spec.id,
        type: 'CARRIABLE',
        position: carried.spec.spawn,
        focusRadius: carried.spec.pickupRadius,
        verb: 'Pick Up',
        label: 'Object',
      });
      emitPresentation(runtime, 'ObjectReturned', { objectId: carried.spec.id, reason });
    };

    const deposit = (carried: CarriedObject, zone: DepositZoneSpec) => {
      held = null;
      place(carried, zone);
      emitPresentation(runtime, 'ObjectDeposited', { objectId: carried.spec.id, zoneId: zone.id });
    };

    /** The first zone (authored order) the child's feet are in that takes `objectId` and has room. */
    const zoneHere = (objectId: string, auto: boolean): DepositZoneSpec | undefined => {
      const feet = playerPosition(runtime);
      if (!feet) {
        return undefined;
      }
      return zones.find(
        (z) =>
          (!auto || z.autoDeposit) &&
          zoneTakes(z, objectId) &&
          depositedIn(z.id).length < z.capacity &&
          rectContains(zoneRect(z), feet.x, feet.z) &&
          feet.y >= z.position.y - ZONE_BELOW &&
          feet.y <= z.position.y + z.height,
      );
    };

    const distanceTo = (carried: CarriedObject): number | null => {
      const feet = playerPosition(runtime);
      const p = carried.object.position;
      if (!feet || Math.abs(feet.y - p.y) > VERTICAL_REACH) {
        return null;
      }
      return Math.hypot(feet.x - p.x, feet.z - p.z);
    };
    const inReach = (carried: CarriedObject) => {
      const d = distanceTo(carried);
      return d !== null && d <= carried.spec.pickupRadius;
    };

    const followAvatar = (carried: CarriedObject) => {
      const feet = playerPosition(runtime);
      if (feet) {
        carried.object.position = { x: feet.x, y: feet.y + config.holdHeight, z: feet.z };
      }
    };

    const api: CarryApi = {
      pickUp(objectId) {
        const carried = find(objectId);
        if (!carried) {
          return 'UNKNOWN';
        }
        if (carried.status === 'DEPOSITED') {
          return 'DEPOSITED';
        }
        if (held !== null) {
          return 'HANDS_FULL';
        }
        if (!inReach(carried)) {
          return 'TOO_FAR';
        }
        held = carried;
        carried.status = 'HELD';
        carried.object.held = true;
        oie?.unregister(objectId);
        followAvatar(carried);
        emitPresentation(runtime, 'ObjectPickedUp', { objectId });
        return 'PICKED_UP';
      },
      drop() {
        if (held === null) {
          return 'NOT_HOLDING';
        }
        const carried = held;
        const zone = zoneHere(carried.spec.id, false);
        if (zone) {
          deposit(carried, zone);
          return 'DEPOSITED';
        }
        sendHome(carried, 'DROPPED');
        return 'RETURNED';
      },
      returnToSpawn(objectId) {
        const carried = find(objectId);
        if (!carried) {
          return 'UNKNOWN';
        }
        if (carried.status === 'AT_SPAWN') {
          // Already home; a host nudge (`ensureWorldObject`) is put right silently.
          restAt(carried, carried.spec.spawn);
          return 'ALREADY_AT_SPAWN';
        }
        sendHome(carried, 'HOST');
        return 'RETURNED';
      },
      heldObjectId: () => held?.spec.id ?? null,
      statusOf(objectId) {
        const carried = find(objectId);
        return carried ? { status: carried.status, zoneId: carried.zoneId } : undefined;
      },
      depositedIn: (zoneId) => depositedIn(zoneId).map((o) => o.spec.id),
      objectsInReach() {
        if (held !== null) {
          return [];
        }
        return objects
          .filter((o) => o.status === 'AT_SPAWN' && inReach(o))
          .map((o) => ({ id: o.spec.id, d: distanceTo(o)! }))
          .sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1))
          .map((o) => o.id);
      },
    };
    const removeService = runtime.services.provide(CarryService, api);

    const onRecovered = () => {
      if (held !== null) {
        sendHome(held, 'RECOVERY');
      }
    };
    const offs = [
      runtime.events.on('PlayerRecovered' as never, onRecovered as never),
      runtime.events.on('HazardRecoveryRequested' as never, onRecovered as never),
    ];

    runtime.systems.add({
      id: 'gameplay.carry',
      phase: 'simulation',
      order: 10, // after movement (-100) has written this step's transform
      update() {
        if (held === null) {
          return;
        }
        const carried = held;
        followAvatar(carried);
        const zone = zoneHere(carried.spec.id, true);
        if (zone) {
          deposit(carried, zone);
        }
      },
    });

    return () => {
      runtime.systems.remove('gameplay.carry');
      offs.forEach((off) => off());
      removeService();
      if (held !== null) {
        // Never leave an object riding on an avatar that no longer carries it.
        restAt(held, held.spec.spawn);
        held.status = 'AT_SPAWN';
        held = null;
      }
      for (const carried of objects) {
        oie?.unregister(carried.spec.id);
      }
    };
  },
};
