import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { unreachableTargets, type WalkabilityInput } from '@lai/game-engine/navigation';
import { read } from '../../api/parse';
import * as parse from '../../api/play/parse';
import { firepeakBootstrapJson } from '../../test/firepeakFixtures';
import type { BridgePlayerState, LocationBridgeHost } from '../game-engine/bridge/bridgeHost';
import { mountEngineBridge } from '../game-engine/bridge/engineBridge';
import { publishRegionCheckpoints, unpublishRegionCheckpoints } from '../discovery/checkpoints';
import type { JsonValue } from '../island-map/three/runtime/locationManifest';
import {
  manifestSpawnPoint,
  manifestWalkability,
} from '../island-map/three/runtime/manifestWalkability';
import { manifestForSetting } from '../island-map/three/runtime/manifestForSetting';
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
 * The Great Toy Workshop (North Pole 2.0 slice, NP2-02) on the client: the scene the Django seed
 * writes (`lai/apps/regions/np2_toy_workshop_scene.json`, kept equal to the seed by Django tests)
 * through the real region manifest builder, the manifest validator and the engine bridge. No
 * hand-mirrored fixture.
 */

const REGION = 'np2-toy-workshop';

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
  npc_id?: string;
  pickup_change_key?: string;
  pickup_category?: string;
}

interface Snapshot {
  scene: Record<string, unknown> & {
    engineBridge: { [key: string]: JsonValue };
    effects: { standIns: { entityId: string; shape: string; hiddenWhenChangeKey?: string }[] };
    platformingBySetting: Record<string, Record<string, JsonValue>>;
    colliders: { id: string; minX: number; maxX: number; minZ: number; maxZ: number }[];
  };
  spawn: { checkpointId: string; label: string; x: number; z: number; yaw: number };
  placements: Placement[];
  chest: { entity_id: string; label: string; x: number; z: number; clue: string };
  puzzles: { puzzleId: string; kind: string; title: string; entityIds: string[] }[];
  assets: { assetId: string; kind: string }[];
}

function snapshot(): Snapshot {
  const path = resolve(process.cwd(), '../lai/apps/regions/np2_toy_workshop_scene.json');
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
      title: 'The Great Toy Workshop',
      locationSlug: REGION,
      version: 1,
      scene: data.scene,
    },
    spawn: data.spawn,
    npcs: data.placements
      .filter((p) => p.kind === 'NPC')
      .map((p) => ({
        ...placed(p),
        npcId: p.npc_id,
        displayName: p.label,
        interactionId: `meet-${p.npc_id}`,
        dialogue: [],
      })),
    objects: data.placements
      .filter((p) => p.kind !== 'NPC')
      .map((p) => ({
        ...placed(p),
        pickup: Boolean(p.pickup_change_key),
        collected: false,
        doubloon: p.pickup_category === 'DOUBLOON',
      })),
    chests: [
      {
        entityId: data.chest.entity_id,
        label: data.chest.label,
        x: data.chest.x,
        z: data.chest.z,
        elevation: 6,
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
      worldSlug: 'north-pole',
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
    ...buildRegionManifest(toRegionSceneModel(bootstrap), { worldSlug: 'north-pole' }),
  };
}

afterEach(() => unpublishRegionCheckpoints(REGION));

/**
 * The manifest with the scene's `platformingBySetting` attached. The region manifest builder does not
 * copy that key into the manifest yet (the host wiring is #183, unmerged), so every child plays
 * Standard today; this is what the resolver does once it is wired.
 */
function withSettings() {
  const result = built();
  return {
    ...result,
    manifest: {
      ...result.manifest,
      platformingBySetting: result.data.scene.platformingBySetting,
    } as typeof result.manifest,
  };
}

function bridgeOf(manifest: { extensions: readonly { extensionId: string; config: unknown }[] }) {
  return manifest.extensions.find((e) => e.extensionId === 'engineBridge')!.config as {
    [key: string]: JsonValue;
  };
}

type Capability = { id: string; config: Record<string, JsonValue> };
function capabilities(bridge: { [key: string]: JsonValue }): Capability[] {
  return (bridge as { capabilities: Capability[] }).capabilities;
}

