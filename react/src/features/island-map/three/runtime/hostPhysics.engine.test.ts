// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Box3, Vector3 } from 'three';
import type { WorldExtension, WorldExtensionContext } from './extensionRegistry';
import type { ThreeLocationManifest } from './locationManifest';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';
import { mount, type Harness } from './testing/engineHarness';

/**
 * GE-PHYS-01: the live runtime keeps every collider (authored, boundary, derived, platform and
 * extension boxes) in one engine `PhysicsProvider`, which extensions query through
 * `context.physics`. The controller walks the same live boxes.
 */

const PROBE = 'physics-probe';
const AUTHORED_ID = 'probe-authored-crate';

let harness: Harness | null = null;
afterEach(() => {
  harness?.engine.dispose();
  harness = null;
  vi.restoreAllMocks();
});

async function withProbe(extra: Partial<ThreeLocationManifest> = {}) {
  let captured: WorldExtensionContext | null = null;
  const extension: WorldExtension = {
    id: PROBE,
    mount(context) {
      captured = context;
    },
  };
  const manifest: ThreeLocationManifest = {
    ...WELCOME_HARBOR_MANIFEST,
    colliders: [
      ...WELCOME_HARBOR_MANIFEST.colliders,
      {
        rect: { id: AUTHORED_ID, minX: 8, maxX: 8.5, minZ: 8, maxZ: 8.5 },
        minY: 0,
        maxY: 0.4,
        jumpable: true,
      },
    ],
    extensions: [{ extensionId: PROBE, config: {} }],
    ...extra,
  };
  harness = mount({ manifest, extensions: [extension] });
  await harness.engine.ready;
  harness.runFrames(1);
  if (!captured) throw new Error('probe extension did not mount');
  const context: WorldExtensionContext = captured;
  if (!context.physics) throw new Error('the runtime gives no physics view');
  return { context, physics: context.physics };
}

describe('the runtime physics view (GE-PHYS-01)', () => {
  it('holds authored colliders with their id and kind, at their bounds', async () => {
    const { physics } = await withProbe();
    expect(physics.getCollider(AUTHORED_ID)).toMatchObject({
      kind: 'JUMPABLE',
      min: { x: 8, y: 0, z: 8 },
      max: { x: 8.5, y: 0.4, z: 8.5 },
    });
    const ids = physics.colliders().map((spec) => spec.id);
    expect(new Set(ids).size).toBe(ids.length); // every id unique
    expect(physics.overlaps({ x: 8.1, y: 0, z: 8.1 }, { x: 8.2, y: 0.2, z: 8.2 })).toContain(
      AUTHORED_ID,
    );
  });

  it('marks the world boundary as ignored by the camera, and nothing else', async () => {
    const { physics } = await withProbe();
    const ignored = physics.colliders().filter((spec) => spec.cameraIgnores);
    expect(ignored.length).toBeGreaterThanOrEqual(4); // the four boundary walls
    expect(physics.getCollider(AUTHORED_ID)?.cameraIgnores).toBeUndefined();
  });

  it('follows extension colliders: added, moved in place and removed', async () => {
    const { context, physics } = await withProbe();
    const wall = new Box3(new Vector3(2, 0, 2), new Vector3(2.4, 2, 3));
    const id = context.addCollider(wall, { id: 'probe:wall' }) as string;
    expect(physics.getCollider(id)).toMatchObject({ kind: 'SOLID', min: { x: 2 } });
    wall.translate(new Vector3(1, 0, 0));
    expect(physics.getCollider(id)?.min.x).toBeCloseTo(3);
    expect(context.removeCollider(id)).toBe(true);
    expect(physics.hasCollider(id)).toBe(false);
  });

  it('drops an authored collider an extension removes', async () => {
    const { context, physics } = await withProbe();
    expect(context.removeCollider(AUTHORED_ID)).toBe(true);
    expect(physics.hasCollider(AUTHORED_ID)).toBe(false);
  });

  it('shares one entry when an extension adds the same box twice', async () => {
    const { context, physics } = await withProbe();
    const box = new Box3(new Vector3(-3, 0, 2), new Vector3(-2.5, 1, 2.5));
    const first = context.addCollider(box, { id: 'probe:a' }) as string;
    const second = context.addCollider(box, { id: 'probe:b' }) as string;
    const holding = physics.overlaps({ x: -2.9, y: 0.1, z: 2.1 }, { x: -2.8, y: 0.2, z: 2.2 });
    expect(holding).toEqual([first]);
    // Removing one keeps the box while the other still holds it.
    expect(context.removeCollider(first)).toBe(true);
    expect(physics.overlaps({ x: -2.9, y: 0.1, z: 2.1 }, { x: -2.8, y: 0.2, z: 2.2 })).toHaveLength(
      1,
    );
    expect(context.removeCollider(second)).toBe(true);
    expect(physics.overlaps({ x: -2.9, y: 0.1, z: 2.1 }, { x: -2.8, y: 0.2, z: 2.2 })).toEqual([]);
  });

  it('holds platform boxes at their live, moving bounds and releases them on dispose', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { physics } = await withProbe({
      platforming: {
        platforms: [
          {
            id: 'test-ferry',
            size: { width: 2, height: 0.5, depth: 2 },
            position: { x: 6, y: 0, z: -2 },
            motion: { path: [{ x: 3, y: 0, z: 0 }], speed: 1.5, pauseSeconds: 0 },
          },
        ],
        checkpoints: [{ id: 'test-start', x: 0, z: -4, label: 'the harbour steps' }],
      },
    });
    const start = physics.getCollider('platform:test-ferry');
    expect(start?.kind).toBe('JUMPABLE');
    harness!.runFrames(60);
    expect(physics.getCollider('platform:test-ferry')!.min.x).toBeGreaterThan(start!.min.x + 0.5);
    harness!.engine.dispose();
    harness = null;
    expect(physics.hasCollider('platform:test-ferry')).toBe(false);
  });

  it('gives extensions queries only, never a way to change colliders behind the runtime', async () => {
    const { physics } = await withProbe();
    expect(Object.isFrozen(physics)).toBe(true);
    expect('addCollider' in physics).toBe(false);
    expect('removeCollider' in physics).toBe(false);
  });
});
