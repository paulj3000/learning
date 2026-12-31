import type { ExtensionBinding } from '../../runtime/locationManifest';

/**
 * Whether this build runs the Living World Engine in the realms that opt in (LWE-20). Off unless
 * `VITE_LAI_LWE_ENABLED=true`, a build-time flag like `VITE_LAI_CAE_ENABLED`: rolling it back
 * means a rebuild. Off means no binding is added to any manifest, so the extension is never
 * mounted and the realm is exactly what it was.
 */
export interface LweEnv {
  VITE_LAI_LWE_ENABLED?: string;
}

export function readLweEnabled(env: LweEnv): boolean {
  return env.VITE_LAI_LWE_ENABLED === 'true';
}

export const LWE_ENABLED: boolean = readLweEnabled(import.meta.env as LweEnv);

export const LIVING_WORLD_EXTENSION_ID = 'living-world';

/**
 * A realm's manifest spreads this into its `extensions`. Empty when the flag is off.
 * `realmHoursPerSecond` is slow on purpose: a realm day lasts several minutes, so the light
 * changes gently and never in a way a child has to notice or react to.
 */
export function livingWorldBindings(
  enabled: boolean,
  config: { initialHours: number; realmHoursPerSecond: number },
): readonly ExtensionBinding[] {
  return enabled ? [{ extensionId: LIVING_WORLD_EXTENSION_ID, config: { ...config } }] : [];
}
