import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { read } from '../../api/parse';
import * as parse from '../../api/play/parse';
import { firepeakBootstrapJson } from '../../test/firepeakFixtures';
import type { BridgePlayerState, LocationBridgeHost } from '../game-engine/bridge/bridgeHost';
import { mountEngineBridge } from '../game-engine/bridge/engineBridge';
import { publishRegionCheckpoints, unpublishRegionCheckpoints } from '../discovery/checkpoints';
import type { JsonValue } from '../island-map/three/runtime/locationManifest';
import { SOURCE_MANIFEST_REGISTRIES } from '../island-map/three/runtime/sourceManifestRegistries';
import { validateLocationManifest } from '../island-map/three/runtime/validateLocationManifest';
import {
  WorldEngineEventBus,
  type WorldEngineEventMap,
} from '../island-map/three/worldEngineEvents';
import { buildRegionManifest } from './regionManifest';
import { withServerCatalog } from './regionManifestRepository';
import { tryParseRegionPlayConfig } from './regionPlayConfig';
import { toRegionSceneModel } from './sceneModel';

/**
 * The Enchanted Gardens (Storykeeper Castle 2.0 slice, SC-R13-01/-02, increment 1) on the client:
 * the scene the Django seed writes (`lai/apps/regions/castle_gardens_scene.json`, kept equal to the
 * seed by Django tests) through the real region manifest builder, the manifest validator and the
 * engine bridge. No hand-mirrored fixture.
 */

const REGION = 'castle-enchanted-gardens';

interface Placement {
  entity_id: string;
  kind: string;
  asset: string;
  label: string;
  x: number;
  z: number;
  elevation: number;
  rotation_y: number;
  size: [number, number, number];
}

interface Snapshot {
  scene: Record<string, unknown> & {
    engineBridge: { [key: string]: JsonValue };
    effects: { standIns: { entityId: string; shape: string }[] };
  };
  spawn: { checkpointId: string; label: string; x: number; z: number; yaw: number };
  placements: Placement[];
  puzzles: { puzzleId: string; kind: string; title: string; entityIds: string[] }[];
  assets: { assetId: string; kind: string }[];
}

function snapshot(): Snapshot {
  const path = resolve(process.cwd(), '../lai/apps/regions/castle_gardens_scene.json');
  return JSON.parse(readFileSync(path, 'utf8')) as Snapshot;
}

function placed(p: Placement) {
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
  };
}

const BUNDLED = ['foliage-tree', 'fern', 'log-fallen', 'ground-tile-moss'];

function built() {
  const data = snapshot();
  const base = firepeakBootstrapJson();
  const json = {
    ...base,
    region: {
      regionId: REGION,
      title: 'The Enchanted Gardens',
      locationSlug: REGION,
      version: 1,
      scene: data.scene,
    },
    spawn: data.spawn,
    npcs: [],
    objects: data.placements.map(placed),
    chests: [],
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
        ...BUNDLED.map((assetId) => ({
          assetId,
          kind: 'kit-piece',
          clips: [],
          deliverable: true,
        })),
      ],
    },
  };
  const bootstrap = read(json, parse.regionBootstrap);
  return {
    data,
    bootstrap,
    ...buildRegionManifest(toRegionSceneModel(bootstrap), {
      worldSlug: 'learning-adventure-island',
    }),
  };
}

afterEach(() => unpublishRegionCheckpoints(REGION));

