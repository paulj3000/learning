import { describe, expect, it } from 'vitest';
import {
  createPlayerTransform,
  PLAYER_ENTITY_ID,
  PlayerTransformComponent,
  type Vec3Like,
} from '../contracts/player';
import { registerGameplayComponents } from './registerGameplayComponents';
import {
  TargetCommitDwellOverrideService,
  TargetCommitsService,
  validateTargetCommitsConfig,
} from './targetCommits';
import { createHarness, type Harness } from './testHarness';

const TARGETS = {
  targets: [
    { entityId: 'stone.1', platformId: 'stone1', via: ['LAND'] },
    { entityId: 'stone.2', platformId: 'engine:stone2', via: ['LAND'] },
    { entityId: 'pad.a', platformId: 'pad', via: ['BOUNCE', 'LAND'] },
    { entityId: 'bell.1', platformId: 'bell', via: ['BUMP'] },
  ],
};
const WALK = { x: 1.5, y: 0, z: 0 };
const STILL = { x: 0, y: 0, z: 0 };

async function started(extra: Record<string, unknown> = {}, platforms = false): Promise<Harness> {
  const h = createHarness(registerGameplayComponents);
  await h.start([
    ...(platforms
      ? [
          {
            id: 'gameplay.platforms',
            config: {
              platforms: [
                {
                  id: 'pad',
                  position: { x: 0, y: 0, z: 0 },
                  size: { x: 3, y: 0.4, z: 3 },
                  bounceHeight: 2.5,
                },
              ],
            },
          },
        ]
      : []),
    { id: 'gameplay.targets', config: { ...TARGETS, ...extra } },
  ]);
  return h;
}

/** Writes the canonical transform as the movement system would for one step. */
function put(
  h: Harness,
  state: { support: string | null; grounded?: boolean; velocity?: Vec3Like; from?: Vec3Like },
): void {
  const entity = h.runtime.world.bySemanticId(PLAYER_ENTITY_ID)!;
  const position = { x: 0, y: 0.4, z: 0 };
  h.runtime.world.set(entity, PlayerTransformComponent, {
    ...createPlayerTransform(position),
    previousPosition: state.from ?? position,
    velocity: state.velocity ?? STILL,
    grounded: state.grounded ?? true,
    supportId: state.support,
  });
}
const land = (h: Harness) =>
  h.runtime.events.emit('PlayerLanded' as never, { impactSpeed: 3 } as never);
const landedOn = (h: Harness) => h.eventsNamed('PlayerLandedOn');

describe('target commit validation', () => {
  it('defaults the dwell to 0.5 s and accepts an engine: prefix', () => {
    const result = validateTargetCommitsConfig(TARGETS);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.commitDwellSeconds).toBe(0.5);
    expect(validateTargetCommitsConfig(undefined).ok).toBe(true);
  });

  it('keeps the dwell between 0.2 and 2.0 s', () => {
    for (const bad of [0.1, 2.5, Number.NaN, '0.5']) {
      const result = validateTargetCommitsConfig({ commitDwellSeconds: bad, targets: [] });
      expect(result.ok, String(bad)).toBe(false);
    }
    for (const good of [0.2, 0.4, 0.8, 2]) {
      expect(validateTargetCommitsConfig({ commitDwellSeconds: good }).ok).toBe(true);
    }
  });

  it('reports readable problems for bad targets', () => {
    const result = validateTargetCommitsConfig({
      targets: [
        { entityId: 'a b', platformId: 'p', via: ['LAND'] },
        { entityId: 'a', platformId: 'p', via: [] },
        { entityId: 'a', platformId: 'engine:p', via: ['LAND', 'LAND', 'JUMP'] },
        'nope',
      ],
    });
    expect(result.ok).toBe(false);
    const text = result.issues.map((i) => `${i.path} ${i.message}`).join('\n');
    expect(text).toContain('targets[0].entityId must be a semantic id');
    expect(text).toContain('targets[1].via must be a non-empty list of LAND, BOUNCE, BUMP');
    expect(text).toContain('targets[2].entityId duplicate "a"');
    expect(text).toContain('targets[2].platformId "engine:p" is already the target of');
    expect(text).toContain('targets[2].via[1] duplicate "LAND"');
    expect(text).toContain('targets[2].via[2] must be one of');
    expect(text).toContain('targets[3] must be an object');
  });
});

