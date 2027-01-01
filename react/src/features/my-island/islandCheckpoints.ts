import type { RegionCheckpoint } from '../discovery/checkpoints';
import { ISLAND_SPAWN } from './islandLayout';

/**
 * The island's one checkpoint: the dock, where the child arrives (the contract's `spawn-dock`).
 * It joins the central checkpoint catalogue only when `VITE_LAI_MY_ISLAND_ENABLED` is on (not `false`; see config.ts), so with the flag off the catalogue, and every saved id's meaning, is unchanged.
 */
export const MY_ISLAND_CHECKPOINTS: readonly RegionCheckpoint[] = [{ ...ISLAND_SPAWN }];
