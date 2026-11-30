import { describe, expect, it } from 'vitest';
import { Group, Mesh, Scene, type MeshBasicMaterial, type Object3D } from 'three';
import type { JsonValue } from '../../island-map/three/runtime/locationManifest';
import { WorldEngineEventBus } from '../../island-map/three/worldEngineEvents';
import type { BridgePlayerState, LocationBridgeHost } from './bridgeHost';
import { mountEngineBridge } from './engineBridge';

/**
 * TR2 ER-02 and ER-03 on region play: the bridge draws breakables and rollers (never an invisible
 * collider or an unseen roller), and the interact button breaks a focused breakable (ACTION).
 */
function host(
  config: { [key: string]: JsonValue },
  extra: { reducedMotion?: boolean; roots?: Map<string, Object3D> } = {},
) {
  const bus = new WorldEngineEventBus();
  const scene = new Scene();
  const frames = new Set<(dt: number) => void>();
  const interact = new Set<(entityId: string) => boolean>();
  const unfocused = new Set<() => boolean>();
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
    scene,
    reducedMotion: extra.reducedMotion === true,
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
    entityRoot: (id) => extra.roots?.get(id),
    interceptInteract(handler) {
      interact.add(handler);
      return () => interact.delete(handler);
    },
    interceptUnfocusedInteract(handler) {
      unfocused.add(handler);
      return () => unfocused.delete(handler);
    },
  };
  return {
    value,
    scene,
    player,
    /** What the host's interact button would do with this focused entity: true if taken over. */
    pressInteract: (entityId: string) => [...interact].some((handler) => handler(entityId)),
    /** The interact button with nothing in focus. */
    pressUnfocused: () => [...unfocused].some((handler) => handler()),
    named: (name: string) => scene.getObjectByName(name),
    advance(seconds: number) {
      for (let t = 0; t < seconds - 1e-9; t += 1 / 60) {
        for (const frame of [...frames]) frame(1 / 60);
      }
    },
  };
}

const crate: { [key: string]: JsonValue } = {
  capabilities: [
    {
      id: 'gameplay.breakables',
      config: {
        breakables: [{ id: 'crate', position: { x: 0, y: 0, z: 3 }, size: { x: 1, y: 1, z: 1 } }],
      },
    },
  ],
};

const log = (extra: { [key: string]: JsonValue } = {}): { [key: string]: JsonValue } => ({
  capabilities: [
    {
      id: 'gameplay.checkpoints',
      config: {
        checkpoints: [
          { id: 'dock', courseId: 'c', position: { x: 0, y: 0, z: -8 }, yaw: 0, label: 'the dock' },
        ],
      },
    },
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
            restSeconds: 2,
            checkpointId: 'dock',
            messageKey: 'hazard.log.bump',
            ...extra,
          },
        ],
      },
    },
  ],
});

describe('bridge breakable view and action route (ER-02)', () => {
  it('draws a crate box at the authored box and hides it once broken', () => {
    const fake = host(crate);
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    fake.advance(1 / 60);
    const box = fake.named('engine.breakable.crate') as Mesh;
    expect(box).toBeDefined();
    expect(box.visible).toBe(true);
    expect(box.position.toArray()).toEqual([0, 0.5, 3]);

    fake.player.position = { x: 0, y: 0, z: 2 };
    fake.advance(1 / 60);
    expect(fake.pressInteract('crate')).toBe(true);
    fake.advance(1 / 60);
    expect(box.visible).toBe(false);
    mount.dispose();
    expect(fake.named('engine.breakable.crate')).toBeUndefined();
  });

  it('the interact button leaves every other entity to the host, and a far crate unbroken', () => {
    const fake = host(crate);
    const mount = mountEngineBridge(fake.value);
    fake.player.position = { x: 0, y: 0, z: -10 };
    fake.advance(1 / 60);
    expect(fake.pressInteract('pip')).toBe(false);
    expect(fake.pressInteract('crate')).toBe(true); // taken over, but out of reach: no break
    fake.advance(1 / 60);
    expect(fake.named('engine.breakable.crate')!.visible).toBe(true);
    mount.dispose();
  });

  it('an entity the Area placed with the same id is used (and hidden on break) instead of a box', () => {
    const prop = new Group();
    const fake = host(crate, { roots: new Map([['crate', prop]]) });
    const mount = mountEngineBridge(fake.value);
    fake.advance(1 / 60);
    expect(fake.named('engine.breakable.crate')).toBeUndefined();
    expect(prop.visible).toBe(true);
    fake.player.position = { x: 0, y: 0, z: 2 };
    fake.advance(1 / 60);
    fake.pressInteract('crate');
    fake.advance(1 / 60);
    expect(prop.visible).toBe(false);
    mount.dispose();
  });
});

