import { earnedBridgeCheckpoints } from './engineBridgeProgress';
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
import { sceneExit } from '../island-map/three/runtime/ThreeLocationWorldView';
import { standardExits } from '../portal/destinations/standardExits';

/**
 * Crocodile Creek (Treasure Rush 2.0 slice, #136, increment 1) on the client: the scene the Django
 * seed writes (`lai/apps/regions/crocodile_creek_scene.json`, kept equal to the seed by Django
 * tests) through the real region manifest builder, the manifest validator and the engine bridge.
 * No hand-mirrored fixture.
 */

const REGION = 'crocodile-creek';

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
  pickup_change_key?: string;
  pickup_category?: string;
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
  const path = resolve(process.cwd(), '../lai/apps/regions/crocodile_creek_scene.json');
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
    // As the server serves a collectible (`game_sessions` serializer): a pickup, not collected.
    ...(p.pickup_change_key
      ? { pickup: true, collected: false, doubloon: p.pickup_category === 'DOUBLOON' }
      : {}),
  };
}

const BUNDLED = [
  'foliage-tree',
  'reed',
  'fern',
  'log-fallen',
  'treasure-chest',
  'ground-tile-moss',
];

function built() {
  const data = snapshot();
  const base = firepeakBootstrapJson();
  const json = {
    ...base,
    region: {
      regionId: REGION,
      title: 'Crocodile Creek',
      locationSlug: REGION,
      version: 1,
      scene: data.scene,
    },
    spawn: data.spawn,
    npcs: [],
    objects: data.placements.map(placed),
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

describe('the Crocodile Creek manifest', () => {
  it('validates against the bundled registries plus what Django declares', () => {
    const { bootstrap, manifest, checkpoints } = built();
    publishRegionCheckpoints(REGION, checkpoints);
    expect(
      validateLocationManifest(manifest, withServerCatalog(SOURCE_MANIFEST_REGISTRIES, bootstrap)),
    ).toEqual([]);
  });

  // LAI 04: once the host carries `scene.platformingBySetting` into the manifest (#183), the
  // validator checks every setting variant; an id the location lacks refuses the whole Area.
  it('still validates with its platforming settings carried into the manifest', () => {
    const { bootstrap, manifest, checkpoints, data } = built();
    publishRegionCheckpoints(REGION, checkpoints);
    const withSettings = {
      ...manifest,
      platformingBySetting: data.scene.platformingBySetting as typeof manifest.platformingBySetting,
    };
    expect(withSettings.platformingBySetting).toBeDefined();
    expect(
      validateLocationManifest(
        withSettings,
        withServerCatalog(SOURCE_MANIFEST_REGISTRIES, bootstrap),
      ),
    ).toEqual([]);
  });

  it('goes back to Treasure Cove, not the harbor (#194)', () => {
    expect(built().manifest.copy.altNav).toEqual({
      label: 'Go back to Treasure Cove',
      to: 'explore/treasure-rush-cove',
    });
  });

  it('D-NAV-16: that way back is the standard step back, so the scene adds no link of its own', () => {
    const child = 'child-1';
    expect(sceneExit(child, built().manifest)).toBeNull();
    const exits = standardExits({ childId: child, pathname: `/island/${child}/explore/${REGION}` });
    expect(exits[0]).toEqual({
      kind: 'previous',
      label: 'Back to Treasure Cove',
      href: `/island/${child}/explore/treasure-rush-cove`,
    });
  });

  it('runs every platform, checkpoint and water hazard on the engine bridge', () => {
    const { manifest } = built();
    expect(manifest.bounds).toEqual({ halfExtentX: 20, halfExtentZ: 32, wallThickness: 1 });
    expect(manifest.platforming?.platforms ?? []).toEqual([]);
    const bridge = manifest.extensions.find((e) => e.extensionId === 'engineBridge');
    expect(bridge).toBeDefined();
    const capabilities = (bridge!.config as { capabilities: { id: string }[] }).capabilities;
    expect(capabilities.map((c) => c.id)).toEqual([
      'gameplay.checkpoints',
      'gameplay.hazards',
      'gameplay.jumpChallenges',
      'gameplay.platforms',
      'gameplay.collectibles',
      'gameplay.breakables',
      'gameplay.abilities',
      'gameplay.rollers',
      'gameplay.targets',
    ]);
    // The four sections, the secret cavern (v5) and the high nest (v6).
    expect(manifest.zones.filter((z) => z.rect.id.startsWith('cc-zone-'))).toHaveLength(6);
  });

  it('binds every learning target to the puzzle layer and draws it as a stand-in', () => {
    const { manifest, data } = built();
    const config = tryParseRegionPlayConfig(manifest.extensions[0].config)!;
    const targets = data.puzzles.flatMap((p) => p.entityIds);
    expect(targets).toHaveLength(11);
    const puzzleObjects = new Set(
      config.interactions.filter((i) => i.kind === 'puzzle').map((i) => i.entityId),
    );
    for (const target of targets) expect(puzzleObjects.has(target), target).toBe(true);
    const drawn = new Set(config.drawn.map((d) => d.entityId));
    for (const target of targets) expect(drawn.has(target), target).toBe(true);
    expect(config.effects.openings.map((o) => o.colliderId)).toEqual([
      'cc-gate-shallows',
      'cc-gate-waterfall',
      'cc-gate-cavern',
    ]);
  });

  it('draws every gate until its key opens it, and the rock walls always (v5)', () => {
    const { manifest } = built();
    const config = tryParseRegionPlayConfig(manifest.extensions[0].config)!;
    const drawn = new Map(config.drawn.map((d) => [d.entityId, d]));
    for (const opening of config.effects.openings) {
      const look = drawn.get(`${opening.colliderId}-look`);
      expect(look, opening.colliderId).toBeDefined();
      expect(look?.hiddenWhenChangeKey).toBe(opening.whenChangeKey);
    }
    const rocks = config.drawn.filter((d) => d.entityId.endsWith('-rock'));
    expect(rocks.length).toBeGreaterThanOrEqual(6);
    // Boxes the size of their colliders (a ROCK boulder drew walls short and thick).
    expect(rocks.every((r) => r.shape === 'BOX' && !r.hiddenWhenChangeKey)).toBe(true);
  });

  it('draws the 20 doubloons as one instanced batch of coins, each picked up by the action (v4)', () => {
    const { manifest } = built();
    const config = tryParseRegionPlayConfig(manifest.extensions[0].config)!;
    const coins = (config.pickups ?? []).filter((p) => p.entityId.startsWith('cc-doubloon-'));
    expect(coins).toHaveLength(20);
    expect(coins.every((c) => c.look === 'COIN')).toBe(true);
    expect(config.instancedPickups).toBe(true);
    const actions = new Set(
      config.interactions.filter((i) => i.kind === 'pickup').map((i) => i.entityId),
    );
    for (const coin of coins) expect(actions.has(coin.entityId), coin.entityId).toBe(true);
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
  const bounced: WorldEngineEventMap['PlayerBouncedFrom'][] = [];
  bus.on('PlayerBouncedFrom', (event) => bounced.push(event));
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
  return { value, teleports, recovered, landed, bounced, at, stepOnto, stepOff, advance };
}

describe('Crocodile Creek on the engine bridge', () => {
  it('mounts with nothing refused', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    mount.dispose();
  });

  it('a splash in the creek puts the child back on the mossy bank, nothing else', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.at(0, 0, 13.5); // the mossy bank checkpoint
    fake.advance(0.5);
    fake.at(-10, -0.2, 5); // in the creek, away from every stone and raft
    fake.advance(0.5);
    expect(fake.teleports.at(-1)).toEqual({ x: 0, z: 13.5 });
    expect(fake.recovered.length).toBeGreaterThan(0);
    mount.dispose();
  });

  it('standing on a number stone over the water is safe', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.at(0, 0, 13.5);
    fake.advance(0.5);
    const before = fake.teleports.length;
    fake.at(-1.2, 0.3, 9.6); // on top of stone a
    fake.advance(1);
    expect(fake.teleports.length).toBe(before);
    mount.dispose();
  });

  it('landing on a number stone chooses its reed-walk post, once per arrival (#128)', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.at(-1.2, 0, 11.5); // the mossy bank, a step from stone a
    fake.advance(0.2);
    fake.stepOnto('cc-stone-a', -1.2, 0.3, 9.6);
    fake.advance(0.3);
    expect(fake.landed).toEqual([]); // the Standard commit time is 0.5 s
    fake.advance(0.5);
    expect(fake.landed).toEqual([
      { entityId: 'cc-post-a', platformId: 'cc-stone-a', commitMethod: 'LAND' },
    ]);
    fake.advance(1);
    expect(fake.landed).toHaveLength(1);
    fake.stepOff(); // a hop toward stone b
    fake.at(-0.3, 0.8, 8.4);
    fake.advance(0.1);
    fake.stepOnto('cc-stone-b', 0.6, 0.3, 7.2);
    fake.advance(0.6);
    expect(fake.landed.map((e) => e.entityId)).toEqual(['cc-post-a', 'cc-post-b']);
    mount.dispose();
  });

  it('a decoy stone is only movement: landing on it chooses nothing', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.at(-1.2, 0, 11.5);
    fake.advance(0.2);
    fake.stepOnto('cc-stone-a', -1.2, 0.3, 9.6);
    fake.advance(0.6);
    fake.stepOff(); // a hop west to the decoy
    fake.at(-2.2, 0.8, 9.0);
    fake.advance(0.1);
    fake.stepOnto('cc-stone-decoy-1', -3.2, 0.3, 8.4);
    fake.advance(1.5);
    expect(fake.recovered).toEqual([]);
    expect(fake.landed.map((e) => e.entityId)).toEqual(['cc-post-a']);
    mount.dispose();
  });

  it('a jump onto a pad drum chooses that pad by bouncing (v3); the ledge floor chooses nothing', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    fake.stepOnto('cc-waterfall-ledge', 0, 1.5, -11.2); // walking the ledge
    fake.advance(0.5);
    expect(fake.bounced).toEqual([]);
    fake.stepOff(); // a jump onto drum b
    fake.at(0, 2.4, -12.2);
    fake.advance(0.1);
    fake.stepOnto('cc-pad-b-drum', 0, 1.95, -12.8);
    fake.advance(0.1);
    expect(fake.bounced).toEqual([{ entityId: 'cc-pad-b', platformId: 'cc-pad-b-drum' }]);
    expect(fake.landed).toEqual([]); // a drum is not a landing target
    mount.dispose();
  });

  it('a child who crossed still resumes at Snappy’s Rock, not the ravine floor (v6)', () => {
    const earned = earnedBridgeCheckpoints(snapshot().scene.engineBridge, [
      'CROCODILE_CREEK_STONES_CROSSED',
    ]);
    expect(earned).toContain('cc-cp-ravine');
    expect(earned.at(-1)).toBe('cc-cp-snappy');
  });

  it('a rolling log in its lane sends the child to the ravine floor, after its warning (v6)', () => {
    const fake = host(snapshot().scene.engineBridge);
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    mount.api.setSignals(['world:CROCODILE_CREEK_STONES_CROSSED']); // the shallows open after L1
    // Across by the reed walk, never near Snappy's Rock (x 0), then west along the ravine.
    fake.at(9.5, 0, -4);
    fake.advance(0.5);
    fake.at(-7, 0, -11);
    fake.advance(0.5);
    const before = fake.teleports.length;
    fake.at(-12, 0, -13.6); // standing in the log lane
    fake.advance(2.0); // rest then the 1.5 s warning: nothing happens yet
    expect(fake.teleports.length).toBe(before);
    fake.advance(5);
    expect(fake.teleports.at(-1)).toEqual({ x: -11, z: -10 }); // this side of the creek
    mount.dispose();
  });
});
