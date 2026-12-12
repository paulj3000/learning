/**
 * LAI-14 cross-realm fixtures: every shipped server-authored 3D realm, built the way the client
 * builds it in play (bootstrap JSON -> `parse.regionBootstrap` -> `toRegionSceneModel` ->
 * `buildRegionManifest`). The scenes come from the seed snapshots the Django tests keep equal to
 * the seeds (`lai/apps/regions/*.json`), or from the shared realm fixtures where a realm has one.
 *
 * Read-only and reusable: a cross-realm check (navigation, recovery, server-authoritative
 * completion) iterates {@link SERVER_REALMS} instead of rebuilding one realm by hand. The source
 * manifests (`SOURCE_LOCATION_MANIFESTS`) are not here: they are already in the app bundle.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { read } from '../../api/parse';
import * as parse from '../../api/play/parse';
import type { RegionBootstrap } from '../../api/play/types';
import type { AgeBandValue } from '../../features/child-profile/constants';
import { buildRegionManifest, type BuiltRegion } from '../../features/region-play/regionManifest';
import { toRegionSceneModel } from '../../features/region-play/sceneModel';
import { firepeakBootstrapJson } from '../firepeakFixtures';
import { northPoleBootstrapJson, type NorthPoleBand } from '../northPoleFixtures';
import {
  bootstrapJson,
  coveSceneJson,
  piratesLeapSceneJson,
  pipsBootstrapJson,
} from '../playFixtures';

export interface ServerRealm {
  /** Stable id for reports: the region id, plus `@<band>` for a band variant. */
  id: string;
  regionId: string;
  /** The realm's name in owner QA language. */
  realm: string;
  band?: AgeBandValue;
  /** The region bootstrap the client reads from Django (no progress unless the fixture says). */
  bootstrap: () => Promise<RegionBootstrap>;
  /** The manifest and checkpoints the client builds from that bootstrap. */
  build: () => Promise<BuiltRegion>;
}

function realm(
  fields: Omit<ServerRealm, 'build' | 'bootstrap'>,
  bootstrap: () => Promise<RegionBootstrap>,
): ServerRealm {
  return { ...fields, bootstrap, build: async () => builtFrom(await bootstrap()) };
}

type Bootstrap = RegionBootstrap;

function builtFrom(bootstrap: Bootstrap): BuiltRegion {
  return buildRegionManifest(toRegionSceneModel(bootstrap), {
    worldSlug: 'learning-adventure-island',
  });
}

function readSeedSnapshot<T>(name: string): T {
  // Vitest runs from `react/`; in jsdom `import.meta.url` is not a file URL.
  return JSON.parse(readFileSync(resolve(process.cwd(), '../lai/apps/regions', name), 'utf8')) as T;
}

// ------------------------------------------------- snapshot-shaped realms (Creek, Heart)

interface SeedPlacement {
  entity_id: string;
  kind: string;
  asset: string;
  label: string;
  x: number;
  z: number;
  elevation: number;
  rotation_y: number;
  size: [number, number, number];
  npc?: string;
  pickup_change_key?: string;
  pickup_category?: string;
}

interface SeedSnapshot {
  scene: Record<string, unknown>;
  spawn: { checkpointId: string; label: string; x: number; z: number; yaw: number };
  placements: SeedPlacement[];
  chest?: { entity_id: string; label: string; x: number; z: number; clue: string };
  puzzles: { puzzleId: string; kind: string; title: string; entityIds: string[] }[];
  assets: { assetId: string; kind: string }[];
}

function placed(p: SeedPlacement) {
  const pickup = p.kind === 'COLLECTIBLE' || Boolean(p.pickup_change_key);
  return {
    entityId: p.entity_id,
    label: p.label,
    x: p.x,
    z: p.z,
    elevation: p.elevation,
    rotationY: p.rotation_y,
    scale: 1,
    assetId: p.asset,
    placeholder: { width: p.size[0], height: p.size[1], depth: p.size[2] },
    kind: p.kind,
    interactionId: '',
    ...(pickup
      ? { pickup: true, collected: false, doubloon: p.pickup_category === 'DOUBLOON' }
      : {}),
  };
}

const KNOWN_PUZZLE_KINDS = new Set([
  'OBSERVE_FEATURES',
  'PLACE_PLATFORMS',
  'VALVE_SEQUENCE',
  'COLLECT_OBJECT',
  'RETURN_TO_NPC',
]);

/**
 * Reads the bootstrap; a puzzle kind the client parser does not know yet is read as
 * COLLECT_OBJECT (the manifest builder reads a puzzle's entity ids, never its kind). Same rule
 * as `firepeakHeartRegion.test.ts`.
 */
function readLenient(json: Record<string, unknown> & { puzzles: { kind: string }[] }): Bootstrap {
  try {
    return read(json, parse.regionBootstrap);
  } catch {
    const puzzles = json.puzzles.map((puzzle) =>
      KNOWN_PUZZLE_KINDS.has(puzzle.kind) ? puzzle : { ...puzzle, kind: 'COLLECT_OBJECT' },
    );
    return read({ ...json, puzzles }, parse.regionBootstrap);
  }
}

