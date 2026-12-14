// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BoxGeometry, Mesh, MeshBasicMaterial } from 'three';
import type { WorldInteractionContext } from '../../worldObjects';
import type { CollisionProfile } from './collisionProfile';
import { tideTrialSceneExtension } from '../extensions/tideTrial/tideTrialScene';
import { PIRATE_BUILDER_BAY_MANIFEST } from './manifests/pirateBuilderBay';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';
import type { ThreeLocationManifest } from './locationManifest';
import { solidColliders, walkableProbe } from './sceneLayout';
import type { WorldExtension } from './extensionRegistry';
import { mount, named, standAt, type Harness } from './testing/engineHarness';

/**
 * BR-FIX-08 / BR-FIX-19 (owner QA BR20, 2026-12-14): a child whose world state holds
 * BRIDGE_REPAIRED walks across the mended bridge with the shared controller and no jump, and
 * the collider, the drawn deck and the walkability probe all read the same requirement.
 * Without the key the gap is solid and the broken props are drawn instead.
 */

/** +x in the controller's yaw convention (yaw +π/2 walks toward +x). */
const FACE_EAST = Math.PI / 2;
const REPAIRED: WorldInteractionContext = {
  worldChangeKeys: ['BRIDGE_REPAIRED', 'TIDE_GATE_SET'],
  ownedItemIds: [],
  discoveryIds: [],
};
const BROKEN: WorldInteractionContext = { worldChangeKeys: [], ownedItemIds: [], discoveryIds: [] };

/** A staff profile that would make every placement of the deck plank a solid block. */
const SOLID_PLANK: CollisionProfile = {
  behavior: 'SOLID',
  shape: 'BOX',
  boxes: [{ minX: -0.45, minY: 0, minZ: -1.5, maxX: 0.45, maxY: 1, maxZ: 1.5 }],
};

let harness: Harness | null = null;
afterEach(() => {
  harness?.engine.dispose();
  harness = null;
  vi.restoreAllMocks();
});

type InstancedLoader = NonNullable<NonNullable<Parameters<typeof mount>[0]>['instanced']>;

interface Drawn {
  assetId: string;
  placements: readonly { position: { x: number; y: number; z: number } }[];
}

async function mountAt(
  manifest: ThreeLocationManifest,
  worldState: WorldInteractionContext,
  options: { profiles?: boolean; extensions?: readonly WorldExtension[] } = {},
): Promise<{ harness: Harness; drawn: Drawn[] }> {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const drawn: Drawn[] = [];
  const instanced = vi.fn(async (assetId: string, placements: Drawn['placements'], scope) => {
    drawn.push({ assetId, placements });
    const mesh = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    scope.track(() => mesh.geometry.dispose());
    return mesh;
  });
  const h = mount({
    manifest,
    worldState,
    ageBand: 'EXPLORER',
    instanced: instanced as unknown as InstancedLoader,
    ...(options.extensions ? { extensions: options.extensions } : {}),
    ...(options.profiles
      ? {
          collisionProfiles: async () =>
            new Map([
              ['bridge-plank-repaired', SOLID_PLANK],
              ['bridge-plank', SOLID_PLANK],
            ]),
        }
      : {}),
  });
  await h.engine.ready;
  return { harness: h, drawn };
}

/** Walks east from `fromX` with the walk control only, and reports the furthest x and any jump. */
function walkEast(h: Harness, fromX: number, z: number, frames = 240) {
  h.setDrive(standAt(fromX, z, FACE_EAST));
  h.runFrames(1);
  let furthestX = fromX;
  let highestY = 0;
  h.setDrive((controller, delta) => {
    controller.yaw = FACE_EAST;
    controller.update(delta, { forward: 1, strafe: 0 });
    furthestX = Math.max(furthestX, controller.position.x);
    highestY = Math.max(highestY, controller.position.y);
  });
  h.runFrames(frames);
  return { furthestX, highestY, jumped: named(h.events, 'PlayerJumped').length > 0 };
}

const ids = (manifest: ThreeLocationManifest, context: WorldInteractionContext) =>
  solidColliders(manifest, context).map((solid) => solid.id);

