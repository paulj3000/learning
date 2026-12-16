import { useId } from 'react';
import { Link } from 'react-router-dom';
import { PortalButton, cn } from '../portal/ui';
import type { RealmPlace } from './realmCatalog';
import { SubjectBadges } from './RealmParts';
import { RealmPicture } from './RealmPicture';
import { themeFor } from './realmThemes';
import type { PlaceCardEntry } from '../portal/destinations/placeEntry';

/**
 * A Place in a Realm's preview (AP-03), with its own look: Treasure Cove's ship and treasure,
 * Storykeeper Castle's towers and books, Firepeak's volcano. Its buttons open the routes that
 * already exist: the Place page (its Adventures) and its published 3D Area. Nothing here starts
 * Three.js; the 3D route loads its scene only when opened.
 */
export function PlaceCard({
  place,
  realmTitle,
  displayTitle = place.title,
  displayTagline = place.tagline,
  eager = false,
  entry,
}: {
  place: RealmPlace;
  realmTitle: string;
  /** Explorer-only presentation; never changes the catalog or the published routes. */
  displayTitle?: string;
  displayTagline?: string;
  eager?: boolean;
  /**
   * The Place's own playable destination (LAI-NAV-01, contract R1), from
   * `portal/destinations/placeEntry`. When given it is the card's primary button, and the
   * Place's page (`place.href`) stays as a quiet fallback (R6). A locked entry shows a calm
   * note instead, and no link around it (R5).
   */
  entry?: PlaceCardEntry;
}) {
  const theme = themeFor(place.slug);
  const adventureTotal = place.adventureCount + place.questCount;
  // useId, not the slug: one Place can show as two cards (LAI-NAV-01), each with its own label.
  const titleId = `place-card-${place.slug}-${useId()}`;
  const open = entry?.status === 'open' ? entry : null;
  // "Continue in <Area>" only when the entry is that Area (LAI 04): a band's entry can be another
  // destination, such as a Sprout's bay adventure while Treasure Cove has an open session.
  const continuesArea =
    open !== null &&
    place.area?.inProgress === true &&
    open.href.split('?')[0] === place.area.href.split('?')[0];
  const locked = entry?.status === 'locked';
  const areaTitle =
    displayTitle === place.title ? (place.area?.title ?? displayTitle) : displayTitle;
  return (
    <article
      aria-labelledby={titleId}
      data-place={place.slug}
      className={cn(
        'flex h-full w-full min-w-0 flex-col overflow-hidden rounded-3xl border-2 bg-paper text-ink shadow-sm transition duration-200 hover:shadow-lg motion-safe:hover:-translate-y-1 motion-reduce:transition-none',
        theme.frame,
      )}
    >
      <div className="relative">
        <RealmPicture
          assetId={place.thumbnailAssetId}
          scene={theme.scene}
          label={
            displayTitle === place.title && place.area
              ? `${place.title}: ${place.area.title}`
              : displayTitle
          }
          eager={eager}
          className={cn('aspect-[16/10] w-full', theme.wash)}
        />
        {place.completed ? (
          <p className="absolute top-3 left-3 m-0 rounded-full bg-paper px-3 py-1 text-sm font-semibold text-ink shadow-sm">
            <span aria-hidden="true">🏅 </span>Completed
          </p>
        ) : place.area?.inProgress ? (
          <p className="absolute top-3 left-3 m-0 rounded-full bg-paper px-3 py-1 text-sm font-semibold text-ink shadow-sm">
            <span aria-hidden="true">⭐ </span>Adventure in progress
          </p>
        ) : place.explored ? (
          <p className="absolute top-3 left-3 m-0 rounded-full bg-paper px-3 py-1 text-sm font-semibold text-ink shadow-sm">
            <span aria-hidden="true">✓ </span>Explored
          </p>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 id={titleId} className="m-0 font-display text-2xl leading-tight text-ocean-900">
          {displayTitle}
        </h3>
        {displayTagline ? <p className="m-0">{displayTagline}</p> : null}
        <SubjectBadges subjects={place.subjectAreas} />
        {adventureTotal > 0 ? (
          <p className="m-0 text-sm font-semibold text-ink-muted">
            {adventureTotal === 1 ? '1 adventure' : `${adventureTotal} adventures`}
            {place.questCount > 0 && place.questsCompleted > 0
              ? `, ${place.questsCompleted} done`
              : ''}
          </p>
        ) : null}
        <div className="mt-auto flex flex-col gap-2 pt-1">
          {/* QA-STAB-01 (E07): locked on a prerequisite, before Django's own hint has loaded. */}
          {place.lockedOnPrerequisite && !entry ? (
            <p className="m-0 rounded-2xl bg-sand px-4 py-2 text-ink">
              <span aria-hidden="true">🔒 </span>
              This place is not open yet. Keep exploring to find the way in.
            </p>
          ) : null}
          {!place.area && !place.href && !entry && !place.lockedOnPrerequisite ? (
            <p className="m-0 rounded-2xl bg-sand px-4 py-2 text-ink">
              <span aria-hidden="true">⛵ </span>Sail to {realmTitle} to visit.
            </p>
          ) : null}
          {/* LAI-NAV-03: a registry entry (open or locked) answers for the Place's own Area, so the
              Area link is not a second launch (R1, R2) nor a way round a lock (R5). */}
          {place.area && !entry ? (
            <PortalButton asChild tone={place.area.inProgress ? 'treasure' : 'ocean'} block>
              <Link to={place.area.href}>
                <span aria-hidden="true">{place.area.inProgress ? '▶️' : '🧭'}</span>
                {place.area.inProgress
                  ? `Continue in ${areaTitle}`
                  : place.completed
                    ? `Visit ${areaTitle} again`
                    : `Explore ${areaTitle} in 3D`}
              </Link>
            </PortalButton>
          ) : null}
          {open ? (
            <PortalButton asChild tone={continuesArea ? 'treasure' : 'ocean'} block>
              <Link to={open.href}>
                <span aria-hidden="true">{continuesArea ? '▶️' : '🧭'}</span>
                {continuesArea ? `Continue in ${areaTitle}` : open.label}
              </Link>
            </PortalButton>
          ) : null}
          {entry?.status === 'locked' ? (
            <p className="m-0 rounded-2xl bg-sand px-4 py-2 text-ink">
              <span aria-hidden="true">🔒 </span>
              {entry.hint ?? 'This place is not open yet. Keep exploring to find the way in.'}
            </p>
          ) : null}
          {place.href && !locked ? (
            <PortalButton asChild tone={place.area || open ? 'quiet' : 'ocean'} block>
              <Link to={place.href}>
                <span aria-hidden="true">🗺️</span>
                {open
                  ? 'More ways to play here'
                  : `Visit ${place.area ? place.title : displayTitle}`}
              </Link>
            </PortalButton>
          ) : null}
        </div>
      </div>
    </article>
  );
}
