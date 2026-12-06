import { useEffect, useState } from 'react';
import { listAllWorldChanges } from '../adventures/api';

/**
 * The child's world-change keys, for the Place cards' registry prerequisites (LAI-NAV-03).
 * `undefined` while loading and after a failure: unknown, never "locked" (`placeCardEntry` then
 * keeps the card's own link). The server enforces every lock regardless.
 */
export function useWorldChangeKeys(childId: string | undefined): ReadonlySet<string> | undefined {
  const [loaded, setLoaded] = useState<{ childId: string; keys: ReadonlySet<string> } | null>(
    null,
  );
  useEffect(() => {
    if (!childId) return;
    let cancelled = false;
    listAllWorldChanges(childId).then(
      (changes) => {
        if (!cancelled) setLoaded({ childId, keys: new Set(changes.map((c) => c.changeKey)) });
      },
      () => {
        // Unknown: the cards keep their own links.
      },
    );
    return () => {
      cancelled = true;
    };
  }, [childId]);
  // Another child's keys never answer for this one.
  return loaded && loaded.childId === childId ? loaded.keys : undefined;
}
