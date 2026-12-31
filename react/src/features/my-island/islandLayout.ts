import type { IslandSlotId } from './snapshotTypes';

/**
 * MLI-02 / MLI-06: pure geometry for the one shared "My Island" template (plain numbers, no
 * rendering types, the same split as `fossilRidgeCampRegion.ts`). The manifest in
 * `islandManifest.ts` is built from it. One template for every child: nothing here is
 * child-specific, and nothing here is a model. A landmark site is a flat plate and an attachment
 * point; a landmark's look arrives later from the snapshot (`islandSlotView.ts`).
 *
 * Every route is open ground. Nothing needs a jump, and no site is a collider, so an
 * undeveloped site never blocks or traps the child (spec QA04).
 */

export interface IslandRect {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const MY_ISLAND_HALF_EXTENT_X = 20;
export const MY_ISLAND_HALF_EXTENT_Z = 16;

/** The contract's stable ids (docs/design/my-living-island/CONTRACTS.md, section 2). */
export const MY_ISLAND_SPAWN_ID = 'spawn-dock';
export const MY_ISLAND_EXIT_ID = 'exit-home';

const rect = (
  id: string,
  centreX: number,
  centreZ: number,
  halfX: number,
  halfZ: number,
): IslandRect => ({
  id,
  minX: centreX - halfX,
  maxX: centreX + halfX,
  minZ: centreZ - halfZ,
  maxZ: centreZ + halfZ,
});

export const ISLAND_PLAZA: IslandRect = rect('island-plaza', 0, 0, 4, 4);
export const ISLAND_COTTAGE: IslandRect = rect('island-cottage', -13, -8.5, 3, 2.5);
/** The cottage door: the open ground in front of it, on its south face. */
export const ISLAND_COTTAGE_DOOR: IslandRect = rect('island-cottage-door', -13, -5.2, 1.2, 0.8);
export const ISLAND_COTTAGE_HEIGHT = 3;
export const ISLAND_GARDEN: IslandRect = rect('island-garden', -12.5, 8, 3.5, 3);
export const ISLAND_DOCK: IslandRect = rect('island-dock', 13, 0, 5, 1.5);

/** Where the child arrives: the landward end of the dock, facing the plaza (west). */
export const ISLAND_SPAWN = {
  id: `my-island:${MY_ISLAND_SPAWN_ID}`,
  regionId: 'my-island',
  label: 'the dock',
  x: 9,
  z: 0,
  /** Facing west, into the island (the camp spawns at yaw PI / 2 facing east). */
  yaw: -Math.PI / 2,
} as const;

/** The seaward end of the dock: walking in is the standard exit. */
export const ISLAND_EXIT_ZONE: IslandRect = rect(MY_ISLAND_EXIT_ID, 17, 0, 1, 1.5);

export const ISLAND_SLOT_HALF_SIZE = 2;

/** The five fixed landmark sites. One occupant per slot; ids are the contract's. */
export const ISLAND_SLOT_SITES: ReadonlyArray<{
  slotId: IslandSlotId;
  label: string;
  x: number;
  z: number;
}> = [
  { slotId: 'lighthouse', label: 'the lighthouse site', x: 14, z: -9 },
  { slotId: 'library', label: 'the library site', x: 2, z: -11 },
  { slotId: 'botanical-garden', label: 'the botanical garden site', x: -4, z: 10 },
  { slotId: 'invention-workshop', label: 'the workshop site', x: 4, z: 10 },
  { slotId: 'museum', label: 'the museum site', x: 12, z: 9 },
];

export function islandSlotRect(slotId: IslandSlotId): IslandRect {
  const site = ISLAND_SLOT_SITES.find((candidate) => candidate.slotId === slotId);
  if (!site) throw new Error(`no island site for slot ${slotId}`);
  return rect(
    `island-site:${slotId}`,
    site.x,
    site.z,
    ISLAND_SLOT_HALF_SIZE,
    ISLAND_SLOT_HALF_SIZE,
  );
}

/** Paths: open ground that links the plaza to every site, the garden, the door and the dock. */
export const ISLAND_PATHS: readonly IslandRect[] = [
  rect('island-path-dock', 6.5, 0, 2.5, 1),
  rect('island-path-library', 1, -7.5, 1, 3.5),
  rect('island-path-lighthouse', 8.5, -9, 5.5, 1),
  rect('island-path-cottage', -9, -4.5, 5, 1),
  rect('island-path-garden', -8, 6, 4, 1),
  rect('island-path-botanical', -3, 7, 1, 3),
  rect('island-path-workshop', 4, 7, 1, 3),
  rect('island-path-museum', 8, 6.5, 4, 1),
];
