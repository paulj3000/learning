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
  poll(): MovementInputFrame {
    return this.frame;
  }
}

const requests = (recovery: 'LATEST_CHECKPOINT' | 'NEAREST_POINT'): CapabilityRequest[] => [
  { id: 'movement.locomotion' },
  {
    id: 'gameplay.checkpoints',
    config: {
      checkpoints: [
        {
          id: 'old-dock',
          courseId: 'creek',
          position: { x: 0, y: 0, z: 0 },
          yaw: FORWARD,
          label: 'the old dock',
        },
      ],
    },
  },
  {
    id: 'gameplay.hazards',
    config: {
      recovery,
      recoveryPoints:
        recovery === 'LATEST_CHECKPOINT'
          ? []
          : [
              {
                id: 'bank-post',
                afterCheckpointId: 'old-dock',
                position: { x: 4, y: 0, z: 0 },
                yaw: FORWARD,
                label: 'the bank post',
              },
            ],
      hazards: [
        {
          id: 'creek',
          kind: 'WATER',
          surface: 'WATER',
          rect: { minX: 5, maxX: 8, minZ: -3, maxZ: 3 },
          checkpointId: 'old-dock',
          messageKey: 'hazard.creek.splash',
        },
      ],
    },
  },
];

async function walkIntoCreek(recovery: 'LATEST_CHECKPOINT' | 'NEAREST_POINT') {
  const input = new TestInput();
  const handle = await createStandardEngine({
    id: 'creek-area',
    requests: requests(recovery),
    input,
    startPosition: { x: 0, y: 0, z: 0 },
    startYaw: FORWARD,
  });
  const splashes: unknown[] = [];
  const recovered: unknown[] = [];
  const requested: { position: { x: number } }[] = [];
  handle.runtime.events.on(
    'PlayerEnteredWater' as never,
    ((e: unknown) => splashes.push(e)) as never,
  );
  handle.runtime.events.on(
    'PlayerRecovered' as never,
    ((e: unknown) => recovered.push(e)) as never,
  );
  handle.runtime.events.on(
    'HazardRecoveryRequested' as never,
    ((e: { position: { x: number } }) => requested.push(e)) as never,
  );
  input.walk();
  for (let i = 0; i < 400 && recovered.length === 0; i += 1) {
    handle.runtime.tick(DT);
  }
  input.stop();
  for (let i = 0; i < 30; i += 1) {
    handle.runtime.tick(DT);
  }
  return { handle, splashes, recovered, requested };
}

describe('water recovery with the real controller', () => {
  it('NEAREST_POINT: walking into the creek splashes once and returns the child to the nearer bank post', async () => {
    const { handle, splashes, recovered, requested } = await walkIntoCreek('NEAREST_POINT');
    expect(splashes).toHaveLength(1);
    expect(splashes[0]).toMatchObject({ hazardId: 'creek' });
    expect(recovered).toEqual([{ reason: 'HAZARD', checkpointId: 'old-dock', hazardId: 'creek' }]);
    expect(requested[0]).toMatchObject({ position: { x: 4 }, recoveryPointId: 'bank-post' });
    expect(Math.abs(handle.controller.position.x - 4)).toBeLessThan(0.1);
    handle.dispose();
  });

  it('the default recovers to the checkpoint exactly as before, still with one splash', async () => {
    const { handle, splashes, recovered, requested } = await walkIntoCreek('LATEST_CHECKPOINT');
    expect(splashes).toHaveLength(1);
    expect(recovered).toEqual([{ reason: 'HAZARD', checkpointId: 'old-dock', hazardId: 'creek' }]);
    expect(requested[0]).toMatchObject({ position: { x: 0 } });
    expect(Math.abs(handle.controller.position.x)).toBeLessThan(0.1);
    handle.dispose();
  });
});
