import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SpeechCaption } from '../../../../../audio/speech';
import { getActiveSession, listActionsForSessions } from '../../../../adventures/api';
import { THE_STORYKEEPERS_TALE } from '../../../../adventures/content/theStorykeepersTale';
import {
  resolveCastleChoiceBinding,
  resolveCastleChoiceEntity,
  THE_STORYKEEPERS_TALE_SLUG,
} from '../../castleChoiceBindings';
import { BINDING_LECTERN_ENTITY_ID } from '../../castleBindingLectern';
import type { LocationCompanionProps } from '../../runtime/viewExtensionRegistry';
import type { AdventureDefinition } from '../../../../adventures/engine/types';
import speechStyles from './CastleSpeech.module.css';
import { useCastleSpeech } from './useCastleSpeech';
import { useCastleAudio } from './useCastleAudio';
import { playCastleCue } from './castleSoundCues';
import { CastleTaleSession, type CastleChoiceState } from './CastleTaleSession';
import { SECRET_PASSAGE_DISCOVERY_ID } from '../../castleLayout';
import { toSceneState } from '../../../../great-storybook/scene';
import { useGreatStorybook } from '../../../../great-storybook/useGreatStorybook';
import { CastleGuide } from './CastleGuide';
import { CastleSecretDoorStory } from './CastleSecretDoorStory';
import { AdventureEntryGate } from '../../../../adventures/lifecycle/AdventureEntryGate';
import { isCastleTaleScene, type CastleTaleSceneApi } from './castleTaleScene';
import {
  castleSceneryFor,
  isSecretDoorStoryForBand,
  paintedWordsAdventureFor,
  taleAdventureForBand,
} from './castleTaleClaims';
import { CastlePaintedWordsSession } from './CastlePaintedWordsSession';
import { tryParseCastleTaleConfig } from './castleTaleConfig';
import { useCastleNpcs, type CastleNpcHandover } from './useCastleNpcs';
import { castleClaimContext } from './castleGameplayClaims';
import { setLocationClaimsBinding } from '../../runtime/gameplayClaimSink';
import { locationWorldPath } from '../../runtime/locationWorldPath';
import { STORYKEEPER_CASTLE_REGION_ID } from '../../../../discovery/checkpoints';
import { NpcAmbientLine } from '../../../../npc-manager/ui/NpcAmbientLine';
import type { GameplayMenu } from '../../GameplayMenus';
// SC-R11-04: the shared in-world dialogue layer (fixed over the stage, bounded, kept in full screen).
import stageLayer from '../regionPlay/ui/RegionPlayPanels.module.css';

/**
 * Storykeeper Castle's React half: the companion the generic view mounts for
 * the whole visit (engine Phase 9, ADR-032 part J).
 *
 * The castle is the one region whose *learning runs in the room*, and that
 * is why it needs a companion rather than an interaction-opened overlay.
 * Three things cannot wait for a child to press a button:
 *
 * - **A session left open yesterday resumes on the first frame**, with the
 *   child's portrait already lit and their window already bright. Both are
 *   read back from the answers the session recorded, so nothing new is
 *   persisted and nothing a client could forge.
 * - **Keeper Quill's gestures follow state only this half holds** - the rung
 *   of the hint ladder the child is on, whether the conversation panel is
 *   open, whether the session's time is up.
 * - **The reticle says what the card says.** A portrait's label is the
 *   option's own words, from whichever of the two adventures this child's
 *   band plays.
 *
 * Starting the tale does not navigate away: the session lives here and both
 * ways of answering go through its single `submitAnswer` - looking at a
 * portrait, or pressing the same option on the card. They cannot drift,
 * because there is one session, one submit and one `AdventureStepCard`.
 *
 * Keeper Quill on the NPC Manager (LAI-NPC-039): `useCastleNpcs` mounts the shared NPC scene
 * host for the castle's Place. When it serves Quill, the manifest Quill is handed over and his
 * talk opens the published conversation; the tale starting, resuming and completing are passed
 * on as play outcomes. When it serves nothing, the legacy Quill and his conversation are
 * exactly as before. The gestures below still go to the manifest Quill, which is hidden while
 * handed over (see `docs/NPC_MANAGER_IMPLEMENTATION_PLAN.md` section 8).
 */
