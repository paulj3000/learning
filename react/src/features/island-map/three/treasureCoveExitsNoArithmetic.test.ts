import { afterEach, describe, expect, it } from 'vitest';
import { read } from '../../../api/parse';
import * as parse from '../../../api/play/parse';
import { bootstrapJson, piratesLeapSceneJson } from '../../../test/playFixtures';
import { unpublishRegionCheckpoints } from '../../discovery/checkpoints';
import { buildRegionManifest, DEFAULT_REGION_COPY } from '../../region-play/regionManifest';
import { toRegionSceneModel } from '../../region-play/sceneModel';
import { ENGINE_BRIDGE_EXTENSION_ID } from '../../game-engine/bridge/engineBridge';

/**
 * GE-STAB-01, mirroring the Castle's SC-R11 test: the way out of Treasure Cove, and out of
 * Pirate's Leap inside it, is never an arithmetic gate. The cove's back link always leads to the
 * harbor, whatever the child has (or has not) answered; nothing in the scene is a gated
 * navigation or an adventure step; no wall waits on a world change; and every required stretch of
 * Pirate's Leap has a walking route, so Pip's optional counting riddle only ever adds a bonus
 * bridge. The arithmetic chest stays a chest: the play API grades it, and leaving never needs it.
 */

const REGION = 'treasure-rush-cove';
const LOCATION = 'pirate-builder-bay';

/** Every world change a child can earn in the cove, including the arithmetic chest's. */
const EARNED_KEYS = [
  'TREASURE_RUSH_COVE_CHEST_OPENED',
  'TREASURE_COVE_QUEST_COMPLETE',
  'PIRATES_LEAP_RIDDLE_SOLVED',
  'PIRATES_LEAP_CHEST_OPENED',
];

const STATES: Record<string, string[]> = {
  'a new child': [],
  'a child who has opened the arithmetic chest': ['TREASURE_RUSH_COVE_CHEST_OPENED'],
  'a child who has earned everything': EARNED_KEYS,
  'a child with an unrelated change': ['SOMETHING_ELSE'],
};

async function buildCove(changeKeys: string[] = []) {
  const worldChanges = changeKeys.map((changeKey) => ({
    locationSlug: LOCATION,
    changeType: 'UNLOCK',
    changeKey,
    payload: { regionId: REGION },
    createdAt: '2026-12-07T00:00:00.000000Z',
  }));
  const region = { ...bootstrapJson().region, scene: await piratesLeapSceneJson() };
  const model = toRegionSceneModel(
    read(bootstrapJson({ region, worldChanges }), parse.regionBootstrap),
  );
  return buildRegionManifest(model, { worldSlug: 'learning-adventure-island' });
}

interface Route {
  routeId: string;
  kind: string;
}
interface Challenge {
  challengeId: string;
  optional: boolean;
  routes: Route[];
}
interface Platform {
  id: string;
  route: string;
  appearSignalId?: string;
}
interface Hazard {
  id: string;
  checkpointId: string;
}

function capability<T>(manifest: Awaited<ReturnType<typeof buildCove>>['manifest'], id: string) {
  const block = manifest.extensions.find((b) => b.extensionId === ENGINE_BRIDGE_EXTENSION_ID)!;
  const capabilities = block.config.capabilities as { id: string; config: T }[];
  return capabilities.find((c) => c.id === id)!.config;
}

afterEach(() => {
  unpublishRegionCheckpoints(REGION);
});

