import { describe, expect, it } from 'vitest';
import { PLAYER_ENTITY_ID } from '../contracts/player';
import {
  ABILITY_FADE_SECONDS,
  ABILITY_LIMITS,
  AbilitiesService,
  validateAbilitiesAgainstLayout,
  validateAbilitiesConfig,
} from './abilities';
import { validateCollectiblesConfig } from './collectibles';
import { registerGameplayComponents, validateGameplayLayout } from './registerGameplayComponents';
import { createHarness, type Harness } from './testHarness';

const harness = () => createHarness(registerGameplayComponents);

const ZONE = { minX: 0, maxX: 10, minZ: 0, maxZ: 10 };
const COCONUT = {
  id: 'coconut',
  grantedBy: 'pickup.coconut',
  zones: [ZONE],
  override: { jumpHeight: 2 },
};
const PICKUP = { id: 'pickup.coconut', position: { x: 50, y: 0, z: 50 }, pickupRadius: 1 };
const INSIDE = { x: 5, y: 0, z: 5 };
const OUTSIDE = { x: 50, y: 0, z: 50 };

async function start(h: Harness, abilities: unknown[] = [COCONUT], extra = {}) {
  await h.start([
    { id: 'gameplay.collectibles', config: { collectibles: [PICKUP] } },
    { id: 'gameplay.abilities', config: { abilities, ...extra } },
  ]);
  return h.runtime.services.get(AbilitiesService)!;
}

/** Collects the pickup (the player stands on it), then leaves it. */
function collect(h: Harness) {
  h.setPlayer(OUTSIDE);
  h.advance(0.05);
}

const gained = (h: Harness) => h.eventsNamed('AbilityGained');
const ended = (h: Harness) => h.eventsNamed('AbilityEnded');

describe('abilities: validation', () => {
  it('accepts a valid config and applies defaults for no config', () => {
    expect(validateAbilitiesConfig({ abilities: [COCONUT] }).ok).toBe(true);
    const empty = validateAbilitiesConfig(undefined);
    expect(empty.ok && empty.value).toEqual({ abilities: [], alreadyGranted: [] });
  });

  it('enforces the jump height limits 0.2 to 2.5', () => {
    const at = (jumpHeight: number) =>
      validateAbilitiesConfig({ abilities: [{ ...COCONUT, override: { jumpHeight } }] }).ok;
    expect(at(0.2)).toBe(true);
    expect(at(2.5)).toBe(true);
    expect(at(0.19)).toBe(false);
    expect(at(2.51)).toBe(false);
    expect(at(Number.NaN)).toBe(false);
  });

  it('bounds the counts: at most 8 abilities and 8 zones each', () => {
    const many = Array.from({ length: ABILITY_LIMITS.maxAbilities + 1 }, (_, i) => ({
      ...COCONUT,
      id: `a${i}`,
      grantedBy: `p${i}`,
    }));
    expect(validateAbilitiesConfig({ abilities: many }).ok).toBe(false);
    expect(validateAbilitiesConfig({ abilities: many.slice(0, 8) }).ok).toBe(true);
    const zones = Array.from({ length: 9 }, () => ZONE);
    expect(validateAbilitiesConfig({ abilities: [{ ...COCONUT, zones }] }).ok).toBe(false);
    expect(
      validateAbilitiesConfig({ abilities: [{ ...COCONUT, zones: zones.slice(0, 8) }] }).ok,
    ).toBe(true);
  });

  it('rejects bad zones, unknown override keys, duplicates and unknown restores', () => {
    const bad = (ability: unknown, extra = {}) =>
      validateAbilitiesConfig({ abilities: [ability], ...extra }).ok;
    expect(bad({ ...COCONUT, zones: [] })).toBe(false);
    expect(bad({ ...COCONUT, zones: [{ ...ZONE, minX: 20 }] })).toBe(false);
    expect(bad({ ...COCONUT, zones: [{ ...ZONE, minY: 3, maxY: 1 }] })).toBe(false);
    expect(bad({ ...COCONUT, override: { jumpHeight: 1, speed: 2 } })).toBe(false);
    expect(bad({ ...COCONUT, override: {} })).toBe(false);
    expect(bad(COCONUT, { alreadyGranted: ['nope'] })).toBe(false);
    const twice = validateAbilitiesConfig({
      abilities: [COCONUT, { ...COCONUT, id: 'other' }],
    });
    expect(twice.ok).toBe(false);
  });

  it('cross-checks grantedBy against the collectibles in validateGameplayLayout', () => {
    const abilities = validateAbilitiesConfig({ abilities: [COCONUT] });
    const collectibles = validateCollectiblesConfig({ collectibles: [PICKUP] });
    if (!abilities.ok || !collectibles.ok) throw new Error('setup');
    expect(
      validateGameplayLayout({ abilities: abilities.value, collectibles: collectibles.value }),
    ).toEqual([]);
    const missing = validateGameplayLayout({ abilities: abilities.value });
    expect(missing).toEqual([
      {
        path: 'abilities.coconut.grantedBy',
        message: 'collectible "pickup.coconut" does not exist',
      },
    ]);
    expect(
      validateAbilitiesAgainstLayout({ abilities: abilities.value, collectibleIds: new Set() }),
    ).toHaveLength(1);
  });
});

