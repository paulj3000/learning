import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useGuardedNavigate } from '../portal/exit/IslandExitContext';
import Phaser from 'phaser';
import styles from './WorldView.module.css';
import { PhaserGameContainer } from './PhaserGameContainer';
import { WorldEventBus } from './worldEvents';
import { DragonsSanctuaryScene, WORLD_HEIGHT, WORLD_WIDTH } from './scenes/DragonsSanctuaryScene';
import {
  findInteraction,
  isInteractionAvailable,
  DRAGONS_SANCTUARY_INTERACTIONS,
  type WorldAction,
  type WorldInteractionContext,
} from './worldObjects';
import { resumeOrStartSession } from '../adventures/api';
import { adventureStartErrorMessage } from '../catalog/availabilityApi';
import { resolveAdventureForAgeBand } from '../adventures/content';
import { useExplorableWorld } from './useExplorableWorld';
import { DiscoveryAction } from './DiscoveryAction';
import { NpcConversation } from './NpcConversation';
import type { AgeBandValue } from '../child-profile/constants';
import { isLocationUnlocked } from '../island/locations';

const UNLOCK_REQUIREMENT = { changeKey: 'DRAGON_OF_EMBER_MOUNTAIN_COMPLETE' };

interface DragonsSanctuaryWorldViewProps {
  childId: string;
  /** The child's own `ChildProfile.ageBand`, resolved by the caller. Gates what may be started here. */
  ageBand: AgeBandValue;
  /** The child's already-chosen `ChildProfile.avatarKey`, resolved by the caller (`DragonsSanctuaryWorldPage`). */
  avatarKey: string;
}

/**
 * The Dragon's Sanctuary's Phase 16 explorable environment (docs/ROADMAP.md
 * Phase 16, "Island Progression"). Deliberately parallel to the other
 * locations' own `*WorldView` components rather than a shared one (same
 * precedent `PirateBuilderBayWorldView.tsx`'s header comment already
 * explains). The one thing this view adds that no other location's view
 * needs: a direct-URL guard. Every other location is always reachable, so
 * their views skip straight to rendering; this one re-checks the unlock
 * requirement itself (`worldObjects.ts`'s `mountain-path` interaction is
 * only *one* door in — a child could still type this route's URL directly),
 * showing a calm "not discovered yet" message instead of the scene when the
 * story has not been completed.
 */
export function DragonsSanctuaryWorldView({
  childId,
  avatarKey,
  ageBand,
}: DragonsSanctuaryWorldViewProps) {
  // Phase 26: the same world read as the four regions that hide something.
  // This location has no secrets of its own today, but sharing one hook
  // keeps every world view interchangeable, and adding a secret here later
  // is then a content change rather than a component change.
  const { context, refresh, noteCharacterMet } = useExplorableWorld(childId);
  const [triggeredInteractionId, setTriggeredInteractionId] = useState<string | null>(null);
  const bus = useMemo(() => new WorldEventBus(), []);

  useEffect(() => {
    const unsubscribe = bus.on('INTERACTION_TRIGGERED', ({ interactionId }) => {
      setTriggeredInteractionId(interactionId);
    });
    return () => {
      unsubscribe();
      bus.removeAllListeners();
    };
  }, [bus]);

  const triggeredInteraction = triggeredInteractionId
    ? findInteraction(DRAGONS_SANCTUARY_INTERACTIONS, triggeredInteractionId)
    : undefined;

  const availableInteractions = useMemo(
    () =>
      context === null
        ? []
        : DRAGONS_SANCTUARY_INTERACTIONS.filter((interaction) =>
            isInteractionAvailable(interaction, context),
          ),
    [context],
  );

  /** Phase 26's `discoveredCharacters` half; see `IslandWorldView` for why. */
  useEffect(() => {
    if (triggeredInteraction?.type === 'NPC') {
      noteCharacterMet(triggeredInteraction.targetId);
    }
  }, [triggeredInteraction, noteCharacterMet]);

  if (context === null) {
    return (
      <div className={styles.wrapper}>
        <p className={styles.status}>Loading the Dragon's Sanctuary...</p>
      </div>
    );
  }

  if (!isLocationUnlocked({ unlockRequirement: UNLOCK_REQUIREMENT }, context.worldChangeKeys)) {
    return (
      <div className={styles.wrapper}>
        <p className={styles.status}>
          This part of the island has not been discovered yet. Maybe a new story will lead you here.
        </p>
        <Link className={styles.altNavLink} to={`/island/${childId}`}>
          Back to the map
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <p className={styles.instructions}>
        Use the arrow keys or WASD to walk. On a touch screen, tap where you want to go.
      </p>
      <PhaserGameContainer
        instanceKey={childId}
        createConfig={(parent) => buildGameConfig(parent, bus, context, avatarKey)}
      />
      {triggeredInteraction ? (
        <InteractionPanel
          childId={childId}
          ageBand={ageBand}
          interaction={triggeredInteraction}
          onDismiss={() => setTriggeredInteractionId(null)}
          onDiscovered={() => void refresh()}
        />
      ) : null}
      <details className={styles.thingsToDo}>
        <summary>Things to do here</summary>
        <ul className={styles.thingsToDoList}>
          {availableInteractions.map((interaction) => (
            <li key={interaction.id}>
              <button
                type="button"
                className={styles.thingsToDoButton}
                onClick={() => setTriggeredInteractionId(interaction.id)}
              >
                {interaction.title}
              </button>
            </li>
          ))}
        </ul>
      </details>
      <Link className={styles.altNavLink} to={`/island/${childId}/locations/dragons-sanctuary`}>
        Prefer not to walk? Use the location page instead
      </Link>
    </div>
  );
}

function buildGameConfig(
  parent: HTMLDivElement,
  bus: WorldEventBus,
  interactionContext: WorldInteractionContext,
  avatarKey: string,
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    parent,
    backgroundColor: '#4a2e1c',
    physics: { default: 'arcade', arcade: { debug: false } },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [new DragonsSanctuaryScene(bus, interactionContext, avatarKey)],
  };
}

