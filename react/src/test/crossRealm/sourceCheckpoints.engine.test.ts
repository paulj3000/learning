// @vitest-environment jsdom
/**
 * LAI-14-XRV-02 cross-realm validation: checkpoints and respawn in the client-authored (source
 * manifest) locations, which `checkpointRespawn.test.ts` (server realms) does not cover.
 *
 * For every shipped source manifest and every checkpoint it saves:
 * - a child whose saved checkpoint is that one resolves to it (`resolveSpawnCheckpoint`);
 * - the real location runtime, mounted at that checkpoint with the world as far along as it can
 *   be, places the child there. With less progress, a checkpoint behind a locked route falls back
 *   to the entry instead (LAI-ADV-LIFECYCLE-01c safe spawn, pinned in `safeSpawn.engine.test.ts`);
 * - a checkpoint saved in another location never places the child in this one: it falls back to
 *   this location's first checkpoint.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FirstPersonController } from '@lai/game-engine/movement';
import { ALL_CHECKPOINTS, resolveSpawnCheckpoint } from '../../features/discovery/checkpoints';
import { SOURCE_LOCATION_MANIFESTS } from '../../features/island-map/three/runtime/manifests';
import { mount, type Harness } from '../../features/island-map/three/runtime/testing/engineHarness';
import type { ThreeLocationManifest } from '../../features/island-map/three/runtime/locationManifest';

/** Every world-change key a manifest mentions: every route it can open is open. */
const everyKey = (manifest: ThreeLocationManifest) => ({
  worldChangeKeys: [
    ...new Set(
      [...JSON.stringify(manifest).matchAll(/"changeKey":"([^"]+)"/g)].map((match) => match[1]!),
    ),
  ],
  ownedItemIds: [],
  discoveryIds: [],
});

const MOUNT_TIMEOUT_MS = 60_000;

let harness: Harness | null = null;
afterEach(() => {
  harness?.engine.dispose();
  harness = null;
  vi.restoreAllMocks();
});

const saved = SOURCE_LOCATION_MANIFESTS.flatMap((manifest) =>
  manifest.checkpoints.ids.map((id) => [manifest.regionId, id, manifest] as const),
);

describe('source-location checkpoints and respawn (LAI-14-XRV-02)', () => {
  it('covers every source location, each with at least one checkpoint', () => {
    for (const manifest of SOURCE_LOCATION_MANIFESTS) {
      expect(manifest.checkpoints.ids.length, manifest.regionId).toBeGreaterThan(0);
    }
  });

  it.each(saved.map(([regionId, id]) => [regionId, id] as const))(
    '%s: a child saved at %s resumes there',
    (regionId, id) => {
      const checkpoint = resolveSpawnCheckpoint(regionId, id);
      expect(checkpoint.id).toBe(id);
      expect(checkpoint.regionId).toBe(regionId);
    },
  );

  it.each(saved)(
    '%s: the runtime mounted at %s places the child on it',
    async (_regionId, id, manifest) => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      harness = mount({ manifest, startCheckpointId: id, worldState: everyKey(manifest) });
      await harness.engine.ready;
      let controller: FirstPersonController | null = null;
      harness.setDrive((c) => {
        controller = c;
      });
      harness.runFrames(1);
      const checkpoint = ALL_CHECKPOINTS.find((candidate) => candidate.id === id)!;
      expect(controller!.position.x).toBeCloseTo(checkpoint.x, 1);
      expect(controller!.position.z).toBeCloseTo(checkpoint.z, 1);
    },
    MOUNT_TIMEOUT_MS,
  );

  it('never resumes a child in one location at a checkpoint saved in another', () => {
    for (const manifest of SOURCE_LOCATION_MANIFESTS) {
      const elsewhere = ALL_CHECKPOINTS.find((c) => c.regionId !== manifest.regionId)!;
      const resumed = resolveSpawnCheckpoint(manifest.regionId, elsewhere.id);
      expect(resumed.regionId, manifest.regionId).toBe(manifest.regionId);
      // The fallback is this location's first checkpoint, the one a first visit starts at.
      expect(resumed.id, manifest.regionId).toBe(manifest.checkpoints.ids[0]);
    }
  });
});
