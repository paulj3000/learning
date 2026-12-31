/**
 * Whether this build offers My Island (MLI-02). Off unless `VITE_LAI_MY_ISLAND_ENABLED=true`
 * (the exact string), a build-time flag like `VITE_LAI_LWE_ENABLED`: rolling it back means a
 * rebuild. Off means no link, no manifest registration and no extension, so every existing route
 * and the world graph are exactly what they were. Contract: docs/design/my-living-island/CONTRACTS.md.
 */
export interface MyIslandEnv {
  VITE_LAI_MY_ISLAND_ENABLED?: string;
}

export function readMyIslandEnabled(env: MyIslandEnv | undefined): boolean {
  return env?.VITE_LAI_MY_ISLAND_ENABLED === 'true';
}

export const MY_ISLAND_ENABLED: boolean = readMyIslandEnabled(
  // `import.meta.env` is undefined when a plain Node script (the asset generator, content export)
  // imports the checkpoint list: that is "flag off", never a crash.
  (import.meta as { env?: MyIslandEnv }).env,
);

/** The region id the island rides on through the generic location route. */
export const MY_ISLAND_REGION_ID = 'my-island';