describe('the Great Toy Workshop manifest', () => {
  it('validates against the bundled registries plus what Django declares', () => {
    const { bootstrap, manifest, checkpoints } = built();
    publishRegionCheckpoints(REGION, checkpoints);
    expect(
      validateLocationManifest(manifest, withServerCatalog(SOURCE_MANIFEST_REGISTRIES, bootstrap)),
    ).toEqual([]);
  });

  it('runs every platform, belt, checkpoint and the toy pit on the engine bridge', () => {
    const { manifest } = built();
    expect(manifest.bounds).toEqual({ halfExtentX: 22, halfExtentZ: 18, wallThickness: 1 });
    expect(manifest.platforming?.platforms ?? []).toEqual([]);
    const bridge = manifest.extensions.find((e) => e.extensionId === 'engineBridge');
    expect(bridge).toBeDefined();
    expect(capabilities(bridge!.config).map((c) => c.id)).toEqual([
      'environment.volumes',
      'gameplay.checkpoints',
      'gameplay.hazards',
      'gameplay.jumpChallenges',
      'gameplay.platforms',
      'gameplay.targets',
    ]);
    expect(manifest.zones.filter((z) => z.rect.id.startsWith('np2-zone-'))).toHaveLength(4);
  });

  it('binds every learning target to the puzzle layer and draws it as a stand-in', () => {
    const { manifest, data } = built();
    const config = tryParseRegionPlayConfig(manifest.extensions[0].config)!;
    const targets = data.puzzles.flatMap((p) => p.entityIds);
    expect(targets).toHaveLength(14);
    expect(new Set(targets).size).toBe(14); // no alias is reused across stages
    const puzzleObjects = new Set(
      config.interactions.filter((i) => i.kind === 'puzzle').map((i) => i.entityId),
    );
    for (const target of targets) expect(puzzleObjects.has(target), target).toBe(true);
    const drawn = new Set(config.drawn.map((d) => d.entityId));
    for (const target of targets) expect(drawn.has(target), target).toBe(true);
    expect(config.effects.openings.map((o) => o.colliderId)).toEqual([
      'np2-ws-shutter',
      'np2-ws-gate-crane',
      'np2-ws-gate-loft',
    ]);
  });

  it('draws every collider: a box for each gate and rail, hidden only when its key opens it', () => {
    const { manifest, data } = built();
    const config = tryParseRegionPlayConfig(manifest.extensions[0].config)!;
    const drawn = new Map(config.drawn.map((d) => [d.entityId, d]));
    const openings = new Set(config.effects.openings.map((o) => o.colliderId));
    for (const collider of data.scene.colliders) {
      const model = drawn.get(`${collider.id}-model`);
      expect(model, `${collider.id} is an invisible wall`).toBeDefined();
      expect(model!.shape).toBe('BOX');
      expect(Boolean(model!.hiddenWhenChangeKey), collider.id).toBe(openings.has(collider.id));
    }
  });

  it('gives every answer target its own mark, and the three characters and twenty bows', () => {
    const { manifest, data, bootstrap } = built();
    const marks = data.scene.answerMarks as Record<string, string[]>;
    const all = Object.values(marks).flat();
    expect(all).toHaveLength(14);
    expect(new Set(all).size).toBe(14);
    const config = tryParseRegionPlayConfig(manifest.extensions[0].config)!;
    const drawn = new Set(config.drawn.map((d) => d.entityId));
    for (const mark of all) expect(drawn.has(mark), mark).toBe(true);
    // Stand-in characters are drawn as figures until a model is delivered (captions only).
    expect(config.figures.map((f) => f.entityId).sort()).toEqual([
      'np2-ws-juno',
      'np2-ws-kip',
      'np2-ws-vega',
    ]);
    expect(bootstrap.objects.filter((o) => o.doubloon)).toHaveLength(20);
  });
});

describe('the settings data (ER-06)', () => {
  it('resolves the three settings over the manifest without touching a puzzle', () => {
    const { manifest } = withSettings();
    const relaxed = manifestForSetting(manifest, 'RELAXED');
    const standard = manifestForSetting(manifest, 'STANDARD');
    const challenge = manifestForSetting(manifest, 'CHALLENGE');
    const dwell = (m: typeof manifest) =>
      (
        capabilities(bridgeOf(m)).find((c) => c.id === 'gameplay.targets')!.config as {
          commitDwellSeconds: number;
        }
      ).commitDwellSeconds;
    expect([dwell(relaxed), dwell(standard), dwell(challenge)]).toEqual([0.8, 0.5, 0.4]);
    const hazards = (m: typeof manifest) =>
      (
        capabilities(bridgeOf(m)).find((c) => c.id === 'gameplay.hazards')!.config as {
          hazards: { id: string }[];
        }
      ).hazards.map((h) => h.id);
    expect(hazards(relaxed)).toEqual([]); // nothing harmful in Relaxed
    expect(hazards(standard)).toEqual(['np2-toy-pit']);
    expect(hazards(challenge)).toEqual(['np2-toy-pit']);
    const jump = (m: typeof manifest) => m.movement?.jump;
    expect(jump(relaxed)).toMatchObject({ coyoteTimeMs: 180, jumpBufferMs: 200 });
    expect(jump(challenge)).toMatchObject({ coyoteTimeMs: 100, jumpBufferMs: 120 });
  });

  it('is in the scene from version 1, with all three keys', () => {
    const { data } = built();
    expect(Object.keys(data.scene.platformingBySetting).sort()).toEqual([
      'CHALLENGE',
      'RELAXED',
      'STANDARD',
    ]);
  });
});

