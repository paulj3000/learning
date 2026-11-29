import { describe, expect, it } from 'vitest';
import type { CapabilityRequest } from '../core/capabilities';
import type { MovementInputFrame } from '../movement/movementSystem';
import { createStandardEngine, type StandardInput } from './standardEngine';

const DT = 1 / 60;
const FORWARD = Math.PI / 2; // the controller's +x

class TestInput implements StandardInput {
  frame: MovementInputFrame = { move: { forward: 0, strafe: 0 } };
  walk(): void {
    this.frame = { move: { forward: 1, strafe: 0 } };
  }
  stop(): void {
    this.frame = { move: { forward: 0, strafe: 0 } };
  }
  jump(): void {
    this.frame = { ...this.frame, jumpPressed: true };
  }
  poll(): MovementInputFrame {
    const current = this.frame;
    this.frame = { ...this.frame, jumpPressed: false };
    return current;
  }
}

const LOCOMOTION: CapabilityRequest = { id: 'movement.locomotion' };
const JUMP: CapabilityRequest = { id: 'movement.jump' };

async function run(requests: CapabilityRequest[], start = { x: 0, y: 0, z: 0 }) {
  const input = new TestInput();
  const handle = await createStandardEngine({
    id: 'targets-area',
    requests: [LOCOMOTION, ...requests],
    input,
    startPosition: start,
    startYaw: FORWARD,
  });
  const seen: { name: string; payload: unknown }[] = [];
  handle.runtime.events.onAny((name, payload) => {
    if (/^Player(LandedOn|BouncedFrom|BumpedHead)$/.test(name)) seen.push({ name, payload });
  });
  const tick = (seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += DT) handle.runtime.tick(DT);
  };
  return { handle, input, seen, tick };
}

const stone = (id: string, x: number, topY: number, extra: Record<string, unknown> = {}) => ({
  id,
  position: { x, y: topY - 0.2, z: 0 },
  size: { x: 2, y: 0.2, z: 2 },
  route: 'OPTIONAL',
  ...extra,
});

describe('target commits with the real controller', () => {
  it('walking up onto a low target commits once after the dwell', async () => {
    const { handle, input, seen, tick } = await run([
      { id: 'gameplay.platforms', config: { platforms: [stone('stone', 3, 0.2)] } },
      {
        id: 'gameplay.targets',
        config: { targets: [{ entityId: 'stone.a', platformId: 'stone', via: ['LAND'] }] },
      },
    ]);
    input.walk();
    tick(0.6);
    input.stop();
    tick(1.5);
    expect(handle.controller.position.y).toBeCloseTo(0.2, 2);
    expect(seen).toEqual([
      {
        name: 'PlayerLandedOn',
        payload: { entityId: 'stone.a', platformId: 'stone', commitMethod: 'LAND' },
      },
    ]);
    handle.dispose();
  });

  it('a jump onto a high target commits after the dwell, not before', async () => {
    const { handle, input, seen, tick } = await run(
      [
        JUMP,
        { id: 'gameplay.platforms', config: { platforms: [stone('high', 2.2, 0.8)] } },
        {
          id: 'gameplay.targets',
          config: {
            commitDwellSeconds: 0.8,
            targets: [{ entityId: 'high.a', platformId: 'high', via: ['LAND'] }],
          },
        },
      ],
      { x: 0.5, y: 0, z: 0 },
    );
    input.walk();
    input.jump();
    tick(0.3);
    input.stop();
    tick(1);
    expect(handle.controller.position.y).toBeCloseTo(0.8, 2);
    const early = seen.length;
    tick(0.3);
    expect(seen.length).toBe(early);
    tick(1.5);
    expect(seen.map((e) => e.name)).toEqual(['PlayerLandedOn']);
    handle.dispose();
  });

  it('a platform that slides under a standing child commits nothing', async () => {
    const { handle, seen, tick } = await run([
      {
        id: 'gameplay.platforms',
        config: {
          platforms: [
            stone('raft', -3, 0.2, {
              moving: {
                path: [{ x: 3, y: 0, z: 0 }],
                mode: 'ONCE',
                speed: 1,
                pauseSeconds: 0,
              },
            }),
          ],
        },
      },
      {
        id: 'gameplay.targets',
        config: { targets: [{ entityId: 'raft.a', platformId: 'raft', via: ['LAND'] }] },
      },
    ]);
    tick(5);
    expect(handle.controller.position.y).toBeCloseTo(0.2, 1);
    expect(seen).toEqual([]);
    handle.dispose();
  });

  it('a head bump under a BUMP target emits PlayerBumpedHead, and a plain ceiling nothing', async () => {
    const { handle, input, seen, tick } = await run(
      [
        JUMP,
        {
          id: 'gameplay.platforms',
          config: {
            platforms: [
              {
                id: 'bell',
                position: { x: 0, y: 2.1, z: 0 },
                size: { x: 2, y: 0.3, z: 2 },
                route: 'OPTIONAL',
              },
            ],
          },
        },
        {
          id: 'gameplay.targets',
          config: { targets: [{ entityId: 'bell.a', platformId: 'bell', via: ['BUMP'] }] },
        },
      ],
      { x: 0, y: 0, z: 0 },
    );
    input.jump();
    tick(1.5);
    expect(seen).toEqual([
      { name: 'PlayerBumpedHead', payload: { entityId: 'bell.a', platformId: 'bell' } },
    ]);
    handle.dispose();
  });
});
