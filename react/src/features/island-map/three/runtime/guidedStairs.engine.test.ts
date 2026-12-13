// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MoveInput } from '@lai/game-engine/movement';
import type { ColliderSpec, ThreeLocationManifest } from './locationManifest';
import { manifestSpawnPoint } from './manifestWalkability';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';
import { mount, named, type Harness } from './testing/engineHarness';

/**
 * GE-NAV-VAL-01: the guided (Sprouts) walk plans on the walk grid, which now climbs authored stairs.
 * This drives the real location runtime and controller (not only the planner) up a North Pole
 * shaped stair (0.2 m rises, 0.8 m treads, jumpable boxes from the ground) onto a 0.8 m terrace,
 * and checks the walk never jumps; a 0.6 m block with no stairs is never walked onto.
 */

let harness: Harness | null = null;
afterEach(() => {
  harness?.engine.dispose();
  harness = null;
  vi.restoreAllMocks();
});

const IDLE: MoveInput = { forward: 0, strafe: 0 };
const spawn = manifestSpawnPoint(WELCOME_HARBOR_MANIFEST);
/**
 * Stairs run along +X on the open harbor ground south of the dock (the spawn is on the dock, with
 * sea on both sides), 2 m wide in Z around Z_MID.
 */
const X0 = 1.5;
const Z_MID = 0;
const Z_MIN = Z_MID - 1;
const Z_MAX = Z_MID + 1;
const TREAD = 0.8;
const RISE = 0.2;
const TERRACE_MIN_X = X0 + 3 * TREAD;
const TERRACE_MAX_X = TERRACE_MIN_X + 3;
const TERRACE_Y = 4 * RISE;

const box = (id: string, minX: number, maxX: number, maxY: number): ColliderSpec => ({
  rect: { id, minX, maxX, minZ: Z_MIN, maxZ: Z_MAX },
  minY: 0,
  maxY,
  jumpable: true,
});

function withColliders(extra: readonly ColliderSpec[]): ThreeLocationManifest {
  return {
    ...WELCOME_HARBOR_MANIFEST,
    colliders: [...WELCOME_HARBOR_MANIFEST.colliders, ...extra],
  };
}

const STAIRS: readonly ColliderSpec[] = [
  box('test-stair-1', X0, X0 + TREAD, RISE),
  box('test-stair-2', X0 + TREAD, X0 + 2 * TREAD, 2 * RISE),
  box('test-stair-3', X0 + 2 * TREAD, X0 + 3 * TREAD, 3 * RISE),
  box('test-terrace', TERRACE_MIN_X, TERRACE_MAX_X, TERRACE_Y),
];

/** Mounts a Sprouts engine and drives it the way pointer controls do; reports the feet height. */
async function sproutsOn(manifest: ThreeLocationManifest) {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  harness = mount({ manifest, ageBand: 'SPROUT', cameraMode: 'first-person' });
  const h = harness;
  await h.engine.ready;
  let feet = 0;
  let highest = 0;
  h.setDrive((controller, delta) => {
    const shaped = h.attached?.shapeInput?.(IDLE, delta) ?? IDLE;
    controller.update(delta, shaped);
    feet = controller.position.y;
    highest = Math.max(highest, feet);
  });
  h.runFrames(2);
  return { h, feet: () => feet, highest: () => highest };
}

describe('guided walking up authored stairs (GE-NAV-VAL-01)', () => {
  it('walks up the stairs onto the terrace without jumping', async () => {
    const { h, feet } = await sproutsOn(withColliders(STAIRS));
    expect(h.engine.guided).toBe(true);
    const target = { x: (TERRACE_MIN_X + TERRACE_MAX_X) / 2, z: Z_MID };
    expect(h.engine.walkTo(target.x, target.z)).toBe(true);
    h.runFrames(60 * 10, 16);
    const at = h.engine.childPlacement();
    expect(Math.hypot(at.x - target.x, at.z - target.z)).toBeLessThan(0.6);
    expect(feet()).toBeCloseTo(TERRACE_Y, 2);
    expect(named(h.events, 'PlayerJumped')).toHaveLength(0);
    expect(named(h.events, 'PlayerRecovered')).toHaveLength(0);
  });

  it('walks back down to the ground', async () => {
    const { h, feet } = await sproutsOn(withColliders(STAIRS));
    h.engine.walkTo((TERRACE_MIN_X + TERRACE_MAX_X) / 2, Z_MID);
    h.runFrames(60 * 10, 16);
    expect(feet()).toBeCloseTo(TERRACE_Y, 2);
    expect(h.engine.walkTo(spawn.x - 1, spawn.z)).toBe(true);
    h.runFrames(60 * 10, 16);
    const at = h.engine.childPlacement();
    expect(Math.hypot(at.x - (spawn.x - 1), at.z - spawn.z)).toBeLessThan(0.6);
    expect(feet()).toBe(0);
    expect(named(h.events, 'PlayerJumped')).toHaveLength(0);
  });

  it('never walks onto a 0.6 m block that has no stairs (control)', async () => {
    const { h, highest } = await sproutsOn(withColliders([box('test-block', X0, X0 + 3, 0.6)]));
    h.engine.walkTo(X0 + 1.5, Z_MID);
    h.runFrames(60 * 8, 16);
    expect(highest()).toBe(0);
    expect(named(h.events, 'PlayerJumped')).toHaveLength(0);
  });
});
