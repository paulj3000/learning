// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type Harness } from './testing/engineHarness';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';
import type { ThreeLocationManifest } from './locationManifest';

/** TR2 ER-06 through the real location runtime: the option reaches the controller and the platforms. */

let harness: Harness | null = null;
afterEach(() => {
  harness?.engine.dispose();
  harness = null;
  vi.restoreAllMocks();
});

const MANIFEST: ThreeLocationManifest = {
  ...WELCOME_HARBOR_MANIFEST,
  platforming: {
    platforms: [
      {
        id: 'raft',
        size: { width: 2, height: 0.5, depth: 2 },
        position: { x: 6, y: 0, z: -2 },
        motion: { path: [{ x: 3, y: 0, z: 0 }], speed: 1 },
      },
    ],
  },
  platformingBySetting: {
    RELAXED: {
      jump: { coyoteTimeMs: 200, jumpBufferMs: 250 },
      platformSpeedScale: 0.5,
      addPlatforms: [
        {
          id: 'ladder',
          size: { width: 1, height: 1.6, depth: 1 },
          position: { x: -6, y: 0, z: -2 },
        },
      ],
    },
  },
};

function play(setting?: 'RELAXED' | 'STANDARD' | 'CHALLENGE' | string) {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  harness = mount({
    manifest: MANIFEST,
    platformingSetting: setting as 'RELAXED' | undefined,
  });
  harness.runFrames(1);
  return harness.engine;
}

describe('platformingSetting option', () => {
  it('RELAXED reaches the jump tuning and the platform list', () => {
    const engine = play('RELAXED');
    expect(engine.jump.coyoteTimeMs).toBe(200);
    expect(engine.jump.jumpBufferMs).toBe(250);
    expect(engine.platforms().map((p) => p.spec.id)).toEqual(['raft', 'ladder']);
  });

  it('STANDARD, no setting and an unknown setting all play the default jump and base platforms', () => {
    for (const setting of ['STANDARD', undefined, 'nonsense']) {
      harness?.engine.dispose();
      const engine = play(setting);
      expect(engine.jump.coyoteTimeMs).toBe(120);
      expect(engine.jump.jumpBufferMs).toBe(150);
      expect(engine.platforms().map((p) => p.spec.id)).toEqual(['raft']);
    }
  });
});