const CHOOSE_HERO_STEP_ID = 'choose-hero';
const CHOOSE_SETTING_STEP_ID = 'choose-setting';
const STORY_REFLECTION_STEP_ID = 'story-reflection';
const TALK_TO_QUILL_INTERACTION_ID = 'talk-to-keeper-quill';
/** SC-R11-04: Keeper Quill's invitation, when the child walks up to the story hall. */
export const TALE_INVITE_COPY = {
  speaker: 'Keeper Quill',
  line: 'Would you like to make a story with me? Start whenever you are ready.',
  start: 'Start the story',
} as const;
/** SC-R11-04: the castle guide's stage menu. */
export const CASTLE_GUIDE_MENU_ID = 'castle-guide';
/** The manifest Orion (`PROFESSOR_ORION_ID`): his entity id is also his NPC id. */
const ORION_HANDOVER: CastleNpcHandover = { entityId: 'professor-orion', npcId: 'professor-orion' };

const NO_CHOICES: CastleChoiceState = {
  heroEntityId: null,
  settingEntityId: null,
  heroOptionId: null,
  settingOptionId: null,
  easelPainted: false,
};

/**
 * The child-facing label of one bound option, read off the adventure
 * definition rather than authored here, so the reticle says what the card
 * says in the card's own words.
 */
function optionLabelForEntity(
  entityId: string,
  definition: AdventureDefinition | undefined,
): string | undefined {
  if (entityId === BINDING_LECTERN_ENTITY_ID) return 'The binding lectern';
  if (!definition) return undefined;
  const binding = resolveCastleChoiceBinding(entityId, definition.slug);
  if (!binding) return undefined;
  const step = definition.steps.find((candidate) => candidate.id === binding.stepId);
  if (step?.presentation.kind === 'creative-choice') {
    return step.presentation.options.find((option) => option.id === binding.optionId)?.label;
  }
  if (step?.presentation.kind === 'ordering') {
    return step.presentation.items.find((item) => item.id === binding.optionId)?.label;
  }
  return undefined;
}

