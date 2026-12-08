import { BOLTS_WORKSHOP_INTERACTIONS } from '../../../worldObjects';
import { HOME_WORLD_SLUG } from '../../../../worlds/slugs';
import {
  BOLT,
  BOLTS_WORKSHOP_CHECKPOINTS,
  BOLTS_WORKSHOP_REGION_ID,
  DOOR_PATH,
  FURNITURE,
  GROUND_HALF_EXTENT_X,
  GROUND_HALF_EXTENT_Z,
  HARBOR_EXIT_ZONE,
  SPARE_PARTS,
  solidFootprints,
  type Rect,
} from '../../boltsWorkshopRegion';
import {
  LOCATION_MANIFEST_SCHEMA_VERSION,
  type ColliderSpec,
  type ScenerySpec,
  type ThreeLocationManifest,
} from '../locationManifest';

/**
 * The 3D Bolt's Workshop (LAI-NAV-04B, owner decision D1 option B, 2026-12-08), built from
 * `boltsWorkshopRegion.ts`. The interactions are the Phaser workshop's own
 * `BOLTS_WORKSHOP_INTERACTIONS`, by identity, so the two routes cannot drift (ADR-020: the
 * Phaser workshop gains nothing).
 *
 * Django decides who may enter (`serverArea`): the layout is bundled, but the view renders it only
 * after the play API's `GET regions/bolts-workshop/` answers 200 for this child. A locked child,
 * a Sprout (the Area is for Pathfinders and Explorers; Sprouts keep today's route, ADR-008), a
 * build without the Django API, or any failed read never sees it. The client holds no unlock or
 * age band rule of its own and caches no answer.
 *
 * Not built yet, on purpose:
 * - Bolt is the bundled crate with placeholder boxes for a head and arms until LAI 07 supplies
 *   his model; the crate is the entity a child talks to.
 * - The exit navigates to `world`, as the Phaser exit does; inside a 3D world that lands on the
 *   3D Welcome Harbor (`navigationTarget.ts`).
 */

const FLOOR = 0xb58a5c;
const PATH = 0x9a734a;
const BENCH = 0x7a5534;
const SHELF = 0x6b4a2e;
const BIN = 0x5e7c8c;
const METAL = 0x9aa4ad;
const EYE = 0x6fd3ff;

const area = (rect: Rect, suffix: string) => ({ ...rect, id: `${rect.id}:${suffix}` });

function box(
  id: string,
  color: number,
  x: number,
  z: number,
  halfX: number,
  halfZ: number,
  minY: number,
  maxY: number,
): ScenerySpec {
  return {
    kind: 'BOX',
    id,
    color,
    area: { id: `${id}:area`, minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ },
    minY,
    maxY,
    static: true,
  };
}

/** Colliders: every footprint solid at every height. None is jumpable. */
const COLLIDERS: readonly ColliderSpec[] = solidFootprints().map((rect) => {
  const piece = FURNITURE.find((candidate) => `collider:${candidate.id}` === rect.id);
  return { rect, minY: 0, maxY: Math.max(piece?.height ?? 2, 2) };
});

const FURNITURE_COLOR: Record<string, number> = {
  'bolts-workshop:workbench': BENCH,
  'bolts-workshop:shelf': SHELF,
  'bolts-workshop:bins': BIN,
};

/** Bolt's placeholder head, eyes, antenna and arms, on top of and beside his crate body. */
function boltScenery(): ScenerySpec[] {
  const { x, z, bodyHalf, bodyHeight } = BOLT;
  const top = bodyHeight;
  return [
    box('bolt:head', METAL, x, z, 0.3, 0.3, top + 0.02, top + 0.5),
    // Eyes on the face toward the door (-X).
    box('bolt:eye-left', EYE, x - 0.31, z - 0.12, 0.02, 0.06, top + 0.25, top + 0.37),
    box('bolt:eye-right', EYE, x - 0.31, z + 0.12, 0.02, 0.06, top + 0.25, top + 0.37),
    box('bolt:antenna', METAL, x, z, 0.03, 0.03, top + 0.5, top + 0.75),
    box('bolt:arm-left', METAL, x, z - bodyHalf - 0.08, 0.08, 0.08, 0.25, 0.7),
    box('bolt:arm-right', METAL, x, z + bodyHalf + 0.08, 0.08, 0.08, 0.25, 0.7),
  ];
}

