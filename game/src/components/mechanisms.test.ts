import { describe, expect, it } from 'vitest';
import { REDUCED_MOTION_SPEED_SCALE, signalBoard } from './common';
import {
  bodyOverlapsBox,
  MECHANISM_LIMITS,
  mechanismBoxesAt,
  mechanismSweptBoxes,
  MechanismsService,
  rotateQuarter,
  validateMechanismsConfig,
  type MechanismSpec,
} from './mechanisms';
import { registerGameplayComponents, validateGameplayLayout } from './registerGameplayComponents';
import { createHarness } from './testHarness';
import { TriggersService } from './triggers';

const harness = () => createHarness(registerGameplayComponents);

/** A 4 m x 1 m block whose centre is 2 m east of the pivot: an arm that turns about (0, 0, 0). */
const arm = {
  id: 'temple.arm',
  kind: 'ROTATE',
  pivot: { x: 0, y: 0, z: 0 },
  parts: [{ offset: { x: 2, y: 0, z: 0 }, size: { x: 4, y: 2, z: 1 } }],
  advanceSignalId: 'lever.arm',
  stepSeconds: 0.5,
};

/** A bookcase that slides 3 m along +x when its switch is on. */
const shelf = {
  id: 'castle.shelf',
  kind: 'SLIDE',
  pivot: { x: 20, y: 0, z: 0 },
  parts: [{ size: { x: 2, y: 3, z: 0.5 } }],
  stops: [
    { x: 0, y: 0, z: 0 },
    { x: 3, y: 0, z: 0 },
  ],
  followSignalId: 'switch.shelf',
  stepSeconds: 1,
};

function spec(input: unknown): MechanismSpec {
  const result = validateMechanismsConfig({ mechanisms: [input] });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.value.mechanisms[0]!;
}

const collider = (h: ReturnType<typeof harness>, id: string) => {
  const c = h.physics.getCollider(id);
  return c ? { min: c.min, max: c.max } : undefined;
};

describe('mechanism geometry', () => {
  it('turns exactly by quarter turns in the turntable sense', () => {
    expect(rotateQuarter(1, 0, 1)).toEqual({ x: 0, z: -1 });
    expect(rotateQuarter(1, 0, 2)).toEqual({ x: -1, z: -0 });
    expect(rotateQuarter(1, 0, -1)).toEqual({ x: -0, z: 1 });
    expect(rotateQuarter(1, 0, 4)).toEqual({ x: 1, z: 0 });
  });

  it('gives axis-aligned boxes per state, swapping width and depth on a quarter turn', () => {
    const s = spec(arm);
    expect(mechanismBoxesAt(s, 0)[0]).toEqual({
      min: { x: 0, y: 0, z: -0.5 },
      max: { x: 4, y: 2, z: 0.5 },
    });
    const one = mechanismBoxesAt(s, 1)[0]!;
    expect(one.min.x).toBeCloseTo(-0.5);
    expect(one.max.x).toBeCloseTo(0.5);
    expect(one.min.z).toBeCloseTo(-4);
    expect(one.max.z).toBeCloseTo(0);
  });

  it('sweeps the quarter arc of the far corners, not just the two end boxes', () => {
    const s = spec(arm);
    const swept = mechanismSweptBoxes(s, 0, 1)[0]!;
    // The far corner (4, 0.5) sweeps through radius ~4.03 on the way round.
    expect(swept.max.x).toBeCloseTo(Math.hypot(4, 0.5));
    expect(swept.min.z).toBeCloseTo(-Math.hypot(4, 0.5));
    // A child standing at (3, -3) is in neither end box but is in the swept space.
    const child = { x: 2.5, y: 0, z: -2.5 };
    expect(mechanismBoxesAt(s, 0).some((b) => bodyOverlapsBox(child, b))).toBe(false);
    expect(mechanismBoxesAt(s, 1).some((b) => bodyOverlapsBox(child, b))).toBe(false);
    expect(bodyOverlapsBox(child, swept)).toBe(true);
  });
});

