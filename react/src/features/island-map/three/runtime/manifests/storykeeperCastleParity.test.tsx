import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgeBandValue } from '../../../../child-profile/constants';
import type { AdventureStep } from '../../../../adventures/engine/types';
import type { Correctness } from '../../../../adventures/engine/types';
import type { StepAnswer } from '../../../../adventures/engine/validators';
import { THE_STORYKEEPERS_TALE } from '../../../../adventures/content/theStorykeepersTale';
import { QUILLS_PICTURE_STORY } from '../../../../adventures/content/quillsPictureStory';
import { SECRET_DOOR_CHAPTER_2_PATTERN_LOCK } from '../../../../adventures/content/castlesSecretDoorAdventures';
import type { WorldEngineEventBus } from '../../worldEngineEvents';
import type { WorldInteractionContext } from '../../../worldObjects';
import { ThreeLocationWorldView } from '../ThreeLocationWorldView';
import { IslandExitProvider } from '../../../../portal/exit';
import worldViewStyles from '../../../WorldView.module.css';
import stageLayer from '../../extensions/regionPlay/ui/RegionPlayPanels.module.css';

/**
 * Engine Phase 9 parity for Storykeeper Castle: every behaviour family
 * `StorykeeperCastleWorldView.test.tsx` asserts of the old castle view, run
 * against the generic view, the real manifest and the real `castle-tale`
 * React half.
 *
 * The scene half is faked here exactly as the old test faked the castle
 * engine - these are the view's own claims, and the scene's are held by
 * `storykeeperCastle.engine.test.ts` against the real extension. The
 * Adventure Engine and the Story Engine are mocked at their own boundaries,
 * never replaced: what matters is that the room *asks* them and never
 * reaches past them to decide anything itself.
 */
const submitAnswerSpy = vi.fn<(answer: StepAnswer) => Promise<Correctness | null>>();
const sceneSpies = vi.hoisted(() => ({
  showChosenHero: vi.fn(),
  showChosenSetting: vi.fn(),
  playQuillClip: vi.fn(),
  resetBindingPlates: vi.fn(),
  resetLibraryClues: vi.fn(),
  resetPatternLockRods: vi.fn(),
  showSecretDoorOpened: vi.fn(),
  showEaselPainting: vi.fn(),
  showStoryTold: vi.fn(),
  // The castle guide (SC-R03-02) reads where the child is and asks the scene to take them.
  currentRoomId: vi.fn<() => string | undefined>(() => 'entry-hall'),
  goToRoom: vi.fn(),
  // The secret passage opens in the room the moment the tapestry nook is found (SC-R03-05).
  showSecretPassageOpened: vi.fn(),
  showStorybook: vi.fn(),
}));
const engine = vi.hoisted(() => ({
  bus: null as WorldEngineEventBus | null,
  options: null as { startCheckpointId?: string; worldState?: WorldInteractionContext } | null,
  interact: vi.fn(),
  dispose: vi.fn(),
}));

let currentStep: AdventureStep | null = null;
let sessionStatus: string | null = null;
let hintLevel = 0;
let storyChapterId: string | null = 'three-clues';

// LAI-ADV-LIFECYCLE-01b: adventures open through the entry gate; here every one is NEW.
vi.mock('../../../../../features/adventures/lifecycle/entryApi', async (importOriginal) => {
  const { entryApiFake } = await import('../../../../../test/adventureEntryFake');
  return {
    ...(await importOriginal<
      typeof import('../../../../../features/adventures/lifecycle/entryApi')
    >()),
    createAdventureEntryApi: () => entryApiFake.api,
  };
});
vi.mock('../createLocationEngine', () => ({
  DEFAULT_LOCATION_ENGINE_DEPS: {},
  createLocationEngine: vi.fn(
    (_parent: HTMLElement, bus: WorldEngineEventBus, _manifest: unknown, options: object) => {
      engine.bus = bus;
      engine.options = options;
      return {
        dispose: engine.dispose,
        interact: engine.interact,
        extensionApi: (id: string) =>
          id === 'castle-tale' ? { ready: Promise.resolve(), ...sceneSpies } : undefined,
        ready: Promise.resolve(),
      };
    },
  ),
}));

vi.mock('../../../../adventures/useAdventureSession', () => ({
  useAdventureSession: vi.fn(() => ({
    loadState: 'ready',
    session: sessionStatus ? { id: 'session-1', status: sessionStatus } : null,
    currentStep,
    hintLevel,
    hintText: undefined,
    submitting: false,
    error: null,
    submitAnswer: submitAnswerSpy,
    requestHint: vi.fn(),
    companionTurn: { status: 'idle' },
    representationAid: undefined,
    storyScenes: [],
    coopSharedState: { presence: [], slots: {} },
  })),
}));

const useStoryProgressSpy = vi.hoisted(() => vi.fn());
vi.mock('../../../../story/useStoryProgress', () => ({
  useStoryProgress: (childProfileId: string, story: { slug: string }) => {
    useStoryProgressSpy(childProfileId, story.slug);
    return {
      loadState: 'ready',
      progress: {
        id: 'story-progress-1',
        storyId: 'the-castles-secret-door',
        currentChapterId: storyChapterId,
      },
      chapter: storyChapterId ? { id: storyChapterId, title: 'Three Clues', scenes: [] } : null,
      flags: {},
      setFlag: vi.fn(),
      completeChapter: vi.fn(),
    };
  },
}));

vi.mock('../../../../story/StoryChapterRunner', () => ({
  StoryChapterRunner: ({
    storyId,
    chapter,
    renderAdventure,
  }: {
    storyId: string;
    chapter: { id: string };
    renderAdventure?: (props: Record<string, unknown>) => React.ReactNode;
  }) => (
    <div data-testid="story-chapter-runner">
      {storyId}:{chapter.id}
      {renderAdventure?.({
        childProfileId: 'child-1',
        definition: SECRET_DOOR_CHAPTER_2_PATTERN_LOCK,
        ageBand: 'EXPLORER',
        aiEnabled: false,
        backToMapHref: '/island/child-1/locations/storykeeper-castle',
        onComplete: () => {},
      })}
    </div>
  ),
}));

vi.mock('../../../NpcConversation', () => ({
  NpcConversation: ({ npcId, onEnd }: { npcId: string; onEnd: () => void }) => (
    <div data-testid="npc-conversation">
      {npcId}
      <button type="button" onClick={onEnd}>
        Goodbye for now
      </button>
    </div>
  ),
}));

vi.mock('../../../../adventures/api', () => ({
  listAllWorldChanges: vi.fn(),
  getActiveSession: vi.fn(),
  listActionsForSessions: vi.fn(),
  recordWorldChangeOnce: vi.fn(),
  resumeOrStartSession: vi.fn(),
}));
vi.mock('../../../../discovery/api', () => ({
  getWorldState: vi.fn(),
  saveCheckpoint: vi.fn(),
  recordCharacterMet: vi.fn(),
  recordDiscovery: vi.fn(),
  getDiscoveryDefinition: vi.fn(),
}));
vi.mock('../../../../rewards/api', () => ({ getInventory: vi.fn() }));
vi.mock('../../../../quests/api', () => ({ listQuestStates: vi.fn() }));
vi.mock('../../../../island/api', () => ({ getCompanionProfile: vi.fn() }));