export function CastleTaleCompanion({
  childId,
  ageBand,
  aiEnabled,
  config,
  bus,
  sceneApi,
  worldState,
  claimedInteraction,
  openInteraction,
  onCloseInteraction,
  showToast,
  setFocusLabel,
  refreshWorld,
  hudSlot,
  speechSlot,
  setStageMenus,
}: LocationCompanionProps) {
  const parsed = useMemo(() => tryParseCastleTaleConfig(config), [config]);
  const scene: CastleTaleSceneApi | null = isCastleTaleScene(sceneApi) ? sceneApi : null;
  const sceneRef = useRef<CastleTaleSceneApi | null>(scene);
  sceneRef.current = scene;

  // Spoken dialogue (SM-P8-09): the castle opts in while it is mounted. See `useCastleSpeech`.
  const { speech, speaker, speakWord, speakPage } = useCastleSpeech(
    childId,
    parsed?.quillEntityId,
    sceneRef,
  );
  // Sound (SC-R06-01, SC-R06-02): room beds, music, and the moments raised below.
  /*
    GE-072: this visit's claim context (the castle, exploring, no session). The shared host's own
    claims (GE-067: discoveries found, NPC talks) and the engine bridge's checkpoint claims are
    bound to it; without it they would be dropped. Adventure answers and completions carry their
    own session context (`castleGameplayClaims.ts`). Released on leaving.
  */
  useEffect(() => setLocationClaimsBinding(castleClaimContext(null, null)), []);

  const castleAudio = useCastleAudio({
    childId,
    ageBand,
    bus,
    scene,
    quillEntityId: parsed?.quillEntityId,
  });
  const handleGuideOpenChange = useCallback(
    (open: boolean) => {
      playCastleCue(open ? 'bookOpen' : 'bookClose');
      castleAudio.setStoryOpen(open);
    },
    [castleAudio],
  );
  // The Great Storybook (SC-R04-02): derived from the records the castle already holds. Nothing
  // here restores or grants a page; it only shows the book and the moment a page comes back.
  const discoveryIds = useMemo(() => worldState.discoveryIds ?? [], [worldState.discoveryIds]);
  const storybook = useGreatStorybook({
    childId,
    band: ageBand,
    worldChangeKeys: worldState.worldChangeKeys,
    discoveryIds,
    onPageRestored: useCallback(
      (page: { id: string; title: string; restoredText: string }) => {
        showToast(`A page flew back into the book: ${page.title}.`);
        // SC-R06: the page's sound and its words read aloud; the toast and the book say it too.
        playCastleCue('pageRestored');
        void speakPage(page);
      },
      [showToast, speakPage],
    ),
    onBookRestored: useCallback(() => {
      showToast('The Great Storybook is whole again!');
      playCastleCue('questComplete');
    }, [showToast]),
  });

  // The 3D book is drawn from the same derived progress as the card: one source, two views.
  const sceneState = useMemo(() => toSceneState(storybook.progress), [storybook.progress]);
  useEffect(() => {
    scene?.showStorybook(sceneState);
  }, [scene, sceneState]);

  const [taleActive, setTaleActive] = useState(false);
  /**
   * SC-R11-04: Quill has invited the child (they walked up to the story hall). The tale itself
   * opens only when the child says yes: walking past never launches a story.
   */
  const [taleInvited, setTaleInvited] = useState(false);
  /** SC-R11-04: the castle guide's stage-menu panel while it is open (`null` when closed). */
  const [guideHost, setGuideHost] = useState<HTMLElement | null>(null);
  const [storyActive, setStoryActive] = useState(false);
  const storyActiveRef = useRef(false);
  const [restoredChoices, setRestoredChoices] = useState<CastleChoiceState>(NO_CHOICES);
  /** Whether the tale and the story have finished here (their cards then stop holding Quill). */
  const [taleDone, setTaleDone] = useState(false);
  const [storyDone, setStoryDone] = useState(false);
  /** SC-JMP: the Painted Words, hosted in the Studio so its pads can answer. `run` remounts a replay. */
  const [paintedWords, setPaintedWords] = useState<{
    definition: AdventureDefinition;
    run: number;
  } | null>(null);
  const [paintedWordsDone, setPaintedWordsDone] = useState(false);
  const paintedWordsDoneRef = useRef(false);

  /** Which adventure this child's band gets here (SC-10), asked rather than assumed. */
  const taleForBand = useMemo(() => taleAdventureForBand(ageBand), [ageBand]);
  const storyForBand = isSecretDoorStoryForBand(ageBand);

  // Set below once the NPC host exists; read by the resume effect, which runs first.
  const taleStartedRef = useRef<((resumed: boolean) => void) | null>(null);
  const taleActiveRef = useRef(false);
  /** Whether the tale has been opened (or resumed) at all this visit. */
  const taleBegunRef = useRef(false);

  /*
    A session left open from an earlier visit resumes in the room the child
    left it in. Both choices are read back from the answers the session
    already recorded - no new persistence, and nothing the client could
    forge into a state the engine never agreed to.
  */
  useEffect(() => {
    let cancelled = false;
    async function resume() {
      if (!taleForBand) return;
      try {
        // LAI-NAV-02: this band's tale (a Sprout's is Quill's Picture Story), not always the
        // Pathfinder one, or a Sprout's unfinished story was never picked up again.
        const openSession = await getActiveSession(childId, taleForBand.slug);
        if (cancelled || !openSession) return;
        const actions = await listActionsForSessions(childId, [openSession.id]);
        if (cancelled) return;
        /*
          The last answer this child gave to a step, excluding ones the engine
          rejected. `CREATIVE_CHOICE` answers are graded `not_applicable`, so
          filtering on "correct" would match nothing it is asked about.
        */
        const answerFor = (stepId: string) =>
          actions
            .filter((action) => action.stepId === stepId && action.correctness !== 'INCORRECT')
            .at(-1)?.normalizedAnswer;
        const heroOptionId = answerFor(CHOOSE_HERO_STEP_ID) ?? null;
        const settingOptionId = answerFor(CHOOSE_SETTING_STEP_ID) ?? null;
        const easelPainted = actions.some((action) => action.stepId === STORY_REFLECTION_STEP_ID);
        const heroEntityId =
          resolveCastleChoiceEntity(
            THE_STORYKEEPERS_TALE_SLUG,
            CHOOSE_HERO_STEP_ID,
            heroOptionId,
          ) ?? null;
        const settingEntityId =
          resolveCastleChoiceEntity(
            THE_STORYKEEPERS_TALE_SLUG,
            CHOOSE_SETTING_STEP_ID,
            settingOptionId,
          ) ?? null;
        setRestoredChoices({
          heroEntityId,
          settingEntityId,
          heroOptionId,
          settingOptionId,
          easelPainted,
        });
        /*
          SC-R11-04 (owner decision with LAI-NAV-02d): the room is restored, the story is not
          reopened. It stays open on the server, and the child picks it up when they choose to
          (Quill's invitation, then the entry gate's Continue). `taleBegunRef` makes that a
          resume rather than a new start.
        */
        taleBegunRef.current = true;
      } catch {
        // A failed read leaves the castle explorable, which is the calmer
        // answer for a child who just wants to walk around.
      }
    }
    void resume();
    return () => {
      cancelled = true;
    };
  }, [childId, taleForBand]);

  /*
    The room catches up with the session as soon as the scene exists: the
    portrait lit, the window bright, the page painted. Written as its own
    effect rather than inside the read above because the two arrive in
    whichever order they arrive - the per-region engine took these as
    construction options, which a manifest-built scene has no equivalent of.
    Idempotent, so applying it twice is applying it once.
  */
  useEffect(() => {
    if (!scene) return;
    scene.showChosenHero(restoredChoices.heroEntityId);
    scene.showChosenSetting(restoredChoices.settingEntityId);
    if (restoredChoices.easelPainted) {
      scene.showEaselPainting(restoredChoices.heroOptionId, restoredChoices.settingOptionId);
    }
  }, [scene, restoredChoices]);

  /*
    The tapestry nook, found: the passage behind it opens in the room, now. A
    child who found it on an earlier visit never sees it sealed, because the
    build leaves the seal out; this is for finding it mid-visit. Idempotent.
  */
  const nookFound = worldState.discoveryIds?.includes(SECRET_PASSAGE_DISCOVERY_ID) ?? false;
  useEffect(() => {
    if (scene && nookFound) scene.showSecretPassageOpened(true);
  }, [scene, nookFound]);

  /** The two interactions this extension claims, and what opening them means. */
  useEffect(() => {
    if (!parsed || !claimedInteraction) return;
    if (claimedInteraction.id === parsed.taleInteractionId && taleForBand) {
      // SC-R11-04: an invitation, never a launch. Already open: nothing more to ask.
      if (!taleActiveRef.current) setTaleInvited(true);
      onCloseInteraction();
    }
    if (claimedInteraction.id === parsed.storyInteractionId && storyForBand) {
      if (!storyActiveRef.current) playCastleCue('questStart');
      storyActiveRef.current = true;
      setStoryActive(true);
      onCloseInteraction();
    }
    // LAI-NAV-02: a mission spot that is not this band's: one calm line at most, then let go.
    const scenery = castleSceneryFor(claimedInteraction, parsed, ageBand);
    if (scenery) {
      if (scenery.line) showToast(scenery.line);
      onCloseInteraction();
      return;
    }
    const painted = paintedWordsAdventureFor(claimedInteraction, ageBand);
    if (painted) {
      // A claim seen again while this same mission is still open (a re-render) changes nothing.
      setPaintedWords((previous) => {
        if (previous && previous.definition.slug === painted.slug && !paintedWordsDoneRef.current) {
          return previous;
        }
        paintedWordsDoneRef.current = false;
        setPaintedWordsDone(false);
        return { definition: painted, run: (previous?.run ?? 0) + 1 };
      });
      onCloseInteraction();
    }
  }, [
    parsed,
    claimedInteraction,
    taleForBand,
    storyForBand,
    ageBand,
    onCloseInteraction,
    showToast,
  ]);

  // A new Painted Words run is a quest starting (SC-R06-01); a re-render of the same run is not.
  const paintedWordsRun = paintedWords?.run ?? 0;
  useEffect(() => {
    if (paintedWordsRun > 0) playCastleCue('questStart');
  }, [paintedWordsRun]);

  /*
    Beat 2's gestures: `Talk` while the conversation panel is open, then
    `Point` toward the north archway when it closes. The castle's only
    wayfinding, and driven from here because only this half knows when the
    child is being spoken to.
  */
  const talkingToQuill = openInteraction?.id === TALK_TO_QUILL_INTERACTION_ID;
  const hasTalkedRef = useRef(false);
  useEffect(() => {
    if (talkingToQuill) {
      hasTalkedRef.current = true;
      sceneRef.current?.playQuillClip('Talk');
    } else if (hasTalkedRef.current) {
      sceneRef.current?.playQuillClip('Point');
    }
  }, [talkingToQuill]);

  /*
    What the reticle says, and what the HUD says about what is in the child's
    hands: the option's own words, from the adventure this band plays.
  */
  useEffect(() => {
    const offFocus = bus.on('InteractableFocused', ({ entityId }) => {
      if (!entityId) return;
      const label = optionLabelForEntity(entityId, taleForBand);
      if (label) setFocusLabel(label);
    });
    const offPickedUp = bus.on('CollectiblePickedUp', ({ entityId }) => {
      const label = optionLabelForEntity(entityId, taleForBand);
      if (label) showToast(`You picked up: ${label}`);
    });
    return () => {
      offFocus();
      offPickedUp();
    };
  }, [bus, taleForBand, setFocusLabel, showToast]);

  /** Every creative choice, whichever way it was made, so the room lights up. */
  const reflectChoice = useCallback((stepId: string, optionId: string) => {
    const entityId = resolveCastleChoiceEntity(THE_STORYKEEPERS_TALE_SLUG, stepId, optionId);
    if (!entityId) return;
    if (stepId === CHOOSE_HERO_STEP_ID) sceneRef.current?.showChosenHero(entityId);
    if (stepId === CHOOSE_SETTING_STEP_ID) sceneRef.current?.showChosenSetting(entityId);
  }, []);

  // --- Keeper Quill on the NPC Manager (LAI-NPC-039) ---------------------------------------
  const quillEntityId = parsed?.quillEntityId;
  const handovers = useMemo<readonly CastleNpcHandover[]>(
    // The manifest Quill's entity id is also his NPC id (`KEEPER_QUILL_ID`). Professor Orion
    // (SC-R05-03) is handed over the same way whenever the NPC Manager serves him.
    () => [
      ...(quillEntityId ? [{ entityId: quillEntityId, npcId: quillEntityId }] : []),
      ORION_HANDOVER,
    ],
    [quillEntityId],
  );
  const openElsewhere =
    openInteraction !== null &&
    claimedInteraction === null &&
    openInteraction.id !== TALK_TO_QUILL_INTERACTION_ID;
  const npcs = useCastleNpcs({
    childId,
    ageBand,
    scene,
    handovers,
    claimedInteraction,
    onCloseInteraction,
    suspended:
      (taleActive && !taleDone) ||
      (storyActive && !storyDone) ||
      (paintedWords !== null && !paintedWordsDone) ||
      openElsewhere,
    onStage: Boolean(speechSlot),
  });
  const { notifyTaleStarted, notifyTaleCompleted } = npcs;
  const taleSlug = taleForBand?.slug ?? THE_STORYKEEPERS_TALE.slug;
  taleStartedRef.current = (resumed) => notifyTaleStarted(resumed, taleSlug);

  const handleTaleComplete = useCallback(() => {
    playCastleCue('questComplete');
    setTaleDone(true);
    notifyTaleCompleted(taleSlug);
    void refreshWorld();
  }, [refreshWorld, notifyTaleCompleted, taleSlug]);

  const handleStoryComplete = useCallback(() => {
    playCastleCue('questComplete');
    setStoryDone(true);
    void refreshWorld();
  }, [refreshWorld]);

  const handlePaintedWordsComplete = useCallback(() => {
    playCastleCue('questComplete');
    paintedWordsDoneRef.current = true;
    setPaintedWordsDone(true);
    void refreshWorld();
  }, [refreshWorld]);

  /*
    LAI-NAV-02: every castle story panel closes in place ("Not now" while it runs, "Back to the
    castle" once finished, and the error state's way out), so the child stays in the castle. They
    used to link to the Place page, labelled "Back to the map". Closing records nothing: an open
    session stays open on the server and resumes when the child walks back to the same spot.
  */
  /** The child accepted Quill's invitation: the tale opens (or resumes) now. */
  const startTale = useCallback(() => {
    setTaleInvited(false);
    if (taleActiveRef.current) return;
    // Begun earlier (this visit, or a session left open): picking it up again is a resume.
    taleStartedRef.current?.(taleBegunRef.current);
    if (!taleBegunRef.current) playCastleCue('questStart');
    taleBegunRef.current = true;
    taleActiveRef.current = true;
    setTaleActive(true);
  }, []);
  const dismissInvite = useCallback(() => setTaleInvited(false), []);

  const closeTale = useCallback(() => {
    taleActiveRef.current = false;
    setTaleActive(false);
  }, []);
  const closeStory = useCallback(() => {
    storyActiveRef.current = false;
    setStoryActive(false);
  }, []);
  const closePaintedWords = useCallback(() => {
    paintedWordsDoneRef.current = false;
    setPaintedWordsDone(false);
    setPaintedWords(null);
  }, []);
  const castleHref = locationWorldPath(childId, STORYKEEPER_CASTLE_REGION_ID);

  const showTale = taleActive && taleForBand !== null && taleForBand !== undefined;
  const showStory = storyActive && storyForBand;
  const storyLayerOpen = showTale || paintedWords !== null || showStory;
  /*
    SC-R11-04: the castle guide is a stage menu (GE-101), closed by default. It is withdrawn
    while a story or a requested conversation is on screen, which also closes it if it was open:
    one panel at a time, so it never covers the dialogue.
  */
  const guideMenuShown = parsed !== null && scene !== null && !storyLayerOpen && !npcs.host.panel;
  const guideMenus = useMemo<readonly GameplayMenu[]>(
    () =>
      guideMenuShown
        ? [
            {
              id: CASTLE_GUIDE_MENU_ID,
              label: 'Castle guide',
              icon: '🏰',
              title: 'Castle guide',
              content: <div ref={setGuideHost} data-castle-guide-host="" />,
            },
          ]
        : [],
    [guideMenuShown],
  );
  useEffect(() => {
    setStageMenus?.(guideMenus);
  }, [setStageMenus, guideMenus]);
  useEffect(() => () => setStageMenus?.([]), [setStageMenus]);

  if (!parsed) return null;

  const npcStage = npcs.host.panel ?? npcs.host.prompt;
  // An unprompted line (F-B) sits at the top of the stage, never instead of the prompt.
  const npcAmbient = npcs.host.panel ? null : npcs.host.ambient;
  /*
    SC-R11-04: Quill's invitation is an unprompted line, so it uses the NPC Manager's ambient
    bubble: compact, non-modal, never takes focus, closable. It stands in for any other ambient
    line while it is up (one bubble in the speech slot), and gives way to a story or a panel.
  */
  const taleInvite =
    taleInvited && !storyLayerOpen && !npcs.host.panel ? (
      <NpcAmbientLine
        speakerName={TALE_INVITE_COPY.speaker}
        text={TALE_INVITE_COPY.line}
        talkLabel={TALE_INVITE_COPY.start}
        layout={speechSlot ? 'inline' : 'floating'}
        onContinue={startTale}
        onTalk={startTale}
        onClose={dismissInvite}
      />
    ) : null;
  const speechLine = taleInvite ?? npcAmbient;
  /*
    SC-R11-04: the castle's stories sit in the shared dialogue layer, over the stage, never
    beside it: in full screen a panel in the page's flow took height from the 3D view.
    Non-modal: focus stays where it is, so a child can still walk to a portrait to answer.
  */
  const storyLayer = storyLayerOpen ? (
    <section className={stageLayer.panel} aria-label="Castle story" data-castle-story-layer="">
      {/* LAI-ADV-LIFECYCLE-01b: the castle's inline adventures go through the entry gate. */}
      {showTale && taleForBand ? (
        <AdventureEntryGate
          key={taleForBand.slug}
          childId={childId}
          adventureSlug={taleForBand.slug}
          adventureTitle={taleForBand.title}
          onGoBack={closeTale}
        >
          <CastleTaleSession
            childId={childId}
            ageBand={ageBand}
            aiEnabled={aiEnabled}
            bus={bus}
            scene={sceneRef}
            definition={taleForBand}
            restoredChoices={restoredChoices}
            onChoice={reflectChoice}
            onComplete={handleTaleComplete}
            backToMapHref={castleHref}
            onBackToCastle={closeTale}
          />
        </AdventureEntryGate>
      ) : null}
      {paintedWords ? (
        <AdventureEntryGate
          key={`${paintedWords.definition.slug}:${paintedWords.run}`}
          childId={childId}
          adventureSlug={paintedWords.definition.slug}
          adventureTitle={paintedWords.definition.title}
          onGoBack={closePaintedWords}
        >
          <CastlePaintedWordsSession
            key={`${paintedWords.definition.slug}:${paintedWords.run}`}
            childId={childId}
            ageBand={ageBand}
            aiEnabled={aiEnabled}
            bus={bus}
            definition={paintedWords.definition}
            onComplete={handlePaintedWordsComplete}
            speakWord={speakWord}
            backToMapHref={castleHref}
            onBackToCastle={closePaintedWords}
          />
        </AdventureEntryGate>
      ) : null}
      {showStory ? (
        <CastleSecretDoorStory
          childId={childId}
          ageBand={ageBand}
          aiEnabled={aiEnabled}
          bus={bus}
          scene={sceneRef}
          onComplete={handleStoryComplete}
          backToMapHref={castleHref}
          onBackToCastle={closeStory}
        />
      ) : null}
    </section>
  ) : null;
  const captions = (
    <div className={speechStyles.captions}>
      <SpeechCaption
        state={speech.state}
        speaker={speaker}
        onReplay={() => void speech.replay()}
        onStop={speech.stop}
        onPause={speech.pause}
        onResume={speech.resume}
      />
    </div>
  );

  return (
    <>
      {hudSlot ? createPortal(captions, hudSlot) : captions}
      <CastleGuide
        scene={scene}
        worldState={worldState}
        childId={childId}
        storybook={storybook}
        ageBand={ageBand}
        onOpenChange={handleGuideOpenChange}
        {...(setStageMenus ? { panelHost: guideMenuShown ? guideHost : null } : {})}
      />
      {npcStage ? (hudSlot ? createPortal(npcStage, hudSlot) : npcStage) : null}
      {speechLine ? (speechSlot ? createPortal(speechLine, speechSlot) : speechLine) : null}
      {storyLayer}
    </>
  );
}