describe('mechanism validation', () => {
  it('accepts the examples and fills defaults', () => {
    const result = validateMechanismsConfig({ mechanisms: [arm, shelf] });
    expect(result.ok).toBe(true);
    const [a, b] = result.ok ? result.value.mechanisms : [];
    expect(a).toMatchObject({
      stepCount: 4,
      atEnd: 'WRAP',
      advanceOn: 'CHANGE',
      colliderKind: 'SOLID',
    });
    expect(b).toMatchObject({ stepCount: 2, atEnd: 'BOUNCE' });
  });

  it('rejects bad configs', () => {
    const bad = (m: unknown) => validateMechanismsConfig({ mechanisms: [m] }).ok;
    expect(bad({ ...arm, stepCount: 3, atEnd: 'WRAP' })).toBe(false);
    expect(bad({ ...arm, parts: [] })).toBe(false);
    expect(bad({ ...arm, turnDirection: 0 })).toBe(false);
    expect(bad({ ...arm, followSignalId: 'x' })).toBe(false);
    expect(bad({ ...arm, colliderKind: 'TRIGGER' })).toBe(false);
    expect(bad({ ...shelf, stops: [{ x: 0, y: 0, z: 0 }] })).toBe(false);
    expect(bad({ ...arm, stops: shelf.stops })).toBe(false);
    expect(bad({ ...arm, safePoint: { x: 2.5, y: 0, z: -2.5 } })).toBe(false);
    // Inside the full-circle sweep of a four-step turn, even though no end box covers it.
    expect(bad({ ...arm, safePoint: { x: -3, y: 0, z: 0 } })).toBe(false);
    expect(bad({ ...arm, safePoint: { x: -5, y: 0, z: 0 } })).toBe(true);
  });

  it('cross-checks a safe point against unstable platforms and other mechanisms', () => {
    const issues = validateGameplayLayout({
      mechanisms: {
        mechanisms: [
          spec({ ...arm, safePoint: { x: -5, y: 1, z: 0 } }),
          spec({ ...shelf, safePoint: { x: 1, y: 0, z: 0.2 } }),
        ],
      },
      platforms: {
        platforms: [
          {
            id: 'spinner',
            position: { x: -5, y: 0, z: 0 },
            size: { x: 2, y: 1, z: 2 },
            spinDegreesPerSecond: 20,
            route: 'OPTIONAL',
          },
        ],
      } as never,
    });
    expect(issues.map((i) => i.path)).toEqual([
      'mechanisms.temple.arm.safePoint',
      'mechanisms.castle.shelf.safePoint',
    ]);
  });
});

