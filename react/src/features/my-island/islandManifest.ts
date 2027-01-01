import { HOME_WORLD_SLUG } from '../worlds/slugs';
import type { WorldInteraction } from '../island-map/worldObjects';
import {
  LOCATION_MANIFEST_SCHEMA_VERSION,
  type ColliderSpec,
  type ScenerySpec,
  type ThreeLocationManifest,
} from '../island-map/three/runtime/locationManifest';
import { MY_ISLAND_REGION_ID } from './config';
import { MY_ISLAND_SLOTS_EXTENSION_ID } from './islandSlotsExtensionId';
import { MY_ISLAND_CHECKPOINTS } from './islandCheckpoints';
import {
  ISLAND_COTTAGE,
  ISLAND_COTTAGE_DOOR,
  ISLAND_COTTAGE_HEIGHT,
  ISLAND_DOCK,
  ISLAND_EXIT_ZONE,
  ISLAND_GARDEN,
  ISLAND_PATHS,
  ISLAND_PLAZA,
  ISLAND_SLOT_SITES,
  MY_ISLAND_EXIT_ID,
  MY_ISLAND_HALF_EXTENT_X,
  MY_ISLAND_HALF_EXTENT_Z,
  islandSlotRect,
  type IslandRect,
} from './islandLayout';

/**
 * MLI-02 / MLI-06: the one shared "My Island" manifest, through the existing scene host. It is the
 * same for every child. What differs per child (which landmarks are built, and how they look)
 * arrives from the snapshot at run time and is drawn by `islandSlotView.ts`; the manifest holds the
 * ground, the routes, the five fixed sites, the spawn and the exit only.
 *
 * It is registered only when `VITE_LAI_MY_ISLAND_ENABLED` is on (not `false`; see config.ts)
 * (`manifests/index.ts`). With the flag off this module is never read into the scene list.
 *
 * Fixed daytime lighting (D11). No Living World, no weather, no timer. No model is drawn for any
 * site: a site is a flat plate (the pending lighthouse asset, D5, has no stand-in either).
 */

const GRASS = 0x9bc46b;
const PATH = 0xd9c9a0;
const PLAZA = 0xe6dcc0;
const SITE = 0xb7d08f;
const GARDEN = 0x7fb069;
const DOCK = 0xa9825a;
const COTTAGE = 0xe8c9a0;
const DOOR = 0x8b5e3c;

const plane = (r: IslandRect, color: number, y: number): ScenerySpec => ({
  kind: 'FLAT_PLANE',
  id: `${r.id}:plane`,
  color,
  area: { ...r, id: `${r.id}:plane:area` },
  y,
});

const SCENERY: readonly ScenerySpec[] = [
  {
    kind: 'FLAT_PLANE',
    id: 'island-ground',
    color: GRASS,
    area: {
      id: 'island-ground:area',
      minX: -MY_ISLAND_HALF_EXTENT_X,
      maxX: MY_ISLAND_HALF_EXTENT_X,
      minZ: -MY_ISLAND_HALF_EXTENT_Z,
      maxZ: MY_ISLAND_HALF_EXTENT_Z,
    },
    y: 0,
  },
  ...ISLAND_PATHS.map((path) => plane(path, PATH, 0.01)),
  plane(ISLAND_PLAZA, PLAZA, 0.02),
  plane(ISLAND_GARDEN, GARDEN, 0.02),
  plane(ISLAND_DOCK, DOCK, 0.03),
  // Each landmark site: a low flat plate. No collider, no model, always walkable.
  ...ISLAND_SLOT_SITES.map((site) => plane(islandSlotRect(site.slotId), SITE, 0.02)),
  {
    kind: 'BOX',
    id: 'island-cottage:body',
    color: COTTAGE,
    area: { ...ISLAND_COTTAGE, id: 'island-cottage:body:area' },
    minY: 0,
    maxY: ISLAND_COTTAGE_HEIGHT,
    static: true,
  },
  plane(ISLAND_COTTAGE_DOOR, DOOR, 0.02),
];

/** The cottage is the one solid thing. Every route and site is open ground. */
const COLLIDERS: readonly ColliderSpec[] = [
  {
    rect: { ...ISLAND_COTTAGE, id: 'collider:island-cottage' },
    minY: 0,
    maxY: ISLAND_COTTAGE_HEIGHT,
  },
];

/**
 * The standard exit: walking into the seaward end of the dock goes back to Welcome Harbor through
 * the shared portal resolver (D-NAV-16b), with no new navigation of its own.
 */
export const MY_ISLAND_INTERACTIONS: WorldInteraction[] = [
  {
    id: MY_ISLAND_EXIT_ID,
    type: 'LOCATION',
    trigger: 'ENTER',
    title: 'Back to Welcome Harbor',
    targetId: 'welcome-harbor',
    action: { kind: 'NAVIGATE', to: 'world' },
  },
];

export const MY_ISLAND_MANIFEST: ThreeLocationManifest = {
  schemaVersion: LOCATION_MANIFEST_SCHEMA_VERSION,
  regionId: MY_ISLAND_REGION_ID,
  worldSlug: HOME_WORLD_SLUG,
  title: 'My Island',
  version: 1,

  bounds: {
    halfExtentX: MY_ISLAND_HALF_EXTENT_X,
    halfExtentZ: MY_ISLAND_HALF_EXTENT_Z,
    wallThickness: 1,
  },

  // A calm, bright day. Fixed: no day cycle, no weather (D11).
  environment: {
    backgroundColor: 0xbfe3f5,
    lighting: { ambientIntensity: 0.75, sunIntensity: 0.95 },
  },

  checkpoints: {
    ids: MY_ISLAND_CHECKPOINTS.map((checkpoint) => checkpoint.id),
    triggerHalfSize: 1.5,
  },

  colliders: COLLIDERS,
  buildings: [],
  scenery: SCENERY,
  npcs: [],
  props: [],
  collectibles: [],
  zones: [{ rect: { ...ISLAND_EXIT_ZONE } }],
  ambient: [],

  interactionAssist: true,

  interactions: MY_ISLAND_INTERACTIONS,
  adventureBindings: [],
  extensions: [{ extensionId: MY_ISLAND_SLOTS_EXTENSION_ID, config: {} }],

  copy: {
    loading: 'Getting your island ready...',
    instructions:
      'Move: WASD or the arrow keys. Look: click the screen, then move your mouse (or drag with two fingers on a touch screen: left side to move, right side to look). Walk to the end of the dock to go back to Welcome Harbor.',
    statusLines: [{ text: 'Your island is calm and quiet. Take a walk.' }],
    altNav: { label: 'Back to Welcome Harbor', to: 'world' },
    locked: 'This island is not ready yet.',
  },
};
