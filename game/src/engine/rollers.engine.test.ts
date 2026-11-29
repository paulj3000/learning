import { describe, expect, it } from 'vitest';
import type { CapabilityRequest } from '../core/capabilities';
import type { MovementInputFrame } from '../movement/movementSystem';
import { createStandardEngine, type StandardInput } from './standardEngine';

const DT = 1 / 60;
const FORWARD = Math.PI / 2; // the controller's +x

class TestInput implements StandardInput {
  frame: MovementInputFrame = { move: { forward: 0, strafe: 0 } };
  poll(): MovementInputFrame {
    return this.frame;
  }
}

const CHECKPOINTS: CapabilityRequest = {
  id: 'gameplay.checkpoints',
  config: {
    checkpoints: [
      {
        id: 'cp.alcove',
        courseId: 'ravine',
        position: { x: -3, y: 0, z: 6 },
        yaw: FORWARD,
        label: 'the alcove',
      },
    ],
  },
};

/** A 12 m lane along +x from x = -6 at 2 m/s: the log reaches x = 0 five seconds in. */
const roller = (extra: Record<string, unknown> = {}) => ({
  id: 'log.a',
  start: { x: -6, y: 0, z: 0 },
  path: [{ x: 12, y: 0, z: 0 }],
  speed: 2,
  radius: 0.3,
  width: 3,
  telegraphSeconds: 2,
  restSeconds: 0,
  checkpointId: 'cp.alcove',
  messageKey: 'hazard.log.bump',
  ...extra,
});

async function run(rollers: unknown[]) {
  const handle = await createStandardEngine({
    id: 'ravine-area',
    requests: [
      { id: 'movement.locomotion' },
      CHECKPOINTS,
      { id: 'gameplay.rollers', config: { rollers } },
    ],
    input: new TestInput(),
    startPosition: { x: 0, y: 0, z: 0 },
    startYaw: FORWARD,
  });
  const seen: { name: string; payload: unknown; at: number }[] = [];
  let elapsed = 0;
  handle.runtime.events.onAny((name, payload) => {
    if (/^(Roller|PlayerRecovered)/.test(name)) seen.push({ name, payload, at: elapsed });
  });
  const tick = (seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += DT) {
      elapsed += DT;
      handle.runtime.tick(DT);
    }
  };
  return { handle, seen, tick };
}

describe('rolling movers with the real controller', () => {
  it('a log that reaches the child recovers them once to the alcove, after its telegraph', async () => {
    const { handle, seen, tick } = await run([roller()]);
    tick(9);
    const names = seen.map((e) => e.name);
    expect(names.filter((n) => n === 'PlayerRecovered')).toHaveLength(1);
    expect(names.indexOf('RollerTelegraphed')).toBeLessThan(names.indexOf('RollerStarted'));
    expect(names.indexOf('RollerStarted')).toBeLessThan(names.indexOf('PlayerRecovered'));
    const telegraphed = seen.find((e) => e.name === 'RollerTelegraphed')!;
    const started = seen.find((e) => e.name === 'RollerStarted')!;
    expect(started.at - telegraphed.at).toBeGreaterThanOrEqual(1.5);
    expect(seen.find((e) => e.name === 'PlayerRecovered')!.payload).toEqual({
      reason: 'HAZARD',
      checkpointId: 'cp.alcove',
      hazardId: 'log.a',
    });
    // Standing in the alcove, clear of the lane: later logs do not touch the child again.
    expect(handle.controller.position.x).toBeCloseTo(-3, 1);
    expect(handle.controller.position.z).toBeCloseTo(6, 1);
    tick(25);
    expect(seen.filter((e) => e.name === 'PlayerRecovered')).toHaveLength(1);
    handle.dispose();
  });

  it('a disabled log never touches the child', async () => {
    const { handle, seen, tick } = await run([roller({ enabled: false })]);
    tick(14);
    expect(seen).toEqual([]);
    expect(handle.controller.position.x).toBeCloseTo(0, 1);
    handle.dispose();
  });

  it('two runs of the same schedule produce the same events at the same times', async () => {
    const a = await run([roller()]);
    const b = await run([roller()]);
    a.tick(20);
    b.tick(20);
    expect(b.seen).toEqual(a.seen);
    a.handle.dispose();
    b.handle.dispose();
  });
});
