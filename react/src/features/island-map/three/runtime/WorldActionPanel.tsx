import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGuardedNavigate } from '../../../portal/exit/IslandExitContext';
import styles from '../../WorldView.module.css';
import { DiscoveryAction } from '../../DiscoveryAction';
import { NpcConversation } from '../../NpcConversation';
import type { WorldAction, WorldInteraction } from '../../worldObjects';
import { resumeOrStartSession } from '../../../adventures/api';
import { locationWorldPath } from './locationWorldPath';
import { portalPath } from '../../../portal/exit/adventureRoutes';
import { threeNavigationHref } from './navigationTarget';
import { navigateTarget, portalHref, sceneIdForHref } from './portals';
import { beginSceneHandoff, type ScenePreload } from './sceneHandoff';
import { portalRegistry } from '../../../portal/destinations/portalRegistry';
import { resolveAdventureForAgeBand } from '../../../adventures/content';
import { adventureStartErrorMessage } from '../../../catalog/availabilityApi';
import type { AgeBandValue } from '../../../child-profile/constants';

/**
 * The one dialog that turns a `WorldInteraction` into UI for a
 * manifest-driven location (`docs/engine/10_IMPLEMENTATION_PHASES.md`
 * Phase 4). It replaces the `InteractionPanel`/`InteractionPanelAction` pair
 * that Pirate Builder Bay, Wonderwild Forest and Storykeeper Castle each
 * carry a copy of; those views keep their copies until they migrate.
 *
 * Every branch hands off to the system that owns the meaning: the NPC
 * System for `TALK_TO`, the Discovery Engine for `DISCOVER`, the Adventure
 * Engine (through `resumeOrStartSession`, the single start path that
 * enforces catalog availability) for `START_ADVENTURE`, and the Story
 * Engine's own page for `START_STORY`. Nothing here grades, rewards or
 * records progress itself.
 */
export interface WorldActionPanelProps {
  childId: string;
  ageBand: AgeBandValue;
  interaction: WorldInteraction;
  onDismiss: () => void;
  /** Called after a discovery is recorded, so the view can refresh what is available. */
  onDiscovered: () => void;
  /** The 3D Area this panel is in; an Adventure begun here returns to it (ADR-041). */
  regionId?: string;
  /**
   * NAV-ENGINE-PRELOAD-01: the scene's asset preload (`LocationEngineAssets.preloadScene`), used
   * to warm the next scene when the child follows a portal. Absent means no warming.
   */
  preloadScene?: ScenePreload;
}

export function WorldActionPanel({
  childId,
  ageBand,
  interaction,
  onDismiss,
  onDiscovered,
  regionId,
  preloadScene,
}: WorldActionPanelProps) {
  return (
    <div className={styles.panel} role="dialog" aria-label={interaction.title}>
      <h2 className={styles.panelTitle}>{interaction.title}</h2>
      <div className={styles.panelActions}>
        <WorldActionBody
          childId={childId}
          ageBand={ageBand}
          action={interaction.action}
          onDiscovered={onDiscovered}
          onDismiss={onDismiss}
          regionId={regionId}
          preloadScene={preloadScene}
        />
        <button type="button" className={styles.dismissButton} onClick={onDismiss}>
          Not now
        </button>
      </div>
    </div>
  );
}

interface WorldActionBodyProps {
  childId: string;
  ageBand: AgeBandValue;
  action: WorldAction;
  onDiscovered: () => void;
  onDismiss: () => void;
  regionId?: string;
  preloadScene?: ScenePreload;
}

