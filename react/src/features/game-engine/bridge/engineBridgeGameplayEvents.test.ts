import { describe, expect, it } from 'vitest';
import type { JsonValue } from '../../island-map/three/runtime/locationManifest';
import { WorldEngineEventBus } from '../../island-map/three/worldEngineEvents';
import type { BridgePlayerState, LocationBridgeHost } from './bridgeHost';
import { mountEngineBridge } from './engineBridge';

/**
 * TR2: the engine bridge forwards component presentation events to the host bus, so region play
 * can draw and sound them: breakables (ER-02), rollers (ER-03), abilities (ER-04), water entry
 * (ER-09), and an engine collectible's pickup as the host's `CollectiblePickedUp { entityId }`.
 */
function host(config: { [key: string]: JsonValue }) {
  const bus = new WorldEngineEventBus();
  const frames = new Set<(dt: number) => void>();
  const player: BridgePlayerState = {
    position: { x: 0, y: 0, z: 0 },
    yaw: 0,
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    supportId: null,
  };
  const value: LocationBridgeHost = {
    bus,
    config,
    reducedMotion: false,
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
  const seen: { name: string; payload: unknown }[] = [];
  const watch = (...names: Parameters<WorldEngineEventBus['on']>[0][]) => {
    for (const name of names) bus.on(name, (payload) => seen.push({ name, payload }));
  };
  return {
    value,
    player,
    seen,
    watch,
    advance(seconds: number) {
      for (let t = 0; t < seconds - 1e-9; t += 1 / 60) {
        for (const frame of [...frames]) frame(1 / 60);
      }
    },
  };
}

const checkpoint = {
  id: 'gameplay.checkpoints',
  config: {
    checkpoints: [
      { id: 'dock', courseId: 'creek', position: { x: -3, y: 0, z: 6 }, yaw: 0, label: 'the dock' },
    ],
  },
};

describe('engine bridge forwards gameplay presentation events (TR2)', () => {
  it('an engine collectible pickup arrives as CollectiblePickedUp { entityId }, once', () => {
    const fake = host({
      capabilities: [
        {
          id: 'gameplay.collectibles',
          config: { collectibles: [{ id: 'cc-doubloon-1', position: { x: 3, y: 0, z: 0 } }] },
        },
      ],
    });
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    fake.watch('CollectiblePickedUp');
    fake.advance(0.1);
    expect(fake.seen).toEqual([]);
    fake.player.position = { x: 3, y: 0, z: 0 };
    fake.advance(0.5);
    expect(fake.seen).toEqual([
      { name: 'CollectiblePickedUp', payload: { entityId: 'cc-doubloon-1' } },
    ]);
    mount.dispose();
  });

  it('a stomp on a breakable arrives as BreakableBroken', () => {
    const fake = host({
      capabilities: [
        {
          id: 'gameplay.breakables',
          config: {
            breakables: [
              { id: 'crate', position: { x: 0, y: 0, z: 0 }, size: { x: 1, y: 1, z: 1 } },
            ],
          },
        },
      ],
    });
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    fake.watch('BreakableBroken');
    fake.player.grounded = false;
    fake.player.position = { x: 0, y: 2, z: 0 };
    fake.advance(0.1);
    fake.player.grounded = true;
    fake.player.position = { x: 0, y: 1, z: 0 };
    fake.player.supportId = 'engine:crate';
    fake.advance(0.1);
    expect(fake.seen).toEqual([
      { name: 'BreakableBroken', payload: { breakableId: 'crate', by: 'STOMP' } },
    ]);
    mount.dispose();
  });

  it('a roller arrives as RollerTelegraphed, RollerStarted, RollerEnded', () => {
    const fake = host({
      capabilities: [
        checkpoint,
        {
          id: 'gameplay.rollers',
          config: {
            rollers: [
              {
                id: 'log.a',
                start: { x: -6, y: 0, z: 20 },
                path: [{ x: 12, y: 0, z: 0 }],
                speed: 4,
                radius: 0.3,
                width: 3,
                telegraphSeconds: 2,
                restSeconds: 0,
                checkpointId: 'dock',
                messageKey: 'hazard.log.bump',
              },
            ],
          },
        },
      ],
    });
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    fake.watch('RollerTelegraphed', 'RollerStarted', 'RollerEnded');
    fake.advance(6);
    expect(fake.seen.slice(0, 3).map((e) => e.name)).toEqual([
      'RollerTelegraphed',
      'RollerStarted',
      'RollerEnded',
    ]);
    expect(fake.seen[0]!.payload).toMatchObject({ rollerId: 'log.a', steadyWarning: false });
    mount.dispose();
  });

  it('entering a water hazard arrives as PlayerEnteredWater', () => {
    const fake = host({
      capabilities: [
        checkpoint,
        {
          id: 'gameplay.hazards',
          config: {
            hazards: [
              {
                id: 'creek',
                kind: 'WATER',
                surface: 'WATER',
                rect: { minX: 5, maxX: 8, minZ: -3, maxZ: 3 },
                checkpointId: 'dock',
                messageKey: 'hazard.creek.splash',
              },
            ],
          },
        },
      ],
    });
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    fake.watch('PlayerEnteredWater');
    fake.advance(0.1);
    fake.player.position = { x: 6, y: 0, z: 0 };
    fake.advance(0.2);
    expect(fake.seen).toHaveLength(1);
    expect(fake.seen[0]).toMatchObject({
      name: 'PlayerEnteredWater',
      payload: { hazardId: 'creek' },
    });
    mount.dispose();
  });

  it('an ability pickup arrives as AbilityGained, leaving its zones as AbilityEnded', () => {
    const fake = host({
      capabilities: [
        {
          id: 'gameplay.collectibles',
          config: { collectibles: [{ id: 'pickup.coconut', position: { x: 2, y: 0, z: 0 } }] },
        },
        {
          id: 'gameplay.abilities',
          config: {
            abilities: [
              {
                id: 'coconut',
                grantedBy: 'pickup.coconut',
                zones: [{ minX: -5, maxX: 5, minZ: -5, maxZ: 5 }],
                override: { jumpHeight: 2 },
              },
            ],
          },
        },
      ],
    });
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    fake.watch('AbilityGained', 'AbilityEnded');
    fake.player.position = { x: 2, y: 0, z: 0 };
    fake.advance(0.2);
    fake.player.position = { x: 20, y: 0, z: 0 };
    fake.advance(0.2);
    expect(fake.seen).toEqual([
      { name: 'AbilityGained', payload: { abilityId: 'coconut', pickupId: 'pickup.coconut' } },
      { name: 'AbilityEnded', payload: { abilityId: 'coconut', reason: 'LEFT_ZONES' } },
    ]);
    mount.dispose();
  });
});
