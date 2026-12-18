/**
 * Living World Engine capability (ADR-093, LWE-00).
 *
 * Top-level GameEngine capability that assembles the world clock, day/night cycle,
 * weather, environmental events, audio coordination, NPC context provider and QPE
 * adapter into a single installable unit.
 *
 * Usage:
 *   const capabilities: CapabilityRequest[] = [
 *     ...atmosphereCapabilities.map(c => ({ id: c.id, config: ... })),
 *     { id: LIVING_WORLD_CAPABILITY_ID, config: lweCfg },
 *   ];
 *
 * The Living World capability depends on atmosphereCapabilities (lighting, weather, particles)
 * being installed first.  It consumes them via their service tokens; install order matters.
 *
 * A realm that installs only atmosphereCapabilities (no LWE) continues to work unchanged.
 */

import { Issues } from '../components/validate';
import type { CapabilityDefinition } from '../core/capabilities';
import type { GameplayRuntime } from '../components/common';
import { LightingService, WeatherService } from './atmosphere';
import { SOUND_MANAGER } from '../services/soundManager';
import {
  createWorldClockState,
  setClockTime,
  stepWorldClock,
  timeOfDayFrom,
  TOD_LIGHTING_PRESET,
  WorldClockService,
  type WorldClockApi,
  type WorldClockConfig,
} from './worldClock';
import {
  createDayNightCycleState,
  disposeDayNightCycle,
  tickDayNightCycle,
  type CycleProfile,
  type DayNightCycleOptions,
} from './dayNightCycle';
import { createEnvEventScheduler, type EnvEventDef, type EnvEventScheduler } from './envEvent';
import type { EnvAudioProfile } from './envProfile';
import {
  createNullNpcContext,
  createNullQpeAdapter,
  LweNpcContextService,
  LweQpeAdapterService,
  type LweNpcContext,
  type LweNpcContextPort,
  type LweQpeAdapter,
} from './lweContracts';

// ---------------------------------------------------------------------------
// Season computation (mirrors react/src/features/island/seasons.ts without
// the React dependency — the game engine must stay framework-free).
// ---------------------------------------------------------------------------

/** Meteorological seasons (Northern Hemisphere) derived from the UTC month. */
export function seasonFrom(date: Date): string {
  const m = date.getUTCMonth(); // 0 = January
  if (m === 11 || m <= 1) return 'WINTER';
  if (m <= 4) return 'SPRING';
  if (m <= 7) return 'SUMMER';
  return 'AUTUMN';
}

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

export interface LivingWorldConfig {
  clock: WorldClockConfig;
  cycle: CycleProfile;
  events: EnvEventDef[];
  audio: EnvAudioProfile;
  /**
   * World-change keys that activate WORLD_STATE events.
   * Provided by the host from child progression data at scene load.
   */
  activeWorldChangeKeys: readonly string[];
  /** Deterministic seed for event scheduling (default 42). */
  eventSeed: number;
}

export const LIVING_WORLD_CAPABILITY_ID = 'lwe.livingWorld';

const LIVING_WORLD_DEFAULTS: LivingWorldConfig = {
  clock: { mode: 'FIXED', initialHours: 10, realmHoursPerSecond: 0.1, paused: false },
  cycle: { enabled: false, defaultTransitionSeconds: 30, weatherTransitionSeconds: 10, bands: {} },
  events: [],
  audio: {
    ambienceByClock: {},
    ambienceByWeather: {},
    volumeMultiplier: 1.0,
    crossfadeMs: 2000,
  },
  activeWorldChangeKeys: [],
  eventSeed: 42,
};

// ---------------------------------------------------------------------------
// Capability
// ---------------------------------------------------------------------------

