import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_JUMP_CONFIGURATION, resolveJumpConfiguration } from '@lai/game-engine/movement';
import { SOURCE_LOCATION_MANIFESTS } from '../island-map/three/runtime/manifests';
import { FIREPEAK_HEART_ADVENTURE } from './firepeak/heartAdventureDefinition';
import { TREASURE_COVE_ADVENTURE } from './treasureCoveAdventure';

/**
 * TR2 ER-05: variable-height jump (jump cut) is opt-in per location. No shipped location or
 * adventure turns it on, so every one keeps today's fixed-height jump.
 */
describe('jump cut stays off in every shipped location (TR2 ER-05)', () => {
  it('the engine default has jump cut off', () => {
    expect(DEFAULT_JUMP_CONFIGURATION.jumpCut.enabled).toBe(false);
  });

  it('no source location manifest (Pirate Builder Bay included) enables it', () => {
    for (const manifest of SOURCE_LOCATION_MANIFESTS) {
      const jump = resolveJumpConfiguration(manifest.movement?.jump);
      expect(jump.jumpCut.enabled, manifest.regionId).toBe(false);
      expect(jump.jumpCut.fallGravityScale, manifest.regionId).toBe(1);
    }
  });

  it("Pirate's Leap (Treasure Cove) and the Heart of Firepeak request the default jump", () => {
    for (const adventure of [TREASURE_COVE_ADVENTURE, FIREPEAK_HEART_ADVENTURE]) {
      const requests = adventure.capabilities.filter((c) => c.id === 'movement.jump');
      expect(requests.length).toBe(1);
      const config = requests[0]!.config as Record<string, unknown> | undefined;
      expect(config === undefined || !('jumpCut' in config)).toBe(true);
      expect(resolveJumpConfiguration(config).jumpCut.enabled).toBe(false);
    }
  });

  it("the Django scenes of Pirate's Leap and Firepeak carry no jump cut", () => {
    for (const file of [
      'firepeak_heart_scene.json',
      'pirates_leap_course.json',
      'pirates_leap_bridge.json',
      'treasure_cove_layout.json',
    ]) {
      const raw = readFileSync(resolve(__dirname, '../../../../lai/apps/regions', file), 'utf8');
      expect(raw).not.toContain('jumpCut');
    }
  });
});
