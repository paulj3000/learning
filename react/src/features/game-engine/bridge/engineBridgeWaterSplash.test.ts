import { describe, expect, it } from 'vitest';
import { Scene, type Mesh, type MeshBasicMaterial } from 'three';
import type { JsonValue } from '../../island-map/three/runtime/locationManifest';
import { WorldEngineEventBus } from '../../island-map/three/worldEngineEvents';
import type { BridgePlayerState, LocationBridgeHost } from './bridgeHost';
import { mountEngineBridge } from './engineBridge';
import { SPLASH_SECONDS } from './bridgeWaterSplash';

/** TR2 ER-09 on region play: the bridge draws a splash where the child enters a WATER hazard. */
function host(config: { [key: string]: JsonValue }, reducedMotion = false) {
  const scene = new Scene();
  const frames = new Set<(dt: number) => void>();
  const player: BridgePlayerState = {
    position: { x: 0, y: 0, z: 0 },
    yaw: 0,
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    supportId: null,
  };
  const value: LocationBridgeHost = {
    bus: new WorldEngineEventBus(),
    config,
    scene,
    reducedMotion,
    addCollider: (_box, options = {}) => options.id ?? 'generated',
    removeCollider: () => true,
    playerPosition: () => ({ x: player.position.x, z: player.position.z }),
    teleportPlayer: (x, z) => {
      player.position = { x, y: 0, z };
    },
    onFrame(callback) {
      frames.add(callback);
      return () => frames.delete(callback);
    },
    playerState: () => ({ ...player, position: { ...player.position } }),
    setEnvironment: () => {},
  };
  return {
    value,
    scene,
    player,
    ring: () => scene.getObjectByName('engine.water.splash.0') as Mesh | undefined,
    advance(seconds: number) {
      for (let t = 0; t < seconds - 1e-9; t += 1 / 60) {
        for (const frame of [...frames]) frame(1 / 60);
      }
    },
  };
}

const creek = (surface: string | null): { [key: string]: JsonValue } => ({
  capabilities: [
    {
      id: 'gameplay.checkpoints',
      config: {
        checkpoints: [
          { id: 'dock', courseId: 'c', position: { x: 0, y: 0, z: 0 }, yaw: 0, label: 'the dock' },
        ],
      },
    },
    {
      id: 'gameplay.hazards',
      config: {
        hazards: [
          {
            id: 'creek',
            kind: 'WATER',
            ...(surface ? { surface } : {}),
            rect: { minX: 5, maxX: 8, minZ: -3, maxZ: 3 },
            checkpointId: 'dock',
            messageKey: 'hazard.creek.splash',
          },
        ],
      },
    },
  ],
});

describe('bridge water splash (ER-09)', () => {
  it('a ring appears at the entry point, widens and fades, then hides', () => {
    const fake = host(creek('WATER'));
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    fake.advance(0.1);
    expect(fake.ring()).toBeUndefined();
    fake.player.position = { x: 6, y: 0, z: 1 };
    fake.advance(1 / 30);
    const ring = fake.ring()!;
    expect(ring.visible).toBe(true);
    expect(ring.position.x).toBeCloseTo(6);
    expect(ring.position.z).toBeCloseTo(1);
    const early = ring.scale.x;
    const earlyOpacity = (ring.material as MeshBasicMaterial).opacity;
    fake.advance(SPLASH_SECONDS / 2);
    expect(ring.scale.x).toBeGreaterThan(early);
    expect((ring.material as MeshBasicMaterial).opacity).toBeLessThan(earlyOpacity);
    fake.advance(SPLASH_SECONDS);
    expect(ring.visible).toBe(false);
    mount.dispose();
    expect(fake.ring()).toBeUndefined();
  });

  it('under reduced motion it does not widen, it only fades', () => {
    const fake = host(creek('WATER'), true);
    const mount = mountEngineBridge(fake.value);
    fake.advance(0.1);
    fake.player.position = { x: 6, y: 0, z: 1 };
    fake.advance(1 / 30);
    const ring = fake.ring()!;
    const size = ring.scale.x;
    fake.advance(SPLASH_SECONDS / 2);
    expect(ring.scale.x).toBe(size);
    expect(ring.visible).toBe(true);
    mount.dispose();
  });

  it('a water hazard without surface WATER makes no splash', () => {
    const fake = host(creek(null));
    const mount = mountEngineBridge(fake.value);
    fake.advance(0.1);
    fake.player.position = { x: 6, y: 0, z: 1 };
    fake.advance(0.2);
    expect(fake.ring()).toBeUndefined();
    mount.dispose();
  });
});