export const livingWorldCapability: CapabilityDefinition<LivingWorldConfig, GameplayRuntime> = {
  id: LIVING_WORLD_CAPABILITY_ID,
  version: '1.0.0',
  description: 'Living World Engine: world clock, day/night cycle, events and NPC context.',
  defaults: LIVING_WORLD_DEFAULTS,
  validate(input: unknown) {
    // Config is pre-validated by validateRealmEnvironmentProfile on the host side.
    // Accept a typed config; a plain {} uses defaults.
    const issues = new Issues();
    const cfg = (input ?? LIVING_WORLD_DEFAULTS) as LivingWorldConfig;
    return issues.result<LivingWorldConfig>({
      clock: cfg.clock ?? LIVING_WORLD_DEFAULTS.clock,
      cycle: cfg.cycle ?? LIVING_WORLD_DEFAULTS.cycle,
      events: Array.isArray(cfg.events) ? cfg.events : [],
      audio: cfg.audio ?? LIVING_WORLD_DEFAULTS.audio,
      activeWorldChangeKeys: Array.isArray(cfg.activeWorldChangeKeys)
        ? cfg.activeWorldChangeKeys
        : [],
      eventSeed: typeof cfg.eventSeed === 'number' ? cfg.eventSeed : 42,
    });
  },
  install(runtime, config) {
    const lighting = runtime.services.get(LightingService);
    const weather = runtime.services.get(WeatherService);
    const sound = runtime.services.get(SOUND_MANAGER);

    // World clock
    const clockState = createWorldClockState(config.clock);
    const clockHandlers = new Set<(ctx: LweNpcContext) => void>();

    function buildNpcContext(): LweNpcContext {
      return {
        realmHours: clockState.hours,
        timeOfDay: timeOfDayFrom(clockState.hours),
        currentSeason: seasonFrom(new Date()),
        weatherKind: weather?.targetId() ?? 'CLEAR',
        activeEventIds: scheduler.activeEvents().map((e) => e.def.id),
        conditions: [],
      };
    }

    const clockApi: WorldClockApi = {
      state: clockState,
      hours: () => clockState.hours,
      timeOfDay: () => timeOfDayFrom(clockState.hours),
      lightingPreset: () => TOD_LIGHTING_PRESET[timeOfDayFrom(clockState.hours)],
      set(hours: number) {
        setClockTime(clockState, hours);
        if (lighting) {
          lighting.set(TOD_LIGHTING_PRESET[timeOfDayFrom(hours)], 1);
        }
        notifyContextChange();
      },
      setPaused(paused: boolean) {
        clockState.config.paused = paused;
      },
    };

    function notifyContextChange() {
      const ctx = buildNpcContext();
      for (const h of clockHandlers) h(ctx);
    }

    const removeClockService = runtime.services.provide(WorldClockService, clockApi);

    // Day/night cycle
    const cycleState = createDayNightCycleState(timeOfDayFrom(clockState.hours));
    const cycleOptions: DayNightCycleOptions = {
      lighting: lighting!,
      weather: weather ?? undefined,
      sound: sound ?? undefined,
      profile: config.cycle,
    };

    // Environmental event scheduler
    const scheduler: EnvEventScheduler = createEnvEventScheduler(config.events, {
      seed: config.eventSeed,
      currentTimeOfDay: () => timeOfDayFrom(clockState.hours),
    });

    // Activate world-state events from pre-loaded change keys
    for (const key of config.activeWorldChangeKeys) {
      scheduler.activateWorldState(key);
    }

    // NPC context service
    const npcContextPort: LweNpcContextPort = {
      getContext: buildNpcContext,
      subscribe(handler) {
        clockHandlers.add(handler);
        return () => clockHandlers.delete(handler);
      },
    };
    const removeNpcContext = runtime.services.provide(LweNpcContextService, npcContextPort);

    // QPE adapter
    const qpeAdapter: LweQpeAdapter = {
      onWorldChangeRecorded(notification) {
        scheduler.activateWorldState(notification.changeKey);
        notifyContextChange();
      },
    };
    const removeQpeAdapter = runtime.services.provide(LweQpeAdapterService, qpeAdapter);

    // Initial lighting
    if (lighting && config.cycle.enabled) {
      lighting.set(TOD_LIGHTING_PRESET[timeOfDayFrom(clockState.hours)], 0.5);
    }

    runtime.systems.add({
      id: LIVING_WORLD_CAPABILITY_ID,
      phase: 'simulation',
      update(context) {
        const todChanged = stepWorldClock(clockState, context.dt);
        scheduler.tick(context.dt);
        if (config.cycle.enabled) {
          tickDayNightCycle(cycleState, cycleOptions, clockApi);
        }
        if (todChanged) notifyContextChange();
      },
    });

    return () => {
      runtime.systems.remove(LIVING_WORLD_CAPABILITY_ID);
      disposeDayNightCycle(cycleState);
      removeClockService();
      removeNpcContext();
      removeQpeAdapter();
    };
  },
};

// Re-export null adapters for hosts that have not yet integrated NBDE/QPE
export { createNullNpcContext, createNullQpeAdapter };
