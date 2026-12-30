import {
  createLightingState,
  createWorldClockState,
  LIGHTING_PRESETS,
  setLightingTarget,
  stepLighting,
  stepWorldClock,
  timeOfDayFrom,
  TOD_LIGHTING_PRESET,
  type LightingValues,
  type TimeOfDay,
} from '@lai/game-engine';

/** Seconds a band change takes to blend. Long: the light drifts, it never flashes. */
export const TRANSITION_SECONDS = 30;

export interface LivingWorldClock {
  /** Advances by `dt` seconds. Returns the lighting values when they changed, else null. */
  step(dt: number): LightingValues | null;
  values(): LightingValues;
  timeOfDay(): TimeOfDay;
}

/**
 * The engine's world clock driving its lighting presets, with no Three.js: a SIMULATED clock
 * whose time-of-day bands pick a preset, blended by the engine's own lighting state. `frozen`
 * (reduced motion) keeps the starting hour, so the light never changes.
 */
export function createLivingWorldClock(options: {
  initialHours: number;
  realmHoursPerSecond: number;
  frozen: boolean;
}): LivingWorldClock {
  const clock = createWorldClockState({
    mode: options.frozen ? 'FIXED' : 'SIMULATED',
    initialHours: options.initialHours,
    realmHoursPerSecond: options.realmHoursPerSecond,
    paused: false,
  });
  let tod = timeOfDayFrom(clock.hours);
  const lighting = createLightingState(LIGHTING_PRESETS, TOD_LIGHTING_PRESET[tod]);
  return {
    values: () => lighting.values,
    timeOfDay: () => tod,
    step(dt) {
      if (stepWorldClock(clock, dt)) {
        tod = timeOfDayFrom(clock.hours);
        setLightingTarget(lighting, TOD_LIGHTING_PRESET[tod], TRANSITION_SECONDS);
      }
      return stepLighting(lighting, dt) ? lighting.values : null;
    },
  };
}