describe('Welcome Harbor bridge traversal (BR-FIX-08, BR-FIX-19)', () => {
  it('with BRIDGE_REPAIRED: no gap collider, the mended deck is drawn at the canal surface', async () => {
    expect(ids(WELCOME_HARBOR_MANIFEST, REPAIRED)).not.toContain('harbor-bridge-gap');
    // Nothing derived from a deck plank either: the gated gap covers it in every state.
    expect(ids(WELCOME_HARBOR_MANIFEST, REPAIRED).some((id) => id?.includes('bridge'))).toBe(false);

    const { harness: h, drawn } = await mountAt(WELCOME_HARBOR_MANIFEST, REPAIRED);
    harness = h;
    const deck = drawn.filter((entry) => entry.assetId === 'bridge-plank-repaired');
    expect(deck).toHaveLength(1);
    // The plank model runs y 0..0.15, so at the canal surface (-0.15) its top is flush with the
    // banks (y 0) and its underside on the water (canal box top, -0.15): above the canal, not in it.
    expect(deck[0]!.placements.map((p) => p.position)).toEqual([
      { x: 10.5, y: -0.15, z: 0 },
      { x: 11.5, y: -0.15, z: 0 },
    ]);
    const canal = WELCOME_HARBOR_MANIFEST.scenery.find((item) => item.id === 'harbor-canal');
    expect(canal?.kind === 'BOX' && canal.maxY).toBe(-0.15);
    // The broken bridge's stubs are not drawn once mended.
    expect(drawn.some((entry) => entry.assetId === 'bridge-plank')).toBe(false);
  });

  it('with BRIDGE_REPAIRED: walks from the approach zone across x 10..12 with no jump', async () => {
    const { harness: h } = await mountAt(WELCOME_HARBOR_MANIFEST, REPAIRED);
    harness = h;
    const walkable = walkableProbe(WELCOME_HARBOR_MANIFEST, REPAIRED);
    for (const x of [10.2, 11, 11.8]) expect(walkable(x, 0)).toBe(true);
    expect(h.engine.placeChild({ x: 11, z: 0 })).toBe(true);

    const walked = walkEast(h, 9, 0);
    // Stopped only by the world's edge (x 12) less the child's radius.
    expect(walked.furthestX).toBeGreaterThan(11.5);
    expect(walked.jumped).toBe(false);
    expect(walked.highestY).toBe(0);
  });

  it('with BRIDGE_REPAIRED: a staff SOLID profile on the planks still leaves the deck walkable', async () => {
    const { harness: h } = await mountAt(WELCOME_HARBOR_MANIFEST, REPAIRED, { profiles: true });
    harness = h;
    expect(h.engine.placeChild({ x: 10.5, z: 0 })).toBe(true);
    expect(h.engine.placeChild({ x: 11.5, z: 0 })).toBe(true);
    const walked = walkEast(h, 9, 0);
    expect(walked.furthestX).toBeGreaterThan(11.5);
    expect(walked.jumped).toBe(false);
  });

  it('without the key: the gap is solid, the broken props are drawn, and the walk stops at the bank', async () => {
    expect(ids(WELCOME_HARBOR_MANIFEST, BROKEN)).toContain('harbor-bridge-gap');
    const walkable = walkableProbe(WELCOME_HARBOR_MANIFEST, BROKEN);
    expect(walkable(11, 0)).toBe(false);

    const { harness: h, drawn } = await mountAt(WELCOME_HARBOR_MANIFEST, BROKEN);
    harness = h;
    expect(drawn.some((entry) => entry.assetId === 'bridge-plank-repaired')).toBe(false);
    expect(drawn.some((entry) => entry.assetId === 'bridge-plank')).toBe(true);
    expect(h.engine.placeChild({ x: 11, z: 0 })).toBe(false);

    const walked = walkEast(h, 9, 0);
    expect(walked.furthestX).toBeLessThan(10);
    expect(walked.jumped).toBe(false);
  });
});

describe('Pirate Builder Bay bridge traversal with the tide trial mounted (BR-FIX-19)', () => {
  it('with BRIDGE_REPAIRED and TIDE_GATE_SET: an Explorer crosses the channel with no jump', async () => {
    expect(ids(PIRATE_BUILDER_BAY_MANIFEST, REPAIRED)).not.toContain('bridge-span');
    const { harness: h, drawn } = await mountAt(PIRATE_BUILDER_BAY_MANIFEST, REPAIRED, {
      extensions: [tideTrialSceneExtension],
    });
    harness = h;
    expect(drawn.some((entry) => entry.assetId === 'bridge-plank-repaired')).toBe(true);
    const walked = walkEast(h, -5, 0, 400);
    expect(walked.furthestX).toBeGreaterThan(4);
    expect(walked.jumped).toBe(false);
  });

  it('without the key: the span blocks the walk at the west bank', async () => {
    const { harness: h } = await mountAt(PIRATE_BUILDER_BAY_MANIFEST, BROKEN, {
      extensions: [tideTrialSceneExtension],
    });
    harness = h;
    const walked = walkEast(h, -5, 0, 400);
    expect(walked.furthestX).toBeLessThan(-3);
  });
});
