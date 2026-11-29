import { describe, expect, it } from 'vitest';
import {
  DEFAULT_JUMP_CONFIGURATION,
  DEFAULT_JUMP_CUT_CONFIGURATION,
  JUMP_CUT_LIMITS,
  JUMP_LIMITS,
  jumpLaunchSpeed,
  resolveJumpConfiguration,
  validateMovementSpec,
} from './jumpConfiguration';

describe('jump configuration (LAI-JMP-01)', () => {
  it('defaults to jumping on, no double jump, with forgiving windows', () => {
    expect(DEFAULT_JUMP_CONFIGURATION).toMatchObject({
      enabled: true,
      allowDoubleJump: false,
    });
    expect(DEFAULT_JUMP_CONFIGURATION.coyoteTimeMs).toBeGreaterThan(0);
    expect(DEFAULT_JUMP_CONFIGURATION.jumpBufferMs).toBeGreaterThan(0);
  });

  it('clears a 0.9 m barrel by default', () => {
    expect(DEFAULT_JUMP_CONFIGURATION.jumpHeight).toBeGreaterThan(0.9);
  });

  it('resolves to the defaults when a location says nothing', () => {
    expect(resolveJumpConfiguration(undefined)).toEqual(DEFAULT_JUMP_CONFIGURATION);
    expect(resolveJumpConfiguration(null)).toEqual(DEFAULT_JUMP_CONFIGURATION);
    expect(resolveJumpConfiguration({})).toEqual(DEFAULT_JUMP_CONFIGURATION);
  });

  it('overrides only the fields a location names', () => {
    const resolved = resolveJumpConfiguration({ jumpHeight: 0.9, enabled: false });
    expect(resolved).toEqual({ ...DEFAULT_JUMP_CONFIGURATION, jumpHeight: 0.9, enabled: false });
  });

  it('clamps out-of-range numbers and ignores non-finite or mistyped values', () => {
    const resolved = resolveJumpConfiguration({
      jumpHeight: 50,
      gravity: Number.NaN,
      airControl: -1,
      allowDoubleJump: 'yes' as unknown as boolean,
    });
    expect(resolved.jumpHeight).toBe(JUMP_LIMITS.jumpHeight.max);
    expect(resolved.gravity).toBe(DEFAULT_JUMP_CONFIGURATION.gravity);
    expect(resolved.airControl).toBe(0);
    expect(resolved.allowDoubleJump).toBe(false);
  });

  it('computes launch speed as sqrt(2gh)', () => {
    expect(jumpLaunchSpeed({ jumpHeight: 2, gravity: 9 })).toBeCloseTo(6);
  });

  describe('validateMovementSpec', () => {
    it('accepts an absent or well-formed movement block', () => {
      expect(validateMovementSpec(undefined)).toEqual([]);
      expect(validateMovementSpec({})).toEqual([]);
      expect(validateMovementSpec({ jump: { enabled: false, jumpHeight: 0.9 } })).toEqual([]);
    });

    it('reports typos, wrong types and out-of-range values by path', () => {
      expect(
        validateMovementSpec({
          jump: { jumpHieght: 1, enabled: 'no', gravity: 500, coyoteTimeMs: 'a' },
          run: true,
        }),
      ).toEqual([
        { path: 'movement.run', message: 'is not a movement setting' },
        { path: 'movement.jump.jumpHieght', message: 'is not a jump setting' },
        { path: 'movement.jump.enabled', message: 'must be true or false' },
        { path: 'movement.jump.gravity', message: 'must be between 5 and 80' },
        { path: 'movement.jump.coyoteTimeMs', message: 'must be a number' },
      ]);
    });

    it('rejects a movement block that is not an object', () => {
      expect(validateMovementSpec([])).toEqual([
        { path: 'movement', message: 'must be an object' },
      ]);
      expect(validateMovementSpec({ jump: 3 })).toEqual([
        { path: 'movement.jump', message: 'must be an object' },
      ]);
    });
  });
});

