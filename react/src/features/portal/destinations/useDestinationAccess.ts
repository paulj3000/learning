import { useEffect, useState } from 'react';
import type { ServerAccess } from '@lai/game-engine/navigation';
import { getDestinationAccess } from './accessApi';

/**
 * Django's destination access for this child (NAV-ENGINE-02c). `undefined` while loading and
 * after a failure: unknown, so nothing is offered as open on the client's say (a Place card then
 * keeps its own page link, which guards itself). Another child's answer never answers for this one.
 */
export function useDestinationAccess(childId: string | undefined): ServerAccess | undefined {
  const [loaded, setLoaded] = useState<{ childId: string; access: ServerAccess } | null>(null);
  useEffect(() => {
    if (!childId) return;
    let cancelled = false;
    getDestinationAccess(childId).then(
      (access) => {
        if (!cancelled) setLoaded({ childId, access });
      },
      () => {
        // Unknown: fail closed.
      },
    );
    return () => {
      cancelled = true;
    };
  }, [childId]);
  return loaded && loaded.childId === childId ? loaded.access : undefined;
}