import {
  getActiveSession,
  listActionsForSessions,
  listAllWorldChanges,
} from '../../../../adventures/api';
import {
  getDiscoveryDefinition,
  getWorldState,
  recordCharacterMet,
  recordDiscovery,
  saveCheckpoint,
} from '../../../../discovery/api';
import { getInventory } from '../../../../rewards/api';
import { listQuestStates } from '../../../../quests/api';
import { getCompanionProfile } from '../../../../island/api';

const stepOf = (slug: string, stepId: string): AdventureStep => {
  const definition = [THE_STORYKEEPERS_TALE, QUILLS_PICTURE_STORY].find(
    (candidate) => candidate.slug === slug,
  );
  const step = definition?.steps.find((candidate) => candidate.id === stepId);
  if (!step) throw new Error(`no step ${stepId} in ${slug}`);
  return step;
};

function renderCastle(ageBand: AgeBandValue = 'PATHFINDER') {
  return render(
    <MemoryRouter initialEntries={['/island/child-1/explore/storykeeper-castle']}>
      <Routes>
        <Route
          path="/island/:childId/explore/:regionId"
          element={
            <ThreeLocationWorldView
              childId="child-1"
              regionId="storykeeper-castle"
              ageBand={ageBand}
              aiEnabled={false}
            />
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

async function emit(run: (bus: WorldEngineEventBus) => void) {
  await waitFor(() => expect(engine.bus).not.toBeNull());
  act(() => {
    run(engine.bus!);
  });
  // LAI-ADV-LIFECYCLE-01b: a tale this opened plays once its entry gate has granted it.
  await waitFor(() => expect(screen.queryByText('Getting your adventure ready...')).toBeNull());
}

/**
 * SC-R11-04: walking up to the story hall is Keeper Quill's invitation; the tale opens only when
 * the child presses "Start the story". (A child whose story is told gets no invitation.)
 */
async function enterStoryHall() {
  await emit((bus) => bus.emit('PlayerEnteredZone', { zoneId: 'castle-story-hall' }));
  const start = screen.queryByRole('button', { name: 'Start the story' });
  if (start) {
    fireEvent.click(start);
    await waitFor(() => expect(screen.queryByText('Getting your adventure ready...')).toBeNull());
  }
}

async function renderAndWait(ageBand: AgeBandValue = 'PATHFINDER') {
  const utils = renderCastle(ageBand);
  await screen.findByText(/move: wasd or the arrow keys|tap the ground to walk/i);
  await waitFor(() => expect(engine.bus).not.toBeNull());
  return utils;
}

describe('Storykeeper Castle on the generic view: parity with StorykeeperCastleWorldView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    engine.bus = null;
    engine.options = null;
    currentStep = null;
    sessionStatus = null;
    hintLevel = 0;
    storyChapterId = 'three-clues';
    submitAnswerSpy.mockResolvedValue('correct');
    vi.mocked(getWorldState).mockResolvedValue({ discoveredIds: [], metCharacterIds: [] } as never);
    vi.mocked(saveCheckpoint).mockResolvedValue(undefined);
    vi.mocked(recordCharacterMet).mockResolvedValue(undefined);
    vi.mocked(listAllWorldChanges).mockResolvedValue([]);
    vi.mocked(getActiveSession).mockResolvedValue(null as never);
    vi.mocked(listActionsForSessions).mockResolvedValue([]);
    vi.mocked(getInventory).mockResolvedValue({ ownedItemIds: [], grantedRuleIds: [] });
    vi.mocked(listQuestStates).mockResolvedValue([]);
    vi.mocked(getCompanionProfile).mockResolvedValue(null);
    vi.mocked(getDiscoveryDefinition).mockReturnValue(undefined as never);
    vi.mocked(recordDiscovery).mockResolvedValue({ status: 'FOUND' } as never);
  });

  describe('the shell', () => {
    it('shows a loading state before its reads resolve', async () => {
      vi.mocked(listAllWorldChanges).mockReturnValue(new Promise(() => {}) as never);
      renderCastle();
      expect(await screen.findByText(/loading storykeeper castle/i)).toBeInTheDocument();
    });

    it('spawns from the stored checkpoint id rather than a coordinate', async () => {
      vi.mocked(getWorldState).mockResolvedValue({
        discoveredIds: [],
        metCharacterIds: [],
        lastCheckpointId: 'storykeeper-castle:library',
      } as never);
      await renderAndWait();
      await waitFor(() =>
        expect(engine.options?.startCheckpointId).toBe('storykeeper-castle:library'),
      );
      // ...and says where they are, in the castle's own words.
      expect(await screen.findByText('You are back at the Great Library.')).toBeInTheDocument();
    });

    it('saves a checkpoint by id when the child crosses one, and names the spot', async () => {
      await renderAndWait();
      await emit((bus) => bus.emit('PlayerEnteredZone', { zoneId: 'storykeeper-castle:gallery' }));
      await waitFor(() =>
        expect(saveCheckpoint).toHaveBeenCalledWith('child-1', 'storykeeper-castle:gallery'),
      );
      expect(await screen.findByText('You found the Character Gallery.')).toBeInTheDocument();
    });

    it('saves a checkpoint the engine bridge reaches and says it in the castle’s words (GE-072)', async () => {
      await renderAndWait();
      await emit((bus) =>
        bus.emit('CourseCheckpointReached', {
          checkpointId: 'storykeeper-castle:gallery',
          label: 'the Character Gallery',
        }),
      );
      await waitFor(() =>
        expect(saveCheckpoint).toHaveBeenCalledWith('child-1', 'storykeeper-castle:gallery'),
      );
      expect(await screen.findByText('You found the Character Gallery.')).toBeInTheDocument();
    });

    // GE-D9: this shell test renders the whole castle view, and `getByRole` computes accessible
    // names across that DOM. On a loaded machine each query took 1 to 2 s, so the run passed the
    // 5 s default. The button is now found inside the dialog (a small subtree), the dismissal is
    // awaited, and the test has a 15 s budget. The behaviour asserted is unchanged.
    it('offers the way back to Welcome Harbor on reaching the exit, and dismisses it', async () => {
      const user = userEvent.setup();
      await renderAndWait();
      await emit((bus) => bus.emit('PlayerEnteredZone', { zoneId: 'castle-harbor-exit' }));
      const dialog = await screen.findByRole(
        'dialog',
        { name: 'The path back to Welcome Harbor' },
        { timeout: 5000 },
      );
      expect(dialog).toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'Not now' }));
      await waitFor(() => expect(dialog).not.toBeInTheDocument(), { timeout: 5000 });
    }, 15_000);

    it('still lets the child explore when the progress reads fail', async () => {
      vi.mocked(getWorldState).mockRejectedValue(new Error('offline'));
      await renderAndWait();
      expect(
        screen.getByText(
          'We could not load your backpack just now. You can still explore the castle.',
        ),
      ).toBeInTheDocument();
    });

    it('disposes the engine on unmount', async () => {
      const { unmount } = await renderAndWait();
      unmount();
      await waitFor(() => expect(engine.dispose).toHaveBeenCalled());
    });

    it('offers a link back to the non-3D location page', async () => {
      await renderAndWait();
      expect(
        screen.getByRole('link', {
          name: 'Prefer not to walk in 3D? Use the location page instead',
        }),
      ).toHaveAttribute('href', '/island/child-1/locations/storykeeper-castle');
    });
  });

  describe('Keeper Quill', () => {
    it('names him on the reticle, records meeting him, and opens his conversation', async () => {
      await renderAndWait();
      await emit((bus) => bus.emit('InteractableFocused', { entityId: 'keeper-quill' }));
      expect(await screen.findByText(/Keeper Quill: press E to talk/)).toBeInTheDocument();

      await emit((bus) => bus.emit('NpcApproached', { entityId: 'keeper-quill' }));
      expect(recordCharacterMet).toHaveBeenCalledWith('child-1', 'keeper-quill');

      await emit((bus) =>
        bus.emit('ObjectInteracted', {
          entityId: 'keeper-quill',
          interactionId: 'keeper-quill:talk',
        }),
      );
      expect(await screen.findByTestId('npc-conversation')).toHaveTextContent('keeper-quill');
    });

    it('plays Talk while he is speaking and Point once the conversation ends', async () => {
      const user = userEvent.setup();
      await renderAndWait();
      await emit((bus) =>
        bus.emit('ObjectInteracted', {
          entityId: 'keeper-quill',
          interactionId: 'keeper-quill:talk',
        }),
      );
      await waitFor(() => expect(sceneSpies.playQuillClip).toHaveBeenCalledWith('Talk'));
      await user.click(screen.getByRole('button', { name: 'Goodbye for now' }));
      await waitFor(() => expect(sceneSpies.playQuillClip).toHaveBeenCalledWith('Point'));
    });

    it('does not point at anything before the child has talked to him', async () => {
      await renderAndWait();
      expect(sceneSpies.playQuillClip).not.toHaveBeenCalledWith('Point');
    });
  });

  describe('age bands', () => {
    it('hides the reticle for Sprouts and shows it for everyone else', async () => {
      await renderAndWait('SPROUT');
      await emit((bus) => bus.emit('InteractableFocused', { entityId: 'keeper-quill' }));
      expect(screen.queryByText(/press E to talk/)).not.toBeInTheDocument();
    });

    it('answers a Sprouts choice with their own adventure’s option id', async () => {
      currentStep = stepOf(QUILLS_PICTURE_STORY.slug, 'pick-the-animal');
      await renderAndWait('SPROUT');
      // The Sprouts picture story opens in the room the same way.
      await enterStoryHall();
      await emit((bus) =>
        bus.emit('ObjectInteracted', {
          entityId: 'gallery-portrait-fox',
          interactionId: 'gallery-portrait-fox:interact',
        }),
      );
      await waitFor(() =>
        expect(submitAnswerSpy).toHaveBeenCalledWith({
          kind: 'creative-choice',
          optionId: 'picture-fox',
        }),
      );
    });

    it('ignores a portrait that is not one of the Sprouts options', async () => {
      currentStep = stepOf(QUILLS_PICTURE_STORY.slug, 'pick-the-animal');
      await renderAndWait('SPROUT');
      await enterStoryHall();
      await emit((bus) =>
        bus.emit('ObjectInteracted', {
          entityId: 'gallery-portrait-dragon',
          interactionId: 'gallery-portrait-dragon:interact',
        }),
      );
      expect(submitAnswerSpy).not.toHaveBeenCalled();
    });
  });

  describe('the tale, in the room', () => {
    it('opens in the room instead of navigating away', async () => {
      currentStep = stepOf(THE_STORYKEEPERS_TALE.slug, 'choose-hero');
      await renderAndWait();
      await enterStoryHall();
      // The step card is on screen, with the step's own options, and no
      // adventure route was navigated to.
      expect(await screen.findByRole('button', { name: 'A clever fox' })).toBeInTheDocument();
    });

    it('answers choose-hero by looking at a portrait, and lights it', async () => {
      currentStep = stepOf(THE_STORYKEEPERS_TALE.slug, 'choose-hero');
      await renderAndWait();
      await enterStoryHall();
      await emit((bus) =>
        bus.emit('ObjectInteracted', {
          entityId: 'gallery-portrait-fox',
          interactionId: 'gallery-portrait-fox:interact',
        }),
      );
      await waitFor(() =>
        expect(submitAnswerSpy).toHaveBeenCalledWith({
          kind: 'creative-choice',
          optionId: 'hero-fox',
        }),
      );
      await waitFor(() =>
        expect(sceneSpies.showChosenHero).toHaveBeenCalledWith('gallery-portrait-fox'),
      );
    });

    it('lights no portrait when the choice was not saved (offline or failed submit)', async () => {
      submitAnswerSpy.mockResolvedValue(null);
      currentStep = stepOf(THE_STORYKEEPERS_TALE.slug, 'choose-hero');
      await renderAndWait();
      await enterStoryHall();
      sceneSpies.showChosenHero.mockClear();
      await emit((bus) =>
        bus.emit('ObjectInteracted', {
          entityId: 'gallery-portrait-fox',
          interactionId: 'gallery-portrait-fox:interact',
        }),
      );
      await waitFor(() => expect(submitAnswerSpy).toHaveBeenCalled());
      await act(async () => undefined);
      expect(sceneSpies.showChosenHero).not.toHaveBeenCalled();
    });

    it('answers choose-setting by standing at a window', async () => {
      currentStep = stepOf(THE_STORYKEEPERS_TALE.slug, 'choose-setting');
      await renderAndWait();
      await enterStoryHall();
      await emit((bus) => bus.emit('PlayerEnteredZone', { zoneId: 'tower-window-cave' }));
      await waitFor(() =>
        expect(submitAnswerSpy).toHaveBeenCalledWith({
          kind: 'creative-choice',
          optionId: 'setting-cave',
        }),
      );
    });

    it('answers from a portrait zone the manifest had to rename', async () => {
      // SC-10 made standing at a portrait a way to choose it; the zone is
      // suffixed because entity and zone ids share one namespace now.
      currentStep = stepOf(THE_STORYKEEPERS_TALE.slug, 'choose-hero');
      await renderAndWait();
      await enterStoryHall();
      await emit((bus) =>
        bus.emit('PlayerEnteredZone', { zoneId: 'gallery-portrait-puppy:approach' }),
      );
      await waitFor(() =>
        expect(submitAnswerSpy).toHaveBeenCalledWith({
          kind: 'creative-choice',
          optionId: 'hero-puppy',
        }),
      );
    });

    it('ignores a window walked past while the hero step is open', async () => {
      currentStep = stepOf(THE_STORYKEEPERS_TALE.slug, 'choose-hero');
      await renderAndWait();
      await enterStoryHall();
      await emit((bus) => bus.emit('PlayerEnteredZone', { zoneId: 'tower-window-cave' }));
      expect(submitAnswerSpy).not.toHaveBeenCalled();
    });

    it('ignores a portrait looked at while an unbound step is open', async () => {
      currentStep = stepOf(THE_STORYKEEPERS_TALE.slug, 'comprehension-check');
      await renderAndWait();
      await enterStoryHall();
      await emit((bus) =>
        bus.emit('ObjectInteracted', {
          entityId: 'gallery-portrait-fox',
          interactionId: 'gallery-portrait-fox:interact',
        }),
      );
      expect(submitAnswerSpy).not.toHaveBeenCalled();
    });

    it("names the option a portrait stands for on the reticle, in the card's own words", async () => {
      currentStep = stepOf(THE_STORYKEEPERS_TALE.slug, 'choose-hero');
      await renderAndWait();
      await enterStoryHall();
      await emit((bus) => bus.emit('InteractableFocused', { entityId: 'gallery-portrait-fox' }));
      const label = THE_STORYKEEPERS_TALE.steps.find((step) => step.id === 'choose-hero')!
        .presentation as { options: { id: string; label: string }[] };
      const fox = label.options.find((option) => option.id === 'hero-fox')!.label;
      expect(await screen.findByText(new RegExp(fox))).toBeInTheDocument();
    });

    it('has Quill point at the mantel from hint rung 3, and not before', async () => {
      currentStep = stepOf(THE_STORYKEEPERS_TALE.slug, 'comprehension-check');
      hintLevel = 2;
      await renderAndWait();
      await enterStoryHall();
      expect(sceneSpies.playQuillClip).not.toHaveBeenCalledWith('Point', 'hearth');

      hintLevel = 3;
      const view = renderCastle();
      await screen.findByText(/move: wasd or the arrow keys|tap the ground to walk/i);
      await enterStoryHall();
      await waitFor(() => expect(sceneSpies.playQuillClip).toHaveBeenCalledWith('Point', 'hearth'));
      view.unmount();
    });

    it('paints the easel with the pair the child chose, when they reflect', async () => {
      /*
        Beat 7 is a `REFLECTION` step: nothing is graded, so painting the
        page is presentation reacting to a step rather than to an outcome.
        The pair comes from the two choices this session already recorded,
        which is why they are restored first.
      */
      vi.mocked(getActiveSession).mockResolvedValue({ id: 'session-1' } as never);
      vi.mocked(listActionsForSessions).mockResolvedValue([
        { stepId: 'choose-hero', normalizedAnswer: 'hero-fox', correctness: 'NOT_APPLICABLE' },
        {
          stepId: 'choose-setting',
          normalizedAnswer: 'setting-cave',
          correctness: 'NOT_APPLICABLE',
        },
      ] as never);
      currentStep = stepOf(THE_STORYKEEPERS_TALE.slug, 'story-reflection');
      await renderAndWait();
      await waitFor(() => expect(sceneSpies.showChosenHero).toHaveBeenCalled());
      // SC-R11-04: restored on entry, reopened only when the child accepts Quill's invitation.
      await enterStoryHall();
      sceneSpies.showEaselPainting.mockClear();

      const user = userEvent.setup();
      const reflect = await screen.findByRole('button', { name: 'Continue' });
      await user.click(reflect);
      await waitFor(() =>
        expect(sceneSpies.showEaselPainting).toHaveBeenCalledWith('hero-fox', 'setting-cave'),
      );
    });

    it('puts the book on the shelf when the child reaches the world change', async () => {
      currentStep = stepOf(THE_STORYKEEPERS_TALE.slug, 'story-written');
      await renderAndWait();
      await enterStoryHall();
      await waitFor(() => expect(sceneSpies.showStoryTold).toHaveBeenCalledWith(true));
      expect(sceneSpies.playQuillClip).toHaveBeenCalledWith('Celebrate');
    });

    it('does not change the castle on any earlier step of the tale', async () => {
      currentStep = stepOf(THE_STORYKEEPERS_TALE.slug, 'choose-hero');
      await renderAndWait();
      await enterStoryHall();
      expect(sceneSpies.showStoryTold).not.toHaveBeenCalled();
    });

    it('offers the already-told narration once a story is on the shelf', async () => {
      vi.mocked(listAllWorldChanges).mockResolvedValue([
        { changeKey: 'FIRST_STORY_TOLD' },
        { changeKey: 'STUDIO_PAGE_MENDED' },
      ] as never);
      await renderAndWait();
      await enterStoryHall();
      expect(await screen.findByRole('dialog', { name: 'The story hall' })).toBeInTheDocument();
    });
  });

  describe('the binding lectern', () => {
    beforeEach(() => {
      currentStep = stepOf(THE_STORYKEEPERS_TALE.slug, 'order-the-story');
    });

    it('clears the lectern when the ordering step opens, with only this adventure’s plates', async () => {
      await renderAndWait();
      await enterStoryHall();
      await waitFor(() =>
        expect(sceneSpies.resetBindingPlates).toHaveBeenCalledWith([
          'story-plate-problem',
          'story-plate-choice',
          'story-plate-ending',
        ]),
      );
    });

    it('answers order-the-story by seating three plates in the lectern', async () => {
      await renderAndWait();
      await enterStoryHall();
      await emit((bus) =>
        bus.emit('BuildActionRequested', {
          entityId: 'binding-lectern',
          order: ['story-plate-problem', 'story-plate-choice', 'story-plate-ending'],
        }),
      );
      await waitFor(() =>
        expect(submitAnswerSpy).toHaveBeenCalledWith({
          kind: 'ordering',
          order: ['beat-problem', 'beat-choice', 'beat-ending'],
        }),
      );
    });

    it('lifts the plates back onto the table when the engine grades the order wrong', async () => {
      submitAnswerSpy.mockResolvedValue('incorrect');
      await renderAndWait();
      await enterStoryHall();
      // Entering the step resets the plates on its own: wait for that and clear, so the reset
      // asserted below can only be the reaction to the wrong grade.
      await waitFor(() => expect(sceneSpies.resetBindingPlates).toHaveBeenCalled(), {
        timeout: 4000,
      });
      sceneSpies.resetBindingPlates.mockClear();
      await emit((bus) =>
        bus.emit('BuildActionRequested', {
          entityId: 'binding-lectern',
          order: ['story-plate-ending', 'story-plate-choice', 'story-plate-problem'],
        }),
      );
      await waitFor(() => expect(sceneSpies.playQuillClip).toHaveBeenCalledWith('ReactConcerned'), {
        timeout: 4000,
      });
      expect(sceneSpies.resetBindingPlates).toHaveBeenCalledWith([
        'story-plate-problem',
        'story-plate-choice',
        'story-plate-ending',
      ]);
    });

    it('leaves the plates where the child put them when the order is right', async () => {
      submitAnswerSpy.mockResolvedValue('correct');
      await renderAndWait();
      await enterStoryHall();
      // Entering the arrangement step resets the plates on its own, and on a slow runner that
      // lands after a bare mockClear and is counted as the lectern lifting a right order (same
      // family as SC-R11-04, #567). Wait for it, then clear, so only a reaction to the grade counts.
      await waitFor(() => expect(sceneSpies.resetBindingPlates).toHaveBeenCalled(), {
        timeout: 4000,
      });
      sceneSpies.resetBindingPlates.mockClear();
      await emit((bus) =>
        bus.emit('BuildActionRequested', {
          entityId: 'binding-lectern',
          order: ['story-plate-problem', 'story-plate-choice', 'story-plate-ending'],
        }),
      );
      await waitFor(() => expect(submitAnswerSpy).toHaveBeenCalled(), { timeout: 4000 });
      // Let the graded answer's reaction run before asserting that there was none.
      await act(async () => undefined);
      expect(sceneSpies.resetBindingPlates).not.toHaveBeenCalled();
      expect(sceneSpies.playQuillClip).not.toHaveBeenCalledWith('ReactConcerned');
    });

    it('sends one answer for a lectern pressed twice while the first is being graded', async () => {
      let settle: (grade: Correctness | null) => void = () => undefined;
      submitAnswerSpy.mockImplementation(
        () => new Promise<Correctness | null>((resolve) => (settle = resolve)),
      );
      await renderAndWait();
      await enterStoryHall();
      const press = (bus: WorldEngineEventBus) =>
        bus.emit('BuildActionRequested', {
          entityId: 'binding-lectern',
          order: ['story-plate-ending', 'story-plate-choice', 'story-plate-problem'],
        });
      await emit(press);
      await emit(press);
      await waitFor(() => expect(submitAnswerSpy).toHaveBeenCalledTimes(1));
      await act(async () => settle('incorrect'));
      await waitFor(() => expect(sceneSpies.playQuillClip).toHaveBeenCalledWith('ReactConcerned'));
      expect(submitAnswerSpy).toHaveBeenCalledTimes(1);
    });

    it('does not call an ungraded lectern answer wrong (offline or failed submit)', async () => {
      // The submit stays pending until the test settles it, so the only reset that can land in
      // the window checked below is a reaction to this ungraded answer. Entering the step resets
      // the plates once on its own, and on a slow runner that can land late: it must never be
      // counted as the lectern calling the answer wrong.
      let settleSubmit: (value: null) => void = () => undefined;
      submitAnswerSpy.mockImplementation(
        () => new Promise<null>((resolve) => (settleSubmit = resolve)),
      );
      await renderAndWait();
      await enterStoryHall();
      await waitFor(() => expect(sceneSpies.resetBindingPlates).toHaveBeenCalled(), {
        timeout: 4000,
      });
      await emit((bus) =>
        bus.emit('BuildActionRequested', {
          entityId: 'binding-lectern',
          order: ['story-plate-ending', 'story-plate-choice', 'story-plate-problem'],
        }),
      );
      await waitFor(() => expect(submitAnswerSpy).toHaveBeenCalled());
      await act(async () => undefined);
      sceneSpies.resetBindingPlates.mockClear();
      sceneSpies.playQuillClip.mockClear();
      await act(async () => settleSubmit(null));
      await act(async () => undefined);
      expect(sceneSpies.resetBindingPlates).not.toHaveBeenCalled();
      expect(sceneSpies.playQuillClip).not.toHaveBeenCalledWith('ReactConcerned');
    });

    it('ignores an incomplete arrangement rather than submitting a partial answer', async () => {
      await renderAndWait();
      await enterStoryHall();
      await emit((bus) =>
        bus.emit('BuildActionRequested', {
          entityId: 'binding-lectern',
          order: ['story-plate-problem'],
        }),
      );
      expect(submitAnswerSpy).not.toHaveBeenCalled();
    });

    it('says what the child just picked up, since the reticle cannot', async () => {
      await renderAndWait();
      await enterStoryHall();
      await emit((bus) => bus.emit('CollectiblePickedUp', { entityId: 'story-plate-problem' }));
      expect(await screen.findByText(/You picked up:/)).toBeInTheDocument();
    });
  });

  describe('a session left open', () => {
    it('restores it and its choices when the child walks back in', async () => {
      vi.mocked(getActiveSession).mockResolvedValue({ id: 'session-1' } as never);
      vi.mocked(listActionsForSessions).mockResolvedValue([
        { stepId: 'choose-hero', normalizedAnswer: 'hero-fox', correctness: 'NOT_APPLICABLE' },
        {
          stepId: 'choose-setting',
          normalizedAnswer: 'setting-cave',
          correctness: 'NOT_APPLICABLE',
        },
        { stepId: 'story-reflection', normalizedAnswer: 'done', correctness: 'NOT_APPLICABLE' },
      ] as never);
      currentStep = stepOf(THE_STORYKEEPERS_TALE.slug, 'comprehension-check');
      await renderAndWait();
      await waitFor(() =>
        expect(sceneSpies.showChosenHero).toHaveBeenCalledWith('gallery-portrait-fox'),
      );
      expect(sceneSpies.showChosenSetting).toHaveBeenCalledWith('tower-window-cave');
      expect(sceneSpies.showEaselPainting).toHaveBeenCalledWith('hero-fox', 'setting-cave');
    });

    it('leaves the easel blank for a session that has not reached the studio yet', async () => {
      vi.mocked(getActiveSession).mockResolvedValue({ id: 'session-1' } as never);
      vi.mocked(listActionsForSessions).mockResolvedValue([
        { stepId: 'choose-hero', normalizedAnswer: 'hero-fox', correctness: 'NOT_APPLICABLE' },
      ] as never);
      currentStep = stepOf(THE_STORYKEEPERS_TALE.slug, 'choose-setting');
      await renderAndWait();
      await waitFor(() => expect(sceneSpies.showChosenHero).toHaveBeenCalled());
      expect(sceneSpies.showEaselPainting).not.toHaveBeenCalled();
    });

    it('does not start a session for a child who only walks through', async () => {
      await renderAndWait();
      expect(screen.queryByRole('button', { name: /i pictured it/i })).not.toBeInTheDocument();
    });
  });

  describe('the secret door arc', () => {
    it('offers the arc at the door, and opens it in the room', async () => {
      await renderAndWait('EXPLORER');
      await emit((bus) => bus.emit('PlayerEnteredZone', { zoneId: 'castle-last-bookshelf' }));
      expect(await screen.findByTestId('story-chapter-runner')).toHaveTextContent(
        'the-castles-secret-door:three-clues',
      );
      expect(useStoryProgressSpy).toHaveBeenCalledWith('child-1', 'the-castles-secret-door');
    });

    it('refuses the arc to a band the Story Engine does not allow', async () => {
      await renderAndWait('SPROUT');
      await emit((bus) => bus.emit('PlayerEnteredZone', { zoneId: 'castle-last-bookshelf' }));
      expect(screen.queryByTestId('story-chapter-runner')).not.toBeInTheDocument();
    });

    it('creates no story progress for a child who only walks through', async () => {
      await renderAndWait('EXPLORER');
      expect(useStoryProgressSpy).not.toHaveBeenCalled();
    });

    it('answers order-the-keys by seating three rods in the lock', async () => {
      currentStep = SECRET_DOOR_CHAPTER_2_PATTERN_LOCK.steps.find(
        (step) => step.id === 'order-the-keys',
      )!;
      await renderAndWait('EXPLORER');
      await emit((bus) => bus.emit('PlayerEnteredZone', { zoneId: 'castle-last-bookshelf' }));
      await emit((bus) =>
        bus.emit('BuildActionRequested', {
          entityId: 'secret-door',
          order: ['lock-rod-silver', 'lock-rod-iron', 'lock-rod-brass'],
        }),
      );
      await waitFor(() =>
        expect(submitAnswerSpy).toHaveBeenCalledWith({
          kind: 'ordering',
          order: ['short-rod', 'medium-rod', 'long-rod'],
        }),
      );
    });

    it('takes the rods back out when the engine grades the order wrong', async () => {
      submitAnswerSpy.mockResolvedValue('incorrect');
      currentStep = SECRET_DOOR_CHAPTER_2_PATTERN_LOCK.steps.find(
        (step) => step.id === 'order-the-keys',
      )!;
      await renderAndWait('EXPLORER');
      await emit((bus) => bus.emit('PlayerEnteredZone', { zoneId: 'castle-last-bookshelf' }));
      await emit((bus) =>
        bus.emit('BuildActionRequested', {
          entityId: 'secret-door',
          order: ['lock-rod-brass', 'lock-rod-iron', 'lock-rod-silver'],
        }),
      );
      await waitFor(() => expect(sceneSpies.resetPatternLockRods).toHaveBeenCalled());
      expect(sceneSpies.playQuillClip).toHaveBeenCalledWith('ReactConcerned');
    });

    it('shows the way through once the arc is already finished', async () => {
      vi.mocked(listAllWorldChanges).mockResolvedValue([
        { changeKey: 'THE_CASTLES_SECRET_DOOR_COMPLETE' },
      ] as never);
      await renderAndWait('EXPLORER');
      await emit((bus) => bus.emit('PlayerEnteredZone', { zoneId: 'castle-last-bookshelf' }));
      expect(
        await screen.findByRole('dialog', { name: 'The last bookshelf, standing ajar' }),
      ).toBeInTheDocument();
    });
  });

  describe.each(['SPROUT', 'PATHFINDER', 'EXPLORER'] as const)(
    'the accessible way around, for a %s',
    (band) => {
      it('is there, and opens to every room, so no one has to steer in 3D', async () => {
        await renderAndWait(band);
        fireEvent.click(await screen.findByRole('button', { name: 'Castle guide' }));
        // The same rooms for every band: age gates the stories, never the corridors.
        for (const label of [
          'entry hall',
          'story hall',
          'Character Gallery',
          'Great Library',
          'Trophy Room',
        ]) {
          expect(
            screen.getAllByRole('button', { name: new RegExp(label, 'i') }).length,
          ).toBeGreaterThan(0);
        }
        expect(screen.queryByRole('button', { name: /secret chamber/i })).not.toBeInTheDocument();
      });

      it('takes the child there with the same request, whatever their band', async () => {
        sceneSpies.goToRoom.mockImplementation((roomId: string) => ({
          ok: true,
          room: { id: roomId, label: 'the Great Library' },
          placement: { x: 7, z: -6, yaw: 0 },
          route: [],
        }));
        await renderAndWait(band);
        fireEvent.click(await screen.findByRole('button', { name: 'Castle guide' }));
        await screen.findAllByRole('button', { name: /go to the great library/i });
        // The room list's own button is the last: an Explorer's missing pages, all in the library,
        // each offer a button that makes the very same request, and come first.
        const buttons = screen.getAllByRole('button', { name: /go to the great library/i });
        fireEvent.click(buttons[buttons.length - 1]);
        expect(sceneSpies.goToRoom).toHaveBeenCalledWith('great-library', expect.anything());
      });
    },
  );

  describe('the castle guide (SC-R03-02)', () => {
    it('is a stage menu in the real view, collapsed, and opens to every room as a button', async () => {
      await renderAndWait();
      // SC-R11-04: a stage menu beside Full screen, closed by default.
      const toggle = await screen.findByRole('button', { name: 'Castle guide' });
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      fireEvent.click(toggle);
      expect(await screen.findByRole('button', { name: /go to the great library/i })).toBeEnabled();
      expect(screen.getByRole('button', { name: /you are here: the entry hall/i })).toBeDisabled();
    });

    it('asks the scene to take the child there, with the world state the view read', async () => {
      sceneSpies.goToRoom.mockImplementation((roomId: string) => ({
        ok: true,
        room: { id: roomId, label: 'the Setting Tower' },
        placement: { x: 7.5, z: 7.5, yaw: 0 },
        route: [],
      }));
      await renderAndWait();
      fireEvent.click(await screen.findByRole('button', { name: 'Castle guide' }));
      fireEvent.click(await screen.findByRole('button', { name: /go to the setting tower/i }));
      expect(sceneSpies.goToRoom).toHaveBeenCalledWith(
        'setting-tower',
        expect.objectContaining({ worldChangeKeys: expect.any(Array) }),
      );
      // Announced by the guide's live region (SC-R11-04: it stays mounted while the menu closes).
      expect(
        await screen.findByText('You walked to the Setting Tower.', { selector: 'output' }),
      ).toBeInTheDocument();
    });

    it('never answers a story step or starts a session: it only moves the child', async () => {
      await renderAndWait();
      fireEvent.click(await screen.findByRole('button', { name: 'Castle guide' }));
      expect(submitAnswerSpy).not.toHaveBeenCalled();
      // The guide's own menu panel is the only dialog: no story opened.
      expect(
        screen.getAllByRole('dialog').map((d) => d.getAttribute('data-gameplay-panel')),
      ).toEqual(['castle-guide']);
    });
  });

  describe('the Great Storybook (SC-R04-02)', () => {
    const openGuide = async () =>
      fireEvent.click(await screen.findByRole('button', { name: 'Castle guide' }));

    it("shows the child's book in the opened guide, with the page that is missing", async () => {
      await renderAndWait('PATHFINDER');
      await openGuide();
      expect(
        await screen.findByRole('heading', { name: 'The Great Storybook' }),
      ).toBeInTheDocument();
      expect(screen.getByText('0 of 2 missing pages are back.')).toBeInTheDocument();
      expect(
        screen.getByText(/Missing\. Not found yet\. Tell a story with Keeper Quill/),
      ).toBeInTheDocument();
    });

    it('shows a child who finished the Tale long ago a whole book, and announces nothing', async () => {
      vi.mocked(listAllWorldChanges).mockResolvedValue([
        { changeKey: 'FIRST_STORY_TOLD' },
        { changeKey: 'STUDIO_PAGE_MENDED' },
      ] as never);
      await renderAndWait('PATHFINDER');
      await openGuide();
      expect(await screen.findByText('The Great Storybook is whole again.')).toBeInTheDocument();
      expect(screen.queryByText(/flew back into the book/i)).not.toBeInTheDocument();
      expect(screen.queryByText('The Great Storybook is whole again!')).not.toBeInTheDocument();
    });

    it.each([
      ['SPROUT', ['The First Story']],
      ['PATHFINDER', ['The First Story', 'The Painted Words']],
      ['EXPLORER', ['Three Clues', 'The Pattern Lock', 'What Was Waiting']],
    ] as const)('gives a %s only their own pages', async (band, titles) => {
      await renderAndWait(band);
      await openGuide();
      for (const title of titles) expect(await screen.findByText(title)).toBeInTheDocument();
      if (band === 'EXPLORER')
        expect(screen.queryByText('The First Story')).not.toBeInTheDocument();
      else expect(screen.queryByText('Three Clues')).not.toBeInTheDocument();
    });

    it('never shows a slot for the hidden page, or any word that gives it away', async () => {
      await renderAndWait('EXPLORER');
      await openGuide();
      await screen.findByRole('heading', { name: 'The Great Storybook' });
      expect(screen.queryByText('The Hidden Page')).not.toBeInTheDocument();
      const book = screen.getByRole('heading', { name: 'The Great Storybook' }).closest('section')!;
      expect(book.textContent ?? '').not.toMatch(/tapestry|nook|stair|hid(den|ing)/i);
    });

    it('shows the hidden page, as a bonus, once the nook has been found', async () => {
      vi.mocked(getWorldState).mockResolvedValue({
        discoveredIds: ['castle-tapestry-stair'],
        metCharacterIds: [],
      } as never);
      await renderAndWait('PATHFINDER');
      await openGuide();
      // Scoped to the book: the Hall of Heroes (SC-R07-03) lists the found page too.
      const book = await screen.findByRole('region', { name: 'The Great Storybook' });
      expect(await within(book).findByText('The Hidden Page')).toBeInTheDocument();
      expect(screen.getByText('0 of 2 missing pages are back.')).toBeInTheDocument();
    });
  });

  describe('the secret passage (SC-R03-05)', () => {
    it('opens in the room when the child has found the tapestry nook', async () => {
      vi.mocked(getWorldState).mockResolvedValue({
        discoveredIds: ['castle-tapestry-stair'],
        metCharacterIds: [],
      } as never);
      await renderAndWait();
      await waitFor(() => expect(sceneSpies.showSecretPassageOpened).toHaveBeenCalledWith(true));
    });

    it('stays sealed, and says nothing, for a child who has not found it', async () => {
      await renderAndWait();
      expect(sceneSpies.showSecretPassageOpened).not.toHaveBeenCalled();
      fireEvent.click(await screen.findByRole('button', { name: 'Castle guide' }));
      expect(screen.queryByText(/secret chamber/i)).not.toBeInTheDocument();
    });
  });

  describe('the nook, and no time stop', () => {
    it('finds the nook when the child wanders into the corner', async () => {
      await renderAndWait();
      await emit((bus) => bus.emit('PlayerEnteredZone', { zoneId: 'castle-tapestry-stair' }));
      expect(
        await screen.findByRole('dialog', { name: 'A tapestry that moves' }),
      ).toBeInTheDocument();
    });

    it('never advertises the nook anywhere in the HUD', async () => {
      await renderAndWait();
      expect(screen.queryByText('A tapestry that moves')).not.toBeInTheDocument();
    });

    it('never nudges the child to stop, however long they have been playing', async () => {
      const realNow = Date.now();
      const now = vi.spyOn(Date, 'now').mockReturnValue(realNow + 6 * 60 * 60 * 1000);
      try {
        await renderAndWait();
        expect(screen.queryByText(/good place to (sit|stop)/i)).not.toBeInTheDocument();
        expect(sceneSpies.playQuillClip).not.toHaveBeenCalledWith('Point', 'nook');
        expect(
          screen.getByRole('link', {
            name: 'Prefer not to walk in 3D? Use the location page instead',
          }),
        ).toBeInTheDocument();
      } finally {
        now.mockRestore();
      }
    });
  });

  /*
    SC-R11-04 (Owner QA): full screen left a white story panel under the 3D view. The castle's
    stories, its guide and the generic action panel were in the page's flow beside the stage, so
    in full screen (the view's wrapper, a column) they took height from it. Now: an automatic line
    is a bubble on the stage, a requested story is the shared fixed layer over it, and the guide
    is a stage menu.
  */
  describe('full screen and what sits over the stage (SC-R11-04)', () => {
    let fullscreenElement: Element | null = null;
    beforeEach(() => {
      fullscreenElement = null;
      Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true });
      Object.defineProperty(document, 'fullscreenElement', {
        configurable: true,
        get: () => fullscreenElement,
      });
      document.exitFullscreen = vi.fn(async () => {
        fullscreenElement = null;
        document.dispatchEvent(new Event('fullscreenchange'));
      });
      HTMLElement.prototype.requestFullscreen = vi.fn(async function (this: HTMLElement) {
        fullscreenElement = this;
        document.dispatchEvent(new Event('fullscreenchange'));
      });
    });
    afterEach(() => {
      fullscreenElement = null;
      Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: false });
    });

    const stage = () => document.querySelector('[data-world-stage]') as HTMLElement;
    /** The browser leaves full screen on Escape by itself; the page only hears the change. */
    const pressEscapeInFullscreen = () =>
      act(() => {
        fullscreenElement = null;
        document.dispatchEvent(new Event('fullscreenchange'));
      });
    const renderWithExits = async (ageBand: AgeBandValue = 'SPROUT') => {
      render(
        <MemoryRouter initialEntries={['/island/child-1/explore/storykeeper-castle']}>
          <IslandExitProvider childId="child-1">
            <Routes>
              <Route
                path="/island/:childId/explore/:regionId"
                element={
                  <ThreeLocationWorldView
                    childId="child-1"
                    regionId="storykeeper-castle"
                    ageBand={ageBand}
                    aiEnabled={false}
                  />
                }
              />
            </Routes>
          </IslandExitProvider>
        </MemoryRouter>,
      );
      await screen.findByText(/move: wasd or the arrow keys|tap the ground to walk/i);
      await waitFor(() => expect(engine.bus).not.toBeNull());
    };

    it("walking up to the hall is Quill's compact, non-modal bubble on the stage, not a story", async () => {
      currentStep = stepOf(QUILLS_PICTURE_STORY.slug, 'quill-says-hello');
      await renderAndWait('SPROUT');
      const focused = document.activeElement;
      await emit((bus) => bus.emit('PlayerEnteredZone', { zoneId: 'castle-story-hall' }));
      const bubble = await screen.findByRole('region', { name: 'Keeper Quill' });
      expect(bubble).toHaveAttribute('data-npc-ambient');
      // On the stage (its speech slot), so it stays with the 3D view in full screen.
      expect(stage()).toContainElement(bubble);
      // Not a story: nothing opened, nothing answered, and focus left where it was.
      expect(screen.queryByRole('region', { name: 'Castle story' })).toBeNull();
      expect(screen.queryByText('Hello! Let us make a picture story together.')).toBeNull();
      expect(submitAnswerSpy).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(focused);
      // Dismissible.
      fireEvent.click(within(bubble).getByRole('button', { name: 'Close' }));
      expect(screen.queryByRole('region', { name: 'Keeper Quill' })).toBeNull();
      expect(screen.queryByRole('region', { name: 'Castle story' })).toBeNull();
    });

    it('a story the child asked for opens in the shared layer over the stage, never in the flow', async () => {
      currentStep = stepOf(QUILLS_PICTURE_STORY.slug, 'quill-says-hello');
      await renderAndWait('SPROUT');
      await enterStoryHall();
      const layer = await screen.findByRole('region', { name: 'Castle story' });
      expect(layer).toHaveClass(stageLayer.panel);
      expect(within(layer).getByText('Hello! Let us make a picture story together.')).toBeVisible();
      expect(within(layer).getByRole('button', { name: 'Continue' })).toBeEnabled();
      // The root cause: no in-flow card (the view's `.panel`) anywhere while the story is up.
      expect(document.querySelector(`.${worldViewStyles.panel}`)).toBeNull();
      // The invitation gave way to the story.
      expect(screen.queryByRole('region', { name: 'Keeper Quill' })).toBeNull();
    });

    it('the castle guide is a closed stage menu, withdrawn while a story is on screen', async () => {
      currentStep = stepOf(QUILLS_PICTURE_STORY.slug, 'quill-says-hello');
      await renderWithExits('SPROUT');
      const menu = await screen.findByRole('button', { name: 'Castle guide' });
      expect(stage()).toContainElement(menu);
      expect(menu).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('button', { name: /open the castle guide/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /go to the great library/i })).toBeNull();

      fireEvent.click(menu);
      expect(await screen.findByRole('dialog', { name: 'Castle guide' })).toBeInTheDocument();
      expect(
        screen.getAllByRole('button', { name: /go to the great library/i }).length,
      ).toBeGreaterThan(0);

      // A story opens: the guide closes and its button steps aside, so it never covers the story.
      await enterStoryHall();
      expect(await screen.findByRole('region', { name: 'Castle story' })).toBeInTheDocument();
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: 'Castle guide' })).toBeNull(),
      );
      expect(screen.queryByRole('dialog', { name: 'Castle guide' })).toBeNull();

      // Put the story down with the standard step back (on the stage in full screen): the guide
      // is back, closed.
      fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
      const ways = await within(stage()).findByRole('list', { name: 'Ways back' });
      fireEvent.click(within(ways).getByRole('button', { name: 'Back to Storykeeper Castle' }));
      await waitFor(() =>
        expect(screen.queryByRole('region', { name: 'Castle story' })).toBeNull(),
      );
      const back = await screen.findByRole('button', { name: 'Castle guide' });
      expect(back).toHaveAttribute('aria-expanded', 'false');
    });

    it('full screen keeps the story, the guide menu and every way back; Escape returns to normal', async () => {
      currentStep = stepOf(QUILLS_PICTURE_STORY.slug, 'quill-says-hello');
      await renderWithExits('SPROUT');
      await enterStoryHall();
      const layer = await screen.findByRole('region', { name: 'Castle story' });

      fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
      const wrapper = stage().parentElement!;
      expect(fullscreenElement).toBe(wrapper);
      expect(await screen.findByRole('button', { name: 'Exit full screen' })).toBeInTheDocument();
      // The same story, not reopened: the session and its step survive entering full screen.
      expect(screen.getByRole('region', { name: 'Castle story' })).toBe(layer);
      expect(within(layer).getByText('Hello! Let us make a picture story together.')).toBeVisible();
      // The ways back are on the stage, and the story layer is not in the way of any of them.
      const ways = within(stage()).getByRole('list', { name: 'Ways back' });
      const kinds = Array.from(ways.querySelectorAll('[data-exit-kind]'), (el) =>
        el.getAttribute('data-exit-kind'),
      );
      expect(kinds).toContain('leave');
      expect(kinds.length).toBeGreaterThan(1);
      expect(layer).not.toContainElement(ways);

      // Exit with the button, then enter again, then Escape.
      fireEvent.click(screen.getByRole('button', { name: 'Exit full screen' }));
      await screen.findByRole('button', { name: 'Full screen' });
      expect(fullscreenElement).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
      await screen.findByRole('button', { name: 'Exit full screen' });
      pressEscapeInFullscreen();
      expect(await screen.findByRole('button', { name: 'Full screen' })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
      expect(within(stage()).queryByRole('list', { name: 'Ways back' })).toBeNull();
      expect(screen.getByRole('region', { name: 'Castle story' })).toBe(layer);
    });

    it('in full screen, the guide menu is still on the stage, and closed', async () => {
      await renderWithExits('PATHFINDER');
      fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
      await screen.findByRole('button', { name: 'Exit full screen' });
      const menu = within(stage()).getByRole('button', { name: 'Castle guide' });
      expect(menu).toHaveAttribute('aria-expanded', 'false');
      fireEvent.click(menu);
      expect(
        (await screen.findAllByRole('button', { name: /go to the great library/i })).length,
      ).toBeGreaterThan(0);
    });

    it('the Writing Room door opens in the shared layer too, with its way through', async () => {
      vi.mocked(listAllWorldChanges).mockResolvedValue([
        { changeKey: 'THE_CASTLES_SECRET_DOOR_COMPLETE' },
      ] as never);
      await renderWithExits('EXPLORER');
      fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
      await screen.findByRole('button', { name: 'Exit full screen' });
      await emit((bus) => bus.emit('PlayerEnteredZone', { zoneId: 'castle-last-bookshelf' }));
      const door = await screen.findByRole('dialog', { name: 'The last bookshelf, standing ajar' });
      expect(door).toHaveClass(stageLayer.panel);
      const through = within(door).getAllByRole('link');
      expect(
        through.some((link) => /castle-writing-room/.test(link.getAttribute('href') ?? '')),
      ).toBe(true);
      expect(within(stage()).getByRole('list', { name: 'Ways back' })).toBeInTheDocument();
    });
  });
});
