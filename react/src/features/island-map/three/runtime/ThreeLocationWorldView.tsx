import { CAE_CHARACTER_OPTIONS } from '../../../npc-manager/api/caeConfig';
import { checkpointReachedText, recoveredText } from '../platforms/platformCopy';
import { ALL_CHECKPOINTS } from '../../../discovery/checkpoints';
import { worldSignal } from '../platforms/platformSystem';
import { manifestForBand } from './manifestForBand';
import {
  resolveVisitPlatformingSetting,
  visitPlatformingChoices,
  type PlatformingRange,
  type PlatformingSettingValue,
} from './manifestForSetting';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { arrivalCheckpoint } from './arrival';
import { readArrivalFrom } from './arrivalLink';
import styles from '../../WorldView.module.css';
import { ThreeGameContainer } from '../ThreeGameContainer';
import { WorldStage } from '../WorldStage';
import { GameplayMenus, type GameplayMenu } from '../GameplayMenus';
import { WorldHud, type WorldHudBackpackItem } from '../WorldHud';
import { PlatformingChoiceControl } from '../PlatformingChoiceControl';
import { GuideArrow } from '../GuideArrow';
import { WorldEngineEventBus } from '../worldEngineEvents';
import {
  areRequirementsMet,
  type WorldInteraction,
  type WorldInteractionContext,
} from '../../worldObjects';
import { getWorldState, recordCharacterMet, saveCheckpoint } from '../../../discovery/api';
import { listAllWorldChanges, recordWorldChangeOnce } from '../../../adventures/api';
import { getInventory } from '../../../rewards/api';
import { ALL_ITEMS } from '../../../rewards/content';
import { listQuestStates } from '../../../quests/api';
import { getQuestDefinition } from '../../../quests/content';
import { getCompanionProfile } from '../../../island/api';
import type { AgeBandValue } from '../../../child-profile/constants';
import { ARRIVAL_FROM_PARAM, isGuidedBand } from '@lai/game-engine/navigation';
import { GUIDED_INSTRUCTIONS } from './guidedInstructions';
import {
  createLocationEngine,
  DEFAULT_LOCATION_ENGINE_DEPS,
  type LocationEngine,
  type LocationEngineAssets,
} from './createLocationEngine';
import type { ThreeLocationManifest } from './locationManifest';
import { resolveStatusLine, resolveThingsToDoNotes } from './sceneLayout';
import {
  LocationManifestNotFoundError,
  type LocationManifestRepository,
} from './locationManifestRepository';
import { sourceLocationManifestRepository } from './manifests';
import {
  availableInteractions,
  checkpointToast,
  focusLabel,
  focusPrompt,
  findCollectibleByEntityId,
  findNpcByEntityId,
  interactionForEntity,
  pickUpWorldChange,
  walkInInteractionForZone,
  zoneEnterMessage,
} from './manifestBindings';
import { WorldActionPanel } from './WorldActionPanel';
import { altNavTarget, portalHref } from './portals';
import { signText } from './signCopy';
import type { AnyGameplayEvent } from '@lai/game-engine/contracts';
import {
  EXPLORE_ADVENTURE_PREFIX,
  setDefaultLocationClaimsBinding,
  setLocationClaimSink,
} from './gameplayClaimSink';
import type { LocationViewExtensionRegistry } from './viewExtensionRegistry';
import { SOURCE_VIEW_EXTENSIONS } from '../extensions/viewExtensions';
import { checkpointSaverFor } from './checkpointSaver';
import { chooseRenderQuality, deviceHintsFromNavigator } from './visual/renderQuality';
import { prefersReducedMotion } from '../../../../lib/motionPreference';
import {
  createPendingWrites,
  portalPath,
  useExitParticipant,
  useIslandExit,
} from '../../../portal/exit';
import {
  destinationForRegion,
  WELCOME_HARBOR_TITLE,
} from '../../../portal/destinations/destinations';
import { safeReturnPath } from '../../../portal/destinations/safePath';
import { standardExits } from '../../../portal/destinations/standardExits';
import {
  loadCameraPreference,
  loadSprintModePreference,
  saveCameraPreference,
  saveSprintModePreference,
  type SprintModePreference,
  type CameraMode,
} from '@lai/game-engine/camera';
import {
  loadGuidancePreference,
  saveGuidancePreference,
  type GuidancePreference,
} from '@lai/game-engine/navigation';
import type { PlayerAvatarModel } from '../playerAvatarCatalog';
import type { LoadedModel } from './extensionRegistry';
import { useMyIslandSnapshot } from '../../../my-island/useMyIslandSnapshot';

/**
 * The one React view for any manifest-driven 3D location
 * (`docs/engine/10_IMPLEMENTATION_PHASES.md` Phase 4,
 * `docs/engine/03_GENERIC_3D_WORLD_RUNTIME.md` Step 3). It replaces the
 * orchestration each `*WorldView.tsx` repeats: the up-front world reads,
 * spawning at the saved checkpoint, checkpoint saves, NPC "met" writes,
 * crosshair labels, toasts, the interaction dialog, the "Things to do here"
 * list, and the non-graphical way out.
 *
 * It knows nothing about any particular location. Everything it shows comes
 * from the manifest the repository returns, and every event is resolved
 * through `manifestBindings.ts`.
 */
