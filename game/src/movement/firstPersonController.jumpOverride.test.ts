import { describe, expect, it } from 'vitest';
import { FirstPersonController, type MoveInput } from './firstPersonController';
import { DEFAULT_JUMP_CONFIGURATION } from './jumpConfiguration';

const STILL: MoveInput = { forward: 0, strafe: 0 };
const FRAME = 1 / 60;

function apexOfJump(c: FirstPersonController): number {
  c.pressJump();
  let apex = 0;
  for (let i = 0; i < 240; i += 1) {
    c.update(FRAME, STILL);
    apex = Math.max(apex, c.position.y);
    if (i > 5 && c.grounded) break;
  }
  return apex;
}

describe('jump height override (TR2 ER-04)', () => {
  it('without an override the jump is the configured one', () => {
    const c = new FirstPersonController({});
    expect(c.effectiveJumpHeight).toBe(DEFAULT_JUMP_CONFIGURATION.jumpHeight);
    expect(apexOfJump(c)).toBeLessThanOrEqual(DEFAULT_JUMP_CONFIGURATION.jumpHeight + 0.02);
  });

  it('an override raises the next jump and clearing it restores the configured one', () => {
    const c = new FirstPersonController({});
    expect(c.setJumpHeightOverride(2)).toBe(true);
    expect(apexOfJump(c)).toBeGreaterThan(1.85);
    c.setJumpHeightOverride(null);
    expect(c.effectiveJumpHeight).toBe(DEFAULT_JUMP_CONFIGURATION.jumpHeight);
    expect(apexOfJump(c)).toBeLessThanOrEqual(DEFAULT_JUMP_CONFIGURATION.jumpHeight + 0.02);
  });

  it('blends by weight and enforces the 0.2 to 2.5 limits', () => {
    const c = new FirstPersonController({});
    expect(c.setJumpHeightOverride(2, 0.5)).toBe(true);
    expect(c.effectiveJumpHeight).toBeCloseTo(1.6, 6);
    for (const bad of [0.19, 2.51, Number.NaN, Infinity]) {
      expect(c.setJumpHeightOverride(bad)).toBe(false);
    }
    expect(c.setJumpHeightOverride(1, 1.1)).toBe(false);
    expect(c.setJumpHeightOverride(1, -0.1)).toBe(false);
    // Rejected values change nothing.
    expect(c.effectiveJumpHeight).toBeCloseTo(1.6, 6);
    expect(c.setJumpHeightOverride(0.2)).toBe(true);
    expect(c.setJumpHeightOverride(2.5)).toBe(true);
  });
});
