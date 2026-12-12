/**
 * D-NAV-16b (owner, 2026-12-08, option A): the one "Back to Welcome Harbor" target, by context.
 * From inside a 3D scene it is the 3D harbor itself (GE-077: 3D to 3D, with no 2D page between);
 * from any other page it is the Welcome Harbor page (D1). The button (`standardExits`) and every
 * in-world harbor portal (`navigationTarget`) resolve through this, so they never disagree.
 *
 * Pure, and free of the registry, so engine code may import it (engine boundary).
 */
import { portalPath, type PortalDestination } from '../exit/adventureRoutes';

export const HARBOR_TARGETS = {
  fromScene: { kind: 'area', regionId: 'welcome-harbor' } as PortalDestination,
  fromPage: { kind: 'island-explorer' } as PortalDestination,
} as const;

export function harborHref(childId: string, inScene: boolean): string {
  return portalPath(childId, inScene ? HARBOR_TARGETS.fromScene : HARBOR_TARGETS.fromPage);
}