describe('the Enchanted Gardens manifest', () => {
  it('validates against the bundled registries plus what Django declares', () => {
    const { bootstrap, manifest, checkpoints } = built();
    publishRegionCheckpoints(REGION, checkpoints);
    expect(
      validateLocationManifest(manifest, withServerCatalog(SOURCE_MANIFEST_REGISTRIES, bootstrap)),
    ).toEqual([]);
  });

  it('runs every platform, checkpoint, target and the pond on the engine bridge', () => {
    const { manifest } = built();
    expect(manifest.bounds).toEqual({ halfExtentX: 18, halfExtentZ: 32, wallThickness: 1 });
    expect(manifest.platforming?.platforms ?? []).toEqual([]);
    const bridge = manifest.extensions.find((e) => e.extensionId === 'engineBridge');
    expect(bridge).toBeDefined();
    const capabilities = (bridge!.config as { capabilities: { id: string }[] }).capabilities;
    expect(capabilities.map((c) => c.id)).toEqual([
      'gameplay.checkpoints',
      'gameplay.hazards',
      'gameplay.jumpChallenges',
      'gameplay.platforms',
      'gameplay.targets',
    ]);
    expect(manifest.zones.filter((z) => z.rect.id.startsWith('gd-zone-'))).toHaveLength(4);
  });

  it('binds every answer post to the puzzle layer and draws it as a stand-in', () => {
    const { manifest, data } = built();
    const config = tryParseRegionPlayConfig(manifest.extensions[0].config)!;
    const targets = data.puzzles.flatMap((p) => p.entityIds);
    expect(targets).toHaveLength(14);
    const puzzleObjects = new Set(
      config.interactions.filter((i) => i.kind === 'puzzle').map((i) => i.entityId),
    );
    for (const target of targets) expect(puzzleObjects.has(target), target).toBe(true);
    const drawn = new Set(config.drawn.map((d) => d.entityId));
    for (const target of targets) expect(drawn.has(target), target).toBe(true);
    expect(config.effects.openings.map((o) => o.colliderId)).toEqual([
      'gd-gate-flower',
      'gd-gate-hedge-arch',
      'gd-gate-bandstand',
    ]);
  });

  it('is literacy throughout and names the castle as the way back', () => {
    const { data } = built();
    expect(data.puzzles.map((p) => p.puzzleId)).toEqual([
      'garden-flower-gate',
      'garden-letter-leap',
      'garden-word-blocks',
      'garden-missing-page',
    ]);
    const copy = data.scene.copy as Record<string, string>;
    expect(copy.altNavRegionId).toBe('storykeeper-castle');
  });
});

function host(config: { [key: string]: JsonValue }) {
  const bus = new WorldEngineEventBus();
  const frames = new Set<(dt: number) => void>();
  const teleports: { x: number; z: number }[] = [];
  const recovered: WorldEngineEventMap['PlayerRecovered'][] = [];
  bus.on('PlayerRecovered', (event) => recovered.push(event));
  const player: BridgePlayerState = {
    position: { x: 0, y: 0, z: 28 },
    yaw: 0,
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    supportId: null,
  };
  const value: LocationBridgeHost = {
    bus,
    config,
    reducedMotion: false,
    addCollider: (_box, options = {}) => options.id ?? 'engine:generated',
    removeCollider: () => true,
    playerPosition: () => ({ x: player.position.x, z: player.position.z }),
    teleportPlayer(x, z) {
      teleports.push({ x, z });
      player.position = { x, y: 0, z };
    },
    onFrame(callback) {
      frames.add(callback);
      return () => frames.delete(callback);
    },
    playerState: () => ({ ...player, position: { ...player.position } }),
    setEnvironment: () => undefined,
    carryPlayer(dx, dy, dz) {
      player.position = {
        x: player.position.x + dx,
        y: player.position.y + dy,
        z: player.position.z + dz,
      };
    },
    launchPlayer: () => undefined,
  };
  const landed: WorldEngineEventMap['PlayerLandedOn'][] = [];
  bus.on('PlayerLandedOn', (event) => landed.push(event));
  const at = (x: number, y: number, z: number) => {
    player.position = { x, y, z };
  };
  /** Walks onto a platform top (own movement): grounded on it, moving a little. */
  const stepOnto = (platformId: string, x: number, y: number, z: number) => {
    player.position = { x, y, z };
    player.velocity = { x: 0.5, y: 0, z: 0 };
    player.supportId = `engine:${platformId}`;
    player.grounded = true;
  };
  /** Leaves the ground (a hop), still moving. */
  const stepOff = () => {
    player.supportId = null;
    player.grounded = false;
  };
  const advance = (seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += 1 / 60) for (const frame of [...frames]) frame(1 / 60);
  };
  return { value, teleports, recovered, landed, at, stepOnto, stepOff, advance };
}

const GATE = 'world:GARDEN_GATE_OPENED';