export interface ThreeLocationWorldViewProps {
  childId: string;
  /** The manifest's stable key (`RegionCheckpoint.regionId`). */
  regionId: string;
  /** The child's own `ChildProfile.ageBand`, resolved by the route. Gates NPC talk and adventures. */
  ageBand: AgeBandValue;
  /**
   * TR2 ER-06: the parent's platforming setting for this child. Absent means STANDARD. The route
   * does not supply it yet (the value arrives with the region bootstrap, after the engine is made).
   */
  platformingSetting?: PlatformingSettingValue;
  /**
   * ADR-077 decision 5 (GitHub #187): the setting the child picked for this visit (client state
   * the host keeps; never saved, never sent). Played only inside the parent's range, served with
   * the region; outside it, or with no range, it is ignored. A change rebuilds the scene at the
   * latest checkpoint saved this visit. Grading never reads it. Without it the view draws its own
   * in-world "How tricky?" control where the region offers a choice (`PlatformingChoiceControl`);
   * with it the host owns the control.
   */
  visitPlatformingChoice?: PlatformingSettingValue;
  /**
   * ADR-077 decision 5: the settings the child may pick for this visit (easiest first) and the
   * one being played, once the region is loaded and whenever either changes. Fewer than two
   * choices means there is nothing to offer: hide the control. Not called for a region without a
   * served range, or when `platformingSetting` is given (that prop is final).
   */
  onPlatformingChoices?: (
    choices: readonly PlatformingSettingValue[],
    current: PlatformingSettingValue,
  ) => void;
  /**
   * The parent's AI setting for this child, resolved by the route. Only an
   * extension that hosts an adventure in the room needs it, for the same
   * reason `AdventurePage` does; it defaults to off, which fails closed.
   */
  aiEnabled?: boolean;
  /** Where manifests come from. Defaults to the source-controlled repository. */
  repository?: LocationManifestRepository;
  /** The React halves of world extensions. Defaults to the shipped ones (`../extensions`). */
  viewExtensions?: LocationViewExtensionRegistry;
  /**
   * Where the scene's models come from. Defaults to the bundled loader; a
   * region served by Django gets the asset library's (TR-10, `regionAssetsFor`).
   */
  assets?: LocationEngineAssets;
  /** LAI-JMP-01a: the child's `ChildProfile.avatarKey`, for their avatar's look in third-person. */
  avatarKey?: string | null;
  /**
   * LAI-JMP-01c: the child's published avatar model and how to load it
   * (`features/player-avatar/playerAvatarSource.ts`). Absent: the placeholder (or a bundled model).
   */
  avatarSource?: {
    published: Promise<PlayerAvatarModel | null>;
    loadModel?: (ref: string) => Promise<LoadedModel>;
  };
  /**
   * GE-070 (decision E15): where this visit's gameplay claims go (the companion's and the engine
   * bridge's), with the same signature as `GameHost`'s `onGameplayEvent`. Validated claims only;
   * an invalid one is dropped and counted. Absent: nobody is listening and claims go nowhere.
   */
  onGameplayEvent?: (event: AnyGameplayEvent) => void;
}

const TOAST_DURATION_MS = 4000;

const EMPTY_CONTEXT: WorldInteractionContext = {
  worldChangeKeys: [],
  ownedItemIds: [],
  discoveryIds: [],
};

type ManifestState =
  | { status: 'loading' }
  | {
      status: 'ready';
      manifest: ThreeLocationManifest;
      /** TR2 ER-06: the setting the repository served with the manifest, if any. */
      platformingSetting?: PlatformingSettingValue;
      /** ADR-077 decision 5: the parent's whole range served with the manifest, if any. */
      platformingRange?: PlatformingRange;
    }
  | { status: 'not-found' }
  | { status: 'error' };

interface WorldSnapshot {
  startCheckpointId?: string;
  /** True when any up-front read failed, so the view can say so calmly. */
  unavailable?: boolean;
  /**
   * BR20: true when the world changes themselves are unknown (never read this visit). The scene
   * is not built then: building it with no keys would present gated scenery (a mended bridge) as
   * definitively absent.
   */
  worldChangesUnknown?: boolean;
  companionName: string | null;
  questCue: string | null;
  backpackItems: readonly WorldHudBackpackItem[];
  context: WorldInteractionContext;
}

/** BR20: said when the world changes could not be read, with a way to try again. */
const PROGRESS_UNKNOWN_COPY = 'We could not load your island progress just now.';

/**
 * BR20: whether anything in a scene depends on the child's world changes: a requirement on one
 * (scenery, colliders, interactions, pickups, the entry gate) or a platform raised by its signal
 * (`world:<key>`, `platformSystem.worldSignal`). Only such a scene waits for them; one that does
 * not (the Writing Room) opens even when they cannot be read, rather than stranding the child.
 */
// A requirement type anywhere (scenery, colliders, interactions, pickups, entry, a WORLD_STATE
// platform), or any value that names a world-change signal (`world:<key>`), under whatever key a
// layout uses (`source`, `requiresSignalId`, `appearSignalId`, `inactiveWhenSignalId`). Copy that
// merely contains "world:" mid-sentence does not count.
const WORLD_CHANGE_DEPENDENCY = /"WORLD_CHANGE_(?:PRESENT|ABSENT)"|:"world:/;
const dependsOnWorldChangesCache = new WeakMap<ThreeLocationManifest, boolean>();
function dependsOnWorldChanges(manifest: ThreeLocationManifest): boolean {
  let depends = dependsOnWorldChangesCache.get(manifest);
  if (depends === undefined) {
    depends = WORLD_CHANGE_DEPENDENCY.test(JSON.stringify(manifest));
    dependsOnWorldChangesCache.set(manifest, depends);
  }
  return depends;
}

function settled<T>(result: PromiseSettledResult<T>): T | undefined {
  return result.status === 'fulfilled' ? result.value : undefined;
}

/**
 * Everything the scene and HUD need before mounting. Each read stands alone (BR20): one that fails,
 * or one a strict parser rejects, never discards what the others read, so an unrelated failure can
 * never drop a world change such as BRIDGE_REPAIRED. A child whose backpack read fails still gets to
 * walk around, spawning at the first checkpoint.
 *
 * A failed part keeps what `previous` (this visit's last good read) knew, and otherwise fails
 * *closed* (no keys, items or discoveries), so a failed read hides a gated spot rather than
 * revealing one. Nothing is ever invented: every key came from the server.
 */
async function loadWorldSnapshot(
  childId: string,
  previous: WorldSnapshot | null = null,
): Promise<WorldSnapshot> {
  const results = await Promise.allSettled([
    getWorldState(childId),
    getCompanionProfile(childId),
    getInventory(childId),
    listQuestStates(childId),
    listAllWorldChanges(childId),
  ] as const);
  const [worldStateResult, companionResult, inventoryResult, questResult, changesResult] = results;
  const worldState = settled(worldStateResult);
  const companion = settled(companionResult);
  const inventory = settled(inventoryResult);
  const questStates = settled(questResult);
  const worldChanges = settled(changesResult);

  const previousContext = previous?.context;
  const knownKeys =
    previous && !previous.worldChangesUnknown ? previousContext?.worldChangeKeys : undefined;
  const worldChangeKeys = worldChanges?.map((change) => change.changeKey) ?? knownKeys;
  const ownedItemIds = inventory?.ownedItemIds ?? previousContext?.ownedItemIds ?? [];
  const activeQuest = questStates?.find((state) => state.status === 'ACTIVE');
  return {
    startCheckpointId: worldState?.lastCheckpointId,
    unavailable: results.some((result) => result.status === 'rejected'),
    worldChangesUnknown: worldChangeKeys === undefined,
    companionName:
      companionResult.status === 'fulfilled'
        ? (companion?.displayName ?? null)
        : (previous?.companionName ?? null),
    questCue: questStates
      ? activeQuest
        ? (getQuestDefinition(activeQuest.questId)?.title ?? null)
        : null
      : (previous?.questCue ?? null),
    backpackItems: inventory
      ? ownedItemIds.flatMap((id) => {
          const item = ALL_ITEMS.find((candidate) => candidate.id === id);
          return item ? [{ id: item.id, displayName: item.displayName }] : [];
        })
      : (previous?.backpackItems ?? []),
    context: {
      worldChangeKeys: worldChangeKeys ?? [],
      ownedItemIds,
      discoveryIds: worldState?.discoveredIds ?? previousContext?.discoveryIds ?? [],
    },
  };
}