describe('PlayerLandedOn', () => {
  it('commits once after the dwell for a landing, and not again while the child stays', async () => {
    const h = await started();
    put(h, { support: null, grounded: false });
    h.advance(0.1);
    land(h);
    put(h, { support: 'stone1' });
    h.advance(0.4);
    expect(landedOn(h)).toEqual([]);
    h.advance(0.2);
    expect(landedOn(h)).toEqual([
      { entityId: 'stone.1', platformId: 'stone1', commitMethod: 'LAND' },
    ]);
    h.advance(3);
    expect(landedOn(h)).toHaveLength(1);
    h.dispose();
  });

  it('commits when the child walks onto the target (own horizontal movement)', async () => {
    const h = await started();
    put(h, { support: 'stone1' });
    h.advance(0.1);
    // Stepping from stone1 to stone2 under their own walking: the support changes while moving.
    put(h, { support: 'stone2', velocity: WALK });
    h.advance(0.1);
    put(h, { support: 'stone2' });
    h.advance(0.6);
    expect(landedOn(h)).toEqual([
      { entityId: 'stone.2', platformId: 'engine:stone2', commitMethod: 'LAND' },
    ]);
    h.dispose();
  });

  it('emits nothing when carried onto the target by a platform, turntable or lift', async () => {
    const h = await started();
    put(h, { support: 'ferry' });
    h.advance(0.2);
    // The support becomes the target with no landing and none of the child's own movement.
    put(h, { support: 'stone1' });
    h.advance(3);
    expect(landedOn(h)).toEqual([]);
    h.dispose();
  });

  it('emits nothing for a respawn onto a target until the child leaves and arrives again', async () => {
    const h = await started();
    put(h, { support: null, grounded: false });
    h.advance(0.1);
    // A recovery places the child on the target (even with a landing and speed in the same step).
    h.runtime.events.emit('PlayerRecovered' as never, { reason: 'HAZARD' } as never);
    land(h);
    put(h, { support: 'stone1', velocity: WALK });
    h.advance(3);
    expect(landedOn(h)).toEqual([]);
    put(h, { support: null, grounded: false });
    h.advance(0.1);
    land(h);
    put(h, { support: 'stone1' });
    h.advance(0.7);
    expect(landedOn(h)).toHaveLength(1);
    h.dispose();
  });

  it('treats a one-step jump in position as a placement, not walking', async () => {
    const h = await started();
    put(h, { support: 'stone1', velocity: WALK, from: { x: -20, y: 0.4, z: 0 } });
    h.advance(3);
    expect(landedOn(h)).toEqual([]);
    h.dispose();
  });

  it('emits nothing for a mid-air brush (never grounded on it)', async () => {
    const h = await started();
    put(h, { support: 'stone1', grounded: false, velocity: WALK });
    h.advance(3);
    put(h, { support: null, grounded: false });
    h.advance(1);
    expect(landedOn(h)).toEqual([]);
    h.dispose();
  });

  it('emits nothing when the child leaves before the dwell ends, then commits on a full stay', async () => {
    const h = await started();
    land(h);
    put(h, { support: 'stone1' });
    h.advance(0.4);
    put(h, { support: null, grounded: false });
    h.advance(0.5);
    expect(landedOn(h)).toEqual([]);
    land(h);
    put(h, { support: 'stone1' });
    h.advance(0.7);
    expect(landedOn(h)).toHaveLength(1);
    h.dispose();
  });

  it('a recovery during the dwell cancels it', async () => {
    const h = await started();
    land(h);
    put(h, { support: 'stone1' });
    h.advance(0.3);
    h.runtime.events.emit('PlayerRecovered' as never, { reason: 'HAZARD' } as never);
    h.advance(3);
    expect(landedOn(h)).toEqual([]);
    h.dispose();
  });

  it('a fall into a hazard emits nothing', async () => {
    const h = await started();
    land(h);
    put(h, { support: 'stone1' });
    h.advance(0.2);
    put(h, { support: null, grounded: false });
    h.runtime.events.emit('PlayerRecovered' as never, { reason: 'HAZARD', hazardId: 'w' } as never);
    h.advance(2);
    expect(landedOn(h)).toEqual([]);
    expect(h.eventsNamed('PlayerBouncedFrom')).toEqual([]);
    expect(h.eventsNamed('PlayerBumpedHead')).toEqual([]);
    h.dispose();
  });

  it('only commits targets that list LAND', async () => {
    const h = await started();
    land(h);
    put(h, { support: 'bell' });
    h.advance(2);
    expect(landedOn(h)).toEqual([]);
    h.dispose();
  });

  it('uses the dwell override at creation and a runtime change', async () => {
    const h = createHarness(registerGameplayComponents);
    h.runtime.services.provide(TargetCommitDwellOverrideService, 0.8);
    await h.start([{ id: 'gameplay.targets', config: TARGETS }]);
    const api = h.runtime.services.require(TargetCommitsService);
    expect(api.commitDwellSeconds()).toBe(0.8);
    land(h);
    put(h, { support: 'stone1' });
    h.advance(0.7);
    expect(landedOn(h)).toEqual([]);
    h.advance(0.2);
    expect(landedOn(h)).toHaveLength(1);
    expect(api.setCommitDwellSeconds(0.1)).toBe(false);
    expect(api.setCommitDwellSeconds(0.4)).toBe(true);
    put(h, { support: null, grounded: false });
    h.advance(0.1);
    land(h);
    put(h, { support: 'stone1' });
    h.advance(0.5);
    expect(landedOn(h)).toHaveLength(2);
    h.dispose();
  });

  it('is fully inert without the capability', async () => {
    const h = createHarness(registerGameplayComponents);
    await h.start([{ id: 'gameplay.checkpoints', config: { checkpoints: [] } }]);
    land(h);
    put(h, { support: 'stone1' });
    h.advance(2);
    expect(h.runtime.services.get(TargetCommitsService)).toBeUndefined();
    expect(h.events.map((e) => e.name).filter((n) => n.startsWith('Player'))).toEqual([
      'PlayerLanded',
    ]);
    h.dispose();
  });
});