describe('abilities: granting and zones', () => {
  it('is not active before the pickup, even inside the zone', async () => {
    const h = harness();
    const api = await start(h);
    h.setPlayer(INSIDE);
    h.advance(0.2);
    expect(api.owns('coconut')).toBe(false);
    expect(api.movementOverride()).toBeNull();
    expect(gained(h)).toEqual([]);
    h.dispose();
  });

  it('the pickup grants it once; the override applies inside the zone', async () => {
    const h = harness();
    const api = await start(h);
    collect(h);
    expect(gained(h)).toEqual([{ abilityId: 'coconut', pickupId: 'pickup.coconut' }]);
    expect(api.owns('coconut')).toBe(true);
    expect(api.movementOverride()).toBeNull();
    h.setPlayer(INSIDE);
    h.advance(0.05);
    expect(api.isActive('coconut')).toBe(true);
    expect(api.movementOverride()).toEqual({ jumpHeight: 2, weight: 1 });
    h.dispose();
  });

  it('leaving ends it with LEFT_ZONES and fades the override back, then none', async () => {
    const h = harness();
    const api = await start(h);
    collect(h);
    h.setPlayer(INSIDE);
    h.advance(0.1);
    h.setPlayer(OUTSIDE);
    h.advance(0.1);
    expect(ended(h)).toEqual([{ abilityId: 'coconut', reason: 'LEFT_ZONES' }]);
    expect(api.isActive('coconut')).toBe(false);
    const mid = api.movementOverride()!;
    expect(mid.weight).toBeGreaterThan(0);
    expect(mid.weight).toBeLessThan(1);
    h.advance(ABILITY_FADE_SECONDS);
    expect(api.movementOverride()).toBeNull();
    expect(ended(h)).toHaveLength(1);
    h.dispose();
  });

  it('stays active inside the zone for any length of time (no timer)', async () => {
    const h = harness();
    const api = await start(h);
    collect(h);
    h.setPlayer(INSIDE);
    h.advance(600);
    expect(api.isActive('coconut')).toBe(true);
    expect(api.movementOverride()).toEqual({ jumpHeight: 2, weight: 1 });
    expect(ended(h)).toEqual([]);
    h.dispose();
  });

  it('re-entering reapplies without a new pickup or a second AbilityGained', async () => {
    const h = harness();
    const api = await start(h);
    collect(h);
    h.setPlayer(INSIDE);
    h.advance(0.1);
    h.setPlayer(OUTSIDE);
    h.advance(1);
    h.setPlayer(INSIDE);
    h.advance(0.1);
    expect(api.isActive('coconut')).toBe(true);
    expect(api.movementOverride()).toEqual({ jumpHeight: 2, weight: 1 });
    expect(gained(h)).toHaveLength(1);
    // The same pickup again (a new visit's reset) never grants twice.
    expect(ended(h)).toHaveLength(1);
    h.dispose();
  });

  it('honours the zone height range and any of several zones', async () => {
    const h = harness();
    const api = await start(h, [
      {
        ...COCONUT,
        zones: [
          { ...ZONE, minY: 0, maxY: 2 },
          { minX: 20, maxX: 30, minZ: 0, maxZ: 10 },
        ],
      },
    ]);
    collect(h);
    h.setPlayer({ x: 5, y: 5, z: 5 });
    h.advance(0.05);
    expect(api.isActive('coconut')).toBe(false);
    h.setPlayer({ x: 25, y: 5, z: 5 });
    h.advance(0.05);
    expect(api.isActive('coconut')).toBe(true);
    h.dispose();
  });

  it('alreadyGranted restores ownership silently', async () => {
    const h = harness();
    const api = await start(h, [COCONUT], { alreadyGranted: ['coconut'] });
    h.setPlayer(INSIDE);
    h.advance(0.1);
    expect(api.isActive('coconut')).toBe(true);
    expect(gained(h)).toEqual([]);
    h.dispose();
  });

  it('the highest jump height wins when zones overlap', async () => {
    const h = harness();
    const api = await start(
      h,
      [
        COCONUT,
        { ...COCONUT, id: 'boots', grantedBy: 'pickup.boots', override: { jumpHeight: 1.5 } },
      ],
      { alreadyGranted: ['coconut', 'boots'] },
    );
    h.setPlayer(INSIDE);
    h.advance(0.1);
    expect(api.movementOverride()).toEqual({ jumpHeight: 2, weight: 1 });
    h.dispose();
  });
});

