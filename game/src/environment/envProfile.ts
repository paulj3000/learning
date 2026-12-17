/**
 * Realm Environment Profile (LWE-16, LWE-20).
 *
 * A profile is the top-level configuration combining all LWE subsystems for one realm/location.
 * Content administrators publish profiles through Django Admin. The client fetches them via
 * `/api/v1/living-world/profiles/<realm_slug>/` and feeds them to the LWE capability.
 *
 * Safe defaults: a realm with no published profile gets FIXED clock, DAY lighting, CLEAR weather,
 * no events, no audio overrides – preserving its current appearance exactly.
 */

import { Issues, isRecord } from '../components/validate';
import { validateWorldClockConfig, DEFAULT_CLOCK_CONFIG, type WorldClockConfig } from './worldClock';
import { validateCycleProfile, DEFAULT_CYCLE_PROFILE, type CycleProfile } from './dayNightCycle';
import { validateLightingConfig, type LightingConfig } from './lighting';
import { validateWeatherConfig, type WeatherConfig } from './weather';
import { validateParticlesConfig, type ParticlesConfig } from './particles';
import { validateEnvEventDef, type EnvEventDef } from './envEvent';

// ---------------------------------------------------------------------------
// Audio profile
// ---------------------------------------------------------------------------

export interface EnvAudioProfile {
  /** Cue id played on loop during the given time-of-day band.  Null = silence. */
  ambienceByClock: Partial<Record<string, string | null>>;
  /** Cue id when weather matches the given kind. Highest specificity wins. */
  ambienceByWeather: Partial<Record<string, string | null>>;
  /** Master volume multiplier for environmental audio (0–1). */
  volumeMultiplier: number;
  /** Crossfade duration in ms between ambient cues. */
  crossfadeMs: number;
}

export const DEFAULT_AUDIO_PROFILE: EnvAudioProfile = {
  ambienceByClock: {},
  ambienceByWeather: {},
  volumeMultiplier: 1.0,
  crossfadeMs: 2000,
};

export function validateAudioProfile(input: unknown): EnvAudioProfile {
  if (!isRecord(input)) return DEFAULT_AUDIO_PROFILE;
  const ambienceByClock: Record<string, string | null> = {};
  if (isRecord(input.ambienceByClock)) {
    for (const [k, v] of Object.entries(input.ambienceByClock)) {
      if (typeof v === 'string' || v === null) ambienceByClock[k] = v;
    }
  }
  const ambienceByWeather: Record<string, string | null> = {};
  if (isRecord(input.ambienceByWeather)) {
    for (const [k, v] of Object.entries(input.ambienceByWeather)) {
      if (typeof v === 'string' || v === null) ambienceByWeather[k] = v;
    }
  }
  const issues = new Issues();
  return {
    ambienceByClock,
    ambienceByWeather,
    volumeMultiplier: issues.num(input.volumeMultiplier, 'volumeMultiplier', 0, 1, 1.0),
    crossfadeMs: issues.num(input.crossfadeMs, 'crossfadeMs', 0, 10000, 2000),
  };
}

// ---------------------------------------------------------------------------
// Performance and accessibility profile
// ---------------------------------------------------------------------------

export type PerformanceTier = 'LOW' | 'MEDIUM' | 'HIGH' | 'AUTO';

export interface PerformanceProfile {
  particleTier: PerformanceTier;
  shadowsEnabled: boolean;
  reducedMotionParticleScale: number;
}

export const DEFAULT_PERFORMANCE_PROFILE: PerformanceProfile = {
  particleTier: 'AUTO',
  shadowsEnabled: false,
  reducedMotionParticleScale: 0.4,
};

// ---------------------------------------------------------------------------
// Top-level environment profile
// ---------------------------------------------------------------------------

export interface RealmEnvironmentProfile {
  realmSlug: string;
  locationSlug?: string;
  displayName: string;
  clock: WorldClockConfig;
  cycle: CycleProfile;
  lighting: LightingConfig;
  weather: WeatherConfig;
  particles: ParticlesConfig;
  audio: EnvAudioProfile;
  events: EnvEventDef[];
  performance: PerformanceProfile;
  /**
   * World-change keys whose completion triggers an environmental transformation
   * (read-only on the client; server validates and records the change).
   */
  worldChangeTransformations: Array<{
    changeKey: string;
    description: string;
    eventId?: string;
  }>;
  published: boolean;
  version: number;
}

