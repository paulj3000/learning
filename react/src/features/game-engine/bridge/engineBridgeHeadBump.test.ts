import { describe, expect, it } from 'vitest';
import type { JsonValue } from '../../island-map/three/runtime/locationManifest';
import { WorldEngineEventBus } from '../../island-map/three/worldEngineEvents';
import type { BridgePlayerState, LocationBridgeHost } from './bridgeHost';
import { mountEngineBridge } from './engineBridge';

/**
 * TR2 ER-01 on the bridge: the live controller's head bumps reach `gameplay.targets` through the
 * host's `onHeadBumped`, so a BUMP target (a Crocodile Creek grotto bell) commits on region play.
 */
function host(config: { [key: string]: JsonValue }, withHook: boolean) {
  const bus = new WorldEngineEventBus();
  const frames = new Set<(dt: number) => void>();
  const bumpListeners = new Set<(colliderId: string) => void>();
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
    playerState: () => ({ ...player, position: { ...player.position } }),
    setEnvironment: () => {},
    ...(withHook
      ? {
          onHeadBumped(listener: (colliderId: string) => void) {
            bumpListeners.add(listener);
            return () => bumpListeners.delete(listener);
          },
        }
      : {}),
  };
  return {
    value,
    bus,
    listenerCount: () => bumpListeners.size,
    bump(colliderId: string) {
      for (const listener of [...bumpListeners]) listener(colliderId);
    },
    advance(seconds: number) {
      for (let t = 0; t < seconds - 1e-9; t += 1 / 60) {
        for (const frame of [...frames]) frame(1 / 60);
      }
    },
  };
}

const targets = {
  capabilities: [
    {
      id: 'gameplay.targets',
      config: {
        targets: [
          { entityId: 'bell-1', platformId: 'cc-bell-1', via: ['BUMP'] },
          { entityId: 'stone-1', platformId: 'cc-stone-1', via: ['LAND'] },
        ],
      },
    },
  ],
};

describe('engine bridge head bumps (TR2 ER-01, BUMP targets on region play)', () => {
  it('a host bump on a BUMP target emits one PlayerBumpedHead on the host bus', () => {
    const fake = host(targets, true);
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    expect(mount.api.support.headBump).toBe(true);
    const bumps: unknown[] = [];
    fake.bus.on('PlayerBumpedHead', (payload) => bumps.push(payload));
    fake.advance(0.1);
    fake.bump('cc-bell-1');
    expect(bumps).toEqual([{ entityId: 'bell-1', platformId: 'cc-bell-1' }]);
    mount.dispose();
  });

  it('accepts the engine: prefix the bridge gives its own colliders', () => {
    const fake = host(targets, true);
    const mount = mountEngineBridge(fake.value);
    const bumps: unknown[] = [];
    fake.bus.on('PlayerBumpedHead', (payload) => bumps.push(payload));
    fake.bump('engine:cc-bell-1');
    expect(bumps).toHaveLength(1);
    mount.dispose();
  });

  it('a bump on a LAND-only target or an unknown box emits nothing', () => {
    const fake = host(targets, true);
    const mount = mountEngineBridge(fake.value);
    const bumps: unknown[] = [];
    fake.bus.on('PlayerBumpedHead', (payload) => bumps.push(payload));
    fake.bump('cc-stone-1');
    fake.bump('rock');
    expect(bumps).toEqual([]);
    mount.dispose();
  });

  it('unsubscribes on dispose', () => {
    const fake = host(targets, true);
    const mount = mountEngineBridge(fake.value);
    expect(fake.listenerCount()).toBe(1);
    mount.dispose();
    expect(fake.listenerCount()).toBe(0);
  });

  it('without gameplay.targets the bridge does not subscribe', () => {
    const fake = host({ capabilities: [] }, true);
    const mount = mountEngineBridge(fake.value);
    expect(fake.listenerCount()).toBe(0);
    mount.dispose();
  });

  it('a host without the hook is diagnosed, never silent', () => {
    const fake = host(targets, false);
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.support.headBump).toBe(false);
    const codes = mount.api.runtime!.diagnostics.snapshot().warnings.map((w) => w.code);
    expect(codes).toContain('HOST_HEAD_BUMP_UNSUPPORTED');
    mount.dispose();
  });
});