describe('walking the ground floor (the engine reachability helper, flat ground)', () => {
  /** The floor targets, with the required static platforms and the toy pit the manifest lacks. */
  function floorInput(openKeys: string[]) {
    const { manifest, data } = built();
    const world = { worldChangeKeys: openKeys, ownedItemIds: [], discoveryIds: [] };
    const walk = manifestWalkability(manifest, world);
    // The region-play extension opens a gate when its key exists (`effects.openings`); the flat
    // walk grid does not read that, so a gate whose key is open is taken out here.
    const opened = new Set(
      (
        data.scene.effects as unknown as {
          openings: { colliderId: string; whenChangeKey: string }[];
        }
      ).openings
        .filter((o) => openKeys.includes(o.whenChangeKey))
        .map((o) => o.colliderId),
    );
    const base = { ...walk, colliders: walk.colliders.filter((c) => !opened.has(c.id ?? '')) };
    const caps = capabilities(data.scene.engineBridge);
    const hazards = (
      caps.find((c) => c.id === 'gameplay.hazards')!.config as {
        hazards: { id: string; rect: { minX: number; maxX: number; minZ: number; maxZ: number } }[];
      }
    ).hazards.map((h) => ({ id: h.id, ...h.rect }));
    const ids = [
      'np2-ws-pad-a',
      'np2-ws-pad-b',
      'np2-ws-pad-c',
      'np2-ws-chute-a',
      'np2-ws-chute-b',
      'np2-ws-chute-c',
    ];
    const by = new Map(data.placements.map((p) => [p.entity_id, p]));
    const input: WalkabilityInput = {
      ...base,
      hazards: [...(base.hazards ?? []), ...hazards],
      targets: ids.map((id) => ({
        id,
        x: by.get(id)!.x,
        z: by.get(id)!.z,
        approachRange: 2.5,
      })),
    };
    return { input, ids, spawn: manifestSpawnPoint(manifest), manifest };
  }

  it('reaches the counter pads from the doors, with the shutter closed, avoiding the pit', () => {
    publishRegionCheckpoints(REGION, built().checkpoints);
    const { input, spawn } = floorInput([]);
    expect(
      unreachableTargets(input, spawn, ['np2-ws-pad-a', 'np2-ws-pad-b', 'np2-ws-pad-c']),
    ).toEqual([]);
  });

  it('reaches the chutes once the shutter is open, crossing no hazard', () => {
    publishRegionCheckpoints(REGION, built().checkpoints);
    const { input, spawn } = floorInput(['NP2_WORKSHOP_COUNTED']);
    expect(
      unreachableTargets(input, spawn, ['np2-ws-chute-a', 'np2-ws-chute-b', 'np2-ws-chute-c']),
    ).toEqual([]);
  });

  it('cannot reach the chutes while the shutter is closed', () => {
    publishRegionCheckpoints(REGION, built().checkpoints);
    const { input, spawn } = floorInput([]);
    expect(
      unreachableTargets(input, spawn, ['np2-ws-chute-a', 'np2-ws-chute-b', 'np2-ws-chute-c']),
    ).toHaveLength(3);
  });
});

function host(config: { [key: string]: JsonValue }, at = { x: -17, z: 15 }) {
  const bus = new WorldEngineEventBus();
  const frames = new Set<(dt: number) => void>();
  const teleports: { x: number; z: number }[] = [];
  const recovered: WorldEngineEventMap['PlayerRecovered'][] = [];
  bus.on('PlayerRecovered', (event) => recovered.push(event));
  const player: BridgePlayerState = {
    position: { x: at.x, y: 0, z: at.z },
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
  const at2 = (x: number, y: number, z: number) => {
    player.position = { x, y, z };
  };
  const stepOnto = (platformId: string, x: number, y: number, z: number) => {
    player.position = { x, y, z };
    player.velocity = { x: 0.5, y: 0, z: 0 };
    player.supportId = `engine:${platformId}`;
    player.grounded = true;
  };
  const stepOff = () => {
    player.supportId = null;
    player.grounded = false;
  };
  const advance = (seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += 1 / 60) for (const frame of [...frames]) frame(1 / 60);
  };
  return { value, teleports, recovered, landed, at: at2, stepOnto, stepOff, advance };
}

