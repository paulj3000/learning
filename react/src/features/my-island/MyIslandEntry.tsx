import { Link } from 'react-router-dom';
import { locationWorldPath } from '../island-map/three/runtime/locationWorldPath';
import { PortalButton } from '../portal/ui';
import { MY_ISLAND_REGION_ID } from './config';

/**
 * MLI-06 (D7): the child's way into My Island, on the child homepage next to the Realm Explorer.
 * An ordinary link to the generic 3D route, so entry, return and the standard exit all use the
 * existing navigation. The caller mounts it only when `VITE_LAI_MY_ISLAND_ENABLED` is on (not `false`; see config.ts); this component holds no flag logic and no child data.
 */
export function MyIslandEntry({ childId }: { childId: string }) {
  return (
    <section
      aria-labelledby="my-island-entry-heading"
      data-portal="my-island-entry"
      className="flex w-full max-w-5xl flex-col gap-3 rounded-3xl border-2 border-ocean-100 bg-ocean-50 p-6 text-ink shadow-sm md:flex-row md:items-center md:justify-between"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id="my-island-entry-heading" className="m-0 font-display text-2xl text-ocean-900">
          <span aria-hidden="true">🏝️ </span>My Island
        </h2>
        <p className="m-0">Visit your own island. It is calm and quiet, and it is yours.</p>
      </div>
      <PortalButton asChild tone="ocean" size="lg">
        <Link to={locationWorldPath(childId, MY_ISLAND_REGION_ID)}>Visit My Island</Link>
      </PortalButton>
    </section>
  );
}