function snapshotBootstrap(
  regionId: string,
  title: string,
  file: string,
  bundledAssets: readonly { assetId: string; kind: string; clips?: string[] }[],
): Bootstrap {
  const data = readSeedSnapshot<SeedSnapshot>(file);
  const npcs = data.placements
    .filter((p) => p.kind === 'NPC')
    .map((p) => ({
      ...placed(p),
      npcId: p.npc,
      displayName: p.label,
      interactionId: `meet-${p.entity_id}`,
      dialogue: [],
    }));
  const chests = data.chest
    ? [
        {
          entityId: data.chest.entity_id,
          label: data.chest.label,
          x: data.chest.x,
          z: data.chest.z,
          elevation: 0,
          rotationY: 0,
          scale: 1,
          assetId: 'treasure-chest',
          placeholder: { width: 1, height: 0.8, depth: 0.7 },
          openClip: 'Open',
          isOpen: false,
          challengeAvailable: true,
          presentation: 'CHEST',
          sortOrder: 0,
          locked: true,
          lockReason: 'PUZZLE',
          requiredItemId: null,
          answerEntityIds: [],
          clue: data.chest.clue,
        },
      ]
    : [];
  const json = {
    ...firepeakBootstrapJson(),
    region: { regionId, title, locationSlug: regionId, version: 1, scene: data.scene },
    spawn: data.spawn,
    npcs,
    objects: data.placements.filter((p) => p.kind !== 'NPC').map(placed),
    chests,
    quests: [],
    worldChanges: [],
    puzzles: data.puzzles.map((puzzle, index) => ({
      puzzleId: puzzle.puzzleId,
      kind: puzzle.kind,
      title: puzzle.title,
      entityIds: puzzle.entityIds,
      solved: false,
      locked: index > 0,
      failedAttempts: 0,
      parameters: {},
    })),
    catalog: {
      worldSlug: 'learning-adventure-island',
      assets: [
        ...data.assets.map((a) => ({
          assetId: a.assetId,
          kind: a.kind,
          clips: [],
          deliverable: false,
        })),
        ...bundledAssets.map((a) => ({ clips: [], ...a, deliverable: true })),
      ],
    },
  };
  return readLenient(json);
}

// ------------------------------------------------------------------------------ realms

const NORTH_POLE_BANDS: readonly NorthPoleBand[] = ['SPROUT', 'PATHFINDER', 'EXPLORER'];

export const SERVER_REALMS: readonly ServerRealm[] = [
  realm(
    {
      id: 'treasure-rush-cove',
      regionId: 'treasure-rush-cove',
      realm: "Treasure Rush (Treasure Cove, Pip's Missing Treasure)",
    },
    async () => {
      const base = pipsBootstrapJson();
      return read(
        { ...base, region: { ...base.region, scene: await coveSceneJson() } },
        parse.regionBootstrap,
      );
    },
  ),
  realm(
    {
      id: 'treasure-rush-cove+pirates-leap',
      regionId: 'treasure-rush-cove',
      realm: "Pirate's Leap (Treasure Cove course)",
    },
    async () => {
      const region = { ...bootstrapJson().region, scene: await piratesLeapSceneJson() };
      return read(bootstrapJson({ region }), parse.regionBootstrap);
    },
  ),
  realm(
    { id: 'firepeak-volcano', regionId: 'firepeak-volcano', realm: 'Firepeak Volcano' },
    async () => read(firepeakBootstrapJson(), parse.regionBootstrap),
  ),
  realm(
    { id: 'firepeak-heart', regionId: 'firepeak-heart', realm: 'Heart of Firepeak' },
    async () =>
      snapshotBootstrap('firepeak-heart', 'Heart of Firepeak', 'firepeak_heart_scene.json', [
        { assetId: 'ground-tile-stone', kind: 'kit-piece' },
      ]),
  ),
  ...NORTH_POLE_BANDS.map((band) =>
    realm(
      {
        id: `north-pole-village@${band}`,
        regionId: 'north-pole-village',
        realm: 'North Pole Village',
        band,
      },
      async () => read(northPoleBootstrapJson({ band }), parse.regionBootstrap),
    ),
  ),
  realm(
    { id: 'crocodile-creek', regionId: 'crocodile-creek', realm: 'Crocodile Creek' },
    async () =>
      snapshotBootstrap('crocodile-creek', 'Crocodile Creek', 'crocodile_creek_scene.json', [
        ...['foliage-tree', 'reed', 'fern', 'log-fallen', 'ground-tile-moss'].map((assetId) => ({
          assetId,
          kind: 'kit-piece',
        })),
        { assetId: 'treasure-chest', kind: 'prop', clips: ['Open'] },
      ]),
  ),
];
