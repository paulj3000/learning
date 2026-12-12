/**
 * LAI-14 cross-realm fixture: checkpoints and respawn restore the child's position, in every
 * server-built realm, from each realm's own seed data (no hand-placed coordinates).
 *
 * - Re-entry: every checkpoint a realm publishes resolves to itself (`resolveSpawnCheckpoint`),
 *   and an unknown saved id falls back to the realm's first checkpoint, not elsewhere.
 * - Resume (engine bridge `gameplay.checkpoints`): resuming at any checkpoint places the child
 *   exactly there, with no `CourseCheckpointReached` (the server already holds it); earned world
 *   changes resume at the furthest earned checkpoint; a first visit places nobody.
 * - Respawn (engine bridge `gameplay.hazards`): stepping into every hazard sends the child back
 *   once, to the last reached checkpoint, with one `PlayerRecovered` naming the hazard.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  publishRegionCheckpoints,
  resolveSpawnCheckpoint,
  unpublishRegionCheckpoints,
} from '../../features/discovery/checkpoints';
import { mountEngineBridge } from '../../features/game-engine/bridge/engineBridge';
import type { BuiltRegion } from '../../features/region-play/regionManifest';
import { earnedBridgeCheckpoints } from '../../features/region-play/engineBridgeProgress';
import {
  bridgeCheckpointsOf,
  bridgeConfigOf,
  bridgeHazardsOf,
  bridgeHost,
  bridgePlatformFootprintsOf,
  hazardPoint,
  type BridgeConfig,
} from './bridgeHarness';
import { SERVER_REALMS, type ServerRealm } from './serverRealms';

const built = new Map<string, BuiltRegion>();

// Building is cheap (no validation here), but it reads seed files: an explicit budget so a
// loaded CI runner never trips the 10 s default hook timeout (as the navigation test did).
beforeAll(async () => {
  const regions = await Promise.all(SERVER_REALMS.map((realm) => realm.build()));
  SERVER_REALMS.forEach((realm, index) => built.set(realm.id, regions[index]!));
}, 60_000);

afterAll(() => {
  for (const regionId of new Set(SERVER_REALMS.map((realm) => realm.regionId))) {
    unpublishRegionCheckpoints(regionId);
  }
});

const bridgeRealms = (): { realm: ServerRealm; config: BridgeConfig }[] =>
  SERVER_REALMS.flatMap((realm) => {
    const config = bridgeConfigOf(built.get(realm.id)!.manifest);
    return config && bridgeCheckpointsOf(config).length > 0 ? [{ realm, config }] : [];
  });

/** The world-change keys behind every gated checkpoint (`world:<key>`). */
const gateKeys = (config: BridgeConfig) =>
  bridgeCheckpointsOf(config).flatMap((c) =>
    c.requiresSignalId?.startsWith('world:') ? [c.requiresSignalId.slice('world:'.length)] : [],
  );