describe('abilities: recovery', () => {
  it('a recovery ends it at once with RECOVERED, keeps ownership, and reapplies inside a zone', async () => {
    const h = harness();
    const api = await start(h);
    collect(h);
    h.setPlayer(INSIDE);
    h.advance(0.1);
    h.runtime.events.emit('PlayerRecovered' as never, { reason: 'HAZARD' } as never);
    h.setPlayer(OUTSIDE);
    h.advance(0.05);
    expect(ended(h)).toEqual([{ abilityId: 'coconut', reason: 'RECOVERED' }]);
    // No fade after a recovery: the override is gone at once.
    expect(api.movementOverride()).toBeNull();
    expect(api.owns('coconut')).toBe(true);
    // Respawn inside the zone: the ability applies again, silently.
    h.runtime.events.emit('PlayerRecovered' as never, { reason: 'HAZARD' } as never);
    h.setPlayer(INSIDE);
    h.advance(0.05);
    expect(api.isActive('coconut')).toBe(true);
    expect(gained(h)).toHaveLength(1);
    h.dispose();
  });

  it('a recovery with nothing active emits nothing', async () => {
    const h = harness();
    await start(h);
    collect(h);
    h.runtime.events.emit('PlayerRecovered' as never, { reason: 'HAZARD' } as never);
    h.advance(0.1);
    expect(ended(h)).toEqual([]);
    h.dispose();
  });
});

describe('abilities: no countdown, opt-in', () => {
  it('exposes no time, countdown or expiry in the API or the events', async () => {
    const h = harness();
    const api = await start(h);
    collect(h);
    h.setPlayer(INSIDE);
    h.advance(0.1);
    h.setPlayer(OUTSIDE);
    h.advance(0.1);
    const bad = /remain|countdown|timer|expire|seconds|duration|time/i;
    expect(Object.keys(api).filter((k) => bad.test(k))).toEqual([]);
    for (const payload of [...gained(h), ...ended(h)]) {
      expect(Object.keys(payload as object).filter((k) => bad.test(k))).toEqual([]);
    }
    expect(Object.keys(api.movementOverride() ?? {})).toEqual(['jumpHeight', 'weight']);
    h.dispose();
  });

  it('without the capability there is no service and no event', async () => {
    const h = harness();
    await h.start([{ id: 'gameplay.collectibles', config: { collectibles: [PICKUP] } }]);
    expect(h.runtime.services.get(AbilitiesService)).toBeUndefined();
    h.setPlayer(OUTSIDE);
    h.advance(0.2);
    expect(gained(h)).toEqual([]);
    expect(h.runtime.world.bySemanticId(PLAYER_ENTITY_ID)).toBeDefined();
    h.dispose();
  });
});
