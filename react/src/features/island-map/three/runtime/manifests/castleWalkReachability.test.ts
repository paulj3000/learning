import { describe, expect, it } from 'vitest';
import { DEFAULT_STEP_HEIGHT } from '@lai/game-engine/movement';
import { isReachable } from '@lai/game-engine/navigation';
import { STORYKEEPER_CASTLE_CHECKPOINTS } from '../../../../discovery/checkpoints';
import { LIBRARY_CLUE_SPOTS, LIBRARY_CLUE_WALL_SPOT, ZONES } from '../../storykeeperCastleRegion';
import { manifestForBand } from '../manifestForBand';
import { manifestWalkability } from '../manifestWalkability';
import {
  CASTLE_PLATFORM_PRESETS,
  STORYBOOK_PATHWAY_GROUP,
  STUDIO_PAD_GROUP,
} from './castleRooms/castlePlatforms';
import { SOURCE_LOCATION_MANIFESTS } from './index';

/**
 * LAI-NAV-02b (owner rule 2026-12-08): every required castle activity is reachable by walking
 * alone, in every band. The shared engine's own walk grid and flood (`isReachable`) decide, with
 * the controller's step and body rules; a walking link never includes a jump. The navigation graph
 * validator (NAV-ENGINE-01) checks the same thing across every scene once it lands.
 */
const castle = SOURCE_LOCATION_MANIFESTS.find((m) => m.regionId === 'storykeeper-castle');
const doors = STORYKEEPER_CASTLE_CHECKPOINTS[0];
const BANDS = ['SPROUT', 'PATHFINDER', 'EXPLORER'] as const;

function zone(id: string) {
  const found = ZONES.find((z) => z.id === id);
  if (!found) throw new Error(`no zone ${id}`);
  return { minX: found.minX, maxX: found.maxX, minZ: found.minZ, maxZ: found.maxZ };
}

function spot(entityId: string) {
  const found = [...LIBRARY_CLUE_SPOTS, LIBRARY_CLUE_WALL_SPOT].find(
    (s) => s.entityId === entityId,
  );
  if (!found) throw new Error(`no spot ${entityId}`);
  return found;
}

describe('Storykeeper Castle: required activities are a walk (LAI-NAV-02b)', () => {
  it('starts from the castle doors', () => {
    expect(castle).toBeDefined();
    expect(doors.id).toBe('storykeeper-castle:entrance');
  });

  it.each(BANDS)('%s: the painted wall (Painted Words) is reachable without jumping', (band) => {
    const input = manifestWalkability(manifestForBand(castle!, band));
    expect(isReachable(input, doors, { rect: zone('castle-painted-wall') }).reachable).toBe(true);
  });

  it.each(BANDS)(
    '%s: every library clue and the clue wall (order the clues) are reachable without jumping',
    (band) => {
      const input = manifestWalkability(manifestForBand(castle!, band));
      for (const id of [
        'library-clue-diary',
        'library-clue-map',
        'library-clue-note',
        'library-clue-wall',
      ]) {
        const { x, z } = spot(id);
        expect(isReachable(input, doors, { x, z, approachRange: 2.5 }).reachable, id).toBe(true);
      }
    },
  );

  it.each(BANDS)(
    '%s: the Writing Room door is reachable without jumping, with every page stone shown (LAI-NAV-02c)',
    (band) => {
      const input = manifestWalkability(manifestForBand(castle!, band));
      expect(isReachable(input, doors, { rect: zone('castle-writing-room-door') }).reachable).toBe(
        true,
      );
      // Every page stone is still there to step on.
      for (const pad of STORYBOOK_PATHWAY_GROUP.pads) {
        expect(isReachable(input, doors, { x: pad.x, z: pad.z }).reachable, pad.key).toBe(true);
      }
    },
  );

  it('keeps the page stones under one step, so they never close the door bay', () => {
    const preset = CASTLE_PLATFORM_PRESETS[STORYBOOK_PATHWAY_GROUP.kind].height;
    for (const pad of STORYBOOK_PATHWAY_GROUP.pads) {
      expect(pad.height ?? preset, pad.key).toBeLessThanOrEqual(DEFAULT_STEP_HEIGHT);
    }
  });

  it('keeps the studio pads on the walk under one step, and the one off it a small hop', () => {
    const preset = CASTLE_PLATFORM_PRESETS[STUDIO_PAD_GROUP.kind].height;
    const height = (key: string) =>
      STUDIO_PAD_GROUP.pads.find((pad) => pad.key === key)?.height ?? preset;
    expect(height('red')).toBeLessThanOrEqual(DEFAULT_STEP_HEIGHT);
    expect(height('blue')).toBeLessThanOrEqual(DEFAULT_STEP_HEIGHT);
    // The optional platforming that is off the walk is kept.
    expect(height('yellow')).toBeGreaterThan(DEFAULT_STEP_HEIGHT);
  });

  it('keeps the three clues in three separate parts of the library', () => {
    const [a, b, c] = LIBRARY_CLUE_SPOTS;
    const apart = (p: { x: number; z: number }, q: { x: number; z: number }) =>
      Math.hypot(p.x - q.x, p.z - q.z);
    expect(Math.min(apart(a, b), apart(b, c), apart(a, c))).toBeGreaterThan(2.5);
  });
});
