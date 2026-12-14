import { Box3, Vector3 } from 'three';
import { createAabbPhysicsProvider, PhysicsProviderService } from '@lai/game-engine';
import { WorldEngineEventBus } from '../../island-map/three/worldEngineEvents';
import type { LocationBridgeHost } from './bridgeHost';
import { mountEngineBridge } from './engineBridge';

/**
 * GE-PHYS-01: with the host's `physics` view, the bridge's provider answers queries for the
 * whole Area (host walls, platforms, other extensions) as well as engine colliders, without
 * reporting the host's copies of engine colliders twice. Without it, engine colliders only.
 */

const checkpoints = {
  id: 'gameplay.checkpoints',
  config: {
    checkpoints: [
      { id: 'cp.ledge', courseId: 'course.heart', position: { x: 5, y: 0, z: 0 }, label: 'ledge' },
    ],
  },
};

const box = (min: [number, number, number], max: [number, number, number]) =>
  new Box3(new Vector3(...min), new Vector3(...max));

/** A host shaped like the live runtime: one provider holding every box by reference. */
function hostWithWorld(withView = true) {
  const world = createAabbPhysicsProvider();
  world.adoptBox({ id: 'harbor-wall', kind: 'SOLID' }, box([10, 0, -5], [11, 3, 5]));
  world.adoptBox(
    { id: 'host~1', kind: 'SOLID', cameraIgnores: true },
    box([-20, 0, -20], [-19, 3, 20]),
  );
  const frames = new Set<(dt: number) => void>();
  const host: LocationBridgeHost = {
    bus: new WorldEngineEventBus(),
    config: { capabilities: [checkpoints] },
    reducedMotion: false,
    addCollider(b, options = {}) {
      const id = options.id ?? 'extension:engineBridge:1';
      world.adoptBox({ id, kind: options.jumpable && !options.gate ? 'JUMPABLE' : 'SOLID' }, b);
      return id;
    },
    removeCollider: (id) => world.removeCollider(id),
    playerPosition: () => ({ x: 0, z: 0 }),
    teleportPlayer: () => undefined,
    onFrame(callback) {
      frames.add(callback);
      return () => frames.delete(callback);
    },
    ...(withView ? { physics: world } : {}),
  };
  return { host, world };
}

describe('engine bridge over the host physics view (GE-PHYS-01)', () => {
  it('sees the host walls in raycast, overlaps, colliders and lookups', () => {
    const { host } = hostWithWorld();
    const mount = mountEngineBridge(host);
    const physics = mount.api.runtime!.services.require(PhysicsProviderService);
    expect(physics.hasCollider('harbor-wall')).toBe(true);
    expect(physics.getCollider('harbor-wall')?.max.x).toBe(11);
    expect(physics.raycast({ x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, 20)).toMatchObject({
      colliderId: 'harbor-wall',
    });
    expect(physics.overlaps({ x: 10.2, y: 0, z: 0 }, { x: 10.4, y: 1, z: 1 })).toEqual([
      'harbor-wall',
    ]);
    expect(physics.colliders().map((c) => c.id)).toEqual(['harbor-wall', 'host~1']);
    mount.dispose();
  });

  it('reports an engine collider once, under its engine id, and the nearer of both hits', () => {
    const { host, world } = hostWithWorld();
    const mount = mountEngineBridge(host);
    const physics = mount.api.runtime!.services.require(PhysicsProviderService);
    physics.addCollider({
      id: 'crate',
      kind: 'JUMPABLE',
      min: { x: 4, y: 0, z: -1 },
      max: { x: 5, y: 2, z: 1 },
    });
    // The host holds it too (mirrored by reference) ...
    expect(world.hasCollider('engine:crate')).toBe(true);
    // ... but the bridge reports it once, by its engine id.
    expect(physics.colliders().map((c) => c.id)).toEqual(['crate', 'harbor-wall', 'host~1']);
    expect(physics.hasCollider('engine:crate')).toBe(false);
    expect(physics.overlaps({ x: 4.2, y: 0, z: 0 }, { x: 4.4, y: 1, z: 0.5 })).toEqual(['crate']);
    expect(physics.raycast({ x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, 20)?.colliderId).toBe(
      'crate',
    );
    physics.removeCollider('crate');
    expect(physics.raycast({ x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, 20)?.colliderId).toBe(
      'harbor-wall',
    );
    mount.dispose();
  });

  it('passes the caller filter through to host colliders (the camera skips boundaries)', () => {
    const { host } = hostWithWorld();
    const mount = mountEngineBridge(host);
    const physics = mount.api.runtime!.services.require(PhysicsProviderService);
    const toBoundary = { x: -1, y: 0, z: 0 };
    expect(physics.raycast({ x: 0, y: 1, z: 0 }, toBoundary, 30)?.colliderId).toBe('host~1');
    expect(
      physics.raycast({ x: 0, y: 1, z: 0 }, toBoundary, 30, (spec) => !spec.cameraIgnores),
    ).toBeNull();
    mount.dispose();
  });

  it('answers for engine colliders only on a host without the view, as before', () => {
    const { host } = hostWithWorld(false);
    const mount = mountEngineBridge(host);
    const physics = mount.api.runtime!.services.require(PhysicsProviderService);
    expect(physics.hasCollider('harbor-wall')).toBe(false);
    expect(physics.raycast({ x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, 20)).toBeNull();
    expect(physics.colliders()).toEqual([]);
    mount.dispose();
  });
});
