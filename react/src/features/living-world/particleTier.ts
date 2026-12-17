/**
 * Resolves the AUTO particle performance tier to a concrete tier at runtime
 * based on browser device signals (Req 15, LWE-00).
 *
 * This runs in the browser host (React layer) so the game engine can remain
 * framework-free and environment-agnostic. The resolved tier is passed to
 * buildLivingWorldCapabilities() in place of 'AUTO' before the capability
 * request is sent to the engine runtime.
 *
 * Heuristic: device memory and hardware concurrency are the best available
 * signals without a full benchmark. The thresholds are intentionally
 * conservative: a child on a cheap tablet gets LOW, not MEDIUM, so we never
 * drop frames during an adventure.
 */

import type { QualityTier } from '@lai/game-engine';

/**
 * Returns a concrete particle tier for the current browser environment.
 * Never returns 'AUTO' or 'OFF' (OFF is reserved for explicit user setting).
 */
export function resolveParticleTier(): QualityTier {
  // navigator.deviceMemory is a non-standard hint (Chrome/Edge); absent on
  // Firefox/Safari — treat absence as unknown (medium).
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency ?? 4;

  if (memory !== undefined) {
    if (memory <= 2 || cores <= 2) return 'LOW';
    if (memory >= 8 && cores >= 8) return 'HIGH';
    return 'MEDIUM';
  }

  // No device memory signal — use hardware concurrency alone.
  if (cores <= 2) return 'LOW';
  if (cores >= 8) return 'HIGH';
  return 'MEDIUM';
}
