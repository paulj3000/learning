/**
 * World Clock: authoritative environmental time for one realm.
 *
 * Four modes:
 *  FIXED      – time never moves; the realm has one eternal moment.
 *  SIMULATED  – game time advances at a configurable multiple of wall-clock time.
 *  REAL       – realm time tracks UTC wall-clock time, with an optional offset (hours).
 *  AUTHORED   – the adventure drives time explicitly via `setTime`; the clock does not auto-advance.
 *
 * "Realm time" is 0–24 h, expressed as fractional hours (e.g. 6.5 = 06:30).
 * `timeOfDay` maps realm time to one of seven named periods used by the day/night cycle,
 * lighting and audio systems.
 *
 * Server-authoritative conditions (progression eligibility, rewards) must never rely on
 * client-side realm time.  This clock is presentation-only and deterministic for tests.
 */

import { Issues, isRecord } from '../components/validate';
import { defineService } from '../core/services';

// ---------------------------------------------------------------------------
// Time-of-day bands
// ---------------------------------------------------------------------------

export type TimeOfDay =
  | 'DAWN'
  | 'MORNING'
  | 'MIDDAY'
  | 'AFTERNOON'
  | 'DUSK'
  | 'EVENING'
  | 'NIGHT';

/**
 * Hour thresholds at which each named period BEGINS (ascending, 0–24).
 * Below the first threshold (5.5 h) the period is NIGHT (pre-dawn darkness).
 */
const TOD_STARTS: Array<[number, TimeOfDay]> = [
  [5.5, 'DAWN'],
  [7.0, 'MORNING'],
  [10.0, 'MIDDAY'],
  [13.0, 'AFTERNOON'],
  [18.0, 'DUSK'],
  [20.0, 'EVENING'],
  [22.0, 'NIGHT'],
];

export function timeOfDayFrom(hours: number): TimeOfDay {
  const h = ((hours % 24) + 24) % 24;
  let result: TimeOfDay = 'NIGHT'; // before DAWN
  for (const [start, name] of TOD_STARTS) {
    if (h >= start) result = name;
    else break;
  }
  return result;
}

/** Corresponding lighting preset id for each time-of-day band. */
export const TOD_LIGHTING_PRESET: Readonly<Record<TimeOfDay, string>> = Object.freeze({
  DAWN: 'DAWN',
  MORNING: 'DAY',
  MIDDAY: 'DAY',
  AFTERNOON: 'DAY',
  DUSK: 'DUSK',
  EVENING: 'NIGHT',
  NIGHT: 'NIGHT',
});

// ---------------------------------------------------------------------------
// Clock config
// ---------------------------------------------------------------------------

export type ClockMode = 'FIXED' | 'SIMULATED' | 'REAL' | 'AUTHORED';

export interface WorldClockConfig {
  mode: ClockMode;
  /**
   * Starting realm time (fractional hours, 0–24).
   * For REAL mode this is an offset added to UTC hour.
   */
  initialHours: number;
  /**
   * How many in-realm hours pass per real second (SIMULATED only).
   * Default 0.1 → one realm day takes 240 real seconds (4 minutes).
   */
  realmHoursPerSecond: number;
  /** If true, time progression is paused (all modes except AUTHORED/FIXED). */
  paused: boolean;
}

export const DEFAULT_CLOCK_CONFIG: WorldClockConfig = {
  mode: 'FIXED',
  initialHours: 10,
  realmHoursPerSecond: 0.1,
  paused: false,
};

export function validateWorldClockConfig(input: unknown) {
  const issues = new Issues();
  const root = isRecord(input) ? input : {};
  const mode = issues.oneOf<ClockMode>(
    root.mode,
    'mode',
    ['FIXED', 'SIMULATED', 'REAL', 'AUTHORED'],
    'FIXED',
  );
  return issues.result<WorldClockConfig>({
    mode,
    initialHours: issues.num(root.initialHours, 'initialHours', 0, 24, 10),
    realmHoursPerSecond: issues.num(
      root.realmHoursPerSecond,
      'realmHoursPerSecond',
      0.0001,
      100,
      0.1,
    ),
    paused: typeof root.paused === 'boolean' ? root.paused : false,
  });
}

// ---------------------------------------------------------------------------
// Clock state
// ---------------------------------------------------------------------------

export interface WorldClockState {
  config: WorldClockConfig;
  /** Current realm time, fractional hours 0–24. */
  hours: number;
  /** Accumulated sub-hour remainder for SIMULATED mode. */
  _remainder: number;
  /** Wall-clock ms at last step (REAL mode). */
  _lastWallMs: number | null;
}

export function createWorldClockState(
  config: WorldClockConfig,
  nowMs?: number,
): WorldClockState {
  let hours = config.initialHours;
  if (config.mode === 'REAL') {
    const ms = nowMs ?? Date.now();
    const utcHour = (ms / 3_600_000) % 24;
    hours = ((utcHour + config.initialHours) % 24 + 24) % 24;
  }
  return {
    config,
    hours,
    _remainder: 0,
    _lastWallMs: config.mode === 'REAL' ? (nowMs ?? Date.now()) : null,
  };
}

/** Advances the clock by `dt` seconds of real time.  Returns true if the time-of-day changed. */
export function stepWorldClock(state: WorldClockState, dt: number, nowMs?: number): boolean {
  if (state.config.paused) return false;
  const prevTod = timeOfDayFrom(state.hours);

  switch (state.config.mode) {
    case 'FIXED':
      return false;
    case 'AUTHORED':
      return false;
    case 'SIMULATED': {
      const delta = dt * state.config.realmHoursPerSecond;
      state._remainder += delta;
      const whole = Math.floor(state._remainder);
      state._remainder -= whole;
      state.hours = (state.hours + delta) % 24;
      break;
    }
    case 'REAL': {
      const ms = nowMs ?? Date.now();
      const elapsed = Math.max(0, ms - (state._lastWallMs ?? ms));
      const utcHour = (ms / 3_600_000) % 24;
      state.hours = ((utcHour + state.config.initialHours) % 24 + 24) % 24;
      state._lastWallMs = ms;
      void elapsed;
      break;
    }
  }
  return timeOfDayFrom(state.hours) !== prevTod;
}

/** Directly sets the clock hour (useful for AUTHORED mode and tests). */
export function setClockTime(state: WorldClockState, hours: number): boolean {
  const prevTod = timeOfDayFrom(state.hours);
  state.hours = ((hours % 24) + 24) % 24;
  return timeOfDayFrom(state.hours) !== prevTod;
}

// ---------------------------------------------------------------------------
// Service port
// ---------------------------------------------------------------------------

export interface WorldClockApi {
  /** Current realm time (fractional hours, 0–24). */
  hours(): number;
  /** Named period for the current time. */
  timeOfDay(): TimeOfDay;
  /** Corresponding lighting preset id. */
  lightingPreset(): string;
  /** Directly sets the clock time (all modes). */
  set(hours: number): void;
  /** Pauses or resumes auto-advance. */
  setPaused(paused: boolean): void;
  readonly state: WorldClockState;
}

export const WorldClockService = defineService<WorldClockApi>('lwe.worldClock');
