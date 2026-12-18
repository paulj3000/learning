/**
 * Living World Engine capability — unit tests (LWE-00, ADR-093).
 *
 * Covers:
 *  - Season computation (Req 8: seasonal environment profiles)
 *  - Day/night cycle audio integration (Req 7: environmental audio integration)
 *  - Resource cleanup (Req 16: ResourceScope and disposeDayNightCycle)
 *  - Realm profile validation for all four reference realms (Req 11, 18)
 */

import { describe, it, expect } from 'vitest';
import { seasonFrom } from './livingWorld';
import {
  applyTodTransition,
  createDayNightCycleState,
  disposeDayNightCycle,
  type DayNightCycleOptions,
} from './dayNightCycle';
import { createFakeSoundManager } from '../services/soundManager';
import { validateRealmEnvironmentProfile, type RealmEnvironmentProfile } from './envProfile';

// Reference realm profiles used only by these tests (location-specific data
// must not live in engine source — GE-075 / noLocationBranching acceptance test).
const REALM_PROFILES: Readonly<Record<string, Partial<RealmEnvironmentProfile>>> = Object.freeze({
  'welcome-harbor': {
    realmSlug: 'welcome-harbor',
    displayName: 'Welcome Harbor',
    clock: { mode: 'SIMULATED', initialHours: 10, realmHoursPerSecond: 0.08, paused: false },
    cycle: {
      enabled: true,
      defaultTransitionSeconds: 60,
      weatherTransitionSeconds: 15,
      bands: {
        DAWN: { lightingPreset: 'DAWN', ambientCueId: 'ambient.harbor.dawn' },
        MORNING: { lightingPreset: 'DAY', ambientCueId: 'ambient.harbor.day' },
        MIDDAY: { lightingPreset: 'DAY' },
        AFTERNOON: { lightingPreset: 'DAY' },
        DUSK: { lightingPreset: 'DUSK', ambientCueId: 'ambient.harbor.dusk' },
        EVENING: { lightingPreset: 'NIGHT', ambientCueId: 'ambient.harbor.night' },
        NIGHT: { lightingPreset: 'NIGHT' },
      },
    },
  },
  'treasure-rush': {
    realmSlug: 'treasure-rush',
    displayName: 'Treasure Rush',
    clock: { mode: 'FIXED', initialHours: 10, realmHoursPerSecond: 0.1, paused: false },
    cycle: {
      enabled: false,
      defaultTransitionSeconds: 30,
      weatherTransitionSeconds: 10,
      bands: {},
    },
    weather: { initial: 'CLEAR', kinds: {}, transitionSeconds: 5 },
  },
  'north-pole': {
    realmSlug: 'north-pole',
    displayName: 'North Pole',
    clock: { mode: 'FIXED', initialHours: 12, realmHoursPerSecond: 0.1, paused: false },
    cycle: {
      enabled: false,
      defaultTransitionSeconds: 30,
      weatherTransitionSeconds: 10,
      bands: {},
    },
    weather: { initial: 'SNOW', kinds: {}, transitionSeconds: 5 },
  },
  firepeak: {
    realmSlug: 'firepeak',
    displayName: 'Firepeak',
    clock: { mode: 'FIXED', initialHours: 12, realmHoursPerSecond: 0.1, paused: false },
    cycle: {
      enabled: false,
      defaultTransitionSeconds: 30,
      weatherTransitionSeconds: 10,
      bands: {},
    },
    weather: { initial: 'CLEAR', kinds: {}, transitionSeconds: 5 },
  },
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function fakeLighting() {
  const calls: string[] = [];
  const stubValues = {
    ambientColor: 0xffffff,
    ambientIntensity: 0.4,
    sunColor: 0xffffff,
    sunIntensity: 1.0,
    sunElevation: 45,
    sunAzimuth: 180,
    skyColor: 0x87ceeb,
  };
  return {
    set(presetId: string) {
      calls.push(presetId);
      return true;
    },
    values: () => stubValues,
    targetId: () => 'DAY',
    get state() {
      return {} as never;
    },
    _calls: calls,
  };
}

function fakeCycleOptions(sound?: ReturnType<typeof createFakeSoundManager>): DayNightCycleOptions {
  return {
    lighting: fakeLighting(),
    sound,
    profile: {
      enabled: true,
      defaultTransitionSeconds: 30,
      weatherTransitionSeconds: 10,
      bands: {
        MORNING: { lightingPreset: 'DAY', ambientCueId: 'ambient.harbor.day' },
        EVENING: { lightingPreset: 'NIGHT', ambientCueId: 'ambient.harbor.night' },
        NIGHT: { lightingPreset: 'NIGHT' },
      },
    },
  };
}

// ---------------------------------------------------------------------------
// Req 8 — Seasonal environment profiles
// ---------------------------------------------------------------------------

describe('seasonFrom', () => {
  it('maps January to WINTER', () =>
    expect(seasonFrom(new Date('2026-01-15T00:00:00Z'))).toBe('WINTER'));

  it('maps February to WINTER', () =>
    expect(seasonFrom(new Date('2026-02-15T00:00:00Z'))).toBe('WINTER'));

  it('maps December to WINTER', () =>
    expect(seasonFrom(new Date('2026-12-01T00:00:00Z'))).toBe('WINTER'));

  it('maps March to SPRING', () =>
    expect(seasonFrom(new Date('2026-03-15T00:00:00Z'))).toBe('SPRING'));

  it('maps May to SPRING', () =>
    expect(seasonFrom(new Date('2026-05-31T00:00:00Z'))).toBe('SPRING'));

  it('maps June to SUMMER', () =>
    expect(seasonFrom(new Date('2026-06-01T00:00:00Z'))).toBe('SUMMER'));

  it('maps August to SUMMER', () =>
    expect(seasonFrom(new Date('2026-08-15T00:00:00Z'))).toBe('SUMMER'));

  it('maps September to AUTUMN', () =>
    expect(seasonFrom(new Date('2026-09-01T00:00:00Z'))).toBe('AUTUMN'));

  it('maps November to AUTUMN', () =>
    expect(seasonFrom(new Date('2026-11-15T00:00:00Z'))).toBe('AUTUMN'));

  it('returns a non-empty uppercase string', () => {
    const s = seasonFrom(new Date());
    expect(s).toBeTruthy();
    expect(s).toBe(s.toUpperCase());
  });
});

// ---------------------------------------------------------------------------
// Req 7 — Environmental audio integration (day/night cycle)
// ---------------------------------------------------------------------------

describe('day/night cycle audio integration', () => {
  it('plays ambient cue when entering a band that declares one', async () => {
    const sound = createFakeSoundManager();
    const state = createDayNightCycleState('NIGHT');
    const opts = fakeCycleOptions(sound);

    applyTodTransition(state, opts, 'MORNING');

    // play is async — give the microtask queue one tick
    await Promise.resolve();

    expect(sound.played).toContain('ambient.harbor.day');
  });

  it('plays no cue when band has no ambientCueId', async () => {
    const sound = createFakeSoundManager();
    const state = createDayNightCycleState('MORNING');
    const opts = fakeCycleOptions(sound);

    applyTodTransition(state, opts, 'NIGHT');

    await Promise.resolve();

    expect(sound.played).toHaveLength(0);
  });

  it('crossfades: stops previous cue before starting the new one', async () => {
    const sound = createFakeSoundManager();
    const state = createDayNightCycleState('NIGHT');
    const opts = fakeCycleOptions(sound);

    applyTodTransition(state, opts, 'MORNING');
    await Promise.resolve();
    expect(sound.played).toContain('ambient.harbor.day');

    applyTodTransition(state, opts, 'EVENING');
    await Promise.resolve();
    expect(sound.played).toContain('ambient.harbor.night');
    // The previous playback handle should have been stopped
    expect(sound.stopped.length).toBeGreaterThanOrEqual(1);
  });

  it('plays nothing when no sound manager is provided', async () => {
    const state = createDayNightCycleState('NIGHT');
    const opts = fakeCycleOptions(undefined);
    // Must not throw
    expect(() => applyTodTransition(state, opts, 'MORNING')).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Req 16 — Resource cleanup (disposeDayNightCycle)
// ---------------------------------------------------------------------------

describe('disposeDayNightCycle', () => {
  it('stops ambient audio on dispose', async () => {
    const sound = createFakeSoundManager();
    const state = createDayNightCycleState('NIGHT');
    const opts = fakeCycleOptions(sound);

    applyTodTransition(state, opts, 'MORNING');
    await Promise.resolve();
    expect(sound.played).toContain('ambient.harbor.day');

    disposeDayNightCycle(state);
    expect(state._ambientPlayback).toBeNull();
    expect(sound.stopped.length).toBeGreaterThanOrEqual(1);
  });

  it('is safe to call when no ambient audio is active', () => {
    const state = createDayNightCycleState('NIGHT');
    expect(() => disposeDayNightCycle(state)).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Req 11 / 18 — Realm profile validation for all four reference realms
// ---------------------------------------------------------------------------

describe('REALM_PROFILES — all four reference realms pass validation', () => {
  const profiles = [
    ['welcome-harbor', 'Welcome Harbor'],
    ['treasure-rush', 'Treasure Rush'],
    ['north-pole', 'North Pole'],
    ['firepeak', 'Firepeak'],
  ] as const;

  for (const [slug, displayName] of profiles) {
    it(`${displayName} (${slug}) validates without errors`, () => {
      const partial = REALM_PROFILES[slug];
      const result = validateRealmEnvironmentProfile({ ...partial });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.realmSlug).toBe(slug);
      }
    });
  }

  it('north-pole has SNOW weather by default', () => {
    const result = validateRealmEnvironmentProfile({ ...REALM_PROFILES['north-pole'] });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.weather.initial).toBe('SNOW');
    }
  });

  it('welcome-harbor has SIMULATED clock with day/night cycle enabled', () => {
    const result = validateRealmEnvironmentProfile({ ...REALM_PROFILES['welcome-harbor'] });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.clock.mode).toBe('SIMULATED');
      expect(result.value.cycle.enabled).toBe(true);
    }
  });

  it('treasure-rush has FIXED clock and no cycle', () => {
    const result = validateRealmEnvironmentProfile({ ...REALM_PROFILES['treasure-rush'] });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.clock.mode).toBe('FIXED');
      expect(result.value.cycle.enabled).toBe(false);
    }
  });
});