function WorldActionBody({
  childId,
  ageBand,
  action,
  onDiscovered,
  onDismiss,
  regionId,
  preloadScene,
}: WorldActionBodyProps) {
  switch (action.kind) {
    case 'NAVIGATE': {
      const href = navigateHref(childId, ageBand, action.to, regionId);
      return (
        // GE-077: a Phaser target with a 3D location lands in 3D, so a child stays in Three.js.
        <Link className={styles.goLink} to={href} onClick={() => warmPortal(href, preloadScene)}>
          Go there
        </Link>
      );
    }
    case 'SHOW_MESSAGE':
      return <p>{action.message}</p>;
    case 'DISCOVER':
      return (
        <DiscoveryAction
          childId={childId}
          discoveryId={action.discoveryId}
          onDiscovered={onDiscovered}
        />
      );
    case 'TALK_TO':
      return (
        <NpcConversation
          childId={childId}
          npcId={action.npcId}
          ageBand={ageBand}
          onEnd={onDismiss}
        />
      );
    case 'START_STORY':
      // The Story Engine's own page: the same `ChildStoryProgress` the
      // Adventure Library opens, so this is a second entry point, never a
      // second copy (ADR-027).
      return (
        <Link className={styles.goLink} to={`/island/${childId}/stories/${action.storySlug}`}>
          Open the story
        </Link>
      );
    case 'START_ADVENTURE':
      return (
        <StartAdventureButton
          childId={childId}
          ageBand={ageBand}
          locationSlug={action.locationSlug}
          templateSlug={action.templateSlug}
          regionId={regionId}
        />
      );
  }
}

interface StartAdventureButtonProps {
  childId: string;
  ageBand: AgeBandValue;
  locationSlug: string;
  templateSlug: string;
  regionId?: string;
}

function StartAdventureButton({
  childId,
  ageBand,
  locationSlug,
  templateSlug,
  regionId,
}: StartAdventureButtonProps) {
  // LAI 12 N1: through the unsaved-work warning, like a link.
  const navigate = useGuardedNavigate();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // One authored spot serves every age band (`resolveAdventureForAgeBand`).
  const definition = resolveAdventureForAgeBand(locationSlug, templateSlug, ageBand);
  if (!definition) {
    // LAI-NAV-04: calm and forward-looking, never "not for you" (castle and forest walk-ups).
    return <p>{OTHER_BAND_COPY}</p>;
  }
  const resolved = definition;

  async function handleStart() {
    setStarting(true);
    setError(null);
    try {
      await resumeOrStartSession(childId, resolved);
      const path = portalPath(childId, {
        kind: 'adventure',
        locationSlug,
        templateSlug: resolved.slug,
      });
      // Back to this 3D Area when the Adventure ends (ADR-041 return flow).
      navigate(
        regionId
          ? `${path}?returnTo=${encodeURIComponent(locationWorldPath(childId, regionId))}`
          : path,
      );
    } catch (startError) {
      setError(adventureStartErrorMessage(startError));
      setStarting(false);
    }
  }

  return (
    <>
      {error ? (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className={styles.goLink}
        onClick={() => void handleStart()}
        disabled={starting}
      >
        {starting ? 'Starting...' : 'Start the adventure'}
      </button>
    </>
  );
}

/** A walk-up whose adventure is for another age band. Readable aloud, no em dash. */
export const OTHER_BAND_COPY =
  'This one is for another age group. Keep exploring: there is more to find nearby.';

/** NAV-ENGINE-PRELOAD-01: start warming the 3D scene a portal opens, before the route changes. */
function warmPortal(href: string, preloadScene: ScenePreload | undefined) {
  const sceneId = sceneIdForHref(href);
  if (sceneId) beginSceneHandoff(sceneId, preloadScene);
}

/**
 * NAV-ENGINE-04: a NAVIGATE leaves through its typed portal (`portals.ts`). A path to a Place
 * that is a registered destination (the harbor's bridge crossing to Pirate Builder Bay, the
 * castle entrance) opens that destination's entry for this child's band, carrying this scene as
 * where to come back to (LAI-NAV-04, M-WH-3, R1); the harbor path is the standard harbor exit;
 * a Phaser world with a 3D manifest is its Area (GE-077). The interaction's own requirements
 * already decided it may be offered; the destination's server gate still applies.
 */
function navigateHref(
  childId: string,
  ageBand: AgeBandValue,
  to: string,
  regionId: string | undefined,
): string {
  const registry = portalRegistry(ageBand);
  const target = navigateTarget(to, registry);
  if (!target) return threeNavigationHref(childId, to);
  return portalHref(childId, target, registry, regionId);
}