describe('jump cut configuration (TR2 ER-05)', () => {
  it('is off by default, with a gentle cut, a 0.4 m minimum hop and no extra fall gravity', () => {
    expect(DEFAULT_JUMP_CONFIGURATION.jumpCut).toEqual({
      enabled: false,
      cutFactor: 0.4,
      minHopMetres: 0.4,
      fallGravityScale: 1,
    });
    expect(resolveJumpConfiguration().jumpCut).toEqual(DEFAULT_JUMP_CUT_CONFIGURATION);
  });

  it('resolves to a fresh block, so one location never edits another or the defaults', () => {
    const a = resolveJumpConfiguration({ jumpCut: { enabled: true } });
    a.jumpCut.cutFactor = 0.9;
    expect(resolveJumpConfiguration().jumpCut.cutFactor).toBe(0.4);
    expect(DEFAULT_JUMP_CUT_CONFIGURATION.cutFactor).toBe(0.4);
    expect(resolveJumpConfiguration().jumpCut.enabled).toBe(false);
  });

  it('overrides field by field and clamps into the limits', () => {
    const resolved = resolveJumpConfiguration({
      jumpCut: { enabled: true, cutFactor: 5, fallGravityScale: 0.2, minHopMetres: Number.NaN },
    });
    expect(resolved.jumpCut).toEqual({
      enabled: true,
      cutFactor: JUMP_CUT_LIMITS.cutFactor.max,
      minHopMetres: 0.4,
      fallGravityScale: JUMP_CUT_LIMITS.fallGravityScale.min,
    });
  });

  it('never lets the minimum hop exceed the jump height', () => {
    const resolved = resolveJumpConfiguration({
      jumpHeight: 0.3,
      jumpCut: { enabled: true, minHopMetres: 0.9 },
    });
    expect(resolved.jumpCut.minHopMetres).toBe(0.3);
  });

  it('keeps jumpHeight as the full height whether or not jump cut is on', () => {
    expect(resolveJumpConfiguration({ jumpCut: { enabled: true } }).jumpHeight).toBe(
      DEFAULT_JUMP_CONFIGURATION.jumpHeight,
    );
  });

  it('accepts a valid block and reports readable problems', () => {
    expect(
      validateMovementSpec({
        jump: {
          jumpCut: { enabled: true, cutFactor: 0.5, minHopMetres: 0.4, fallGravityScale: 1.5 },
        },
      }),
    ).toEqual([]);
    expect(
      validateMovementSpec({
        jump: {
          jumpCut: {
            enabled: 'yes',
            cutFactor: 0,
            fallGravityScale: 9,
            minHopMetres: 'low',
            cutFactr: 1,
          },
        },
      }),
    ).toEqual([
      { path: 'movement.jump.jumpCut.enabled', message: 'must be true or false' },
      { path: 'movement.jump.jumpCut.cutFactor', message: 'must be between 0.1 and 1' },
      { path: 'movement.jump.jumpCut.fallGravityScale', message: 'must be between 1 and 3' },
      { path: 'movement.jump.jumpCut.minHopMetres', message: 'must be a number' },
      { path: 'movement.jump.jumpCut.cutFactr', message: 'is not a jump cut setting' },
    ]);
    expect(validateMovementSpec({ jump: { jumpCut: true } })).toEqual([
      { path: 'movement.jump.jumpCut', message: 'must be an object' },
    ]);
  });

  it('rejects a minimum hop higher than the jump', () => {
    expect(
      validateMovementSpec({ jump: { jumpHeight: 0.3, jumpCut: { minHopMetres: 0.5 } } }),
    ).toEqual([
      {
        path: 'movement.jump.jumpCut.minHopMetres',
        message: 'must not be higher than the jump itself (jumpHeight 0.3)',
      },
    ]);
    // Against the default 1.2 m jump, 0.5 m is fine.
    expect(validateMovementSpec({ jump: { jumpCut: { minHopMetres: 0.5 } } })).toEqual([]);
  });
});
