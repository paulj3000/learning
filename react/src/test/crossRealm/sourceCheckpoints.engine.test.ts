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
import {
  everyWorldChangeKey as everyKey,
  NO_PROGRESS,
} from '../../features/island-map/three/runtime/testing/worldStates';
import { entryCheckpoint } from '../../features/island-map/three/runtime/safeSpawn';

/**
 * The only saved checkpoints a first visit (no world progress) may not resume at, each with its
 * reason. A new one fails the no-progress case below, so it is decided here, on purpose.
 */
const UNREACHABLE_WITHOUT_PROGRESS: Readonly<Record<string, string>> = {
  // Behind the unrepaired crossing: an Explorer reaches it through the tide trial, which opens the
  // crossing for that visit only and records no world change (D13). It resumes at the bay's entry.
  'pirate-builder-bay:cove': 'the crossing is unrepaired (no BRIDGE_REPAIRED)',
};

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

  it.each(saved)(
    '%s: with no world progress, the runtime at %s places the child on it or, if listed, at the entry',
    async (_regionId, id, manifest) => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      harness = mount({ manifest, startCheckpointId: id, worldState: NO_PROGRESS });
      await harness.engine.ready;
      const placed = harness.engine.childPlacement();
      if (id in UNREACHABLE_WITHOUT_PROGRESS) {
        const entry = entryCheckpoint(manifest.regionId);
        expect(harness.engine.spawn, id).toMatchObject({
          checkpoint: { id: entry.id },
          fallback: 'UNREACHABLE',
        });
        expect(placed.x).toBeCloseTo(entry.x, 1);
        expect(placed.z).toBeCloseTo(entry.z, 1);
      } else {
        const checkpoint = ALL_CHECKPOINTS.find((candidate) => candidate.id === id)!;
        expect(harness.engine.spawn, id).toMatchObject({ checkpoint: { id }, fallback: null });
        expect(placed.x).toBeCloseTo(checkpoint.x, 1);
        expect(placed.z).toBeCloseTo(checkpoint.z, 1);
      }
    },
    MOUNT_TIMEOUT_MS,
  );

  it('lists only checkpoints that exist', () => {
    for (const id of Object.keys(UNREACHABLE_WITHOUT_PROGRESS)) {
      expect(
        saved.some(([, savedId]) => savedId === id),
        id,
      ).toBe(true);
    }
  });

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
