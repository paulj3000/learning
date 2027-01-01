/**
 * Whether this build offers My Island (MLI-02). On by default (owner decision 2026-12-31, "turn
 * on MLI as LAI has not been launched", read by the manager as both flags) and off only when
 * `VITE_LAI_MY_ISLAND_ENABLED=false` (the exact string). A build-time flag like
 * `VITE_LAI_LWE_ENABLED`: rolling it back means a rebuild with `false`. Off means no link, no manifest registration and no extension, so every existing route
 * and the world graph are exactly what they were. Contract: docs/design/my-living-island/CONTRACTS.md.
 */
export interface MyIslandEnv {
  VITE_LAI_MY_ISLAND_ENABLED?: string;
}

export function readMyIslandEnabled(env: MyIslandEnv | undefined): boolean {
  // No environment at all (a plain Node script: asset generator, content export) is off, so the
  // committed content and models do not depend on the build flag.
  return env !== undefined && env.VITE_LAI_MY_ISLAND_ENABLED !== 'false';
}

export const MY_ISLAND_ENABLED: boolean = readMyIslandEnabled(
  // `import.meta.env` is undefined when a plain Node script (the asset generator, content export)
  // imports the checkpoint list: that is "off", never a crash.
  (import.meta as { env?: MyIslandEnv }).env,
);

/** The region id the island rides on through the generic location route. */
export const MY_ISLAND_REGION_ID = 'my-island';
