import { describe, expect, it } from 'vitest';
import type { CapabilityRequest } from '../core/capabilities';
import type { MovementInputFrame } from '../movement/movementSystem';
import { createStandardEngine, type StandardInput } from './standardEngine';

// GE-SPAWN-01: the engine host starts at a spawn point, reports it, and can respawn.

const DT = 1 / 60;

class TestInput implements StandardInput {
  frame: MovementInputFrame = { move: { forward: 0, strafe: 0 } };
  walk(): void {
    this.frame = { move: { forward: 1, strafe: 0 } };
  }
  stop(): void {
    this.frame = { move: { forward: 0, strafe: 0 } };
  }
  poll(): MovementInputFrame {
    return this.frame;
  }
}

const SPAWN: CapabilityRequest = {
  id: 'gameplay.spawn',
  config: {
    points: [
      { id: 'spawn.steps', position: { x: 3, y: 0, z: 4 }, yaw: 0.5 },
      { id: 'spawn.pier', position: { x: -6, y: 0, z: 8 }, yaw: -1.2 },
    ],
    defaultId: 'spawn.steps',
  },
};

async function engine(
  requests: CapabilityRequest[],
  extra: { startSpawnId?: string; start?: { x: number; y: number; z: number }; yaw?: number } = {},
) {
  const input = new TestInput();
  const handle = await createStandardEngine({
    id: 'test-area',
    requests: [{ id: 'movement.locomotion' }, ...requests],
    input,
    ...(extra.startSpawnId ? { startSpawnId: extra.startSpawnId } : {}),
    ...(extra.start ? { startPosition: extra.start } : {}),
    ...(extra.yaw !== undefined ? { startYaw: extra.yaw } : {}),
  });
  const spawned: unknown[] = [];
  handle.runtime.events.on('PlayerSpawned' as never, ((e: unknown) => spawned.push(e)) as never);
  const tick = (seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += DT) handle.runtime.tick(DT);
  };
  return { handle, input, spawned, tick };
}

describe('engine spawn (GE-SPAWN-01)', () => {
  it('starts at the default spawn with its yaw and reports one START on the first step', async () => {
    const { handle, spawned, tick } = await engine([SPAWN]);
    expect(handle.controller.position.x).toBeCloseTo(3);
    expect(handle.controller.position.z).toBeCloseTo(4);
    expect(handle.controller.yaw).toBeCloseTo(0.5);
    expect(spawned).toEqual([]);
    tick(0.5);
    expect(spawned).toEqual([{ spawnId: 'spawn.steps', reason: 'START' }]);
    handle.dispose();
  });

  it('starts at startSpawnId, and at the default for an unknown id', async () => {
    const pier = await engine([SPAWN], { startSpawnId: 'spawn.pier' });
    expect(pier.handle.controller.position.x).toBeCloseTo(-6);
    expect(pier.handle.controller.yaw).toBeCloseTo(-1.2);
    pier.tick(DT);
    expect(pier.spawned).toEqual([{ spawnId: 'spawn.pier', reason: 'START' }]);
    pier.handle.dispose();

    const stale = await engine([SPAWN], { startSpawnId: 'spawn.gone' });
    expect(stale.handle.controller.position.x).toBeCloseTo(3);
    stale.handle.dispose();
  });

  it('an explicit startPosition wins and reports no spawn; startYaw wins over the spawn yaw', async () => {
    const explicit = await engine([SPAWN], { start: { x: 10, y: 0, z: 10 } });
    expect(explicit.handle.controller.position.x).toBeCloseTo(10);
    explicit.tick(0.2);
    expect(explicit.spawned).toEqual([]);
    explicit.handle.dispose();

    const yawed = await engine([SPAWN], { yaw: 2 });
    expect(yawed.handle.controller.yaw).toBeCloseTo(2);
    yawed.handle.dispose();
  });

  it('respawn puts the child at the spawn at once, stopped, and reports RESPAWN', async () => {
    const { handle, input, spawned, tick } = await engine([SPAWN]);
    input.walk();
    tick(1);
    expect(handle.controller.position.distanceTo({ x: 3, y: 0, z: 4 } as never)).toBeGreaterThan(1);
    input.stop();

    expect(handle.respawn('spawn.pier')).toBe(true);
    expect(handle.controller.position.x).toBeCloseTo(-6);
    expect(handle.controller.position.z).toBeCloseTo(8);
    expect(handle.controller.yaw).toBeCloseTo(-1.2);
    expect(spawned.at(-1)).toEqual({ spawnId: 'spawn.pier', reason: 'RESPAWN' });

    // Stopped: no drift from the walk before.
    tick(0.5);
    expect(handle.controller.position.x).toBeCloseTo(-6);
    expect(handle.controller.position.z).toBeCloseTo(8);

    // No id: the default point.
    expect(handle.respawn()).toBe(true);
    expect(handle.controller.position.x).toBeCloseTo(3);
    expect(spawned.filter((e) => (e as { reason: string }).reason === 'RESPAWN')).toHaveLength(2);
    handle.dispose();
  });

  it('without gameplay.spawn nothing changes: origin start, no event, respawn is false', async () => {
    const { handle, spawned, tick } = await engine([]);
    expect(handle.controller.position.x).toBe(0);
    expect(handle.controller.position.z).toBe(0);
    tick(0.2);
    expect(spawned).toEqual([]);
    expect(handle.respawn()).toBe(false);
    handle.dispose();
  });

  it('with gameplay.spawn at its defaults (no points) the host behaves as without it', async () => {
    const { handle, spawned, tick } = await engine([{ id: 'gameplay.spawn' }]);
    expect(handle.controller.position.x).toBe(0);
    tick(0.2);
    expect(spawned).toEqual([]);
    expect(handle.respawn('spawn.steps')).toBe(false);
    handle.dispose();
  });
});
