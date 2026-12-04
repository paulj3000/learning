import { describe, expect, it } from 'vitest';
import type { JsonValue } from '../../island-map/three/runtime/locationManifest';
import { WorldEngineEventBus } from '../../island-map/three/worldEngineEvents';
import type { BridgePlayerState, LocationBridgeHost } from './bridgeHost';
import { mountEngineBridge } from './engineBridge';

/**
 * TR2 ER-01 and ER-04 on the engine bridge (region play): the live controller's PlayerLanded,
 * PlayerBounced and PlayerRecovered reach `gameplay.targets` and `gameplay.abilities` inside the
 * bridge runtime, and a zone ability's jump height reaches the live controller.
 */
function host(config: { [key: string]: JsonValue }, withOverride = true) {
  const bus = new WorldEngineEventBus();
  const frames = new Set<(dt: number) => void>();
  const overrides: [number | null, number | undefined][] = [];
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
    teleportPlayer: () => {},
    onFrame(callback) {
      frames.add(callback);
      return () => frames.delete(callback);
    },
    playerState: () => ({
      ...player,
      position: { ...player.position },
      velocity: { ...player.velocity },
    }),
    setEnvironment: () => {},
    ...(withOverride
      ? {
          setJumpHeightOverride(height: number | null, weight?: number) {
            overrides.push([height, weight]);
          },
        }
      : {}),
  };
  return {
    value,
    bus,
    player,
    overrides,
    advance(seconds: number) {
      for (let t = 0; t < seconds - 1e-9; t += 1 / 60) {
        for (const frame of [...frames]) frame(1 / 60);
      }
    },
  };
}

const targets = (via: string[]): { [key: string]: JsonValue } => ({
  capabilities: [
    {
      id: 'gameplay.targets',
      config: { targets: [{ entityId: 'post-a', platformId: 'cc-stone-a', via }] },
    },
  ],
});

const coconut: { [key: string]: JsonValue } = {
  capabilities: [
    {
      id: 'gameplay.collectibles',
      config: { collectibles: [{ id: 'pickup.coconut', position: { x: 50, y: 0, z: 50 } }] },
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
        alreadyGranted: ['coconut'],
      },
    },
  ],
};

describe('bridge relays live landings, bounces and recoveries to gameplay.targets (ER-01)', () => {
  it('a straight-down landing (no horizontal speed) on a target commits once after the dwell', () => {
    const fake = host(targets(['LAND']));
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    const commits: unknown[] = [];
    fake.bus.on('PlayerLandedOn', (payload) => commits.push(payload));
    fake.player.grounded = false;
    fake.player.position = { x: 0, y: 1.5, z: 0 };
    fake.advance(0.1);
    fake.player.grounded = true;
    fake.player.position = { x: 0, y: 1, z: 0 };
    fake.player.supportId = 'cc-stone-a';
    fake.bus.emit('PlayerLanded', { impactSpeed: 3 });
    fake.advance(0.7);
    expect(commits).toEqual([
      { entityId: 'post-a', platformId: 'cc-stone-a', commitMethod: 'LAND' },
    ]);
    mount.dispose();
  });

  it('a recovery onto a target (a respawn nearby) never commits', () => {
    const fake = host(targets(['LAND']));
    const mount = mountEngineBridge(fake.value);
    const commits: unknown[] = [];
    fake.bus.on('PlayerLandedOn', (payload) => commits.push(payload));
    fake.advance(0.1);
    // Moving at walking speed, so only the recovery makes this arrival not own.
    fake.player.velocity = { x: 1, y: 0, z: 0 };
    fake.player.position = { x: 0.2, y: 1, z: 0 };
    fake.player.supportId = 'cc-stone-a';
    fake.bus.emit('PlayerRecovered', { reason: 'FELL_OUT_OF_WORLD' });
    fake.advance(1);
    expect(commits).toEqual([]);
    mount.dispose();
  });

  it("a live bounce pad's PlayerBounced reaches a BOUNCE target, and is not echoed back", () => {
    const fake = host(targets(['BOUNCE']));
    const mount = mountEngineBridge(fake.value);
    const bouncedFrom: unknown[] = [];
    let bounced = 0;
    fake.bus.on('PlayerBouncedFrom', (payload) => bouncedFrom.push(payload));
    fake.bus.on('PlayerBounced', () => (bounced += 1));
    fake.player.velocity = { x: 1, y: 0, z: 0 };
    fake.bus.emit('PlayerBounced', { platformId: 'cc-stone-a' });
    fake.advance(0.1);
    expect(bouncedFrom).toEqual([{ entityId: 'post-a', platformId: 'cc-stone-a' }]);
    expect(bounced).toBe(1);
    mount.dispose();
  });
});

describe('bridge applies a zone ability to the live controller (ER-04)', () => {
  it('inside a zone the override is set; leaving fades it, then clears it once', () => {
    const fake = host(coconut);
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    expect(mount.api.support.jumpOverride).toBe(true);
    fake.advance(0.1);
    expect(fake.overrides.at(-1)).toEqual([2, 1]);

    fake.player.position = { x: 20, y: 0, z: 0 };
    fake.advance(0.2);
    const [height, weight] = fake.overrides.at(-1)!;
    expect(height).toBe(2);
    expect(weight).toBeGreaterThan(0);
    expect(weight).toBeLessThan(1);
    fake.advance(1);
    expect(fake.overrides.at(-1)).toEqual([null, undefined]);
    const clears = fake.overrides.filter(([h]) => h === null).length;
    fake.advance(1);
    expect(fake.overrides.filter(([h]) => h === null).length).toBe(clears);
    mount.dispose();
  });

  it('a live recovery withdraws the ability at once (no fade)', () => {
    const fake = host(coconut);
    const mount = mountEngineBridge(fake.value);
    const ended: unknown[] = [];
    mount.api.runtime!.events.on(
      'AbilityEnded' as never,
      ((payload: unknown) => ended.push(payload)) as never,
    );
    fake.advance(0.1);
    fake.player.position = { x: 30, y: 0, z: 0 };
    fake.bus.emit('PlayerRecovered', { reason: 'FELL_OUT_OF_WORLD' });
    fake.advance(1 / 60);
    expect(ended).toEqual([{ abilityId: 'coconut', reason: 'RECOVERED' }]);
    expect(fake.overrides.at(-1)).toEqual([null, undefined]);
    mount.dispose();
  });

  it('dispose clears an applied override', () => {
    const fake = host(coconut);
    const mount = mountEngineBridge(fake.value);
    fake.advance(0.1);
    mount.dispose();
    expect(fake.overrides.at(-1)).toEqual([null, undefined]);
  });

  it('a host without the hook is diagnosed, never silent', () => {
    const fake = host(coconut, false);
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.support.jumpOverride).toBe(false);
    const codes = mount.api.runtime!.diagnostics.snapshot().warnings.map((w) => w.code);
    expect(codes).toContain('HOST_JUMP_OVERRIDE_UNSUPPORTED');
    mount.dispose();
  });
});
