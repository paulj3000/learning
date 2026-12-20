import { describe, it, expect } from 'vitest';
import {
  createWorldClockState,
  setClockTime,
  stepWorldClock,
  timeOfDayFrom,
  validateWorldClockConfig,
  TOD_LIGHTING_PRESET,
  type WorldClockConfig,
} from './worldClock';

// ---------------------------------------------------------------------------
// timeOfDayFrom
// ---------------------------------------------------------------------------

describe('timeOfDayFrom', () => {
  it('maps midnight to NIGHT', () => expect(timeOfDayFrom(0)).toBe('NIGHT'));
  it('maps 5.9 to DAWN', () => expect(timeOfDayFrom(5.9)).toBe('DAWN'));
  it('maps 7.0 to MORNING', () => expect(timeOfDayFrom(7.0)).toBe('MORNING'));
  it('maps 10.0 to MIDDAY', () => expect(timeOfDayFrom(10.0)).toBe('MIDDAY'));
  it('maps 13.0 to AFTERNOON', () => expect(timeOfDayFrom(13.0)).toBe('AFTERNOON'));
  it('maps 18.5 to DUSK', () => expect(timeOfDayFrom(18.5)).toBe('DUSK'));
  it('maps 20.0 to EVENING', () => expect(timeOfDayFrom(20.0)).toBe('EVENING'));
  it('maps 22.0 to NIGHT', () => expect(timeOfDayFrom(22.0)).toBe('NIGHT'));
  it('wraps values over 24 (25.9 → 1.9 h → NIGHT)', () =>
    expect(timeOfDayFrom(25.9)).toBe('NIGHT'));
  it('wraps negative values', () => expect(timeOfDayFrom(-1)).toBe('NIGHT'));
});

// ---------------------------------------------------------------------------
// TOD_LIGHTING_PRESET
// ---------------------------------------------------------------------------

describe('TOD_LIGHTING_PRESET', () => {
  it('maps DAWN to DAWN preset', () => expect(TOD_LIGHTING_PRESET.DAWN).toBe('DAWN'));
  it('maps MIDDAY to DAY preset', () => expect(TOD_LIGHTING_PRESET.MIDDAY).toBe('DAY'));
  it('maps NIGHT to NIGHT preset', () => expect(TOD_LIGHTING_PRESET.NIGHT).toBe('NIGHT'));
});

// ---------------------------------------------------------------------------
// validateWorldClockConfig
// ---------------------------------------------------------------------------

describe('validateWorldClockConfig', () => {
  it('accepts a valid SIMULATED config', () => {
    const result = validateWorldClockConfig({
      mode: 'SIMULATED',
      initialHours: 6,
      realmHoursPerSecond: 0.5,
      paused: false,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.mode).toBe('SIMULATED');
  });

  it('defaults to FIXED with initialHours 10 on empty input', () => {
    const result = validateWorldClockConfig({});
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.mode).toBe('FIXED');
      expect(result.value.initialHours).toBe(10);
    }
  });

  it('rejects an unknown mode', () => {
    const result = validateWorldClockConfig({ mode: 'TURBO' });
    expect(result.ok).toBe(false);
  });

  it('clamps initialHours to [0,24]', () => {
    const result = validateWorldClockConfig({ initialHours: 25 });
    expect(result.ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// FIXED clock
// ---------------------------------------------------------------------------

describe('FIXED clock', () => {
  it('never advances', () => {
    const state = createWorldClockState({
      mode: 'FIXED',
      initialHours: 12,
      realmHoursPerSecond: 1,
      paused: false,
    });
    stepWorldClock(state, 100);
    expect(state.hours).toBe(12);
  });

  it('setClockTime changes the hour', () => {
    const state = createWorldClockState({
      mode: 'FIXED',
      initialHours: 12,
      realmHoursPerSecond: 1,
      paused: false,
    });
    const changed = setClockTime(state, 20);
    expect(state.hours).toBe(20);
    expect(changed).toBe(true); // 12=MIDDAY -> 20=EVENING
  });
});

// ---------------------------------------------------------------------------
// SIMULATED clock
// ---------------------------------------------------------------------------

describe('SIMULATED clock', () => {
  it('advances at the configured rate', () => {
    const config: WorldClockConfig = {
      mode: 'SIMULATED',
      initialHours: 0,
      realmHoursPerSecond: 1,
      paused: false,
    };
    const state = createWorldClockState(config);
    stepWorldClock(state, 5);
    expect(state.hours).toBeCloseTo(5, 2);
  });

  it('wraps past 24', () => {
    const config: WorldClockConfig = {
      mode: 'SIMULATED',
      initialHours: 23.9,
      realmHoursPerSecond: 1,
      paused: false,
    };
    const state = createWorldClockState(config);
    stepWorldClock(state, 1);
    expect(state.hours).toBeGreaterThanOrEqual(0);
    expect(state.hours).toBeLessThan(24);
  });

  it('detects time-of-day boundary crossing', () => {
    const config: WorldClockConfig = {
      mode: 'SIMULATED',
      initialHours: 5.3, // just before DAWN at 5.5; still NIGHT
      realmHoursPerSecond: 1,
      paused: false,
    };
    const state = createWorldClockState(config);
    // step 0.3 h to cross 5.5 (NIGHT → DAWN)
    const changed = stepWorldClock(state, 0.3);
    expect(changed).toBe(true);
    expect(state.hours).toBeGreaterThanOrEqual(5.5);
  });

  it('does not advance while paused', () => {
    const config: WorldClockConfig = {
      mode: 'SIMULATED',
      initialHours: 10,
      realmHoursPerSecond: 1,
      paused: true,
    };
    const state = createWorldClockState(config);
    stepWorldClock(state, 10);
    expect(state.hours).toBe(10);
  });
});

// ---------------------------------------------------------------------------
// REAL clock
// ---------------------------------------------------------------------------

describe('REAL clock', () => {
  it('initialises to UTC hour plus offset', () => {
    const fixedMs = 12 * 3_600_000; // UTC 12:00
    const state = createWorldClockState(
      { mode: 'REAL', initialHours: 2, realmHoursPerSecond: 0.1, paused: false },
      fixedMs,
    );
    expect(state.hours).toBeCloseTo(14, 0); // 12 UTC + 2 offset
  });
});

// ---------------------------------------------------------------------------
// AUTHORED clock
// ---------------------------------------------------------------------------

describe('AUTHORED clock', () => {
  it('never auto-advances', () => {
    const state = createWorldClockState({
      mode: 'AUTHORED',
      initialHours: 8,
      realmHoursPerSecond: 0.1,
      paused: false,
    });
    stepWorldClock(state, 999);
    expect(state.hours).toBe(8);
  });

  it('advances on explicit setClockTime', () => {
    const state = createWorldClockState({
      mode: 'AUTHORED',
      initialHours: 8,
      realmHoursPerSecond: 0.1,
      paused: false,
    });
    setClockTime(state, 20);
    expect(state.hours).toBe(20);
  });
});
