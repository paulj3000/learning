import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FirstPersonController, type MoveInput, type MovementEvent } from './firstPersonController';
import {
  DEFAULT_JUMP_CONFIGURATION,
  type JumpConfigurationOverride,
  jumpLaunchSpeed,
} from './jumpConfiguration';

const STILL: MoveInput = { forward: 0, strafe: 0 };
const FRAME = 1 / 60;

const CUT: JumpConfigurationOverride = { jumpCut: { enabled: true } };

function peak(c: FirstPersonController, frames = 240): { apex: number; airtime: number } {
  let apex = 0;
  let airtime = 0;
  for (let i = 0; i < frames; i += 1) {
    c.update(FRAME, STILL);
    airtime += FRAME;
    apex = Math.max(apex, c.position.y);
    if (c.grounded) break;
  }
  return { apex, airtime };
}

/** A tap: press and release before the first step. */
function tap(c: FirstPersonController): void {
  c.pressJump();
  c.releaseJump();
}

describe('jump cut (TR2 ER-05)', () => {
  it('a hold gives exactly the full jump', () => {
    const c = new FirstPersonController({ jump: CUT });
    c.pressJump();
    const { apex } = peak(c);
    expect(apex).toBeGreaterThan(DEFAULT_JUMP_CONFIGURATION.jumpHeight * 0.97);
    expect(apex).toBeLessThanOrEqual(DEFAULT_JUMP_CONFIGURATION.jumpHeight + 0.02);
  });

  it('a hold with jump cut on matches the same hold with it off, frame for frame', () => {
    const off = new FirstPersonController();
    const on = new FirstPersonController({ jump: CUT });
    off.pressJump();
    on.pressJump();
    for (let i = 0; i < 60; i += 1) {
      off.update(FRAME, STILL);
      on.update(FRAME, STILL);
      expect(on.position.y).toBeCloseTo(off.position.y, 10);
    }
  });

  it('a tap gives a short hop, at least the minimum and lower than the full jump', () => {
    const c = new FirstPersonController({ jump: CUT });
    tap(c);
    const { apex } = peak(c);
    expect(apex).toBeGreaterThanOrEqual(0.4 - 0.01);
    expect(apex).toBeLessThan(DEFAULT_JUMP_CONFIGURATION.jumpHeight * 0.6);
  });

  it('the minimum hop is honoured when the cut would go lower', () => {
    const c = new FirstPersonController({
      jump: { jumpCut: { enabled: true, cutFactor: 0.1, minHopMetres: 0.5 } },
    });
    tap(c);
    expect(peak(c).apex).toBeGreaterThanOrEqual(0.5 - 0.01);
  });

  it('a release partway up still reaches the minimum hop and no more than the full jump', () => {
    const c = new FirstPersonController({ jump: CUT });
    c.pressJump();
    for (let i = 0; i < 4; i += 1) c.update(FRAME, STILL);
    c.releaseJump();
    const { apex } = peak(c);
    expect(apex).toBeGreaterThanOrEqual(0.4 - 0.01);
    expect(apex).toBeLessThan(DEFAULT_JUMP_CONFIGURATION.jumpHeight);
  });

  it('a release while falling changes nothing', () => {
    const held = new FirstPersonController({ jump: CUT });
    const released = new FirstPersonController({ jump: CUT });
    held.pressJump();
    released.pressJump();
    for (let i = 0; i < 25; i += 1) {
      held.update(FRAME, STILL);
      released.update(FRAME, STILL);
    }
    expect(released.verticalVelocity).toBeLessThan(0);
    released.releaseJump();
    for (let i = 0; i < 10; i += 1) {
      held.update(FRAME, STILL);
      released.update(FRAME, STILL);
      expect(released.position.y).toBeCloseTo(held.position.y, 10);
    }
  });

  it('a release is not remembered for the next jump: a fresh press holds again', () => {
    const c = new FirstPersonController({ jump: CUT });
    tap(c);
    peak(c);
    c.pressJump();
    expect(peak(c).apex).toBeGreaterThan(DEFAULT_JUMP_CONFIGURATION.jumpHeight * 0.97);
  });

  it('input that never reports a release behaves as held (no cut)', () => {
    const c = new FirstPersonController({ jump: CUT });
    c.pressJump();
    expect(peak(c).apex).toBeGreaterThan(DEFAULT_JUMP_CONFIGURATION.jumpHeight * 0.97);
  });

  it('cuts a coyote jump the same way', () => {
    const ledge = new Box3(new Vector3(-2, 0, -2), new Vector3(2, 1, 1));
    const c = new FirstPersonController({
      startPosition: new Vector3(0, 1, 0),
      colliders: [ledge],
      jumpableColliders: new Set([ledge]),
      acceleration: 1000,
      jump: CUT,
    });
    const events: MovementEvent[] = [];
    // Walk off the far edge, then jump inside coyote time.
    for (let i = 0; i < 120 && c.grounded; i += 1) c.update(FRAME, { forward: 1, strafe: 0 });
    expect(c.grounded).toBe(false);
    c.consumeEvents();
    tap(c);
    c.update(FRAME, STILL);
    events.push(...c.consumeEvents());
    expect(events.some((e) => e.type === 'JUMPED' && e.fromCoyote)).toBe(true);
    const start = c.position.y;
    let apex = start;
    for (let i = 0; i < 60; i += 1) {
      c.update(FRAME, STILL);
      apex = Math.max(apex, c.position.y);
    }
    expect(apex - start).toBeLessThan(DEFAULT_JUMP_CONFIGURATION.jumpHeight * 0.6);
  });

  it('cuts a buffered jump the same way', () => {
    const c = new FirstPersonController({ jump: CUT, startPosition: new Vector3(0, 1, 0) });
    // Falling; press and release just before landing.
    for (let i = 0; i < 10; i += 1) c.update(FRAME, STILL);
    tap(c);
    let buffered = false;
    let apex = 0;
    let landedAt = -1;
    for (let i = 0; i < 120; i += 1) {
      c.update(FRAME, STILL);
      for (const e of c.consumeEvents()) {
        if (e.type === 'JUMPED' && e.buffered) buffered = true;
      }
      if (buffered && landedAt < 0) landedAt = c.position.y;
      if (buffered) apex = Math.max(apex, c.position.y);
    }
    expect(buffered).toBe(true);
    expect(apex).toBeLessThan(DEFAULT_JUMP_CONFIGURATION.jumpHeight * 0.6);
    expect(apex).toBeGreaterThanOrEqual(0.4 - 0.01);
  });

  it('cuts an air jump too, each jump on its own (documented)', () => {
    const c = new FirstPersonController({
      jump: { allowDoubleJump: true, jumpCut: { enabled: true } },
    });
    c.pressJump();
    for (let i = 0; i < 20; i += 1) c.update(FRAME, STILL);
    c.pressJump();
    c.releaseJump();
    c.update(FRAME, STILL);
    const start = c.position.y;
    let apex = start;
    for (let i = 0; i < 80; i += 1) {
      c.update(FRAME, STILL);
      apex = Math.max(apex, c.position.y);
    }
    expect(apex - start).toBeLessThan(DEFAULT_JUMP_CONFIGURATION.jumpHeight * 0.6);
  });

  it('never cuts a bounce-pad launch, even with Jump released', () => {
    const plain = new FirstPersonController({ jump: CUT });
    const cut = new FirstPersonController({ jump: CUT });
    plain.launch(2);
    cut.launch(2);
    cut.releaseJump();
    for (let i = 0; i < 60; i += 1) {
      plain.update(FRAME, STILL);
      cut.update(FRAME, STILL);
      expect(cut.position.y).toBeCloseTo(plain.position.y, 10);
    }
  });

  it('a launch after a held-then-released jump is not cut', () => {
    const c = new FirstPersonController({ jump: CUT });
    c.pressJump();
    c.update(FRAME, STILL);
    c.launch(2);
    c.releaseJump();
    expect(peak(c).apex).toBeGreaterThan(1.8);
  });

  describe('fallGravityScale', () => {
    const fall = (jump: JumpConfigurationOverride) => {
      const c = new FirstPersonController({ jump, startPosition: new Vector3(0, 3, 0) });
      let t = 0;
      do {
        c.update(FRAME, STILL);
        t += FRAME;
      } while (!c.grounded && t < 5);
      return t;
    };

    it('shortens a fall when jump cut is on', () => {
      const normal = fall(CUT);
      const fast = fall({ jumpCut: { enabled: true, fallGravityScale: 2 } });
      expect(fast).toBeLessThan(normal * 0.85);
    });

    it('does nothing while jump cut is off', () => {
      const normal = fall({});
      const scaled = fall({ jumpCut: { enabled: false, fallGravityScale: 2 } });
      expect(scaled).toBe(normal);
    });

    it('leaves the rise alone', () => {
      const c = new FirstPersonController({
        jump: { jumpCut: { enabled: true, fallGravityScale: 3 } },
      });
      c.pressJump();
      expect(peak(c).apex).toBeGreaterThan(DEFAULT_JUMP_CONFIGURATION.jumpHeight * 0.97);
    });
  });

  describe('default configuration is unchanged', () => {
    it("jump cut is off by default and the default jump apex and airtime are today's", () => {
      expect(DEFAULT_JUMP_CONFIGURATION.jumpCut.enabled).toBe(false);
      expect(DEFAULT_JUMP_CONFIGURATION.jumpCut.fallGravityScale).toBe(1);
      const c = new FirstPersonController();
      c.pressJump();
      const { apex, airtime } = peak(c);
      // Apex of v = sqrt(2gh) under substepped gravity, airtime about 2v/g.
      expect(apex).toBeGreaterThan(1.16);
      expect(apex).toBeLessThanOrEqual(1.22);
      const ideal =
        (2 * jumpLaunchSpeed(DEFAULT_JUMP_CONFIGURATION)) / DEFAULT_JUMP_CONFIGURATION.gravity;
      expect(Math.abs(airtime - ideal)).toBeLessThan(0.05);
    });

    it('a release changes nothing while jump cut is off', () => {
      const a = new FirstPersonController();
      const b = new FirstPersonController();
      a.pressJump();
      b.pressJump();
      b.releaseJump();
      for (let i = 0; i < 60; i += 1) {
        a.update(FRAME, STILL);
        b.update(FRAME, STILL);
        expect(b.position.y).toBe(a.position.y);
      }
    });
  });
});
