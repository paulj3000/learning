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
 * Lava River Crossing (Firepeak 2.0 slice FP2-02, #180) on the client: the scene the Django seed
 * writes (`lai/apps/regions/fp2_lava_river_scene.json`, kept equal to the seed by Django tests)
 * through the real region manifest builder, the manifest validator and the engine bridge. No
 * hand-mirrored fixture. NPC and pickup placements are left out of the bootstrap here: they draw
 * themselves and are covered by the Django tests.
 */

const REGION = 'fp2-lava-river';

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
  chest: { entity_id: string; label: string; x: number; z: number; clue: string };
  puzzles: { puzzleId: string; kind: string; title: string; entityIds: string[] }[];
  assets: { assetId: string; kind: string }[];
}

function snapshot(): Snapshot {
  const path = resolve(process.cwd(), '../lai/apps/regions/fp2_lava_river_scene.json');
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

const BUNDLED = ['treasure-chest', 'ground-tile-stone'];

function built() {
  const data = snapshot();
  const base = firepeakBootstrapJson();
  const json = {
    ...base,
    region: {
      regionId: REGION,
      title: 'Lava River Crossing',
      locationSlug: REGION,
      version: 1,
      scene: data.scene,
    },
    spawn: data.spawn,
    npcs: [],
    objects: data.placements
      .filter((p) => p.kind !== 'NPC' && p.kind !== 'COLLECTIBLE')
      .map(placed),
    chests: [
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
    ],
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
          kind: assetId === 'treasure-chest' ? 'prop' : 'kit-piece',
          clips: assetId === 'treasure-chest' ? ['Open'] : [],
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

describe('the Lava River Crossing manifest', () => {
  it('validates against the bundled registries plus what Django declares', () => {
    const { bootstrap, manifest, checkpoints } = built();
    publishRegionCheckpoints(REGION, checkpoints);
    expect(
      validateLocationManifest(manifest, withServerCatalog(SOURCE_MANIFEST_REGISTRIES, bootstrap)),
    ).toEqual([]);
  });

  it('runs every platform, checkpoint, glow-flow hazard and steam lift on the engine bridge', () => {
    const { manifest } = built();
    expect(manifest.bounds).toEqual({ halfExtentX: 24, halfExtentZ: 32, wallThickness: 1 });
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
      'environment.volumes',
    ]);
    expect(manifest.zones.filter((z) => z.rect.id.startsWith('fp2-zone-'))).toHaveLength(4);
  });

  it('binds every learning target to the puzzle layer and draws it as a stand-in', () => {
    const { manifest, data } = built();
    const config = tryParseRegionPlayConfig(manifest.extensions[0].config)!;
    const targets = data.puzzles.flatMap((p) => p.entityIds);
    expect(targets).toHaveLength(15); // 3 slabs, 3 wheels and the lever, 3 samples, 5 posts
    const puzzleObjects = new Set(
      config.interactions.filter((i) => i.kind === 'puzzle').map((i) => i.entityId),
    );
    for (const target of targets) expect(puzzleObjects.has(target), target).toBe(true);
    const drawn = new Set(config.drawn.map((d) => d.entityId));
    for (const target of targets) expect(drawn.has(target), target).toBe(true);
  });

  it('opens each gate on its learning key and draws every wall as a box that goes with it', () => {
    const { manifest, data } = built();
    const config = tryParseRegionPlayConfig(manifest.extensions[0].config)!;
    expect(config.effects.openings.map((o) => o.colliderId)).toEqual([
      'fp2-gate-1',
      'fp2-gate-2',
      'fp2-gate-3',
    ]);
    const drawn = new Map(config.drawn.map((d) => [d.entityId, d]));
    const colliders = (data.scene as { colliders: { id: string }[] }).colliders;
    for (const collider of colliders) {
      const wall = drawn.get(`${collider.id}-model`);
      expect(wall, collider.id).toBeDefined();
      expect(wall!.shape).toBe('BOX');
    }
    expect(drawn.get('fp2-gate-1-model')!.hiddenWhenChangeKey).toBe('FP2_RIVER_SLAB_PLACED');
  });

  it('carries the Relaxed, Standard and Challenge data as authored', () => {
    const { data } = built();
    const settings = (data.scene as { platformingBySetting: Record<string, object> })
      .platformingBySetting;
    expect(Object.keys(settings).sort()).toEqual(['CHALLENGE', 'RELAXED', 'STANDARD']);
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

describe('Lava River Crossing on the engine bridge', () => {
  it('mounts with nothing refused', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    mount.dispose();
  });

  it('a fall into the first channel puts the child on a bank post, never before the course', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.at(0, 0, 28); // the start checkpoint
    fake.advance(0.5);
    fake.at(-20, -0.2, 13); // in the glow-flow, away from every stone
    fake.advance(0.5);
    expect(fake.recovered.length).toBeGreaterThan(0);
    expect([
      { x: -10, z: 17 }, // the south bank post
      { x: -10, z: 9.2 }, // the north bank post
      { x: 0, z: 28 }, // the checkpoint itself
    ]).toContainEqual(fake.teleports.at(-1));
    mount.dispose();
  });

  it('standing on a cooling stone over the glow-flow is safe', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.at(0, 0, -21.2);
    fake.advance(0.5);
    const before = fake.teleports.length;
    fake.at(12, 0.3, -27.75); // on top of stone a
    fake.advance(1);
    expect(fake.teleports.length).toBe(before);
    mount.dispose();
  });

  it('landing on a cooling stone chooses its post, once per arrival', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.at(14, 0, -25);
    fake.advance(0.2);
    fake.stepOnto('fp2-cool-stone-a', 12, 0.3, -27.75);
    fake.advance(0.3);
    expect(fake.landed).toEqual([]); // the Standard commit time is 0.5 s
    fake.advance(0.5);
    expect(fake.landed).toEqual([
      { entityId: 'fp2-post-a', platformId: 'fp2-cool-stone-a', commitMethod: 'LAND' },
    ]);
    fake.advance(1);
    expect(fake.landed).toHaveLength(1);
    fake.stepOff();
    fake.at(10.7, 0.8, -27.75);
    fake.advance(0.1);
    fake.stepOnto('fp2-cool-stone-b', 9.4, 0.3, -27.75);
    fake.advance(0.6);
    expect(fake.landed.map((e) => e.entityId)).toEqual(['fp2-post-a', 'fp2-post-b']);
    mount.dispose();
  });

  it('stepping onto a slab plate or a sample pad is a LAND on its own alias', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.at(0, 0, 25);
    fake.advance(0.2);
    fake.stepOnto('fp2-slab-pad-b', 0, 0.15, 22);
    fake.advance(0.7);
    expect(fake.landed.at(-1)).toEqual({
      entityId: 'fp2-slab-b',
      platformId: 'fp2-slab-pad-b',
      commitMethod: 'LAND',
    });
    mount.dispose();
  });

  it('a recovery never sends the child back before the channel they have crossed', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.at(0, 0, 9.2); // past the first channel
    fake.advance(0.5);
    fake.at(-20, -0.2, 13); // the child steps back into the channel
    fake.advance(0.5);
    expect(fake.teleports.at(-1)!.z).toBeLessThan(28); // never to the start checkpoint
    mount.dispose();
  });
});

describe('Lava River Crossing puzzle panels (Crocodile Creek lessons, #196 and #203)', () => {
  // These need the panel fixes in #196 (wrong-answer feedback survives closing and reopening the
  // panel from the same pad) and #203 (a refresh after a solve does not reopen Practice), neither
  // on `main`. Marked todo, never skipped silently: the shared component is not changed here.
  it.todo('answers a puzzle, lets getRegion refresh, and shows one solve and no Practice panel');
  it.todo('keeps wrong-answer feedback when the panel closes and reopens from the same pad');
});
