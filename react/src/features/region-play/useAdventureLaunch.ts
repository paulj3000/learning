import { useCallback, useMemo, useState } from 'react';
import { isApiError, type ApiError } from '../../api/errors';
import { playApiFor, type PlayApi } from '../../api/play/playApi';
import type { LaunchTarget } from '../../api/play/types';
import { locationWorldPath } from '../island-map/three/runtime/locationWorldPath';
import { portalPath } from '../portal/exit/adventureRoutes';

/**
 * Starts the Adventure an object in a 3D Area offers (ADR-041 decision C).
 *
 * The client only names the launch point. The server decides whether this child may play its
 * Adventure (published, same Place, active, age band) and opens no session
 * (LAI-ADV-LIFECYCLE-01b). On success the caller navigates to the Adventure page, whose entry
 * gate lets the child choose, with a way back to this 3D Area (`adventurePath`).
 */
export interface AdventureLaunchControls {
  /** The launch id being started, or null. One at a time, so a double tap sends one request. */
  starting: string | null;
  error: ApiError | null;
  start: (launchId: string) => Promise<LaunchTarget | null>;
}

export interface UseAdventureLaunchOptions {
  /** For tests; defaults to the configured Django API. */
  createApi?: (childId: string) => PlayApi;
}

export function useAdventureLaunch(
  childId: string,
  regionId: string,
  options: UseAdventureLaunchOptions = {},
): AdventureLaunchControls {
  const { createApi = playApiFor } = options;
  const api = useMemo(() => createApi(childId), [createApi, childId]);
  const [starting, setStarting] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  const start = useCallback(
    async (launchId: string) => {
      if (starting) return null;
      setStarting(launchId);
      setError(null);
      try {
        // LAI-ADV-LIFECYCLE-01b: checked on the server, never started here; the Adventure page's
        // entry gate asks the child (continue, start over, play again).
        return await api.checkLaunchPoint(regionId, launchId);
      } catch (caught) {
        if (isApiError(caught)) setError(caught);
        else throw caught;
        return null;
      } finally {
        setStarting(null);
      }
    },
    [api, regionId, starting],
  );

  return { starting, error, start };
}

/**
 * Where the Adventure page sends the child back to: this 3D Area. Only an in-app path for this
 * child's own 3D Area is ever produced, and `safeReturnPath` accepts nothing else.
 */
export function adventurePath(childId: string, launch: LaunchTarget): string {
  const back = locationWorldPath(childId, launch.returnTo.regionId);
  const adventure = portalPath(childId, {
    kind: 'adventure',
    locationSlug: launch.placeSlug,
    templateSlug: launch.adventureId,
  });
  return `${adventure}?returnTo=${encodeURIComponent(back)}`;
}

/**
 * The `returnTo` of an Adventure page (contract R4). One validator for every destination: this
 * child's own allowlisted pages only, never an external URL, another child, a query or fragment.
 */
export { safeReturnPath } from '../portal/destinations/safePath';
