import type { PortalRegistry } from '../../island-map/three/runtime/portals';
import { locationWorldPath } from '../../island-map/three/runtime/locationWorldPath';
import type { AgeBand } from '../../../api/play/types';
import { destinationForPlace, resolveDestination } from './destinations';

/**
 * NAV-ENGINE-04: the destination registry, as the 3D runtime's portals need it. A path to a Place
 * that is a registered destination opens that destination's entry for the child's band, carrying
 * the scene as where to come back to (LAI-NAV-04, M-WH-3, R1). The interaction's own requirements
 * already decided it may be offered; the destination's server gate still applies on arrival.
 *
 * Lives here, not in `three/runtime/`, so the engine files never import the registry.
 */
export function portalRegistry(ageBand: AgeBand | null): PortalRegistry {
  return {
    destinationForPlace: (placeSlug) => destinationForPlace(placeSlug)?.id ?? null,
    destinationHref: (childId, destinationId, fromRegionId) => {
      const resolved = resolveDestination({
        childId,
        destinationId,
        ageBand,
        available: true,
        ...(fromRegionId ? { origin: locationWorldPath(childId, fromRegionId) } : {}),
      });
      return resolved.status === 'open' ? resolved.href : null;
    },
  };
}