export function ThreeLocationWorldView({
  childId,
  regionId,
  ageBand,
  platformingSetting,
  visitPlatformingChoice,
  onPlatformingChoices,
  aiEnabled = false,
  repository = sourceLocationManifestRepository,
  viewExtensions = SOURCE_VIEW_EXTENSIONS,
  assets = DEFAULT_LOCATION_ENGINE_DEPS.assets,
  avatarKey = null,
  avatarSource,
  onGameplayEvent,
}: ThreeLocationWorldViewProps) {
  // GE-070: this visit's claim sink, for as long as the view is up (`gameplayClaimSink.ts`).
  useEffect(() => setLocationClaimSink(onGameplayEvent ?? null), [onGameplayEvent]);
  // MLI-06: the My Island region reads the child's island snapshot; every other region is untouched.
  useMyIslandSnapshot(childId, regionId);
  const [manifestState, setManifestState] = useState<ManifestState>({ status: 'loading' });
  // GE-L11: a default claim binding for this visit (free exploration of this location), so the
  // shared host's claims are not dropped where no companion binds an adventure. Realm id follows
  // region play's convention (the Place slug). A companion's binding overrides it.
  const readyManifest = manifestState.status === 'ready' ? manifestState.manifest : null;
  useEffect(() => {
    if (!readyManifest) return;
    const slug = readyManifest.locationSlug ?? readyManifest.regionId;
    return setDefaultLocationClaimsBinding({
      realmId: slug,
      adventureId: `${EXPLORE_ADVENTURE_PREFIX}${slug}`,
      areaId: readyManifest.regionId,
      sessionRef: null,
    });
  }, [readyManifest]);
  const [snapshot, setSnapshot] = useState<WorldSnapshot | null>(null);
  // ADR-077 decision 5: the latest checkpoint saved this visit, where a scene rebuilt for a new
  // visit setting puts the child (never further back than they were).
  const [visitCheckpointId, setVisitCheckpointId] = useState<string | undefined>(undefined);
  // NAV-ENGINE-04b: `?from=<regionId>` when a portal from another scene brought the child here.
  const [searchParams, setSearchParams] = useSearchParams();
  const arrivalFrom = readArrivalFrom(searchParams, regionId);
  // ADR-077 decision 5: the pick made with the in-world control, when the host does not keep one.
  const [ownVisitChoice, setOwnVisitChoice] = useState<PlatformingSettingValue | undefined>(
    undefined,
  );
  const [focusedLabel, setFocusedLabel] = useState<string | null>(null);
  /** A companion's quest cue, which wins over the snapshot's (`setQuestCue`). */
  const [companionQuestCue, setCompanionQuestCue] = useState<string | null>(null);
  /** Where companions put their own controls, inside the stage (TR-13). */
  const [hudSlot, setHudSlot] = useState<HTMLDivElement | null>(null);
  /** Where companions put a character's unprompted line, top centre of the stage (NPC F-B). */
  const [speechSlot, setSpeechSlot] = useState<HTMLDivElement | null>(null);
  /** SC-R11-04: menus companions add to the stage toolbar (`setStageMenus`), by companion id. */
  const [companionMenus, setCompanionMenus] = useState<
    Readonly<Record<string, readonly GameplayMenu[]>>
  >({});
  const stageMenuSetters = useRef(new Map<string, (menus: readonly GameplayMenu[]) => void>());
  const stageMenusSetterFor = useCallback((companionId: string) => {
    let setter = stageMenuSetters.current.get(companionId);
    if (!setter) {
      setter = (menus) => setCompanionMenus((current) => ({ ...current, [companionId]: menus }));
      stageMenuSetters.current.set(companionId, setter);
    }
    return setter;
  }, []);
  /** The action prompt's verb, under `interactionAssist` only. */
  const [focusedAction, setFocusedAction] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [openInteraction, setOpenInteraction] = useState<WorldInteraction | null>(null);
  /** An interaction an extension claimed, and which extension claimed it. */
  const [claimed, setClaimed] = useState<{
    extensionId: string;
    interaction: WorldInteraction;
  } | null>(null);

  /*
    AP-04: "Leave island" waits for these (briefly, never forever) so a
    checkpoint or find written a moment before the tap is not lost, and asks
    a plain "leave now?" only while an encounter is open. Never a question.
  */
  const pendingWrites = useMemo(() => createPendingWrites(), []);
  /*
    LAI-ADV-LIFECYCLE-01c: checkpoint saves are debounced and retried after a network drop
    (`checkpointSaver.ts`), one saver per child so the newest checkpoint always wins. The exit
    save sends any unsent checkpoint at once and waits for it, as before.
  */
  const checkpointSaver = useMemo(
    () => checkpointSaverFor(childId, (id) => saveCheckpoint(childId, id)),
    [childId],
  );
  const persistCheckpoint = useCallback(
    (checkpointId: string) => {
      checkpointSaver.request(checkpointId);
      return pendingWrites.track(checkpointSaver.pending());
    },
    [checkpointSaver, pendingWrites],
  );
  useExitParticipant({
    save: () => {
      checkpointSaver.flush();
      return pendingWrites.settle();
    },
    needsConfirm: () => openInteraction !== null || claimed !== null,
  });

  const bus = useMemo(() => new WorldEngineEventBus(), []);
  const engineRef = useRef<LocationEngine | null>(null);
  /*
    Also in state, not only in the ref: a companion is handed the scene
    half's `api`, and a ref assignment does not re-render - so a companion
    mounted before the engine was ready would hold `null` for the whole
    visit and quietly do nothing.
  */
  const [engine, setEngine] = useState<LocationEngine | null>(null);
  // GitHub #221: guidance toward the next activity, only where the manifest opts in.
  const guidanceOn = readyManifest?.guidance?.nextActivity === true;
  const [guideTarget, setGuideTarget] = useState<string | null>(null);
  // NAV-ENGINE-03c: the child's own guidance choice on this device ("default" follows the band).
  const [guidancePreference, setGuidancePreferenceState] = useState<GuidancePreference>(() =>
    loadGuidancePreference(childId),
  );
  const chooseGuidancePreference = (preference: GuidancePreference) => {
    setGuidancePreferenceState(preference);
    saveGuidancePreference(childId, preference);
  };
  const guide = useMemo(
    () =>
      guidanceOn && engine
        ? {
            setTarget: (entityId: string | null) => {
              const shown = engine.guide?.setTarget(entityId) ?? false;
              setGuideTarget(shown ? entityId : null);
            },
            pulse: (seconds?: number) => engine.guide?.pulse(seconds),
            preference: guidancePreference,
          }
        : null,
    [guidanceOn, engine, guidancePreference],
  );
  const guideBearing = useCallback(() => engineRef.current?.guide?.bearing() ?? null, []);
  /*
    LAI-JMP-01a: the perspective. The child's saved choice goes into the
    engine; the engine reports every change (V, the HUD button, the gamepad,
    the setting below), and the view shows it and saves it for next time.
  */
  const [savedCameraMode] = useState(() => loadCameraPreference(childId));
  /** Running & sprinting: hold or toggle Shift, the child's own setting. */
  const [sprintMode, setSprintModeState] = useState<SprintModePreference>(
    () => loadSprintModePreference(childId) ?? 'hold',
  );
  const chooseSprintMode = (mode: SprintModePreference) => {
    setSprintModeState(mode);
    saveSprintModePreference(childId, mode);
    engineRef.current?.setSprintMode?.(mode);
  };
  const [cameraMode, setCameraModeState] = useState<CameraMode | null>(null);
  const onCameraModeChange = useCallback(
    (mode: CameraMode) => {
      setCameraModeState(mode);
      saveCameraPreference(childId, mode);
    },
    [childId],
  );
  // Read by bus listeners, so a refreshed context never forces re-subscribing.
  const contextRef = useRef<WorldInteractionContext>(EMPTY_CONTEXT);
  useEffect(() => {
    contextRef.current = snapshot?.context ?? EMPTY_CONTEXT;
  }, [snapshot]);

  useEffect(() => {
    let cancelled = false;
    setManifestState({ status: 'loading' });
    setSnapshot(null);
    setVisitCheckpointId(undefined);
    setOwnVisitChoice(undefined);
    async function load() {
      let manifest: ThreeLocationManifest;
      try {
        manifest = await repository.getPublished(regionId);
      } catch (error) {
        if (!cancelled) {
          setManifestState({
            status: error instanceof LocationManifestNotFoundError ? 'not-found' : 'error',
          });
        }
        return;
      }
      if (cancelled) return;
      const served = repository.platformingSettingFor?.(regionId);
      const range = repository.platformingRangeFor?.(regionId);
      setManifestState({
        status: 'ready',
        manifest,
        ...(served ? { platformingSetting: served } : {}),
        ...(range ? { platformingRange: range } : {}),
      });
      const loaded = await loadWorldSnapshot(childId);
      if (!cancelled) setSnapshot(loaded);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [childId, regionId, repository]);

  const manifest = manifestState.status === 'ready' ? manifestState.manifest : null;
  // TR2 ER-06: the prop wins; else the child's visit choice inside the parent's served range
  // (ADR-077 decision 5); else the setting the repository served with the region.
  const servedRange = manifestState.status === 'ready' ? manifestState.platformingRange : undefined;
  const effectivePlatformingSetting =
    platformingSetting ??
    (servedRange
      ? resolveVisitPlatformingSetting(servedRange, visitPlatformingChoice ?? ownVisitChoice)
      : manifestState.status === 'ready'
        ? manifestState.platformingSetting
        : undefined);
  const choicesRef = useRef(onPlatformingChoices);
  choicesRef.current = onPlatformingChoices;
  useEffect(() => {
    if (platformingSetting !== undefined || !servedRange || !effectivePlatformingSetting) return;
    choicesRef.current?.(visitPlatformingChoices(servedRange), effectivePlatformingSetting);
  }, [platformingSetting, servedRange, effectivePlatformingSetting]);
  // LAI-2104S: the guided mode offers its action prompt and Interact button, as `interactionAssist` does.
  const interactionAssist = manifest?.interactionAssist === true || isGuidedBand(ageBand);

  // BR20: the last snapshot read this visit, so a refresh whose read fails keeps what was known.
  const snapshotRef = useRef<WorldSnapshot | null>(null);
  snapshotRef.current = snapshot;
  const refreshWorld = useCallback(async () => {
    const loaded = await loadWorldSnapshot(childId, snapshotRef.current);
    // Keep the spawn the scene was built with; only what is available changes.
    setSnapshot((previous) => ({ ...loaded, startCheckpointId: previous?.startCheckpointId }));
  }, [childId]);
  /** BR20: a calm second try when the world changes could not be read before the scene was built. */
  const retrySnapshot = useCallback(async () => {
    setSnapshot(null);
    setSnapshot(await loadWorldSnapshot(childId));
  }, [childId]);

  /**
   * Every way into an interaction goes through here (walking up, tapping,
   * the list), so an extension that takes an interaction over for this
   * child (an Explorer's tide trial) cannot be skipped by one entry point.
   */
  const openInteractionFor = useCallback(
    (interaction: WorldInteraction) => {
      if (!manifest) return;
      const claimant = manifest.extensions.find((binding) =>
        viewExtensions
          .get(binding.extensionId)
          ?.claimsInteraction(interaction, { ageBand, config: binding.config }),
      );
      if (!claimant) {
        setOpenInteraction(interaction);
        return;
      }
      // Free the mouse for the overlay's buttons.
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock();
      }
      setOpenInteraction(null);
      setClaimed({ extensionId: claimant.extensionId, interaction });
    },
    [ageBand, manifest, viewExtensions],
  );

  useEffect(() => {
    if (!manifest) return;
    const checkpointIds = new Set(manifest.checkpoints.ids);
    const savedCheckpointIds = new Set(
      ALL_CHECKPOINTS.filter((checkpoint) => checkpoint.regionId === manifest.regionId).map(
        (checkpoint) => checkpoint.id,
      ),
    );
    // Unsubscribed one by one: `removeAllListeners` would also drop listeners
    // this view does not own (the hazard the duplication audit found).
    const unsubscribes = [
      bus.on('NpcApproached', ({ entityId }) => {
        const npc = findNpcByEntityId(manifest, entityId);
        if (!npc) return;
        void pendingWrites.track(recordCharacterMet(childId, npc.npcId)).catch(() => undefined);
        bus.emit('NpcStateChanged', { entityId, metByChild: true });
      }),
      bus.on('InteractableFocused', ({ entityId }) => {
        if (interactionAssist) {
          const prompt = focusPrompt(manifest, entityId);
          setFocusedLabel(prompt?.label ?? null);
          setFocusedAction(prompt?.action ?? null);
        } else {
          setFocusedLabel(focusLabel(manifest, entityId));
        }
      }),
      bus.on('ObjectInteracted', ({ entityId }) => {
        const interaction = interactionForEntity(manifest, entityId, contextRef.current);
        if (interaction) openInteractionFor(interaction);
      }),
      /*
        Picking something up, as the manifest declares it (Phase 8): the
        authored toast, and the one durable fact. `recordWorldChangeOnce` is
        the island's existing idempotent write path, so a double pickup
        records one find, and the refresh is what makes a spot that needed
        this find available without leaving the region.
      */
      bus.on('CollectiblePickedUp', ({ entityId }) => {
        const collectible = findCollectibleByEntityId(manifest, entityId);
        if (!collectible) return;
        if (collectible.pickUpMessage) setToast(collectible.pickUpMessage);
        const change = pickUpWorldChange(manifest, entityId);
        if (!change) return;
        void pendingWrites
          .track(
            recordWorldChangeOnce(
              childId,
              change.locationSlug,
              change.changeType,
              change.changeKey,
              change.source,
            ),
          )
          .then(() => refreshWorld())
          .catch(() => undefined);
      }),
      // LAI-JMP-02: friendly course feedback; a missed jump is never a loss.
      // GE-066: a checkpoint reached on the engine bridge that is also one of this region's SAVED
      // checkpoints is saved and toasted exactly like a manifest checkpoint (one save path for
      // every location, so manifest.checkpoints can move onto the bridge without losing the
      // child's place or the authored wording). Others keep the course text.
      bus.on('CourseCheckpointReached', ({ checkpointId, label }) => {
        if (savedCheckpointIds.has(checkpointId)) {
          setVisitCheckpointId(checkpointId);
          void persistCheckpoint(checkpointId);
          setToast(
            checkpointToast(manifest, 'found', checkpointId) ?? checkpointReachedText(label),
          );
          return;
        }
        setToast(checkpointReachedText(label));
      }),
      bus.on('PlayerRecovered', ({ reason, checkpointId, hazardId }) => {
        if (reason === 'HAZARD' || checkpointId) {
          setToast(
            recoveredText(
              manifest.platforming,
              checkpointId,
              bridgeCheckpointLabels(manifest),
              hazardId,
            ),
          );
        }
      }),
      bus.on('PlayerEnteredZone', ({ zoneId }) => {
        if (checkpointIds.has(zoneId)) {
          setVisitCheckpointId(zoneId);
          void persistCheckpoint(zoneId);
          const found = checkpointToast(manifest, 'found', zoneId);
          if (found) setToast(found);
          return;
        }
        const message = zoneEnterMessage(manifest, zoneId);
        if (message) setToast(message);
        const interaction = walkInInteractionForZone(manifest, zoneId, contextRef.current);
        if (interaction) openInteractionFor(interaction);
      }),
    ];
    return () => {
      for (const unsubscribe of unsubscribes) unsubscribe();
    };
  }, [
    bus,
    childId,
    interactionAssist,
    manifest,
    openInteractionFor,
    pendingWrites,
    persistCheckpoint,
    refreshWorld,
  ]);

  // LAI-JMP-02/03: a world change recorded during the visit (a riddle solved) raises its platform
  // signal at once, so a bridge it unlocks appears without leaving the location.
  const worldKeys = snapshot?.context.worldChangeKeys;
  useEffect(() => {
    if (!engine || !worldKeys) return;
    for (const key of worldKeys) engine.signalPlatforms?.(worldSignal(key));
  }, [engine, worldKeys]);

  /*
    "You are back at the pond." Said once, when a returning child's saved
    checkpoint lands, so the first thing the region tells them is where they
    are rather than what to do.
  */
  /*
    NAV-ENGINE-04b: a child who came through a portal arrives beside the door back to where they
    came from, ahead of a saved checkpoint (`arrival.ts`). Once that checkpoint is saved the
    `from` parameter is dropped; until then a refresh arrives at the same place.
  */
  const portalArrivalId = useMemo(() => {
    if (!manifest || !snapshot || !arrivalFrom) return undefined;
    const arrival = arrivalCheckpoint(manifest, arrivalFrom, snapshot.startCheckpointId);
    return arrival.reason === 'portal' ? arrival.checkpoint.id : undefined;
  }, [manifest, snapshot, arrivalFrom]);
  const savedArrival = useRef<string | null>(null);
  useEffect(() => {
    if (!portalArrivalId) return;
    setVisitCheckpointId(portalArrivalId);
    const key = `${childId}:${regionId}:${portalArrivalId}`;
    if (savedArrival.current === key) return;
    savedArrival.current = key;
    // `from` goes only once the arrival (or a newer checkpoint) is stored, never on a give-up.
    void persistCheckpoint(portalArrivalId)
      .then((stored) => {
        if (!stored) return;
        setSearchParams(
          (previous) => {
            const next = new URLSearchParams(previous);
            next.delete(ARRIVAL_FROM_PARAM);
            return next;
          },
          { replace: true },
        );
      })
      .catch(() => undefined);
  }, [childId, regionId, portalArrivalId, persistCheckpoint, setSearchParams]);

  const returningCheckpointId =
    portalArrivalId || visitCheckpointId ? undefined : snapshot?.startCheckpointId;
  useEffect(() => {
    if (!manifest || !returningCheckpointId) return;
    const message = checkpointToast(manifest, 'returning', returningCheckpointId);
    if (message) setToast(message);
  }, [manifest, returningCheckpointId]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), TOAST_DURATION_MS);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  /*
    LAI-JMP-01: a panel opening over the scene pauses play, so nothing held
    a moment ago (a key, a drag, the Jump button, a gamepad button) may still
    be held when the child comes back to it.
  */
  const panelOpen = openInteraction !== null || claimed !== null;
  useEffect(() => {
    if (panelOpen) engine?.resetInput?.();
  }, [panelOpen, engine]);

  /* D-NAV-16: in child mode the top bar holds the standard exits. */
  const islandExit = useIslandExit();

  /* LAI-NAV-04 (contract R3): the browser tab names the destination too. */
  const sceneTitle = manifest ? sceneTitleFor(manifest) : null;
  useEffect(() => {
    if (!sceneTitle) return;
    const previous = document.title;
    document.title = `${sceneTitle} | Learning Adventure Island`;
    return () => {
      document.title = previous;
    };
  }, [sceneTitle]);

  if (manifestState.status === 'not-found' || manifestState.status === 'error') {
    return (
      <div className={styles.wrapper}>
        <p className={styles.status} role="alert">
          {manifestState.status === 'not-found'
            ? "This part of the island isn't open yet."
            : "This part of the island couldn't be loaded. Please try again later."}
        </p>
        {/* In child mode the top bar's standard exits lead out (D-NAV-16). */}
        {islandExit ? null : (
          <Link className={styles.altNavLink} to={portalPath(childId, { kind: 'island-explorer' })}>
            {HARBOR_EXIT_LABEL}
          </Link>
        )}
      </div>
    );
  }

  if (!manifest || !snapshot) {
    return (
      <div className={styles.wrapper}>
        <p className={styles.status}>{manifest?.copy.loading ?? 'Loading...'}</p>
      </div>
    );
  }

  /*
    BR20: with the world changes unknown the scene is not built, since gated scenery (a mended
    bridge, its collider, the adventure that mends it) would be shown as definitively absent. The
    child is told calmly and can try again; the standard exits still lead out.
  */
  if (snapshot.worldChangesUnknown && dependsOnWorldChanges(manifest)) {
    return (
      <div className={styles.wrapper}>
        <p className={styles.status} role="status">
          {PROGRESS_UNKNOWN_COPY}
        </p>
        <button type="button" className={styles.altNavLink} onClick={() => void retrySnapshot()}>
          Try again
        </button>
        {/* In child mode the top bar's standard exits lead out (D-NAV-16). */}
        {islandExit ? null : (
          <Link className={styles.altNavLink} to={portalPath(childId, { kind: 'island-explorer' })}>
            {HARBOR_EXIT_LABEL}
          </Link>
        )}
      </div>
    );
  }

  /*
    SC-R10-01: a secret place stays closed until its story is finished. The
    snapshot's context fails closed (a failed read has no keys), so this
    shows the calm message rather than the scene whenever progress is unknown.
  */
  if (
    manifest.entryRequirements &&
    !areRequirementsMet(manifest.entryRequirements, snapshot.context)
  ) {
    return (
      <div className={styles.wrapper}>
        <p className={styles.status}>
          {manifest.copy.locked ??
            'This part of the island has not been discovered yet. Maybe a new story will lead you here.'}
        </p>
        {/* In child mode the top bar's standard exits lead out (D-NAV-16). */}
        {islandExit ? null : (
          <Link className={styles.altNavLink} to={portalPath(childId, { kind: 'island-explorer' })}>
            {HARBOR_EXIT_LABEL}
          </Link>
        )}
      </div>
    );
  }

  // Read when the scene is (re)built: the first build uses the saved one; a rebuild for a new
  // visit setting uses the latest checkpoint reached this visit.
  const startCheckpointId = visitCheckpointId ?? portalArrivalId ?? snapshot.startCheckpointId;
  const openBinding = claimed
    ? manifest.extensions.find((binding) => binding.extensionId === claimed.extensionId)
    : undefined;
  const openExtensionDefinition = openBinding
    ? viewExtensions.get(openBinding.extensionId)
    : undefined;
  const OpenOverlay = openExtensionDefinition?.Overlay;
  const openExtension =
    openBinding && openExtensionDefinition && OpenOverlay
      ? { extension: openExtensionDefinition, Overlay: OpenOverlay, config: openBinding.config }
      : null;
  // ADR-077 decision 5 (GitHub #187): the child's own "how tricky" control. Only where the host
  // neither fixes the setting nor keeps the pick itself, the region serves a range with a real
  // choice, and the manifest authors per-setting platforming (elsewhere a pick changes nothing).
  // Hidden while anything is open, so a rebuild never interrupts an interaction.
  const visitChoices =
    platformingSetting === undefined &&
    visitPlatformingChoice === undefined &&
    servedRange &&
    manifest.platformingBySetting
      ? visitPlatformingChoices(servedRange)
      : [];
  const showVisitChoice = visitChoices.length > 1 && !openInteraction && !claimed && !openExtension;
  /*
    Companions: mounted for the whole visit, not opened by an interaction.
    A region whose learning runs in the room needs one - the castle resumes a
    session left open yesterday and drives gestures from the hint ladder -
    and it receives the interaction it claimed rather than the view
    rendering a panel for it.
  */
  const companions = manifest.extensions.flatMap((binding) => {
    const extension = viewExtensions.get(binding.extensionId);
    const Companion = extension?.Companion;
    return Companion ? [{ id: binding.extensionId, Companion, config: binding.config }] : [];
  });
  const thingsToDo = availableInteractions(manifest, snapshot.context);
  const exit = sceneExit(childId, manifest);
  const signs = visibleSignTexts(manifest, snapshot.context);
  const title = sceneTitleFor(manifest);

  const statusLine = resolveStatusLine(manifest, snapshot.context);
  const thingsToDoNotes = resolveThingsToDoNotes(manifest, snapshot.context);
  const reticleSuppressed = (manifest.noReticleBands ?? []).includes(ageBand);
  const companionOwnsBackpack = manifest.extensions.some(
    (binding) => viewExtensions.get(binding.extensionId)?.ownsBackpack === true,
  );

  // GE-101: settings and the exploration list are stage menus, closed by default, not panels
  // below the stage, so full screen gives the whole viewport to the game.
  const cameraSetting =
    cameraMode && engine?.camera?.allowModeSwitch ? (
      <fieldset className={styles.cameraSetting}>
        <legend>Camera view</legend>
        {(
          [
            ['third-person', 'Behind my explorer'],
            ['first-person', 'Through my eyes'],
          ] as const
        ).map(([mode, label]) => (
          <label key={mode} className={styles.cameraSettingOption}>
            <input
              type="radio"
              name="camera-view"
              value={mode}
              checked={cameraMode === mode}
              onChange={() => engineRef.current?.setCameraMode?.(mode)}
            />
            {label}
          </label>
        ))}
      </fieldset>
    ) : null;
  const sprintSetting = engine?.locomotion?.sprintEnabled ? (
    <fieldset className={styles.cameraSetting}>
      <legend>Sprint with Shift</legend>
      {(
        [
          ['hold', 'Hold Shift'],
          ['toggle', 'Tap Shift to switch'],
        ] as const
      ).map(([mode, label]) => (
        <label key={mode} className={styles.cameraSettingOption}>
          <input
            type="radio"
            name="sprint-mode"
            value={mode}
            checked={sprintMode === mode}
            onChange={() => chooseSprintMode(mode)}
          />
          {label}
        </label>
      ))}
    </fieldset>
  ) : null;
  // NAV-ENGINE-03c: where the scene offers guidance, the child (or a grown-up) chooses how much.
  const guidanceSetting = guide ? (
    <fieldset className={styles.cameraSetting}>
      <legend>Show the way to my next goal</legend>
      {(
        [
          ['default', 'Usual for me'],
          ['on', 'Always show'],
          ['off', 'Do not show'],
        ] as const
      ).map(([preference, label]) => (
        <label key={preference} className={styles.cameraSettingOption}>
          <input
            type="radio"
            name="guidance"
            value={preference}
            checked={guidancePreference === preference}
            onChange={() => chooseGuidancePreference(preference)}
          />
          {label}
        </label>
      ))}
    </fieldset>
  ) : null;
  const gameplayMenus: GameplayMenu[] = [
    {
      id: 'explore',
      label: 'Things to do',
      icon: '🧭',
      title: 'Things to do here',
      content: (close) => (
        <>
          <ul className={styles.thingsToDoList}>
            {thingsToDo.map((interaction) => (
              <li key={interaction.id}>
                <button
                  type="button"
                  className={styles.thingsToDoButton}
                  onClick={() => {
                    close();
                    openInteractionFor(interaction);
                  }}
                >
                  {interaction.title}
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                className={styles.thingsToDoButton}
                onClick={() => {
                  close();
                  engineRef.current?.interact();
                }}
              >
                Interact with what you're looking at
              </button>
            </li>
          </ul>
          {thingsToDoNotes.map((note) => (
            <p key={note} className={styles.status}>
              {note}
            </p>
          ))}
        </>
      ),
    },
    ...(cameraSetting || sprintSetting || guidanceSetting
      ? [
          {
            id: 'settings',
            label: 'Settings',
            icon: '⚙️',
            title: 'Settings',
            content: (
              <>
                {cameraSetting}
                {sprintSetting}
                {guidanceSetting}
              </>
            ),
          },
        ]
      : []),
    // SC-R11-04: a companion's own stage menus (the castle guide), after the view's own.
    ...companions.flatMap(({ id }) => companionMenus[id] ?? []),
  ];

  return (
    <div className={styles.wrapper}>
      {/* LAI-NAV-04 (contract R3): the child sees where they are. */}
      <h1 className={styles.sceneTitle}>{title}</h1>
      <p className={styles.instructions}>
        {isGuidedBand(ageBand) ? GUIDED_INSTRUCTIONS : manifest.copy.instructions}
      </p>
      {/* D24: a sign's words are drawn in the scene; this keeps them for screen readers too. */}
      {signs.length > 0 ? (
        <ul className="sr-only" aria-label="Signs here">
          {signs.map((text, index) => (
            <li key={`${index}:${text}`}>{text}</li>
          ))}
        </ul>
      ) : null}
      {snapshot.unavailable && manifest.copy.progressUnavailable ? (
        <p className={styles.status}>{manifest.copy.progressUnavailable}</p>
      ) : null}
      {statusLine ? <p className={styles.status}>{statusLine}</p> : null}
      <WorldStage
        menus={
          <GameplayMenus
            menus={gameplayMenus}
            suspended={Boolean(openInteraction ?? claimed ?? openExtension)}
          />
        }
      >
        <ThreeGameContainer
          // ADR-077 decision 5: a new platforming setting rebuilds the scene (the setting is
          // applied when the manifest is resolved for the engine).
          instanceKey={`${childId}:${manifest.regionId}:${effectivePlatformingSetting ?? 'STANDARD'}`}
          createEngine={(parent) =>
            createLocationEngine(
              parent,
              bus,
              // SC-JMP: the child's own band's platforming (flat markers for Sprouts), else the manifest as authored.
              manifestForBand(manifest, ageBand),
              {
                startCheckpointId,
                startIsPortalArrival:
                  startCheckpointId !== undefined && startCheckpointId === portalArrivalId,
                worldState: snapshot.context,
                quality: chooseRenderQuality(deviceHintsFromNavigator()),
                reducedMotion: prefersReducedMotion(),
                // LAI-2104S: the band's profile selects the guided tap-to-move mode (Sprouts).
                ageBand,
                platformingSetting: effectivePlatformingSetting,
                cameraMode: savedCameraMode ?? undefined,
                sprintMode,
                avatarKey,
                onCameraModeChange,
                publishedAvatar: avatarSource?.published,
                ...(CAE_CHARACTER_OPTIONS ? { character: CAE_CHARACTER_OPTIONS } : {}),
                loadAvatarModel: avatarSource?.loadModel,
              },
              { ...DEFAULT_LOCATION_ENGINE_DEPS, assets },
            )
          }
          onEngineReady={(ready) => {
            engineRef.current = ready;
            setEngine(ready);
            setCameraModeState(ready.cameraMode?.() ?? null);
          }}
        />
        {guide && guideTarget && !openInteraction && !claimed && !openExtension ? (
          <GuideArrow bearing={guideBearing} />
        ) : null}
        <WorldHud
          questCue={companionQuestCue ?? snapshot.questCue}
          companionName={snapshot.companionName}
          focusedLabel={reticleSuppressed ? null : focusedLabel}
          toastMessage={toast}
          backpackItems={snapshot.backpackItems}
          {...(interactionAssist
            ? {
                focusAction: focusedAction,
                onInteract: () => engineRef.current?.interact(),
                ...(exit ? { exitLink: { label: exit.label, to: exit.href } } : {}),
              }
            : {})}
          showBackpack={!companionOwnsBackpack}
          {...(engine?.jump?.enabled
            ? {
                onJump: () => engineRef.current?.pressJump?.(),
                onJumpRelease: () => engineRef.current?.releaseJump?.(),
              }
            : {})}
          {...(cameraMode && engine?.camera?.allowModeSwitch
            ? { cameraMode, onToggleCamera: () => engineRef.current?.toggleCameraMode?.() }
            : {})}
        />
        <div ref={setHudSlot} className={styles.stageControls}>
          {showVisitChoice && effectivePlatformingSetting ? (
            <PlatformingChoiceControl
              choices={visitChoices}
              current={effectivePlatformingSetting}
              onChoose={setOwnVisitChoice}
            />
          ) : null}
        </div>
        <div ref={setSpeechSlot} className={styles.stageSpeech} />
        {openExtension ? (
          <openExtension.Overlay
            childId={childId}
            ageBand={ageBand}
            config={openExtension.config}
            sceneApi={engine?.extensionApi(openExtension.extension.id) ?? null}
            onClose={() => setClaimed(null)}
            refreshWorld={refreshWorld}
          />
        ) : null}
      </WorldStage>
      {companions.map(({ id, Companion, config }) => (
        <Companion
          key={id}
          childId={childId}
          regionId={regionId}
          ageBand={ageBand}
          aiEnabled={aiEnabled}
          config={config}
          bus={bus}
          sceneApi={engine?.extensionApi(id) ?? null}
          extensionApi={(extensionId: string) => engine?.extensionApi(extensionId) ?? null}
          worldState={snapshot.context}
          claimedInteraction={claimed?.extensionId === id ? claimed.interaction : null}
          openInteraction={openInteraction ?? claimed?.interaction ?? null}
          onCloseInteraction={() => setClaimed(null)}
          showToast={setToast}
          setFocusLabel={setFocusedLabel}
          setQuestCue={setCompanionQuestCue}
          hudSlot={hudSlot}
          speechSlot={speechSlot}
          setStageMenus={stageMenusSetterFor(id)}
          refreshWorld={refreshWorld}
          guide={guide}
        />
      ))}
      {openInteraction ? (
        <WorldActionPanel
          childId={childId}
          ageBand={ageBand}
          interaction={openInteraction}
          onDismiss={() => setOpenInteraction(null)}
          onDiscovered={() => void refreshWorld()}
          regionId={manifest.regionId}
          preloadScene={assets?.preloadScene}
        />
      ) : null}
      {/*
        D-NAV-16: the standard exits are in the top bar (and the stage in full screen). The scene
        adds only an authored alternative they do not cover, such as the 2D page (R6): the HUD's
        under interaction assist, else this link.
      */}
      {exit && !interactionAssist ? (
        <Link className={styles.altNavLink} to={exit.href}>
          {exit.label}
        </Link>
      ) : null}
    </div>
  );
}

/**
 * GE-065: checkpoint labels from the engine bridge's `gameplay.checkpoints` config (an Area whose
 * one checkpoint list lives in `scene.engineBridge`), so a recovery still says where it went.
 */
export function bridgeCheckpointLabels(
  manifest: ThreeLocationManifest,
): ReadonlyMap<string, string> {
  const labels = new Map<string, string>();
  for (const binding of manifest.extensions ?? []) {
    if (binding.extensionId !== 'engineBridge') continue;
    const capabilities = (binding.config as { capabilities?: unknown }).capabilities;
    if (!Array.isArray(capabilities)) continue;
    for (const entry of capabilities) {
      const request = entry as { id?: unknown; config?: { checkpoints?: unknown } };
      if (request.id !== 'gameplay.checkpoints' || !Array.isArray(request.config?.checkpoints))
        continue;
      for (const point of request.config.checkpoints as { id?: unknown; label?: unknown }[]) {
        if (typeof point.id === 'string' && typeof point.label === 'string')
          labels.set(point.id, point.label);
      }
    }
  }
  return labels;
}

/** The label of a link that really goes to the Welcome Harbor page (owner decision D1-R). */
const HARBOR_EXIT_LABEL = `Back to ${WELCOME_HARBOR_TITLE}`;
const LEGACY_HARBOR_LABEL = /(go back to the (harbor|island map))|back to the map/i;

/** LAI-NAV-04 (R3): the registered destination's title, else the manifest's own. */
function sceneTitleFor(manifest: ThreeLocationManifest): string {
  return destinationForRegion(manifest.regionId)?.title ?? manifest.title;
}

/**
 * LAI-NAV-04, D-NAV-16: the scene's own extra exit, if it has one the standard exits
 * (`standardExits`) do not already cover. That is only an authored target (`copy.altNav.to`),
 * such as the "prefer not to walk in 3D" Place page (R6 accessible fallback), kept with its
 * authored words. The harbor, the Realm, "Leave island" and the step back within the adventure
 * (the creek to the cove) are standard exits, so a scene never repeats them.
 */
export function sceneExit(
  childId: string,
  manifest: ThreeLocationManifest,
): { href: string; label: string } | null {
  const { to, label } = manifest.copy.altNav;
  if (!to || LEGACY_HARBOR_LABEL.test(label)) return null;
  // NAV-ENGINE-04: the scene's own exit leaves through its typed portal, like every other.
  const target = altNavTarget(to);
  const href = target ? safeReturnPath(childId, portalHref(childId, target)) : null;
  if (!href) return null;
  const scenePath = portalPath(childId, { kind: 'area', regionId: manifest.regionId });
  const covered = standardExits({ childId, pathname: scenePath }).some(
    (exit) => exit.href === href,
  );
  return covered ? null : { href, label };
}

/** D24: the words of every sign present in the scene now, for the accessible "Signs here" list. */
export function visibleSignTexts(
  manifest: ThreeLocationManifest,
  context: Parameters<typeof areRequirementsMet>[1],
): string[] {
  const texts: string[] = [];
  for (const item of manifest.scenery) {
    if (item.sign && areRequirementsMet(item.requirements, context))
      texts.push(signText(item.sign));
  }
  for (const prop of manifest.props) {
    if (prop.sign && areRequirementsMet(prop.requirements, context))
      texts.push(signText(prop.sign));
  }
  return texts;
}
