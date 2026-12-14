// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALL_CHECKPOINTS } from '../../../discovery/checkpoints';
import type { WorldInteractionContext } from '../../worldObjects';
import type { ThreeLocationManifest } from './locationManifest';
import { arrivalCheckpoint, returnAnchors } from './arrival';
import { HUB_REGION_ID, SOURCE_LOCATION_MANIFESTS } from './manifests';
import { PIRATE_BUILDER_BAY_MANIFEST } from './manifests/pirateBuilderBay';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';
import { solidColliders } from './sceneLayout';
import { mount, named, type Harness } from './testing/engineHarness';

/**
 * LAI-ADV-LIFECYCLE-01c, in the shared runtime: Continue spawns only where the child may safely
 * stand and could have walked to as the world is now. Otherwise the child starts at the region's
 * entry, and the host is told. A replay starts at the entry with world state untouched, so a
 * mended bridge stays mended.
 */

const state = (worldChangeKeys: readonly string[]): WorldInteractionContext => ({
  worldChangeKeys,
  ownedItemIds: [],
  discoveryIds: [],
});
const REPAIRED = state(['BRIDGE_REPAIRED']);
const NOTHING = state([]);

let harness: Harness | null = null;
afterEach(() => {
  harness?.engine.dispose();
  harness = null;
  vi.restoreAllMocks();
});

async function enter(
  manifest: ThreeLocationManifest,
  startCheckpointId: string | undefined,
  worldState: WorldInteractionContext,
): Promise<Harness> {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  harness = mount({ manifest, startCheckpointId, worldState });
  await harness.engine.ready;
  return harness;
}

/** Every world-change key a manifest mentions: the world as far along as it can be. */
const everyKey = (manifest: ThreeLocationManifest) =>
  state([
    ...new Set(
      [...JSON.stringify(manifest).matchAll(/"changeKey":"([^"]+)"/g)].map((match) => match[1]!),
    ),
  ]);