describe('mechanisms in the runtime', () => {
  it('steps a quarter turn per switch toggle, deterministically; colliders follow', async () => {
    const h = harness();
    await h.start([
      {
        id: 'gameplay.triggers',
        config: { switches: [{ id: 'lever.arm', position: { x: -5, y: 0, z: 0 } }] },
      },
      { id: 'gameplay.mechanisms', config: { mechanisms: [arm] } },
    ]);
    const api = h.runtime.services.require(MechanismsService);
    const triggers = h.runtime.services.require(TriggersService);
    const id = 'mechanism:temple.arm#0';
    expect(collider(h, id)).toEqual(api.boxesAt('temple.arm', 0)![0]);

    h.setPlayer({ x: -5, y: 0, z: 0 });
    expect(triggers.toggle('lever.arm')).toBe('TOGGLED');
    h.advance(1 / 60);
    expect(api.phaseOf('temple.arm')).toBe('MOVING');
    expect(api.stepOf('temple.arm')).toBe(1);
    expect(h.eventsNamed('MechanismRotated')).toEqual([
      { id: 'temple.arm', step: 1, yawDegrees: 90, seconds: 0.5 },
    ]);
    // The old state's collider stays during the turn; the yaw eases through it.
    expect(collider(h, id)).toEqual(api.boxesAt('temple.arm', 0)![0]);
    h.advance(0.25);
    expect(api.yawOf('temple.arm')!).toBeGreaterThan(0);
    expect(api.yawOf('temple.arm')!).toBeLessThan(Math.PI / 2);
    h.advance(0.3);
    expect(api.phaseOf('temple.arm')).toBe('IDLE');
    expect(api.yawOf('temple.arm')).toBeCloseTo(Math.PI / 2);
    expect(collider(h, id)).toEqual(api.boxesAt('temple.arm', 1)![0]);

    // Three more toggles, queued at once, take three steps one after another and wrap to 0.
    triggers.toggle('lever.arm');
    triggers.toggle('lever.arm');
    triggers.toggle('lever.arm');
    h.advance(2);
    expect(h.eventsNamed('MechanismRotated').map((e) => (e as { step: number }).step)).toEqual([
      1, 2, 3, 0,
    ]);
    expect(api.stepOf('temple.arm')).toBe(0);
    expect(api.yawOf('temple.arm')).toBeCloseTo(2 * Math.PI);
    expect(collider(h, id)).toEqual(api.boxesAt('temple.arm', 0)![0]);
    h.dispose();
    expect(h.physics.hasCollider(id)).toBe(false);
  });

  it('a slide follows its switch, bouncing between two stops', async () => {
    const h = harness();
    await h.start([{ id: 'gameplay.mechanisms', config: { mechanisms: [shelf] } }]);
    const api = h.runtime.services.require(MechanismsService);
    const signals = signalBoard(h.runtime);
    signals.set('switch.shelf', true);
    h.advance(0.5);
    expect(api.offsetOf('castle.shelf')!.x).toBeCloseTo((3 * 29) / 60);
    h.advance(0.6);
    expect(api.stepOf('castle.shelf')).toBe(1);
    expect(collider(h, 'mechanism:castle.shelf#0')).toEqual({
      min: { x: 22, y: 0, z: -0.25 },
      max: { x: 24, y: 3, z: 0.25 },
    });
    signals.set('switch.shelf', false);
    h.advance(1.1);
    expect(api.stepOf('castle.shelf')).toBe(0);
    expect(h.eventsNamed('MechanismMoved')).toEqual([
      { id: 'castle.shelf', step: 1, offset: { x: 3, y: 0, z: 0 }, seconds: 1 },
      { id: 'castle.shelf', step: 0, offset: { x: 0, y: 0, z: 0 }, seconds: 1 },
    ]);
    h.dispose();
  });

  it('bounces a two-state turn and slows under reduced motion', async () => {
    const h = harness();
    h.settings.reducedMotion = true;
    await h.start([
      {
        id: 'gameplay.mechanisms',
        config: { mechanisms: [{ ...arm, stepCount: 2, advanceOn: 'RISE' }] },
      },
    ]);
    const api = h.runtime.services.require(MechanismsService);
    const signals = signalBoard(h.runtime);
    signals.set('lever.arm', true);
    signals.set('lever.arm', false); // a fall is not a rise
    h.advance(0.5);
    expect(api.phaseOf('temple.arm')).toBe('MOVING');
    h.advance(0.4);
    expect(api.phaseOf('temple.arm')).toBe('IDLE');
    signals.set('lever.arm', true);
    h.advance(1);
    expect(h.eventsNamed('MechanismRotated')).toEqual([
      { id: 'temple.arm', step: 1, yawDegrees: 90, seconds: 0.5 / 0.6 },
      { id: 'temple.arm', step: 0, yawDegrees: 0, seconds: 0.5 / 0.6 },
    ]);
    h.dispose();
  });

  it('moves a child in the swept space to the safe point and never closes on them', async () => {
    const h = harness();
    await h.start([{ id: 'gameplay.mechanisms', config: { mechanisms: [arm] } }]);
    const api = h.runtime.services.require(MechanismsService);
    const id = 'mechanism:temple.arm#0';
    // Stand where the arm ends up after a quarter turn.
    h.setPlayer({ x: 0, y: 0, z: -2 });
    api.advance('temple.arm');
    h.advance(1 / 60);
    const moves = h.eventsNamed('MechanismSafeMoveRequested');
    expect(moves).toHaveLength(1);
    const pending = api.consumeSafeMove()!;
    expect(pending.mechanismId).toBe('temple.arm');
    expect(api.consumeSafeMove()).toBeNull();
    // The default point is outside every swept box.
    const swept = mechanismSweptBoxes(spec(arm), 0, 1);
    expect(swept.some((b) => bodyOverlapsBox(pending.position, b))).toBe(false);

    // The host does not move the child: the turn ends but the collider waits (doors rule).
    h.advance(0.6);
    expect(api.phaseOf('temple.arm')).toBe('SETTLING');
    expect(h.physics.hasCollider(id)).toBe(false);
    expect(h.eventsNamed('MechanismSafeMoveRequested')).toHaveLength(2);
    h.advance(1);
    expect(h.eventsNamed('MechanismSafeMoveRequested')).toHaveLength(3);

    // Once the child is moved, the collider is placed and the mechanism is idle again.
    h.setPlayer(pending.position);
    h.advance(1 / 60);
    expect(api.phaseOf('temple.arm')).toBe('IDLE');
    expect(collider(h, id)).toEqual(api.boxesAt('temple.arm', 1)![0]);
    h.dispose();
  });

  it('uses the authored safe point; a child standing on top is not in the swept space', async () => {
    const h = harness();
    const safePoint = { x: -5, y: 0, z: 0 };
    await h.start([{ id: 'gameplay.mechanisms', config: { mechanisms: [{ ...arm, safePoint }] } }]);
    const api = h.runtime.services.require(MechanismsService);
    h.setPlayer({ x: 2.5, y: 0, z: -2.5 });
    api.advance('temple.arm');
    h.advance(1 / 60);
    expect(api.consumeSafeMove()).toEqual({ mechanismId: 'temple.arm', position: safePoint });

    h.setPlayer({ x: 0, y: 2, z: -2 });
    h.advance(1);
    expect(api.phaseOf('temple.arm')).toBe('IDLE');
    expect(api.consumeSafeMove()).toBeNull();
    h.dispose();
  });

  it('setStep walks one step at a time and ignores unknown ids or steps', async () => {
    const h = harness();
    await h.start([{ id: 'gameplay.mechanisms', config: { mechanisms: [arm] } }]);
    const api = h.runtime.services.require(MechanismsService);
    expect(api.setStep('temple.arm', 4)).toBe(false);
    expect(api.setStep('nope', 1)).toBe(false);
    expect(api.advance('nope')).toBe(false);
    expect(api.setStep('temple.arm', 2)).toBe(true);
    h.advance(2);
    expect(h.eventsNamed('MechanismRotated').map((e) => (e as { step: number }).step)).toEqual([
      1, 2,
    ]);
    expect(api.setStep('temple.arm', 0)).toBe(true);
    h.advance(2);
    const events = h.eventsNamed('MechanismRotated') as { step: number; yawDegrees: number }[];
    expect(events.map((e) => [e.step, e.yawDegrees])).toEqual([
      [1, 90],
      [2, 180],
      [1, 90],
      [0, 0],
    ]);
    expect(api.snapshot()).toEqual([
      {
        id: 'temple.arm',
        kind: 'ROTATE',
        step: 0,
        phase: 'IDLE',
        progress: 1,
        yaw: 0,
        offset: { x: 0, y: 0, z: 0 },
      },
    ]);
    h.dispose();
  });

  it('paces a step at REDUCED_MOTION_SPEED_SCALE under reduced motion, not only in the event', async () => {
    // LAI-14 review (#315): removing the scale from the simulation step went unnoticed.
    const progressAt = async (reducedMotion: boolean, seconds: number) => {
      const h = harness();
      h.settings.reducedMotion = reducedMotion;
      await h.start([{ id: 'gameplay.mechanisms', config: { mechanisms: [arm] } }]);
      const api = h.runtime.services.require(MechanismsService);
      api.advance('temple.arm');
      h.advance(seconds);
      const [snap] = api.snapshot();
      h.dispose();
      return snap!;
    };
    // 0.25 s into a 0.5 s step: half way at full speed, 0.6 of that under reduced motion. The
    // request is taken on the first frame, so the step has run one frame less than `seconds`.
    const full = await progressAt(false, 0.25);
    const reduced = await progressAt(true, 0.25);
    expect(full.phase).toBe('MOVING');
    expect(reduced.phase).toBe('MOVING');
    expect(reduced.progress / full.progress).toBeCloseTo(REDUCED_MOTION_SPEED_SCALE, 5);
    // Full speed is done by 0.55 s; reduced motion is not (0.5 / 0.6 = 0.83 s).
    expect((await progressAt(false, 0.55)).phase).toBe('IDLE');
    expect((await progressAt(true, 0.55)).phase).toBe('MOVING');
    expect((await progressAt(true, 0.9)).phase).toBe('IDLE');
  });

  it('caps queued requests at MECHANISM_LIMITS.maxQueued and warns, dropping the rest', async () => {
    // LAI-14 review (#315): removing the cap went unnoticed.
    const h = harness();
    await h.start([{ id: 'gameplay.mechanisms', config: { mechanisms: [arm] } }]);
    const api = h.runtime.services.require(MechanismsService);
    const extra = 3;
    for (let i = 0; i < MECHANISM_LIMITS.maxQueued + extra; i += 1) {
      expect(api.advance('temple.arm')).toBe(true);
    }
    const warnings = h.runtime.diagnostics
      .snapshot()
      .warnings.filter((w) => w.code === 'MECHANISM_QUEUE_FULL');
    expect(warnings.length).toBeGreaterThan(0);
    h.advance(MECHANISM_LIMITS.maxQueued + extra);
    // Exactly maxQueued steps were taken: the extra requests were dropped, not deferred.
    expect(h.eventsNamed('MechanismRotated')).toHaveLength(MECHANISM_LIMITS.maxQueued);
    h.dispose();
  });

  it('starts a followed mechanism at the state of its signal at install, silently', async () => {
    // LAI-14 review (#315): ignoring the followed signal at install went unnoticed. A resumed
    // scene whose switch is already on must show the shelf open, with no move played.
    const h = harness();
    signalBoard(h.runtime).set('switch.shelf', true);
    await h.start([{ id: 'gameplay.mechanisms', config: { mechanisms: [shelf] } }]);
    const api = h.runtime.services.require(MechanismsService);
    expect(api.stepOf('castle.shelf')).toBe(1);
    expect(api.phaseOf('castle.shelf')).toBe('IDLE');
    expect(collider(h, 'mechanism:castle.shelf#0')).toEqual(api.boxesAt('castle.shelf', 1)![0]);
    h.advance(1.5);
    expect(h.eventsNamed('MechanismMoved')).toEqual([]);
    expect(api.stepOf('castle.shelf')).toBe(1);
    h.dispose();
  });

  it('holds the initial collider off a child standing in it at install', async () => {
    const h = harness();
    h.setPlayer({ x: 2, y: 0, z: 0 });
    await h.start([{ id: 'gameplay.mechanisms', config: { mechanisms: [arm] } }]);
    const api = h.runtime.services.require(MechanismsService);
    expect(h.physics.hasCollider('mechanism:temple.arm#0')).toBe(false);
    h.advance(1 / 60);
    expect(api.phaseOf('temple.arm')).toBe('SETTLING');
    expect(api.consumeSafeMove()).not.toBeNull();
    h.setPlayer({ x: -3, y: 0, z: 0 });
    h.advance(1 / 60);
    expect(h.physics.hasCollider('mechanism:temple.arm#0')).toBe(true);
    h.dispose();
  });
});
