import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { IslandLayout } from '../features/island/IslandLayout';
import { AdventureRunner } from '../features/adventures/AdventureRunner';
import { DjangoAdventureRunner } from '../features/adventures/DjangoAdventureRunner';
import { getAdventureTemplate } from '../features/adventures/content';
import { getChildProfile } from '../features/child-profile/api';
import type { ChildProfile } from '../features/child-profile/api';
import { returnLabel } from '../features/portal/destinations/destinations';
import { safeReturnPath } from '../features/portal/destinations/safePath';

/** The finish link when the child began this Adventure from an object in a 3D Area (ADR-041). */
export const BACK_TO_AREA_LABEL = 'Back to exploring';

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

  // LAI-0816: the published adventure plays through the Django step runner. It may exist only in
  // Django (authored in Admin), so no local definition is needed. A co-op launch (`?coop=`, from
  // the co-op setup page) keeps the classic runner, which owns co-op play and calls Django's
  // co-op and session routes (AMP-03, AMP-05).
  if (templateSlug && !coopSessionId) {
    return (
      <IslandLayout childId={childId}>
        <DjangoAdventureRunner
          childId={childId}
          adventureSlug={templateSlug}
          backToMapHref={returnTo ?? `/island/${childId}/locations/${locationSlug}`}
          backToMapLabel={returnToLabel}
        />
      </IslandLayout>
    );
  }

  const definition = templateSlug ? getAdventureTemplate(templateSlug) : undefined;

  if (!definition || definition.locationSlug !== locationSlug) {
    return (
      <IslandLayout childId={childId}>
        <p role="alert">We could not find that adventure.</p>
        <Link to={`/island/${childId}/locations/${locationSlug}`}>Back to this place</Link>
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
        <Link to={`/island/${childId}/locations/${locationSlug}`}>Back to this place</Link>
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
        backToMapHref={returnTo ?? `/island/${childId}/locations/${locationSlug}`}
        backToMapLabel={returnToLabel}
        coopSessionId={coopSessionId}
      />
    </IslandLayout>
  );
}