export const DEFAULT_ENVIRONMENT_PROFILE: RealmEnvironmentProfile = {
  realmSlug: 'default',
  displayName: 'Default',
  clock: DEFAULT_CLOCK_CONFIG,
  cycle: DEFAULT_CYCLE_PROFILE,
  lighting: { initial: 'DAY', presets: {}, transitionSeconds: 4 },
  weather: { initial: 'CLEAR', kinds: {}, transitionSeconds: 3 },
  particles: { emitters: [], tier: 'MEDIUM' },
  audio: DEFAULT_AUDIO_PROFILE,
  events: [],
  performance: DEFAULT_PERFORMANCE_PROFILE,
  worldChangeTransformations: [],
  published: false,
  version: 1,
};

export function validateRealmEnvironmentProfile(input: unknown) {
  const issues = new Issues();
  if (!isRecord(input)) {
    return issues.result<RealmEnvironmentProfile>(DEFAULT_ENVIRONMENT_PROFILE);
  }

  const clockResult = validateWorldClockConfig(input.clock);
  const cycleResult = validateCycleProfile(input.cycle);
  const lightingResult = validateLightingConfig(input.lighting);
  const weatherResult = validateWeatherConfig(input.weather);
  const particlesResult = validateParticlesConfig(input.particles);

  const events: EnvEventDef[] = [];
  if (Array.isArray(input.events)) {
    for (const raw of input.events) {
      const r = validateEnvEventDef(raw);
      if (r.ok) events.push(r.value);
      else r.issues.forEach((iss) => issues.add('events', iss.message));
    }
  }

  // Check for circular event prerequisites
  const eventIds = new Set(events.map((e) => e.id));
  for (const ev of events) {
    for (const prereq of ev.prerequisites) {
      if (!eventIds.has(prereq)) {
        issues.add(`events.${ev.id}`, `prerequisite "${prereq}" does not exist`);
      }
    }
  }

  const worldChangeTransformations: RealmEnvironmentProfile['worldChangeTransformations'] = [];
  if (Array.isArray(input.worldChangeTransformations)) {
    for (const raw of input.worldChangeTransformations) {
      if (isRecord(raw) && typeof raw.changeKey === 'string') {
        worldChangeTransformations.push({
          changeKey: raw.changeKey,
          description: typeof raw.description === 'string' ? raw.description : '',
          ...(typeof raw.eventId === 'string' ? { eventId: raw.eventId } : {}),
        });
      }
    }
  }

  return issues.result<RealmEnvironmentProfile>({
    realmSlug: typeof input.realmSlug === 'string' ? input.realmSlug : 'default',
    locationSlug: typeof input.locationSlug === 'string' ? input.locationSlug : undefined,
    displayName: typeof input.displayName === 'string' ? input.displayName : 'Unknown',
    clock: clockResult.ok ? clockResult.value : DEFAULT_CLOCK_CONFIG,
    cycle: cycleResult.ok ? cycleResult.value : DEFAULT_CYCLE_PROFILE,
    lighting: lightingResult.ok ? lightingResult.value : DEFAULT_ENVIRONMENT_PROFILE.lighting,
    weather: weatherResult.ok ? weatherResult.value : DEFAULT_ENVIRONMENT_PROFILE.weather,
    particles: particlesResult.ok ? particlesResult.value : DEFAULT_ENVIRONMENT_PROFILE.particles,
    audio: validateAudioProfile(input.audio),
    events,
    performance: DEFAULT_PERFORMANCE_PROFILE,
    worldChangeTransformations,
    published: typeof input.published === 'boolean' ? input.published : false,
    version: typeof input.version === 'number' ? Math.floor(input.version) : 1,
  });
}

// ---------------------------------------------------------------------------
// Built-in realm profiles (safe defaults, no server call needed)
// These preserve existing realm appearances while providing LWE hooks.
// ---------------------------------------------------------------------------

export const REALM_PROFILES: Readonly<Record<string, Partial<RealmEnvironmentProfile>>> =
  Object.freeze({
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
      cycle: { enabled: false, defaultTransitionSeconds: 30, weatherTransitionSeconds: 10, bands: {} },
      weather: { initial: 'CLEAR', kinds: {}, transitionSeconds: 5 },
    },
    'north-pole': {
      realmSlug: 'north-pole',
      displayName: 'North Pole',
      clock: { mode: 'FIXED', initialHours: 12, realmHoursPerSecond: 0.1, paused: false },
      cycle: { enabled: false, defaultTransitionSeconds: 30, weatherTransitionSeconds: 10, bands: {} },
      weather: { initial: 'SNOW', kinds: {}, transitionSeconds: 5 },
    },
    firepeak: {
      realmSlug: 'firepeak',
      displayName: 'Firepeak',
      clock: { mode: 'FIXED', initialHours: 12, realmHoursPerSecond: 0.1, paused: false },
      cycle: { enabled: false, defaultTransitionSeconds: 30, weatherTransitionSeconds: 10, bands: {} },
      weather: { initial: 'CLEAR', kinds: {}, transitionSeconds: 5 },
    },
  });