describe('the Enchanted Gardens on the engine bridge', () => {
  it('mounts with nothing refused, word-block head bumps included', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    mount.dispose();
  });

  it('a splash in the pond puts the child back on the bank, nothing else', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    mount.api.setSignals([GATE]);
    fake.at(0, 0, 15.5); // the pond bank checkpoint
    fake.advance(0.5);
    fake.at(-10, -0.2, 8); // in the pond, away from every stone
    fake.advance(0.5);
    expect(fake.teleports.at(-1)).toEqual({ x: 0, z: 15.5 });
    expect(fake.recovered.length).toBeGreaterThan(0);
    expect(fake.landed).toEqual([]);
    mount.dispose();
  });

  it('standing on a flower plate chooses its post, once per arrival (L1)', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.at(-3, 0, 22.4);
    fake.advance(0.2);
    fake.stepOnto('gd-flower-plate-a', -3, 0.15, 21);
    fake.advance(0.3);
    expect(fake.landed).toEqual([]); // the Standard commit time is 0.5 s
    fake.advance(0.5);
    expect(fake.landed).toEqual([
      { entityId: 'gd-flower-post-a', platformId: 'gd-flower-plate-a', commitMethod: 'LAND' },
    ]);
    fake.advance(1);
    expect(fake.landed).toHaveLength(1);
    mount.dispose();
  });

  it('walking across a plate without stopping chooses nothing', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.at(0, 0, 22.4);
    fake.advance(0.2);
    fake.stepOnto('gd-flower-plate-b', 0, 0.15, 21);
    fake.advance(0.3);
    fake.stepOff();
    fake.at(0, 0, 19.8);
    fake.advance(1);
    expect(fake.landed).toEqual([]);
    mount.dispose();
  });

  it('landing on the lily stones in order spells with the walkway posts (L2)', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    mount.api.setSignals([GATE]);
    fake.at(-1.2, 0, 14.2); // the bank, a step from stone a
    fake.advance(0.2);
    fake.stepOnto('gd-stone-a', -1.2, 0.3, 12.4);
    fake.advance(0.6);
    fake.stepOff(); // a hop toward stone b
    fake.at(-0.3, 0.8, 11.3);
    fake.advance(0.1);
    fake.stepOnto('gd-stone-b', 0.6, 0.3, 10.2);
    fake.advance(0.6);
    expect(fake.landed.map((e) => e.entityId)).toEqual(['gd-letter-post-a', 'gd-letter-post-b']);
    expect(fake.recovered).toEqual([]);
    mount.dispose();
  });

  it('practice and decoy stones are only movement: landing on one chooses nothing', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    mount.api.setSignals([GATE]);
    fake.at(-8, 0, 14.2);
    fake.advance(0.2);
    fake.stepOnto('gd-stone-hop-1', -8, 0.3, 12.4);
    fake.advance(1);
    fake.stepOff();
    fake.at(-3.2, 0.8, 11.8);
    fake.advance(0.1);
    fake.stepOnto('gd-stone-decoy-1', -3.2, 0.3, 11.3);
    fake.advance(1.5);
    expect(fake.landed).toEqual([]);
    expect(fake.recovered).toEqual([]);
    mount.dispose();
  });

  it('standing on a word block is never an answer: blocks answer by a head bump only (L3)', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.at(-3, 2.25, -14.6);
    fake.advance(0.2);
    fake.stepOnto('gd-word-block-a', -3, 4.75, -15.3);
    fake.advance(1.5);
    expect(fake.landed).toEqual([]);
    mount.dispose();
  });

  it('standing on the page plates in turn builds the story order (L4)', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.at(-4.5, 0, -26.2);
    fake.advance(0.2);
    fake.stepOnto('gd-page-plate-a', -4.5, 0.15, -27.6);
    fake.advance(0.6);
    fake.stepOff(); // a few small steps east to the next plate (never one big jump: a teleport)
    for (const x of [-3.7, -3.1, -2.5]) {
      fake.at(x, 0, -27.6);
      fake.advance(1 / 60);
    }
    fake.stepOnto('gd-page-plate-b', -1.9, 0.15, -27.6);
    fake.advance(0.6);
    expect(fake.landed.map((e) => e.entityId)).toEqual(['gd-page-post-a', 'gd-page-post-b']);
    mount.dispose();
  });
});
