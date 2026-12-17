/**
 * Day/Night Cycle: drives the LightingService and WeatherService from a WorldClockApi.
 *
 * The cycle is data, not code: a CycleProfile maps each TimeOfDay band to:
 *   - a lighting preset id (must be registered in LightingConfig.presets)
 *   - an optional weather kind id override
 *   - an optional ambient audio cue id
 *
 * On every clock tick that crosses a band boundary the cycle emits a smooth lighting
 * transition. Weather overrides are advisory: a weather scheduler can override them.
 * Audio cue transitions are routed through the SoundManagerPort.
 *
 * A realm that sets mode=FIXED gets no transitions (the LightingService stays at its
 * initial preset); no-op is correct and cheap.
 */

import type { WorldClockApi } from './worldClock';
import { timeOfDayFrom, TOD_LIGHTING_PRESET, type TimeOfDay } from './worldClock';
import type { LightingApi } from './atmosphere';
import type { WeatherApi } from './atmosphere';
import type { SoundManagerPort } from '../services/soundManager';
import { Issues, isRecord } from '../components/validate';

// ---------------------------------------------------------------------------
// Cycle profile
// ---------------------------------------------------------------------------

export interface CycleBandConfig {
  /** Lighting preset id to use during this period. If absent uses the default TOD mapping. */
  lightingPreset?: string;
  /** Weather kind id to transition to when entering this band (optional). */
  weatherKind?: string;
  /** Ambient audio cue id to crossfade to (optional, routes through Sound Manager). */
  ambientCueId?: string;
  /** Lighting transition duration in seconds. Default 30. */
  transitionSeconds?: number;
}

export interface CycleProfile {
  /** If false the cycle never applies transitions; realms without dynamic time use this. */
  enabled: boolean;
  bands: Partial<Record<TimeOfDay, CycleBandConfig>>;
  defaultTransitionSeconds: number;
  weatherTransitionSeconds: number;
}

export const DEFAULT_CYCLE_PROFILE: CycleProfile = {
  enabled: false,
  bands: {},
  defaultTransitionSeconds: 30,
  weatherTransitionSeconds: 10,
};

export function validateCycleProfile(input: unknown) {
  const issues = new Issues();
  const root = isRecord(input) ? input : {};
  const enabled = typeof root.enabled === 'boolean' ? root.enabled : false;
  const rawBands = isRecord(root.bands) ? root.bands : {};
  const bands: Partial<Record<TimeOfDay, CycleBandConfig>> = {};
  const TOD_NAMES: TimeOfDay[] = [
    'DAWN',
    'MORNING',
    'MIDDAY',
    'AFTERNOON',
    'DUSK',
    'EVENING',
    'NIGHT',
  ];
  for (const name of TOD_NAMES) {
    const raw = rawBands[name];
    if (!isRecord(raw)) continue;
    const band: CycleBandConfig = {};
    if (typeof raw.lightingPreset === 'string') band.lightingPreset = raw.lightingPreset;
    if (typeof raw.weatherKind === 'string') band.weatherKind = raw.weatherKind;
    if (typeof raw.ambientCueId === 'string') band.ambientCueId = raw.ambientCueId;
    if (typeof raw.transitionSeconds === 'number') {
      band.transitionSeconds = issues.num(
        raw.transitionSeconds,
        `bands.${name}.transitionSeconds`,
        0.5,
        300,
      );
    }
    bands[name] = band;
  }
  return issues.result<CycleProfile>({
    enabled,
    bands,
    defaultTransitionSeconds: issues.num(
      root.defaultTransitionSeconds,
      'defaultTransitionSeconds',
      0.5,
      300,
      30,
    ),
    weatherTransitionSeconds: issues.num(
      root.weatherTransitionSeconds,
      'weatherTransitionSeconds',
      0.5,
      120,
      10,
    ),
  });
}

// ---------------------------------------------------------------------------
// Cycle runtime
// ---------------------------------------------------------------------------

export interface DayNightCycleOptions {
  lighting: LightingApi;
  weather?: WeatherApi;
  sound?: SoundManagerPort;
  profile: CycleProfile;
}

export interface DayNightCycleState {
  currentTod: TimeOfDay;
  currentAmbientCue: string | null;
  _ambientPlayback: null | { stop(opts?: { fadeOutMs?: number }): void };
}

export function createDayNightCycleState(
  initialTod: TimeOfDay,
): DayNightCycleState {
  return {
    currentTod: initialTod,
    currentAmbientCue: null,
    _ambientPlayback: null,
  };
}

/** Called when the clock crosses a band boundary. */
export function applyTodTransition(
  state: DayNightCycleState,
  options: DayNightCycleOptions,
  newTod: TimeOfDay,
): void {
  if (!options.profile.enabled) return;
  if (state.currentTod === newTod) return;

  state.currentTod = newTod;
  const band = options.profile.bands[newTod] ?? {};

  // Lighting
  const presetId = band.lightingPreset ?? TOD_LIGHTING_PRESET[newTod];
  const transitionSec = band.transitionSeconds ?? options.profile.defaultTransitionSeconds;
  options.lighting.set(presetId, transitionSec);

  // Weather
  if (band.weatherKind && options.weather) {
    options.weather.set(band.weatherKind, options.profile.weatherTransitionSeconds);
  }

  // Audio
  if (options.sound) {
    if (state._ambientPlayback) {
      state._ambientPlayback.stop({ fadeOutMs: 2000 });
      state._ambientPlayback = null;
    }
    if (band.ambientCueId) {
      state.currentAmbientCue = band.ambientCueId;
      options.sound
        .play(band.ambientCueId, { loop: true, fadeInMs: 2000, volume: 0.6 })
        .then((pb) => {
          if (pb) state._ambientPlayback = pb;
        })
        .catch(() => {
          /* ambient audio is non-critical */
        });
    }
  }
}

/** Tick: compares current clock tod to cycleState and fires transition if changed. */
export function tickDayNightCycle(
  cycleState: DayNightCycleState,
  options: DayNightCycleOptions,
  clock: WorldClockApi,
): void {
  if (!options.profile.enabled) return;
  const newTod = timeOfDayFrom(clock.hours());
  if (newTod !== cycleState.currentTod) {
    applyTodTransition(cycleState, options, newTod);
  }
}

/** Releases ambient audio when the scene is torn down. */
export function disposeDayNightCycle(state: DayNightCycleState): void {
  if (state._ambientPlayback) {
    state._ambientPlayback.stop({ fadeOutMs: 500 });
    state._ambientPlayback = null;
  }
}
