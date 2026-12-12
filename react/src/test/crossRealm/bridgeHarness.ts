/**
 * LAI-14: a headless host for the engine bridge (`mountEngineBridge`), driven by a server realm's
 * own `engineBridge` manifest extension. No Three.js: the host records teleports and the bus
 * events a respawn or checkpoint produces, and steps frames at 60 Hz. Same shape as the GE-073
 * Heart test's host, shared so every realm is checked the same way.
 */
import type {
  BridgePlayerState,
  LocationBridgeHost,
} from '../../features/game-engine/bridge/bridgeHost';
import { ENGINE_BRIDGE_EXTENSION_ID } from '../../features/game-engine/bridge/engineBridge';
import type {
  JsonValue,
  ThreeLocationManifest,
} from '../../features/island-map/three/runtime/locationManifest';
import {
  WorldEngineEventBus,
  type WorldEngineEventMap,
} from '../../features/island-map/three/worldEngineEvents';

export type BridgeConfig = { [key: string]: JsonValue };

export interface BridgeCheckpoint {
  id: string;
  position: { x: number; z: number };
  halfSize: number;
  requiresSignalId?: string;
}

export interface BridgeHazard {
  id: string;
  checkpointId: string;
  rect: { minX: number; maxX: number; minZ: number; maxZ: number };
  belowY: number;
  inactiveWhenSignalId?: string;
}

export interface BridgeFootprint {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

type Json = Record<string, unknown>;
const isRecord = (value: unknown): value is Json =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const records = (value: unknown): Json[] => (Array.isArray(value) ? value.filter(isRecord) : []);

/** The manifest's `engineBridge` extension config, or null when the realm has none. */
export function bridgeConfigOf(manifest: ThreeLocationManifest): BridgeConfig | null {
  const extension = manifest.extensions.find(
    (entry) => entry.extensionId === ENGINE_BRIDGE_EXTENSION_ID,
  );
  return extension && isRecord(extension.config) ? (extension.config as BridgeConfig) : null;
}

function capability(config: BridgeConfig, id: string): Json {
  const found = records(config.capabilities).find((entry) => entry.id === id);
  return isRecord(found?.config) ? found.config : {};
}

export function bridgeCheckpointsOf(config: BridgeConfig): BridgeCheckpoint[] {
  return records(capability(config, 'gameplay.checkpoints').checkpoints).map((entry) => {
    const position = entry.position as { x: number; z: number };
    return {
      id: entry.id as string,
      position: { x: position.x, z: position.z },
      halfSize: typeof entry.halfSize === 'number' ? entry.halfSize : 1,
      ...(typeof entry.requiresSignalId === 'string'
        ? { requiresSignalId: entry.requiresSignalId }
        : {}),
    };
  });
}

export function bridgeHazardsOf(config: BridgeConfig): BridgeHazard[] {
  return records(capability(config, 'gameplay.hazards').hazards).map((entry) => ({
    id: entry.id as string,
    checkpointId: entry.checkpointId as string,
    rect: entry.rect as BridgeHazard['rect'],
    belowY: typeof entry.belowY === 'number' ? entry.belowY : 0.05,
    ...(typeof entry.inactiveWhenSignalId === 'string'
      ? { inactiveWhenSignalId: entry.inactiveWhenSignalId }
      : {}),
  }));
}

/** Footprints of every engine platform (a hazard point is picked clear of all of them). */
export function bridgePlatformFootprintsOf(config: BridgeConfig): BridgeFootprint[] {
  return records(capability(config, 'gameplay.platforms').platforms).flatMap((entry) => {
    const position = entry.position as { x?: number; z?: number } | undefined;
    const size = entry.size as { x?: number; z?: number } | undefined;
    if (!position || !size) return [];
    const [x, z, w, d] = [position.x, position.z, size.x, size.z];
    if ([x, z, w, d].some((value) => typeof value !== 'number')) return [];
    return [{ minX: x! - w! / 2, maxX: x! + w! / 2, minZ: z! - d! / 2, maxZ: z! + d! / 2 }];
  });
}

export function bridgeHost(config: BridgeConfig, start: { x: number; z: number }) {
  const bus = new WorldEngineEventBus();
  const frames = new Set<(dt: number) => void>();
  const teleports: { x: number; z: number }[] = [];
  const recovered: WorldEngineEventMap['PlayerRecovered'][] = [];
  const reached: string[] = [];
  bus.on('PlayerRecovered', (event) => recovered.push(event));
  bus.on('CourseCheckpointReached', ({ checkpointId }) => reached.push(checkpointId));
  const player: BridgePlayerState = {
    position: { x: start.x, y: 0, z: start.z },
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
  const at = (x: number, y: number, z: number) => {
    player.position = { x, y, z };
    player.supportId = null;
  };
  const advance = (seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += 1 / 60) {
      for (const frame of [...frames]) frame(1 / 60);
    }
  };
  return { value, teleports, recovered, reached, at, advance };
}

/**
 * A ground point inside the hazard, at least 0.25 m from every engine platform and outside every
 * checkpoint's zone (so standing there reaches nothing and nothing holds the child up), or null.
 */
export function hazardPoint(
  hazard: BridgeHazard,
  platforms: readonly BridgeFootprint[],
  checkpoints: readonly BridgeCheckpoint[],
): { x: number; z: number } | null {
  const { minX, maxX, minZ, maxZ } = hazard.rect;
  const clear = (x: number, z: number) =>
    platforms.every(
      (p) => x < p.minX - 0.25 || x > p.maxX + 0.25 || z < p.minZ - 0.25 || z > p.maxZ + 0.25,
    ) &&
    checkpoints.every(
      (c) =>
        Math.abs(x - c.position.x) > c.halfSize + 0.5 ||
        Math.abs(z - c.position.z) > c.halfSize + 0.5,
    );
  for (let i = 1; i < 40; i += 1) {
    for (let j = 1; j < 40; j += 1) {
      const x = minX + ((maxX - minX) * i) / 40;
      const z = minZ + ((maxZ - minZ) * j) / 40;
      if (clear(x, z)) return { x, z };
    }
  }
  return null;
}