describe('bridge-drawn crates break with the interact button and nothing in focus (ER-02)', () => {
  const two: { [key: string]: JsonValue } = {
    capabilities: [
      {
        id: 'gameplay.breakables',
        config: {
          breakables: [
            { id: 'near', position: { x: 0, y: 0, z: 2 }, size: { x: 1, y: 1, z: 1 } },
            { id: 'next', position: { x: 0, y: 0, z: 3.2 }, size: { x: 1, y: 1, z: 1 } },
          ],
        },
      },
    ],
  };

  it('breaks the nearest crate in reach, one per press; out of reach uses nothing', () => {
    const fake = host(two);
    const mount = mountEngineBridge(fake.value);
    fake.player.position = { x: 0, y: 0, z: -5 };
    fake.advance(1 / 60);
    expect(fake.pressUnfocused()).toBe(false);

    fake.player.position = { x: 0, y: 0, z: 1 };
    fake.advance(1 / 60);
    expect(fake.pressUnfocused()).toBe(true);
    fake.advance(1 / 60);
    expect(fake.named('engine.breakable.near')!.visible).toBe(false);
    expect(fake.named('engine.breakable.next')!.visible).toBe(true);
    fake.player.position = { x: 0, y: 0, z: 2.2 };
    fake.advance(1 / 60);
    expect(fake.pressUnfocused()).toBe(true);
    fake.advance(1 / 60);
    expect(fake.named('engine.breakable.next')!.visible).toBe(false);
    expect(fake.pressUnfocused()).toBe(false);
    mount.dispose();
  });
});

describe('an engine collectible the Area drew is hidden on pickup (ER-04 stand-ins)', () => {
  it('hides the entity root with the collectible id once picked up', () => {
    const coconut = new Group();
    const fake = host(
      {
        capabilities: [
          {
            id: 'gameplay.collectibles',
            config: { collectibles: [{ id: 'cc-coconut', position: { x: 3, y: 0, z: 0 } }] },
          },
        ],
      },
      { roots: new Map([['cc-coconut', coconut]]) },
    );
    const mount = mountEngineBridge(fake.value);
    fake.advance(0.1);
    expect(coconut.visible).toBe(true);
    fake.player.position = { x: 3, y: 0, z: 0 };
    fake.advance(0.2);
    expect(coconut.visible).toBe(false);
    mount.dispose();
  });
});

describe('bridge roller view (ER-03)', () => {
  it('shows the log and its lane from the warning to the end of the roll, then hides both', () => {
    const fake = host(log());
    const mount = mountEngineBridge(fake.value);
    expect(mount.api.issues).toEqual([]);
    fake.advance(1 / 60);
    const roller = fake.named('engine.roller.log.a')!;
    expect(roller.visible).toBe(false); // the first cycle starts with its rest
    fake.advance(2.1);
    const lane = fake.named('engine.roller.log.a.lane.0') as Mesh;
    // Then the warning: both visible, the log waiting at the lane start.
    expect(roller.visible).toBe(true);
    expect(lane.visible).toBe(true);
    expect(roller.position.x).toBeCloseTo(-6);
    expect(lane.position.x).toBeCloseTo(0);
    expect(lane.position.z).toBeCloseTo(20);

    fake.advance(2.5); // rolling
    expect(roller.visible).toBe(true);
    expect(roller.position.x).toBeGreaterThan(-6);
    fake.advance(3); // past the lane end (12 m at 4 m/s), resting
    expect(roller.visible).toBe(false);
    expect(lane.visible).toBe(false);
    mount.dispose();
    expect(fake.named('engine.roller.log.a')).toBeUndefined();
    expect(fake.named('engine.roller.log.a.lane.0')).toBeUndefined();
  });

  it('the warning pulses, and is steady under reduced motion', () => {
    const opacities = (reducedMotion: boolean) => {
      const fake = host(log(), { reducedMotion });
      const mount = mountEngineBridge(fake.value);
      fake.advance(2.1); // into the first warning
      const seen = new Set<number>();
      for (let i = 0; i < 60; i += 1) {
        fake.advance(1 / 60);
        const lane = fake.named('engine.roller.log.a.lane.0') as Mesh;
        seen.add(Number((lane.material as MeshBasicMaterial).opacity.toFixed(3)));
      }
      mount.dispose();
      return seen;
    };
    expect(opacities(false).size).toBeGreaterThan(3);
    expect(opacities(true).size).toBe(1);
  });
});
