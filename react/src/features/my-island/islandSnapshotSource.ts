import type { IslandSnapshot } from './snapshotTypes';

/**
 * MLI-06: where the scene reads the child's island snapshot from. The server fetch (MLI-03) will
 * call `set`; until it lands the scene runs from fixtures in tests. The scene never fetches, never
 * writes the snapshot and never holds more than the one value. `null` means "no snapshot yet",
 * which draws the plain template (every site undeveloped).
 */
export interface IslandSnapshotSource {
  get(): IslandSnapshot | null;
  set(snapshot: IslandSnapshot | null): void;
  subscribe(listener: () => void): () => void;
}

export function createIslandSnapshotSource(): IslandSnapshotSource {
  let current: IslandSnapshot | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set(snapshot) {
      current = snapshot;
      for (const listener of [...listeners]) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** The app's one source. The island scene reads it; MLI-03's loader will write it. */
export const islandSnapshotSource: IslandSnapshotSource = createIslandSnapshotSource();
