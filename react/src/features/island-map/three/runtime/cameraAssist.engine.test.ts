// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ThreeLocationManifest } from './locationManifest';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';
import { mount, type Drive, type Harness } from './testing/engineHarness';

/** ER-08 in the shared runtime: opt-in recentre, cancelled by look input, off under reduced motion. */

let harness: Harness | null = null;
afterEach(() => {
  harness?.engine.dispose();
  harness = null;
  vi.restoreAllMocks();
});

function manifestWith(assist?: object): ThreeLocationManifest {
  return {
    ...WELCOME_HARBOR_MANIFEST,
    player: {
      ...WELCOME_HARBOR_MANIFEST.player,
      camera: {
        ...WELCOME_HARBOR_MANIFEST.player?.camera,
        ...(assist ? { assist } : {}),
      },
    },
  };
}

/** Strafes steadily to the child's right (travel perpendicular to the view); no look input. */
const strafe: Drive = (controller, delta) => controller.update(delta, { forward: 0, strafe: 1 });

function boot(assist: object | undefined, reducedMotion = false): Harness {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  harness = mount({
    manifest: manifestWith(assist),
    cameraMode: 'third-person',
    reducedMotion,
  });
  harness.runFrames(1);
  harness.setDrive((controller) => {
    controller.position.set(0, 0, 0);
    controller.yaw = 0;
  });
  harness.runFrames(1);
  harness.setDrive(strafe);
  return harness;
}

const assist = { recentre: true, idleSeconds: 0.5, maxTurnRateDegPerSec: 45 };

describe('camera assist in the location runtime (ER-08)', () => {
  it('turns the view toward the direction of travel after the idle delay', () => {
    const h = boot(assist);
    h.runFrames(20); // 0.32 s: inside the delay
    expect(Math.abs(h.engine.childPlacement().yaw)).toBeLessThan(1e-6);
    h.runFrames(90);
    expect(Math.abs(h.engine.childPlacement().yaw)).toBeGreaterThan(0.1);
  });

  it('look input cancels it and restarts the delay', () => {
    const h = boot(assist);
    h.runFrames(60);
    const turned = h.engine.childPlacement().yaw;
    expect(Math.abs(turned)).toBeGreaterThan(0);
    // The child looks a little every frame for a second: the assist stays out of it.
    h.setDrive((controller, delta) => {
      controller.yaw += 0.001;
      controller.update(delta, { forward: 0, strafe: 1 });
    });
    h.runFrames(60);
    expect(h.engine.childPlacement().yaw).toBeCloseTo(turned + 0.06, 3);
  });

  it('does nothing under reduced motion', () => {
    const h = boot(assist, true);
    h.runFrames(200);
    expect(Math.abs(h.engine.childPlacement().yaw)).toBeLessThan(1e-6);
  });

  it('does nothing by default (no assist authored)', () => {
    const h = boot(undefined);
    h.runFrames(200);
    expect(Math.abs(h.engine.childPlacement().yaw)).toBeLessThan(1e-6);
  });
});
