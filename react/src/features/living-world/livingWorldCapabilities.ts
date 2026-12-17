/**
 * Builds the CapabilityRequest array for the Living World Engine.
 *
 * Usage in a realm host:
 *   const capabilities = useLivingWorldCapabilities(profile, worldChangeKeys);
 *   // then pass to GameHost or useEngineRuntime
 *
 * The Living World Engine depends on the atmosphere capabilities (lighting, weather, particles)
 * being installed in the same runtime.  Both are returned together.
 */

import type { CapabilityRequest } from '@lai/game-engine/core';
import {
  atmosphereCapabilities,
  LIVING_WORLD_CAPABILITY_ID,
  validateRealmEnvironmentProfile,
  DEFAULT_ENVIRONMENT_PROFILE,
  type LivingWorldConfig,
  type RealmEnvironmentProfile,
} from '@lai/game-engine';

export interface LivingWorldCapabilityOptions {
  /** Loaded profile from the server.  Pass undefined to use safe defaults. */
  profile: RealmEnvironmentProfile | undefined;
  /**
   * World-change keys that are already set for this child (from progression service).
   * Used to activate WORLD_STATE environmental events on scene load.
   */
  worldChangeKeys?: readonly string[];
  /** Deterministic seed for environmental event scheduling. */
  eventSeed?: number;
}

/**
 * Returns a stable capability request array.
 * Rebuilds only when profile or worldChangeKeys change.
 */
export function buildLivingWorldCapabilities(
  options: LivingWorldCapabilityOptions,
): readonly CapabilityRequest[] {
  const { profile, worldChangeKeys = [], eventSeed = 42 } = options;

  const validated = profile
    ? validateRealmEnvironmentProfile(profile)
    : { ok: true as const, value: DEFAULT_ENVIRONMENT_PROFILE };

  const resolved = validated.ok ? validated.value : DEFAULT_ENVIRONMENT_PROFILE;

  const lweConfig: LivingWorldConfig = {
    clock: resolved.clock,
    cycle: resolved.cycle,
    events: resolved.events,
    audio: resolved.audio,
    activeWorldChangeKeys: worldChangeKeys,
    eventSeed,
  };

  return [
    // atmosphere capabilities must be installed first
    ...atmosphereCapabilities.map((cap) => ({
      id: cap.id,
      config:
        cap.id === 'environment.lighting'
          ? resolved.lighting
          : cap.id === 'environment.weather'
            ? resolved.weather
            : resolved.particles,
    })),
    // LWE capability
    { id: LIVING_WORLD_CAPABILITY_ID, config: lweConfig },
  ];
}