interface InteractionPanelProps {
  childId: string;
  ageBand: AgeBandValue;
  interaction: (typeof DRAGONS_SANCTUARY_INTERACTIONS)[number];
  onDismiss: () => void;
  onDiscovered: () => void;
}

function InteractionPanel({
  childId,
  ageBand,
  interaction,
  onDismiss,
  onDiscovered,
}: InteractionPanelProps) {
  return (
    <div className={styles.panel} role="dialog" aria-label={interaction.title}>
      <h2 className={styles.panelTitle}>{interaction.title}</h2>
      <div className={styles.panelActions}>
        <InteractionPanelAction
          childId={childId}
          ageBand={ageBand}
          action={interaction.action}
          onDiscovered={onDiscovered}
          onDismiss={onDismiss}
        />
        <button type="button" className={styles.dismissButton} onClick={onDismiss}>
          Not now
        </button>
      </div>
    </div>
  );
}

interface InteractionPanelActionProps {
  childId: string;
  ageBand: AgeBandValue;
  action: WorldAction;
  onDiscovered: () => void;
  onDismiss: () => void;
}

/**
 * Resolves one `WorldAction` into UI. `START_ADVENTURE` is unused by this
 * location's own interactions today, but kept here (rather than a narrower
 * action union) so this view stays a drop-in match for every other
 * location's `*WorldView`, matching their own already-shipped precedent.
 */
function InteractionPanelAction({
  childId,
  ageBand,
  action,
  onDiscovered,
  onDismiss,
}: InteractionPanelActionProps) {
  // LAI 12 N1: through the unsaved-work warning, like the world action panel.
  const navigate = useGuardedNavigate();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (action.kind === 'NAVIGATE') {
    return (
      <Link className={styles.goLink} to={`/island/${childId}/${action.to}`}>
        Go there
      </Link>
    );
  }

  if (action.kind === 'SHOW_MESSAGE') {
    return <p>{action.message}</p>;
  }

  // Phase 26. Nothing in this location authors a `DISCOVER` action yet; the
  // branch is here so the union stays exhaustively handled and a secret
  // added to this location later needs no component change.
  if (action.kind === 'DISCOVER') {
    return (
      <DiscoveryAction
        childId={childId}
        discoveryId={action.discoveryId}
        onDiscovered={onDiscovered}
      />
    );
  }

  /**
   * Phase 26.5. The character's whole conversation, quest offer included,
   * belongs to the NPC and Quest engines; this view only says where it goes.
   */
  if (action.kind === 'TALK_TO') {
    return (
      <NpcConversation childId={childId} npcId={action.npcId} ageBand={ageBand} onEnd={onDismiss} />
    );
  }

  /*
    ADR-027's `START_STORY` opens a Story Engine arc in the region that
    authored it. No interaction here authors one, and a 3D story entry point
    is authored rather than automatic, so there is nothing to render.
  */
  if (action.kind === 'START_STORY') {
    return null;
  }

  const startAdventureAction = action;

  // Resolves a band-appropriate adventure at this spot, so one authored
  // interaction serves every age band (`resolveAdventureForAgeBand`).
  const startTemplate = resolveAdventureForAgeBand(
    startAdventureAction.locationSlug,
    startAdventureAction.templateSlug,
    ageBand,
  );

  /*
   * The age gate `IslandLocationPage` has always applied, now applied on the
   * walking route too. Before this, a child could be told an adventure was
   * not for their band on the location page and then start that same
   * adventure by walking into it, since `START_ADVENTURE` went straight to
   * `resumeOrStartSession`. Same authored line as the location page, so a
   * child meets one explanation rather than two.
   */
  if (!startTemplate) {
    return <p>This adventure is not available for your age yet.</p>;
  }

  async function handleStart() {
    const definition = startTemplate;
    if (!definition) {
      setError('This adventure is not available right now.');
      return;
    }
    setStarting(true);
    setError(null);
    try {
      await resumeOrStartSession(childId, definition);
      navigate(
        `/island/${childId}/locations/${startAdventureAction.locationSlug}/adventures/${definition.slug}`,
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