describe('the Great Toy Workshop on the engine bridge', () => {
  it('mounts with nothing refused', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    mount.dispose();
  });

  it('a fall into the toy pit before the far checkpoint puts the child at its nearest lip', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.at(-17, 0, 15); // the doors checkpoint
    fake.advance(0.5);
    fake.at(-12.5, 0, 5.5); // beside the pit's south-west corner, in it
    fake.at(-11, 0, 5); // inside the pit
    fake.advance(0.5);
    const last = fake.teleports.at(-1)!;
    expect(last.z).toBeGreaterThan(5.5); // the south lip, which is the near side
    expect(fake.recovered.length).toBeGreaterThan(0);
    mount.dispose();
  });

  it('after the far checkpoint a fall never puts the child back before the pit', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.at(5.5, 0, 3); // the checkpoint past the pit
    fake.advance(0.5);
    fake.at(-5, 0, 3); // in the pit
    fake.advance(0.5);
    expect(fake.teleports.length).toBeGreaterThan(0);
    // The checkpoint beside the far lip, or a far-side lip: never the near (south) side.
    for (const t of fake.teleports) expect(t.z).toBeLessThan(6);
    mount.dispose();
  });

  it('standing on a belt platform over the pit is safe', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.at(-17, 0, 15);
    fake.advance(0.5);
    const before = fake.teleports.length;
    fake.at(-9, 0.3, 5); // on the first belt platform's top
    fake.advance(1);
    expect(fake.teleports.length).toBe(before);
    mount.dispose();
  });

  it('landing on a counter pad chooses its alias once per arrival, after the dwell', () => {
    const fake = host(snapshot().scene.engineBridge, { x: 14, z: 14.2 });
    const mount = mountEngineBridge(fake.value);
    fake.advance(0.2);
    fake.stepOnto('np2-ws-counter-b', 14, 0.2, 12.4);
    fake.advance(0.3);
    expect(fake.landed).toEqual([]); // the Standard commit time is 0.5 s
    fake.advance(0.5);
    expect(fake.landed).toEqual([
      { entityId: 'np2-ws-pad-b', platformId: 'np2-ws-counter-b', commitMethod: 'LAND' },
    ]);
    fake.advance(1);
    expect(fake.landed).toHaveLength(1);
    mount.dispose();
  });

  it('a bounce on a toy spring, a ride on a belt platform or a lift sends nothing to the server', () => {
    const fake = host(snapshot().scene.engineBridge, { x: 5, z: 15 });
    const mount = mountEngineBridge(fake.value);
    fake.advance(0.2);
    for (const [id, x, y, z] of [
      ['np2-ws-spring-1', 5, 0.3, 16.5],
      ['np2-ws-shelf', 9, 1.5, 16.5],
      ['np2-ws-belt-plat-1', -9, 0.3, 6.8],
      ['np2-ws-lift-b', 8, 3.2, -9.7],
    ] as const) {
      fake.stepOnto(id, x, y, z);
      fake.advance(1);
      fake.stepOff();
      fake.advance(0.1);
    }
    expect(fake.landed).toEqual([]); // only a target commits; every other landing is movement
    mount.dispose();
  });

  it('landing on the press pads commits each, in the order the child lands', () => {
    const fake = host(snapshot().scene.engineBridge, { x: 2, z: -5.2 });
    const mount = mountEngineBridge(fake.value);
    fake.at(2, 3, -5.2); // on the gallery deck
    fake.advance(0.2);
    fake.stepOnto('np2-ws-press-pad-c', 2, 3.2, -7);
    fake.advance(0.6);
    fake.stepOff();
    fake.at(-0.4, 3.5, -7); // a hop toward the next pad
    fake.advance(0.1);
    fake.stepOnto('np2-ws-press-pad-b', -2, 3.2, -7);
    fake.advance(0.6);
    expect(fake.landed.map((e) => e.entityId)).toEqual(['np2-ws-press-c', 'np2-ws-press-b']);
    mount.dispose();
  });

  it('the Relaxed setting commits a landing later and switches the pit off', () => {
    const { manifest } = withSettings();
    const relaxed = manifestForSetting(manifest, 'RELAXED');
    const config = bridgeOf(relaxed);
    const fake = host(config, { x: 10, z: 14.2 });
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    fake.advance(0.2);
    fake.stepOnto('np2-ws-counter-a', 10, 0.2, 12.4);
    fake.advance(0.6);
    expect(fake.landed).toEqual([]); // Relaxed waits 0.8 s
    fake.advance(0.4);
    expect(fake.landed).toHaveLength(1);
    fake.at(-5, 0, 3); // in the pit, which Relaxed removed
    fake.advance(1);
    expect(fake.recovered).toEqual([]);
    mount.dispose();
  });
});
