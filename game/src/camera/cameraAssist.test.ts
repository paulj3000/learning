import { describe, expect, it } from 'vitest';
import {
  BACKWARD_ANGLE,
  CameraAssist,
  MIN_TRAVEL_SPEED,
  type CameraAssistInput,
} from './cameraAssist';
import {
  CAMERA_ASSIST_LIMITS,
  DEFAULT_CAMERA_ASSIST,
  DEFAULT_PLAYER_CAMERA,
  resolveCameraAssist,
  resolvePlayerCamera,
  validatePlayerPresentation,
} from './playerPresentation';

const DT = 1 / 60;
const DEG = Math.PI / 180;
const on = { recentre: true, idleSeconds: 1, maxTurnRateDegPerSec: 45 };

/** Travelling east (+X) at walking pace: heading PI/2. */
const EAST = { x: 3, z: 0 };

function frame(over: Partial<CameraAssistInput> = {}): CameraAssistInput {
  return { yaw: 0, lookInput: false, velocity: EAST, ...over };
}

/** Runs the assist for `seconds`, feeding the yaw back each frame, and returns the final yaw. */
function run(assist: CameraAssist, seconds: number, over: Partial<CameraAssistInput> = {}) {
  let yaw = over.yaw ?? 0;
  for (let t = 0; t < seconds; t += DT) yaw = assist.update(DT, frame({ ...over, yaw }));
  return yaw;
}

describe('CameraAssist (ER-08)', () => {
  it('recentres behind the direction of travel after the idle delay, while moving', () => {
    const assist = new CameraAssist(on);
    expect(run(assist, 0.9)).toBe(0); // still inside the delay
    const yaw = run(new CameraAssist(on), 3);
    expect(yaw).toBeGreaterThan(0.5);
    expect(yaw).toBeLessThanOrEqual(Math.PI / 2 + 1e-9);
    expect(run(new CameraAssist(on), 8)).toBeCloseTo(Math.PI / 2, 1);
  });

  it('any look input cancels the assist that frame and restarts the idle delay', () => {
    const assist = new CameraAssist(on);
    let yaw = run(assist, 2);
    expect(yaw).toBeGreaterThan(0);
    const before = yaw;
    expect(assist.update(DT, frame({ yaw, lookInput: true }))).toBe(before);
    expect(assist.idleSeconds).toBe(0);
    // Delay restarted: nothing for the next 0.9 s, then it resumes.
    yaw = run(assist, 0.9, { yaw: before });
    expect(yaw).toBe(before);
    expect(run(assist, 1, { yaw: before })).toBeGreaterThan(before);
  });

  it('bounds the turn rate by the configured degrees per second', () => {
    const assist = new CameraAssist({ ...on, maxTurnRateDegPerSec: 30 });
    run(assist, 1); // burn the delay
    let yaw = 0;
    for (let i = 0; i < 30; i += 1) {
      const next = assist.update(DT, frame({ yaw }));
      expect(next - yaw).toBeLessThanOrEqual(30 * DEG * DT + 1e-9);
      yaw = next;
    }
    expect(yaw).toBeGreaterThan(0);
  });

  it('does not turn while standing still or barely moving', () => {
    expect(run(new CameraAssist(on), 4, { velocity: { x: 0, z: 0 } })).toBe(0);
    expect(run(new CameraAssist(on), 4, { velocity: { x: MIN_TRAVEL_SPEED * 0.9, z: 0 } })).toBe(0);
    expect(run(new CameraAssist(on), 4, { velocity: { x: NaN, z: 1 } })).toBe(0);
  });

  it('does not turn while moving backwards (travel more than 120 degrees off the view)', () => {
    expect(BACKWARD_ANGLE).toBeCloseTo(120 * DEG);
    expect(run(new CameraAssist(on), 4, { velocity: { x: 0, z: -3 } })).toBe(0); // straight back
    expect(run(new CameraAssist(on), 4, { velocity: { x: 3, z: -3 } })).toBe(0); // back-right, 135
    expect(run(new CameraAssist(on), 3, { velocity: { x: 3, z: 0 } })).toBeGreaterThan(0); // strafe
    expect(run(new CameraAssist(on), 3, { velocity: { x: 0, z: 3 } })).toBe(0); // already behind
  });

  it('makes no motion under reduced motion, whatever the settings', () => {
    const assist = new CameraAssist({ recentre: true, idleSeconds: 0.5, maxTurnRateDegPerSec: 90 });
    expect(run(assist, 6, { reducedMotion: true })).toBe(0);
    // And it is the setting, not a stuck assist: the same assist moves once motion is allowed.
    expect(run(assist, 1)).toBeGreaterThan(0);
  });

  it('is off by default and when recentre is false: yaw is never touched', () => {
    expect(new CameraAssist().enabled).toBe(false);
    expect(new CameraAssist(null).enabled).toBe(false);
    expect(run(new CameraAssist(), 6)).toBe(0);
    expect(run(new CameraAssist({ ...on, recentre: false }), 6)).toBe(0);
  });
});

describe('camera assist configuration (ER-08)', () => {
  it('is absent from the default camera and from a camera that does not ask', () => {
    expect(DEFAULT_PLAYER_CAMERA).not.toHaveProperty('assist');
    expect(resolvePlayerCamera({ distance: 3 })).not.toHaveProperty('assist');
    expect(DEFAULT_CAMERA_ASSIST.recentre).toBe(false);
  });

  it('resolves and clamps the authored settings', () => {
    expect(resolvePlayerCamera({ assist: { recentre: true } }).assist).toEqual({
      ...DEFAULT_CAMERA_ASSIST,
      recentre: true,
    });
    expect(
      resolveCameraAssist({ recentre: true, idleSeconds: 0, maxTurnRateDegPerSec: 999 }),
    ).toEqual({
      recentre: true,
      idleSeconds: CAMERA_ASSIST_LIMITS.idleSeconds.min,
      maxTurnRateDegPerSec: CAMERA_ASSIST_LIMITS.maxTurnRateDegPerSec.max,
    });
  });

  it('validates limits, types and unknown keys', () => {
    const issues = (assist: unknown) =>
      validatePlayerPresentation({ camera: { assist } }).map((i) => i.path);
    expect(issues({ recentre: true, idleSeconds: 2, maxTurnRateDegPerSec: 60 })).toEqual([]);
    expect(issues({ recentre: 'yes' })).toEqual(['player.camera.assist.recentre']);
    expect(issues({ idleSeconds: 0.1 })).toEqual(['player.camera.assist.idleSeconds']);
    expect(issues({ maxTurnRateDegPerSec: 400 })).toEqual([
      'player.camera.assist.maxTurnRateDegPerSec',
    ]);
    expect(issues({ spin: 1 })).toEqual(['player.camera.assist.spin']);
    expect(issues(5)).toEqual(['player.camera.assist']);
  });
});
