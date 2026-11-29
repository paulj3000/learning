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
const COLLECTIBLES: CapabilityRequest = {
  id: 'gameplay.collectibles',
  config: { collectibles: [{ id: 'pickup.coconut', position: { x: 0, y: 0, z: 0 } }] },
};
const ABILITIES: CapabilityRequest = {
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
};

async function run(requests: CapabilityRequest[]) {
  const input = new TestInput();
  const handle = await createStandardEngine({
    id: 'abilities-area',
    requests: [LOCOMOTION, JUMP, ...requests],
    input,
    startPosition: { x: 0, y: 0, z: 0 },
    startYaw: FORWARD,
  });
  const seen: { name: string; payload: unknown }[] = [];
  handle.runtime.events.onAny((name, payload) => {
    if (/^Ability/.test(name)) seen.push({ name, payload });
  });
  const tick = (seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += DT) handle.runtime.tick(DT);
  };
  /** Presses jump and returns the peak height reached above take-off. */
  const jumpPeak = () => {
    const base = handle.controller.position.y;
    input.jump();
    let peak = base;
    for (let i = 0; i < 120; i += 1) {
      handle.runtime.tick(DT);
      peak = Math.max(peak, handle.controller.position.y);
    }
    return peak - base;
  };
  return { handle, input, seen, tick, jumpPeak };
}

describe('zone abilities with the real controller', () => {
  it('jumps higher inside the zone and normally outside it', async () => {
    const { handle, input, seen, tick, jumpPeak } = await run([COLLECTIBLES, ABILITIES]);
    // The child starts on the pickup, inside the zone: granted and active.
    tick(0.2);
    expect(seen.map((e) => e.name)).toEqual(['AbilityGained']);
    expect(handle.controller.effectiveJumpHeight).toBeCloseTo(2, 5);
    expect(jumpPeak()).toBeGreaterThan(1.85);
    expect(jumpPeak()).toBeLessThan(2.1);

    // Walk out of the zone (x > 5) and wait for the fade.
    input.walk();
    tick(2);
    input.stop();
    tick(0.8);
    expect(handle.controller.position.x).toBeGreaterThan(5);
    expect(seen.map((e) => e.name)).toEqual(['AbilityGained', 'AbilityEnded']);
    expect(handle.controller.effectiveJumpHeight).toBeCloseTo(handle.controller.jump.jumpHeight, 5);
    const normal = jumpPeak();
    expect(normal).toBeGreaterThan(1.05);
    expect(normal).toBeLessThan(1.3);
    handle.dispose();
  });

  it('is unchanged without the capability: the default jump', async () => {
    const { handle, tick, jumpPeak } = await run([COLLECTIBLES]);
    tick(0.2);
    expect(handle.controller.effectiveJumpHeight).toBe(1.2);
    const peak = jumpPeak();
    expect(peak).toBeGreaterThan(1.05);
    expect(peak).toBeLessThan(1.3);
    handle.dispose();
  });

  it('a hazard recovery ends the override and the jump is normal at the respawn', async () => {
    const { handle, tick, seen, jumpPeak } = await run([COLLECTIBLES, ABILITIES]);
    tick(0.2);
    handle.runtime.events.emit(
      'HazardRecoveryRequested' as never,
      {
        hazardId: 'h',
        hazardKind: 'WATER',
        reason: 'HAZARD',
        checkpointId: null,
        position: { x: 20, y: 0, z: 0 },
        yaw: 0,
        messageKey: 'm',
      } as never,
    );
    tick(0.1);
    expect(seen.map((e) => e.name)).toContain('AbilityEnded');
    expect(handle.controller.effectiveJumpHeight).toBeCloseTo(1.2, 5);
    expect(jumpPeak()).toBeLessThan(1.3);
    handle.dispose();
  });
});