describe("Treasure Cove and Pirate's Leap exits carry no arithmetic gate (GE-STAB-01)", () => {
  it('always sends the back link to the harbor, whatever the world state', async () => {
    for (const [who, keys] of Object.entries(STATES)) {
      const { manifest } = await buildCove(keys);
      expect(manifest.copy.altNav, who).toEqual({
        label: DEFAULT_REGION_COPY.altNavLabel,
        to: '',
      });
    }
  });

  it('has no entry gate, and the landing spawn is the same in every state', async () => {
    for (const [who, keys] of Object.entries(STATES)) {
      const built = await buildCove(keys);
      expect(built.manifest.entryRequirements, who).toBeUndefined();
      expect(
        built.checkpoints.map((checkpoint) => checkpoint.id),
        who,
      ).toEqual([`${REGION}:cove-landing`]);
    }
  });

  it('makes no interaction a gated navigation or an adventure step', async () => {
    const { manifest } = await buildCove();
    expect(manifest.adventureBindings).toEqual([]);
    for (const interaction of manifest.interactions) {
      expect(interaction.requirements ?? [{ type: 'ALWAYS' }], interaction.id).toEqual([
        { type: 'ALWAYS' },
      ]);
      expect(['START_ADVENTURE', 'START_STORY'], interaction.id).not.toContain(
        interaction.action.kind,
      );
      expect(JSON.stringify(interaction), interaction.id).not.toContain('number-input');
    }
  });

  it('keeps the arithmetic chest a chest the play API grades, never a way out', async () => {
    const { manifest } = await buildCove();
    const chest = manifest.interactions.find((i) => i.id === `${REGION}:chest:cove-chest`)!;
    expect(chest.action.kind).toBe('SHOW_MESSAGE');
    expect(manifest.interactions.some((i) => i.action.kind === 'NAVIGATE')).toBe(false);
  });

  it('puts no wall or zone behind a world change', async () => {
    const { manifest } = await buildCove();
    for (const collider of manifest.colliders) {
      expect(collider.requirements, collider.rect.id).toBeUndefined();
    }
    // ZoneSpec has no `requirements` field, so the type already rules out a gated zone; this
    // guards against one arriving through untyped scene data.
    for (const zone of manifest.zones) {
      expect(Object.keys(zone), zone.rect.id).not.toContain('requirements');
    }
  });

  it("gives every required stretch of Pirate's Leap a walking route", async () => {
    const { manifest } = await buildCove();
    const { challenges } = capability<{ challenges: Challenge[] }>(
      manifest,
      'gameplay.jumpChallenges',
    );
    const required = challenges.filter((challenge) => !challenge.optional);
    expect(required.map((challenge) => challenge.challengeId)).toEqual([
      'leap-barrels',
      'leap-logs',
      'leap-ledge',
    ]);
    for (const challenge of required) {
      expect(
        challenge.routes.map((route) => route.kind),
        challenge.challengeId,
      ).toContain('ACCESSIBLE');
    }
  });

  it("lets Pip's optional counting riddle raise only an optional bonus bridge", async () => {
    const { manifest } = await buildCove();
    const { platforms } = capability<{ platforms: Platform[] }>(manifest, 'gameplay.platforms');
    const signalled = platforms.filter((platform) => platform.appearSignalId !== undefined);
    expect(signalled.map((platform) => platform.id)).toEqual(['leap-secret-bridge']);
    expect(signalled[0]!.appearSignalId).toBe('world:PIRATES_LEAP_RIDDLE_SOLVED');
    expect(signalled[0]!.route).toBe('OPTIONAL');
    // Every platform the course needs is there from the start, with no answer behind it.
    for (const platform of platforms.filter((p) => p.route === 'REQUIRED')) {
      expect(platform.appearSignalId, platform.id).toBeUndefined();
    }
  });

  it('recovers a child from the water to a checkpoint, never to a question', async () => {
    const { manifest } = await buildCove();
    const { checkpoints } = capability<{ checkpoints: { id: string }[] }>(
      manifest,
      'gameplay.checkpoints',
    );
    const ids = new Set(checkpoints.map((checkpoint) => checkpoint.id));
    const { hazards } = capability<{ hazards: Hazard[] }>(manifest, 'gameplay.hazards');
    expect(hazards.length).toBeGreaterThan(0);
    for (const hazard of hazards) {
      expect(ids.has(hazard.checkpointId), hazard.id).toBe(true);
      expect(JSON.stringify(hazard), hazard.id).not.toMatch(/number-input|challenge|answer/i);
    }
  });
});
