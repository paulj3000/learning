import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useGuardedNavigate } from '../portal/exit/IslandExitContext';
import Phaser from 'phaser';
import styles from './WorldView.module.css';
import { PhaserGameContainer } from './PhaserGameContainer';
import { WorldEventBus } from './worldEvents';
import { StorykeeperCastleScene, WORLD_HEIGHT, WORLD_WIDTH } from './scenes/StorykeeperCastleScene';
import {
  findInteraction,
  isInteractionAvailable,
  STORYKEEPER_CASTLE_INTERACTIONS,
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

interface StorykeeperCastleWorldViewProps {
  childId: string;
  /** The child's own `ChildProfile.ageBand`, resolved by the caller. Gates what may be started here. */
  ageBand: AgeBandValue;
  /** The child's already-chosen `ChildProfile.avatarKey`, resolved by the caller (`StorykeeperCastleWorldPage`). */
  avatarKey: string;
}

/**
 * Storykeeper Castle's Phase 14 explorable environment
 * (docs/LEARNING_ADVENTURE_ISLAND_EXPLORABLE_WORLD_ROADMAP.md section 33):
 * a physical creative-story environment. Deliberately parallel to
 * `WonderwildForestWorldView` rather than a shared component, same
 * duplication-is-cheaper-than-generalizing reasoning that view's own header
 * comment already gives. The "Things to do here" list offers the same
 * interactions as walking around, so graphical movement is never the only
 * way to use this screen (roadmap section 42).
 */
/**
 * Interactions that exist only in the Three.js castle (ADR-020: no new features in a Phaser
 * world). Professor Orion (SC-R05-03) stands in the 3D Setting Tower and has no Phaser body.
 */
const THREE_D_ONLY_INTERACTION_IDS: ReadonlySet<string> = new Set(['talk-to-professor-orion']);

export function StorykeeperCastleWorldView({
  childId,
  avatarKey,
  ageBand,
}: StorykeeperCastleWorldViewProps) {
  // Phase 26: world changes, backpack, and discoveries in one read, since a
  // secret's availability can turn on any of the three
  // (`useExplorableWorld`).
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
    ? findInteraction(STORYKEEPER_CASTLE_INTERACTIONS, triggeredInteractionId)
    : undefined;

  const availableInteractions = useMemo(
    () =>
      context === null
        ? []
        : STORYKEEPER_CASTLE_INTERACTIONS.filter(
            (interaction) =>
              !THREE_D_ONLY_INTERACTION_IDS.has(interaction.id) &&
              isInteractionAvailable(interaction, context),
          ),
    [context],
  );

  /**
   * Phase 26's `discoveredCharacters` half (docs/DATA_MODEL.md
   * "ChildWorldState"): meeting someone in the world is recorded, and until
   * now nothing recorded it at all. Unknown ids are dropped by
   * `recordCharacterMet`, so the companion (Chatty is not an `NpcDefinition`)
   * simply records nothing.
   */
  useEffect(() => {
    if (triggeredInteraction?.type === 'NPC') {
      noteCharacterMet(triggeredInteraction.targetId);
    }
  }, [triggeredInteraction, noteCharacterMet]);

  if (context === null) {
    return (
      <div className={styles.wrapper}>
        <p className={styles.status}>Loading Storykeeper Castle...</p>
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
      <Link className={styles.altNavLink} to={`/island/${childId}/locations/storykeeper-castle`}>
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
    backgroundColor: '#1c3a52',
    physics: { default: 'arcade', arcade: { debug: false } },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [new StorykeeperCastleScene(bus, interactionContext, avatarKey)],
  };
}

interface InteractionPanelProps {
  childId: string;
  ageBand: AgeBandValue;
  interaction: (typeof STORYKEEPER_CASTLE_INTERACTIONS)[number];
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
 * Resolves one `WorldAction` into UI. `START_ADVENTURE` is the world event
 * bus actually driving the deterministic Adventure Engine (roadmap section
 * 8): it creates or resumes the session before navigating, rather than only
 * linking to a route.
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

  // Phase 26. Owns its own copy and its own write, so a locked secret and an
  // opened one are the same interaction from this view's point of view.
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
