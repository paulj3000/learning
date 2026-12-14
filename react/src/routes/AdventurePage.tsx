import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { IslandLayout } from '../features/island/IslandLayout';
import { AdventureRunner } from '../features/adventures/AdventureRunner';
import { DjangoAdventureRunner } from '../features/adventures/DjangoAdventureRunner';
import { getAdventureTemplate } from '../features/adventures/content';
import { AdventureEntryGate } from '../features/adventures/lifecycle/AdventureEntryGate';
import { getChildProfile } from '../features/child-profile/api';
import type { ChildProfile } from '../features/child-profile/api';
import { returnLabel } from '../features/portal/destinations/destinations';
import { safeReturnPath } from '../features/portal/destinations/safePath';
import { exitPlaceForPath } from '../features/portal/destinations/standardExits';
import { portalPath } from '../features/portal/exit/adventureRoutes';

/** The finish link when the child began this Adventure from an object in a 3D Area (ADR-041). */
export const BACK_TO_AREA_LABEL = 'Back to exploring';

/** The dialog's name for an adventure with no local title (authored only in Django). */
export const ADVENTURE_FALLBACK_TITLE = 'this adventure';

type LoadState = 'loading' | 'ready' | 'error';

export function AdventurePage() {
  const { childId, locationSlug, templateSlug } = useParams<{
    childId: string;
    locationSlug: string;
    templateSlug: string;
  }>();
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [childProfile, setChildProfile] = useState<ChildProfile | null>(null);
  const [searchParams] = useSearchParams();
  /** Set only when this adventure was opened from a Phase 17 coop-session launch link (src/routes/CoopSessionNew.tsx). */
  const coopSessionId = searchParams.get('coop') ?? undefined;
  /**
   * Set when a 3D Area object or a direct destination entry (LAI-NAV-04) began this Adventure;
   * only this child's own allowlisted pages (contract R4).
   */
  const returnTo = childId ? safeReturnPath(childId, searchParams.get('returnTo')) : null;
  const returnToLabel =
    childId && returnTo ? (returnLabel(childId, returnTo) ?? BACK_TO_AREA_LABEL) : undefined;

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!childId) return;
      try {
        const child = await getChildProfile(childId);
        if (cancelled) return;
        setChildProfile(child);
        setLoadState(child ? 'ready' : 'error');
      } catch {
        if (cancelled) return;
        setLoadState('error');
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [childId]);

  if (!childId || !locationSlug) {
    return null;
  }

  // LAI 08: built by portalPath (encoded), never by interpolating the child id.
  const placeHref = portalPath(childId, { kind: 'place', locationSlug });
  // BR19: the finish link names the place it goes back to ("Back to Welcome Harbor"), the same
  // words as the top bar's step back, rather than "Back to the map".
  const placeExit = templateSlug
    ? exitPlaceForPath(
        childId,
        portalPath(childId, { kind: 'adventure', locationSlug, templateSlug }),
      ).previous
    : null;
  const finishLabel =
    returnToLabel ?? (!returnTo && placeExit?.href === placeHref ? placeExit.label : undefined);

  // LAI-0816: the published adventure plays through the Django step runner. It may exist only in
  // Django (authored in Admin), so no local definition is needed. A co-op launch (`?coop=`, from
  // the co-op setup page) keeps the classic runner, which owns co-op play and calls Django's
  // co-op and session routes (AMP-03, AMP-05).
  //
  // LAI-ADV-LIFECYCLE-01b: every adventure opened here goes through the entry gate first (resume,
  // start over, play again). Only a co-op join skips it: it joins the sibling's shared session.
  const backHref = returnTo ?? placeHref;
  if (templateSlug && !coopSessionId) {
    return (
      <IslandLayout childId={childId}>
        <AdventureEntryGate
          key={`${childId}:${templateSlug}`}
          childId={childId}
          adventureSlug={templateSlug}
          adventureTitle={getAdventureTemplate(templateSlug)?.title ?? ADVENTURE_FALLBACK_TITLE}
          backHref={backHref}
        >
          <DjangoAdventureRunner
            childId={childId}
            adventureSlug={templateSlug}
            backToMapHref={backHref}
            backToMapLabel={finishLabel}
          />
        </AdventureEntryGate>
      </IslandLayout>
    );
  }

  const definition = templateSlug ? getAdventureTemplate(templateSlug) : undefined;

  if (!definition || definition.locationSlug !== locationSlug) {
    return (
      <IslandLayout childId={childId}>
        <p role="alert">We could not find that adventure.</p>
        {/* D-NAV-16: the top bar's "Back to <place>" is the way back; it is not repeated. */}
      </IslandLayout>
    );
  }

  if (loadState === 'loading') {
    return (
      <IslandLayout childId={childId}>
        <p>Loading your adventure...</p>
      </IslandLayout>
    );
  }

  if (loadState === 'error' || !childProfile) {
    return (
      <IslandLayout childId={childId}>
        <p role="alert">Something went wrong loading this adventure.</p>
        {/* D-NAV-16: the top bar's "Back to <place>" is the way back; it is not repeated. */}
      </IslandLayout>
    );
  }

  return (
    <IslandLayout childId={childId}>
      <AdventureRunner
        childProfileId={childId}
        definition={definition}
        ageBand={childProfile.ageBand}
        aiEnabled={childProfile.aiEnabled ?? true}
        backToMapHref={returnTo ?? placeHref}
        backToMapLabel={finishLabel}
        coopSessionId={coopSessionId}
      />
    </IslandLayout>
  );
}