describe('safe spawn on Continue (LAI-ADV-LIFECYCLE-01c)', () => {
  it('a portal arrival needs a clear footing but no walking route (LAI-12 review)', async () => {
    // The cove is behind the unrepaired crossing: as a saved place it falls back, as an arrival not.
    harness = mount({
      manifest: PIRATE_BUILDER_BAY_MANIFEST,
      startCheckpointId: 'pirate-builder-bay:cove',
      startIsPortalArrival: true,
      worldState: NOTHING,
    });
    await harness.engine.ready;
    expect(harness.engine.spawn).toMatchObject({
      checkpoint: { id: 'pirate-builder-bay:cove' },
      fallback: null,
    });
  });

  it.each(SOURCE_LOCATION_MANIFESTS.map((manifest) => [manifest.regionId, manifest] as const))(
    '%s: every portal return anchor is used with no world keys, even as a saved place',
    async (_regionId, manifest) => {
      const fromRegions = [HUB_REGION_ID, ...SOURCE_LOCATION_MANIFESTS.map((m) => m.regionId)];
      for (const from of fromRegions) {
        if (returnAnchors(manifest, from).length === 0) continue;
        const arrival = arrivalCheckpoint(manifest, from, undefined);
        const h = await enter(manifest, arrival.checkpoint.id, NOTHING);
        expect(h.engine.spawn, `${manifest.regionId} from ${from}`).toMatchObject({
          checkpoint: { id: arrival.checkpoint.id },
          fallback: null,
        });
        h.engine.dispose();
        harness = null;
      }
    },
  );

  it.each(SOURCE_LOCATION_MANIFESTS.map((manifest) => [manifest.regionId, manifest] as const))(
    '%s: every authored checkpoint is used as saved once the world is far enough along',
    async (_regionId, manifest) => {
      const checkpoints = ALL_CHECKPOINTS.filter((c) => c.regionId === manifest.regionId);
      for (const checkpoint of checkpoints) {
        const h = await enter(manifest, checkpoint.id, everyKey(manifest));
        expect(h.engine.spawn, checkpoint.id).toMatchObject({
          checkpoint: { id: checkpoint.id },
          fallback: null,
        });
        expect(h.engine.childPlacement()).toMatchObject({ x: checkpoint.x, z: checkpoint.z });
        h.engine.dispose();
        harness = null;
      }
    },
  );

  it('the bay cove behind a locked crossing falls back to the entry, and says so once', async () => {
    // An Explorer can reach the cove through the tide trial, which opens the crossing for that
    // visit only and records no world change (D13). Without BRIDGE_REPAIRED it is locked again.
    const h = await enter(PIRATE_BUILDER_BAY_MANIFEST, 'pirate-builder-bay:cove', NOTHING);
    expect(h.engine.spawn).toMatchObject({
      checkpoint: { id: 'pirate-builder-bay:dock' },
      requestedCheckpointId: 'pirate-builder-bay:cove',
      fallback: 'UNREACHABLE',
    });
    expect(h.engine.childPlacement()).toMatchObject({ x: -8, z: 0 });
    expect(named(h.events, 'SpawnFellBack')).toEqual([
      {
        requestedCheckpointId: 'pirate-builder-bay:cove',
        checkpointId: 'pirate-builder-bay:dock',
        reason: 'UNREACHABLE',
      },
    ]);
  });

  it('with the bridge mended, the same cove checkpoint is used and nothing is flagged', async () => {
    const h = await enter(PIRATE_BUILDER_BAY_MANIFEST, 'pirate-builder-bay:cove', REPAIRED);
    expect(h.engine.spawn.fallback).toBeNull();
    expect(h.engine.childPlacement()).toMatchObject({ x: 9, z: 0 });
    expect(named(h.events, 'SpawnFellBack')).toEqual([]);
  });

  it('a checkpoint a collider now covers falls back to the entry (BLOCKED)', async () => {
    const covered: ThreeLocationManifest = {
      ...WELCOME_HARBOR_MANIFEST,
      colliders: [
        ...WELCOME_HARBOR_MANIFEST.colliders,
        {
          rect: { id: 'test-new-crate', minX: 6.5, maxX: 7.5, minZ: -3.5, maxZ: -2.5 },
          minY: 0,
          maxY: 2,
        },
      ],
    };
    const h = await enter(covered, 'welcome-harbor:shed', NOTHING);
    expect(h.engine.spawn).toMatchObject({
      checkpoint: { id: 'welcome-harbor:dock' },
      fallback: 'BLOCKED',
    });
    expect(h.engine.placeChild(h.engine.childPlacement())).toBe(true);
  });

  it('an unknown (retired) checkpoint id falls back to the entry and is flagged, never cleared', async () => {
    const h = await enter(WELCOME_HARBOR_MANIFEST, 'welcome-harbor:retired-spot', NOTHING);
    expect(h.engine.spawn).toMatchObject({
      checkpoint: { id: 'welcome-harbor:dock' },
      requestedCheckpointId: 'welcome-harbor:retired-spot',
      fallback: 'UNKNOWN_CHECKPOINT',
    });
    expect(named(h.events, 'SpawnFellBack')).toEqual([
      expect.objectContaining({ reason: 'UNKNOWN_CHECKPOINT' }),
    ]);
  });

  it("another region's saved checkpoint is an ordinary first visit: the entry, not flagged", async () => {
    const h = await enter(WELCOME_HARBOR_MANIFEST, 'pirate-builder-bay:cove', NOTHING);
    expect(h.engine.spawn).toMatchObject({
      checkpoint: { id: 'welcome-harbor:dock' },
      fallback: null,
    });
    expect(named(h.events, 'SpawnFellBack')).toEqual([]);
  });

  it('an entry a collider now covers is nudged to the nearest clear spot, never inside it', async () => {
    const covered: ThreeLocationManifest = {
      ...WELCOME_HARBOR_MANIFEST,
      colliders: [
        ...WELCOME_HARBOR_MANIFEST.colliders,
        { rect: { id: 'test-crate', minX: -0.4, maxX: 0.4, minZ: 7.6, maxZ: 8.4 }, maxY: 1 },
      ],
    };
    const h = await enter(covered, undefined, NOTHING);
    const at = h.engine.childPlacement();
    expect(h.engine.spawn.checkpoint.id).toBe('welcome-harbor:dock');
    expect(Math.hypot(at.x - 0, at.z - 8)).toBeLessThanOrEqual(2);
    expect(h.engine.placeChild(at)).toBe(true);
  });
});

describe('replay keeps persistent world state (LAI-ADV-LIFECYCLE-01c)', () => {
  it('Start Over or Play Again of the bridge starts at the entry with the bridge still mended', async () => {
    // A replay passes no checkpoint (chooseStartCheckpoint) and the same world state.
    const h = await enter(WELCOME_HARBOR_MANIFEST, undefined, REPAIRED);
    expect(h.engine.spawn).toMatchObject({ checkpoint: { id: 'welcome-harbor:dock' } });
    expect(solidColliders(WELCOME_HARBOR_MANIFEST, REPAIRED).map((s) => s.id)).not.toContain(
      'harbor-bridge-gap',
    );
    // The crossing is open: the child may stand on the deck over the canal.
    expect(h.engine.placeChild({ x: 11, z: 0 })).toBe(true);
  });

  it.each(SOURCE_LOCATION_MANIFESTS.map((manifest) => [manifest.regionId, manifest] as const))(
    '%s: where the child starts never changes what is built (attempt state never gates geometry)',
    (_regionId, manifest) => {
      const world = everyKey(manifest);
      const built = solidColliders(manifest, world).map((solid) => solid.id);
      for (const checkpoint of ALL_CHECKPOINTS.filter((c) => c.regionId === manifest.regionId)) {
        harness = mount({ manifest, startCheckpointId: checkpoint.id, worldState: world });
        // The scene's solids come from the manifest and world state alone.
        expect(solidColliders(manifest, world).map((solid) => solid.id)).toEqual(built);
        harness.engine.dispose();
        harness = null;
      }
    },
  );
});