describe('cross-realm checkpoints and respawn (LAI-14)', () => {
  it('has engine-bridge checkpoints in the realms that run them', () => {
    expect(bridgeRealms().map(({ realm }) => realm.id)).toEqual([
      'treasure-rush-cove+pirates-leap',
      'firepeak-heart',
      'north-pole-village@SPROUT',
      'north-pole-village@PATHFINDER',
      'north-pole-village@EXPLORER',
      'crocodile-creek',
    ]);
  });

  it.each(SERVER_REALMS.map((realm) => [realm.id, realm] as const))(
    '%s: a saved checkpoint restores its own position on re-entry',
    (_id, realm) => {
      const { checkpoints } = built.get(realm.id)!;
      expect(checkpoints.length).toBeGreaterThan(0);
      publishRegionCheckpoints(realm.regionId, checkpoints);
      for (const checkpoint of checkpoints) {
        expect(resolveSpawnCheckpoint(realm.regionId, checkpoint.id)).toMatchObject({
          id: checkpoint.id,
          x: checkpoint.x,
          z: checkpoint.z,
        });
      }
      expect(resolveSpawnCheckpoint(realm.regionId, 'welcome-harbor:not-here').id).toBe(
        checkpoints[0]!.id,
      );
      unpublishRegionCheckpoints(realm.regionId);
    },
  );

  it('resumes at every engine checkpoint exactly, with no reached event', () => {
    for (const { realm, config } of bridgeRealms()) {
      const signals = bridgeCheckpointsOf(config).flatMap((c) =>
        c.requiresSignalId ? [c.requiresSignalId] : [],
      );
      for (const checkpoint of bridgeCheckpointsOf(config)) {
        const fake = bridgeHost(config, { x: 0, z: 0 });
        const mount = mountEngineBridge(fake.value);
        expect(mount.api.issues, realm.id).toEqual([]);
        mount.api.setSignals(signals);
        expect(mount.api.resume([checkpoint.id]), `${realm.id} ${checkpoint.id}`).toEqual({
          placedAt: checkpoint.id,
          unknown: [],
        });
        expect(fake.teleports.at(-1), `${realm.id} ${checkpoint.id}`).toEqual(checkpoint.position);
        expect(fake.reached).toEqual([]);
        mount.dispose();
      }
    }
  });

  it('resumes a returning child at the furthest earned checkpoint, and a first visit nowhere', () => {
    for (const { realm, config } of bridgeRealms()) {
      const keys = gateKeys(config);
      const gated = bridgeCheckpointsOf(config).filter((c) => c.requiresSignalId);
      const block = config as unknown;

      const returning = bridgeHost(config, { x: 0, z: 0 });
      const mount = mountEngineBridge(returning.value);
      mount.api.setSignals(keys.map((key) => `world:${key}`));
      const result = mount.api.resume(earnedBridgeCheckpoints(block, keys));
      if (gated.length === 0) {
        expect(result.placedAt, realm.id).toBeNull();
      } else {
        expect(result, realm.id).toEqual({ placedAt: gated.at(-1)!.id, unknown: [] });
        expect(returning.teleports.at(-1), realm.id).toEqual(gated.at(-1)!.position);
      }
      mount.dispose();

      const first = bridgeHost(config, { x: 0, z: 0 });
      const fresh = mountEngineBridge(first.value);
      fresh.api.setSignals([]);
      expect(fresh.api.resume(earnedBridgeCheckpoints(block, [])), realm.id).toEqual({
        placedAt: null,
        unknown: [],
      });
      expect(first.teleports, realm.id).toEqual([]);
      fresh.dispose();
    }
  });

  it('sends the child back once from every hazard, to the last reached checkpoint', () => {
    let hazardsChecked = 0;
    for (const { realm, config } of bridgeRealms()) {
      const checkpoints = bridgeCheckpointsOf(config);
      const platforms = bridgePlatformFootprintsOf(config);
      const signals = checkpoints.flatMap((c) => (c.requiresSignalId ? [c.requiresSignalId] : []));
      for (const hazard of bridgeHazardsOf(config)) {
        if (hazard.inactiveWhenSignalId && signals.includes(hazard.inactiveWhenSignalId)) continue;
        const point = hazardPoint(hazard, platforms, checkpoints);
        expect(point, `${realm.id} ${hazard.id}: no clear ground point`).not.toBeNull();
        const back = checkpoints.find((c) => c.id === hazard.checkpointId)!;
        expect(back, `${realm.id} ${hazard.id}`).toBeDefined();

        const fake = bridgeHost(config, back.position);
        const mount = mountEngineBridge(fake.value);
        mount.api.setSignals(signals);
        mount.api.resume([back.id]);
        fake.at(point!.x, Math.min(0, hazard.belowY - 0.05), point!.z);
        fake.advance(0.5);
        expect(fake.recovered, `${realm.id} ${hazard.id}`).toEqual([
          { reason: 'HAZARD', checkpointId: back.id, hazardId: hazard.id },
        ]);
        expect(fake.teleports.at(-1), `${realm.id} ${hazard.id}`).toEqual(back.position);
        mount.dispose();
        hazardsChecked += 1;
      }
    }
    // Pirate's Leap 3, Heart 1, North Pole 1 per band, Creek 2.
    expect(hazardsChecked).toBe(9);
  });
});
