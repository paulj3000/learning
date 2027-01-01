/**
 * Whether this build mirrors a scene's interactions into the Object Interaction Engine registry
 * (OIE-05, ADR-094). Off unless `VITE_LAI_OIE_ENABLED=true`. Off means the scene runs exactly as it
 * did before OIE: nothing below is created and no prompt, focus or interact path changes.
 *
 * A build-time flag like `VITE_LAI_CAE_ENABLED`: roll back by unsetting it and rebuilding the
 * client. No saved state depends on it.
 */
export interface OieEnv {
  VITE_LAI_OIE_ENABLED?: string;
}

export function readOieEnabled(env: OieEnv): boolean {
  return env.VITE_LAI_OIE_ENABLED === 'true';
}

export const OIE_ENABLED: boolean = readOieEnabled(import.meta.env as OieEnv);
