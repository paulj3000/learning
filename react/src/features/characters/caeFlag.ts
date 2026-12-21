/**
 * The browser's mirror of the server's `LAI_CAE_ENABLED` (CAE, cae.v0). Off unless
 * `VITE_LAI_CAE_ENABLED` is exactly "true", so a build without the feature makes no avatar
 * options request at all. (The runtime branch reads the same variable with the same rule; the two
 * readers can merge once both branches are in the integration branch.)
 */
export function readCaeEnabled(env: Record<string, unknown> = import.meta.env): boolean {
  return env.VITE_LAI_CAE_ENABLED === 'true';
}