describe('PlayerBouncedFrom', () => {
  it('follows PlayerBounced for an own landing on a pad target', async () => {
    const h = await started({}, true);
    land(h);
    put(h, { support: 'pad' });
    h.advance(0.1);
    expect(h.eventsNamed('PlayerBounced')).toHaveLength(1);
    expect(h.eventsNamed('PlayerBouncedFrom')).toEqual([{ entityId: 'pad.a', platformId: 'pad' }]);
    h.dispose();
  });

  it('emits nothing for a pad the child was carried onto or respawned on', async () => {
    const carried = await started({}, true);
    put(carried, { support: 'pad' });
    carried.advance(0.2);
    expect(carried.eventsNamed('PlayerBounced')).toHaveLength(1);
    expect(carried.eventsNamed('PlayerBouncedFrom')).toEqual([]);
    carried.dispose();

    const respawned = await started({}, true);
    respawned.runtime.events.emit('PlayerRecovered' as never, { reason: 'HAZARD' } as never);
    land(respawned);
    put(respawned, { support: 'pad', velocity: WALK });
    respawned.advance(0.2);
    expect(respawned.eventsNamed('PlayerBouncedFrom')).toEqual([]);
    respawned.dispose();
  });

  it('is not emitted for a pad that does not list BOUNCE', async () => {
    const h = await started(
      { targets: [{ entityId: 'pad.a', platformId: 'pad', via: ['LAND'] }] },
      true,
    );
    land(h);
    put(h, { support: 'pad' });
    h.advance(0.2);
    expect(h.eventsNamed('PlayerBouncedFrom')).toEqual([]);
    h.dispose();
  });
});

describe('PlayerBumpedHead', () => {
  it('is emitted for a BUMP target only, never for another collider or a LAND target', async () => {
    const h = await started();
    const api = h.runtime.services.require(TargetCommitsService);
    api.headBumped('bell');
    expect(h.eventsNamed('PlayerBumpedHead')).toEqual([{ entityId: 'bell.1', platformId: 'bell' }]);
    api.headBumped('ceiling');
    api.headBumped('stone1');
    expect(h.eventsNamed('PlayerBumpedHead')).toHaveLength(1);
    h.dispose();
  });
});
