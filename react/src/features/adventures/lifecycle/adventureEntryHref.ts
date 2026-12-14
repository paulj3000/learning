import { portalPath } from '../../portal/exit/adventureRoutes';

/**
 * LAI-ADV-LIFECYCLE-01b: the shared launch helper. Every place that opens an adventure (a 3D
 * object or NPC, an adventure entrance, a world view, a region launch point) links here and
 * nowhere else. It never starts, resumes or replays anything: the Adventure page's entry gate
 * asks Django for the entry state and lets the child choose.
 *
 * `returnTo` is where the adventure's finish (and Go Back) returns to: this child's own in-app
 * path, checked again by `safeReturnPath` on the Adventure page.
 */
export function adventureEntryHref(
  childId: string,
  target: { locationSlug: string; templateSlug: string; returnTo?: string | null },
): string {
  const path = portalPath(childId, {
    kind: 'adventure',
    locationSlug: target.locationSlug,
    templateSlug: target.templateSlug,
  });
  return target.returnTo ? `${path}?returnTo=${encodeURIComponent(target.returnTo)}` : path;
}
