import { BOLTS_WORKSHOP_CHECKPOINTS, BOLTS_WORKSHOP_REGION_ID } from '../../discovery/checkpoints';

/**
 * Pure geometry for the 3D Bolt's Workshop (LAI-NAV-04B, owner decision D1 option B), in metres,
 * with no Three.js import so tests can walk it. The layout ports the Phaser workshop
 * (`boltsWorkshopDecor.ts`, `boltsWorkshopZones.ts`): Bolt, repaired and back to work, east of
 * the door; his spare parts beside him; the path back to Welcome Harbor on the west wall.
 *
 * The room is flat and nothing in it is jumpable: every collider is solid at every height, so the
 * whole visit is a walk (no jump, no time limit).
 */

export { BOLTS_WORKSHOP_CHECKPOINTS, BOLTS_WORKSHOP_REGION_ID };

export interface Rect {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const GROUND_HALF_EXTENT_X = 12;
export const GROUND_HALF_EXTENT_Z = 9;

/** Where a child arrives, first visit or after a refresh with no saved checkpoint. */
export const WORKSHOP_DOOR = BOLTS_WORKSHOP_CHECKPOINTS[0]!;

/** Walking into this strip on the west wall takes the child back to Welcome Harbor. */
export const HARBOR_EXIT_ZONE: Rect = {
  id: 'bolts-workshop-harbor-exit',
  minX: -GROUND_HALF_EXTENT_X,
  maxX: -10.8,
  minZ: -2,
  maxZ: 2,
};

/** The worn path from the door into the room. */
export const DOOR_PATH: Rect = {
  id: 'bolts-workshop:door-path',
  minX: -GROUND_HALF_EXTENT_X,
  maxX: -2,
  minZ: -1,
  maxZ: 1,
};

/** Bolt: a crate body (the bundled `crate`, 0.8 m a side) with a placeholder head and arms. */
export const BOLT = {
  entityId: 'bolt',
  label: 'Bolt',
  x: 4,
  z: 0,
  /** Facing the door (-X). */
  rotationY: -Math.PI / 2,
  bodyHalf: 0.4,
  bodyHeight: 0.8,
} as const;

/** Bolt's spare parts (the bundled `toolbox`). */
export const SPARE_PARTS = {
  entityId: 'bolts-workshop-toolbox',
  label: "Bolt's spare parts",
  x: 6.5,
  z: 2.5,
} as const;

export interface Furniture extends Rect {
  height: number;
}

/** The workbench, the shelf of parts on the north wall and the parts bins on the south wall. */
export const WORKBENCH: Furniture = {
  id: 'bolts-workshop:workbench',
  minX: 1,
  maxX: 7,
  minZ: -7,
  maxZ: -5,
  height: 0.9,
};

export const PARTS_SHELF: Furniture = {
  id: 'bolts-workshop:shelf',
  minX: -6,
  maxX: 6,
  minZ: -8.6,
  maxZ: -8,
  height: 2.2,
};

export const PARTS_BINS: Furniture = {
  id: 'bolts-workshop:bins',
  minX: -4,
  maxX: 2,
  minZ: 7.6,
  maxZ: 8.6,
  height: 1,
};

export const FURNITURE: readonly Furniture[] = [WORKBENCH, PARTS_SHELF, PARTS_BINS];

/** Bolt's crate body as a solid footprint (the runtime also derives one from the kit piece). */
export const BOLT_FOOTPRINT: Rect = {
  id: 'bolts-workshop:bolt',
  minX: BOLT.x - BOLT.bodyHalf,
  maxX: BOLT.x + BOLT.bodyHalf,
  minZ: BOLT.z - BOLT.bodyHalf,
  maxZ: BOLT.z + BOLT.bodyHalf,
};

/** Every footprint a child cannot walk through. */
export function solidFootprints(): Rect[] {
  return FURNITURE.map(({ height: _height, ...rect }) => ({ ...rect, id: `collider:${rect.id}` }));
}