const SCENERY: readonly ScenerySpec[] = [
  {
    kind: 'FLAT_PLANE',
    id: 'workshop-floor',
    color: FLOOR,
    area: {
      id: 'workshop-floor:area',
      minX: -GROUND_HALF_EXTENT_X,
      maxX: GROUND_HALF_EXTENT_X,
      minZ: -GROUND_HALF_EXTENT_Z,
      maxZ: GROUND_HALF_EXTENT_Z,
    },
    y: 0,
  },
  { kind: 'FLAT_PLANE', id: 'door-path', color: PATH, area: area(DOOR_PATH, 'area'), y: 0.01 },
  ...FURNITURE.map((piece): ScenerySpec => ({
    kind: 'BOX',
    id: `${piece.id}:box`,
    color: FURNITURE_COLOR[piece.id] ?? BENCH,
    area: area(piece, 'box:area'),
    minY: 0,
    maxY: piece.height,
    static: true,
  })),
  ...boltScenery(),
  // The way back to Welcome Harbor, visible from inside.
  {
    kind: 'MODEL',
    id: 'harbor-signpost',
    assetId: 'signpost',
    position: { x: -11, y: 0, z: 2.6 },
    rotation: { x: 0, y: Math.PI / 2, z: 0 },
  },
];

export const BOLTS_WORKSHOP_MANIFEST: ThreeLocationManifest = {
  schemaVersion: LOCATION_MANIFEST_SCHEMA_VERSION,
  regionId: BOLTS_WORKSHOP_REGION_ID,
  locationSlug: 'bolts-workshop',
  worldSlug: HOME_WORLD_SLUG,
  title: "Bolt's Workshop",
  version: 1,

  // Owner decision D1 option B: Django is authoritative for entry.
  serverArea: true,

  bounds: {
    halfExtentX: GROUND_HALF_EXTENT_X,
    halfExtentZ: GROUND_HALF_EXTENT_Z,
    wallThickness: 1,
  },

  // A bright, tidy workshop.
  environment: {
    backgroundColor: 0xe8dcc4,
    lighting: { ambientIntensity: 0.75, sunIntensity: 0.8 },
  },

  checkpoints: {
    ids: BOLTS_WORKSHOP_CHECKPOINTS.map((checkpoint) => checkpoint.id),
    triggerHalfSize: 1.5,
  },

  colliders: COLLIDERS,
  buildings: [],
  scenery: SCENERY,
  npcs: [],

  props: [
    {
      entityId: BOLT.entityId,
      assetId: 'crate',
      position: { x: BOLT.x, z: BOLT.z },
      rotationY: BOLT.rotationY,
      label: BOLT.label,
      action: 'Talk',
      interactionId: 'meet-bolt',
    },
    {
      entityId: SPARE_PARTS.entityId,
      assetId: 'toolbox',
      position: { x: SPARE_PARTS.x, z: SPARE_PARTS.z },
      rotationY: -Math.PI / 4,
      label: SPARE_PARTS.label,
      action: 'Look',
      interactionId: 'bolts-workshop-toolbox',
    },
  ],

  collectibles: [],
  zones: [{ rect: { ...HARBOR_EXIT_ZONE } }],
  ambient: [],

  // Young visitors need not aim: the nearest thing ahead takes focus.
  interactionAssist: true,

  interactions: BOLTS_WORKSHOP_INTERACTIONS,
  adventureBindings: [],
  extensions: [],

  copy: {
    loading: "Loading Bolt's Workshop...",
    instructions:
      'Move: WASD or the arrow keys. Look: click the screen, then move your mouse (or drag with two fingers on a touch screen: left side to move, right side to look). Walk up to something and press E, or tap the button that appears, to look closer.',
    statusLines: [{ text: 'Bolt is repaired and busy at work again.' }],
    altNav: {
      label: 'Prefer not to walk? Use the location page instead',
      to: 'locations/bolts-workshop',
    },
    locked: "This part of the island isn't open yet.",
  },
};
