import { useEffect } from 'react';
import { MY_ISLAND_ENABLED, MY_ISLAND_REGION_ID } from './config';
import { getIslandSnapshot } from './islandSnapshotApi';
import { islandSnapshotSource, type IslandSnapshotSource } from './islandSnapshotSource';
import type { IslandSnapshot } from './snapshotTypes';

/**
 * MLI-06: loads the child's island snapshot once per visit into the scene's source. Only for the
 * My Island region and only when the web flag is on; anywhere else it does nothing and makes no
 * request. A failed or refused fetch (flag off on the server, a foreign child, the network) leaves
 * the plain template: every site calm and undeveloped, never an error for the child. The source is
 * cleared when the visit ends so a later visit never shows a stale child's island.
 */
export function useMyIslandSnapshot(
  childId: string,
  regionId: string,
  options: {
    enabled?: boolean;
    source?: IslandSnapshotSource;
    load?: (childId: string) => Promise<IslandSnapshot>;
  } = {},
): void {
  const {
    enabled = MY_ISLAND_ENABLED,
    source = islandSnapshotSource,
    load = getIslandSnapshot,
  } = options;
  useEffect(() => {
    if (!enabled || regionId !== MY_ISLAND_REGION_ID || !childId) return;
    let cancelled = false;
    source.set(null);
    load(childId)
      .then((snapshot) => {
        if (!cancelled) source.set(snapshot);
      })
      .catch(() => {
        // The plain template stays. No child data is logged.
      });
    return () => {
      cancelled = true;
      source.set(null);
    };
  }, [enabled, childId, regionId, source, load]);
}
