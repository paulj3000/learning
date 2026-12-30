import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '../../../../../api/errors';
import { read } from '../../../../../api/parse';
import * as parse from '../../../../../api/play/parse';
import type { PlayApi } from '../../../../../api/play/playApi';
import type { AnswerOutcome, LaunchTarget } from '../../../../../api/play/types';
import { setSoundSink, type SoundCue } from '../../../../region-play/soundCues';
import { buildRegionManifest } from '../../../../region-play/regionManifest';
import { toRegionSceneModel } from '../../../../region-play/sceneModel';
import { PLAY_COPY } from '../../../../region-play/regionPlayUi';
import { AREA_COPY } from '../../../../region-play/areaPuzzleUi';
import { puzzleOutcomeJson } from '../../../../../test/firepeakFixtures';
import {
  ATTEMPT_ID,
  CHILD_A,
  CHILD_B,
  bootstrapJson,
  challengeJson,
  launchPointJson,
  launchCheckJson,
  signpostJson,
  outcomeJson,
  progressJson,
  pipsBootstrapJson,
  questJson,
  SESSION_ID,
  sessionJson,
} from '../../../../../test/playFixtures';
import type { WorldInteraction } from '../../../worldObjects';
import { WorldEngineEventBus } from '../../worldEngineEvents';
import type { LocationCompanionProps } from '../../runtime/viewExtensionRegistry';
import { SOURCE_WORLD_EXTENSIONS } from '..';
import { SOURCE_VIEW_EXTENSIONS } from '../viewExtensions';
import { RegionPlayCompanion } from './RegionPlayCompanion';
import { validateGameplayEvent, type AnyGameplayEvent } from '@lai/game-engine/contracts';
import {
  currentClaimsBinding,
  resetLocationClaimsForTests,
  setLocationClaimSink,
} from '../../runtime/gameplayClaimSink';
import { regionPlayViewExtension } from './regionPlayViewExtension';
import type { RegionPlaySceneApi } from './regionPlayScene';

const refresh = vi.fn(async () => undefined);
const navigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => navigate,
}));
vi.mock('../../../../auth/AuthContext', () => ({ useAuth: () => ({ refresh }) }));

const apis = new Map<string, PlayApi>();
vi.mock('../../../../../api/play/playApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../../api/play/playApi')>()),
  playApiFor: (childId: string) => apis.get(childId),
}));

const REGION = 'treasure-rush-cove';
const CHEST = `${REGION}:chest:cove-chest`;
const PIP = `${REGION}:talk:cove-pip`;
const bootstrap = (overrides = {}, chest = {}) =>
  read(bootstrapJson(overrides, chest), parse.regionBootstrap);
const outcome = (correct: boolean, overrides = {}) =>
  read(outcomeJson(correct, overrides), parse.answerOutcome);
const challenge = (overrides = {}) => ({
  value: read(challengeJson(overrides), parse.issuedChallenge),
  created: true,
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

/** Like the server: once a session is started, the region bootstrap reports it as open. */
function fakeApi(overrides: Partial<PlayApi> = {}): PlayApi {
  let started = false;
  return {
    getRegion: vi.fn(async () =>
      bootstrap({ quests: [questJson()], session: started ? sessionJson() : null }),
    ),
    startSession: vi.fn(async () => {
      started = true;
      return { value: read(sessionJson(), parse.session), created: true };
    }),
    getSession: vi.fn(),
    changeSession: vi.fn(async (_id, action) =>
      read(
        sessionJson(action === 'complete' ? { status: 'COMPLETED', completedAt: 'x' } : {}),
        parse.session,
      ),
    ),
    acceptQuest: vi.fn(async () => ({
      value: read(questJson({ status: 'ACTIVE', currentStageId: 'open-the-chest' }), parse.quest),
      created: true,
    })),
    requestChestChallenge: vi.fn(async () => challenge()),
    submitAnswer: vi.fn(async () => outcome(true)),
    getProgress: vi.fn(async () =>
      read({ ...progressJson(), inventory: [] }, parse.playerProgress),
    ),
    solvePuzzle: vi.fn(),
    checkLaunchPoint: vi.fn(),
    saveRegionCheckpoint: vi.fn(),
    startOverRegionSession: vi.fn(),
    collectPickup: vi.fn(),
    talkToNpc: vi.fn(async () => ({ flagsSet: [], questUpdates: [], completionRewards: [] })),
    ...overrides,
  };
}

function fakeScene(open = false) {
  const drawn = new Map([['cove-chest', open]]);
  const scene: RegionPlaySceneApi & { setChestOpen: ReturnType<typeof vi.fn> } = {
    setChestOpen: vi.fn((id: string, value: boolean) => void drawn.set(id, value)),
    isChestOpen: (id: string) => drawn.get(id),
    effects: {
      setChangeKeys: vi.fn(),
      useReturn: vi.fn(() => false),
      previewSteamCleared: vi.fn(),
      safeCheckpoint: () => null,
      subscribe: () => () => undefined,
    },
    puzzles: {
      showArrangement: vi.fn(),
      showValveTurns: vi.fn(),
      discover: vi.fn(async () => undefined),
      setVisible: vi.fn(),
    },
    setChestLock: vi.fn(),
    setPickupCollected: vi.fn(),
    setRuneNumbers: vi.fn(),
    setUnlocked: vi.fn((_unlocked: boolean) => true),
    isUnlocked: () => false,
    pressRune: vi.fn(),
    flashRunes: vi.fn(),
    reactNpc: vi.fn(),
    entityPositionReader: vi.fn(() => undefined),
    unlockPositionReader: vi.fn(() => undefined),
    listenerSource: () => ({ matrixWorld: { elements: new Array(16).fill(0) } }),
    onFrame: vi.fn(() => () => undefined),
  };
  return scene;
}

const config = buildRegionManifest(toRegionSceneModel(bootstrap()), {
  worldSlug: 'learning-adventure-island',
}).manifest.extensions[0].config;

function interaction(id: string): WorldInteraction {
  return {
    id,
    type: 'OBJECT',
    trigger: 'TAP',
    title: 't',
    targetId: 'x',
    action: { kind: 'SHOW_MESSAGE', message: 'm' },
  };
}

function props(overrides: Partial<LocationCompanionProps> = {}): LocationCompanionProps {
  return {
    childId: CHILD_A,
    regionId: REGION,
    ageBand: 'PATHFINDER',
    aiEnabled: false,
    config,
    bus: new WorldEngineEventBus(),
    sceneApi: fakeScene(),
    worldState: { worldChangeKeys: [], ownedItemIds: [], discoveryIds: [] },
    claimedInteraction: null,
    openInteraction: null,
    onCloseInteraction: vi.fn(),
    showToast: vi.fn(),
    setFocusLabel: vi.fn(),
    refreshWorld: vi.fn(async () => undefined),
    ...overrides,
  };
}

/** Renders with the chest claimed and waits for the server's challenge to show. */
async function atTheChest(api: PlayApi, extra: Partial<LocationCompanionProps> = {}) {
  apis.set(CHILD_A, api);
  const view = render(
    <RegionPlayCompanion {...props({ claimedInteraction: interaction(CHEST), ...extra })} />,
  );
  await screen.findByRole('button', { name: '5' });
  return view;
}

afterEach(() => setSoundSink(null));

/** Replaces the game's own sound sink with one that writes down the moments it is given (SM-P3). */
function listen(): SoundCue[] {
  const heard: SoundCue[] = [];
  setSoundSink((cue) => heard.push(cue));
  return heard;
}

beforeEach(() => {
  apis.clear();
  refresh.mockClear();
  navigate.mockClear();
});

describe('entering the cove', () => {
  it('starts or resumes the session once, and never accepts a quest', async () => {
    const api = fakeApi();
    apis.set(CHILD_A, api);
    const view = render(<RegionPlayCompanion {...props()} />);
    await waitFor(() => expect(api.startSession).toHaveBeenCalledTimes(1));
    view.rerender(<RegionPlayCompanion {...props()} />);
    await act(async () => undefined);
    expect(api.startSession).toHaveBeenCalledTimes(1);
    expect(api.acceptQuest).not.toHaveBeenCalled();
  });

  it('resumes an open session instead of starting another', async () => {
    const api = fakeApi({ getRegion: vi.fn(async () => bootstrap({ session: sessionJson() })) });
    apis.set(CHILD_A, api);
    render(<RegionPlayCompanion {...props()} />);
    await waitFor(() => expect(api.getRegion).toHaveBeenCalled());
    await act(async () => undefined);
    expect(api.startSession).not.toHaveBeenCalled();
  });

  it('draws a chest open when the server says it is, and only then', async () => {
    apis.set(CHILD_A, fakeApi({ getRegion: vi.fn(async () => bootstrap({}, { isOpen: true })) }));
    const scene = fakeScene(false);
    render(<RegionPlayCompanion {...props({ sceneApi: scene })} />);
    await waitFor(() => expect(scene.setChestOpen).toHaveBeenCalledWith('cove-chest', true));

    const closedApi = fakeApi();
    apis.set(CHILD_B, closedApi);
    const untouched = fakeScene(false);
    render(<RegionPlayCompanion {...props({ childId: CHILD_B, sceneApi: untouched })} />);
    await waitFor(() => expect(closedApi.startSession).toHaveBeenCalled());
    expect(untouched.setChestOpen).not.toHaveBeenCalled();
  });

  it('never ends the session because of play time, however long the visit runs', async () => {
    const api = fakeApi();
    apis.set(CHILD_A, api);
    const view = render(<RegionPlayCompanion {...props()} />);
    await waitFor(() => expect(api.startSession).toHaveBeenCalled());
    // Hours of continuous play: the companion re-renders, the session stays open.
    const realNow = Date.now();
    const now = vi.spyOn(Date, 'now');
    for (const hours of [1, 3, 8]) {
      now.mockReturnValue(realNow + hours * 60 * 60 * 1000);
      view.rerender(<RegionPlayCompanion {...props()} />);
    }
    now.mockRestore();
    expect(api.changeSession).not.toHaveBeenCalled();
    expect(api.startSession).toHaveBeenCalledTimes(1);
  });
});

describe('talking to Pip', () => {
  it('shows Pip’s offer from the server and accepts only when the child says yes', async () => {
    const api = fakeApi();
    apis.set(CHILD_A, api);
    render(<RegionPlayCompanion {...props({ claimedInteraction: interaction(PIP) })} />);
    const dialog = await screen.findByRole('dialog', { name: 'Pirate Pip' });
    expect(dialog).toHaveTextContent(
      'Find the treasure chest in the cove and open it with a number puzzle.',
    );
    expect(api.acceptQuest).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, I will help!' }));
    await waitFor(() =>
      expect(api.acceptQuest).toHaveBeenCalledWith('treasure-rush-cove', expect.any(AbortSignal)),
    );
    expect(await screen.findByText(/Quest accepted!/)).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Treasure Rush' })).toHaveTextContent(
      'Open the treasure chest in the cove',
    );
  });

  it('sends one request for a double-tapped accept', async () => {
    const pending = deferred<Awaited<ReturnType<PlayApi['acceptQuest']>>>();
    const api = fakeApi({ acceptQuest: vi.fn(() => pending.promise) });
    apis.set(CHILD_A, api);
    render(<RegionPlayCompanion {...props({ claimedInteraction: interaction(PIP) })} />);
    const accept = await screen.findByRole('button', { name: 'Yes, I will help!' });
    await waitFor(() => expect(api.startSession).toHaveBeenCalled());
    await act(async () => {
      accept.click();
      accept.click();
    });
    expect(api.acceptQuest).toHaveBeenCalledTimes(1);
    await act(async () =>
      pending.resolve({
        value: read(questJson({ status: 'ACTIVE', currentStageId: 'open-the-chest' }), parse.quest),
        created: true,
      }),
    );
  });

  it('shows an accepted quest as in progress and a finished one as done on a later visit', async () => {
    const active = questJson({ status: 'ACTIVE', currentStageId: 'open-the-chest' });
    apis.set(CHILD_A, fakeApi({ getRegion: vi.fn(async () => bootstrap({ quests: [active] })) }));
    const view = render(
      <RegionPlayCompanion {...props({ claimedInteraction: interaction(PIP) })} />,
    );
    expect(
      await screen.findByText('The treasure is waiting for you. Here is what to do.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Quest accepted!/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Yes, I will help!' })).not.toBeInTheDocument();
    view.unmount();

    const done = questJson({
      status: 'COMPLETED',
      currentStageId: 'open-the-chest',
      completedAt: '2026-10-24T18:02:41Z',
      stages: [
        {
          ...questJson().stages[0],
          complete: true,
          objectives: [{ ...questJson().stages[0].objectives[0], complete: true }],
        },
      ],
    });
    apis.set(CHILD_B, fakeApi({ getRegion: vi.fn(async () => bootstrap({ quests: [done] })) }));
    render(
      <RegionPlayCompanion
        {...props({ childId: CHILD_B, claimedInteraction: interaction(PIP) })}
      />,
    );
    expect(
      await screen.findByText('You found the treasure! Thank you, friend.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Treasure Rush' })).toHaveTextContent('Done');
  });

  // TR-D9: Pip gives two quests in the cove (Pip's Missing Treasure and Pirate's Leap). Accepting
  // one must confirm it and show its steps, not jump straight to the other offer.
  const leap = (overrides: Record<string, unknown> = {}) =>
    questJson({
      questId: 'pirates-leap',
      title: "Pirate's Leap",
      summary: 'Pip hid a secret treasure beyond the old pirate training course.',
      stages: [
        {
          id: 'find-the-secret-treasure',
          title: 'Find the secret treasure',
          complete: false,
          objectives: [
            {
              id: 'pirates-leap-open-chest',
              label: "Open Pip's secret treasure",
              optional: false,
              complete: false,
            },
          ],
        },
      ],
      ...overrides,
    });

  it('confirms the quest the child accepted when Pip has a second quest to offer', async () => {
    let accepted = false;
    const api = fakeApi({
      getRegion: vi.fn(async () =>
        bootstrap({
          quests: [
            accepted
              ? questJson({ status: 'ACTIVE', currentStageId: 'open-the-chest' })
              : questJson(),
            leap(),
          ],
        }),
      ),
      acceptQuest: vi.fn(async () => {
        accepted = true;
        return {
          value: read(
            questJson({ status: 'ACTIVE', currentStageId: 'open-the-chest' }),
            parse.quest,
          ),
          created: true,
        };
      }),
    });
    apis.set(CHILD_A, api);
    render(<RegionPlayCompanion {...props({ claimedInteraction: interaction(PIP) })} />);
    const dialog = await screen.findByRole('dialog', { name: 'Pirate Pip' });
    expect(dialog).toHaveTextContent('Find the treasure chest in the cove');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, I will help!' }));
    await waitFor(() =>
      expect(api.acceptQuest).toHaveBeenCalledWith('treasure-rush-cove', expect.any(AbortSignal)),
    );
    expect(await screen.findByText(/Quest accepted!/)).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Treasure Rush' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keep exploring' })).toBeInTheDocument();
    expect(screen.queryByText(/secret treasure beyond/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Yes, I will help!' })).not.toBeInTheDocument();
  });

  it('keeps showing the quest in progress, not the second offer, on a later visit', async () => {
    const active = questJson({ status: 'ACTIVE', currentStageId: 'open-the-chest' });
    apis.set(
      CHILD_A,
      fakeApi({ getRegion: vi.fn(async () => bootstrap({ quests: [active, leap()] })) }),
    );
    render(<RegionPlayCompanion {...props({ claimedInteraction: interaction(PIP) })} />);
    expect(
      await screen.findByText('The treasure is waiting for you. Here is what to do.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/secret treasure beyond/)).not.toBeInTheDocument();
  });

  it('offers the second quest once the first is finished', async () => {
    const done = questJson({ status: 'COMPLETED', completedAt: '2026-10-24T18:02:41Z' });
    apis.set(
      CHILD_A,
      fakeApi({ getRegion: vi.fn(async () => bootstrap({ quests: [done, leap()] })) }),
    );
    render(<RegionPlayCompanion {...props({ claimedInteraction: interaction(PIP) })} />);
    const dialog = await screen.findByRole('dialog', { name: 'Pirate Pip' });
    expect(await within(dialog).findByText(/secret treasure beyond/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Yes, I will help!' })).toBeInTheDocument();
  });

  it('says hello when Pip has nothing to offer', async () => {
    apis.set(CHILD_A, fakeApi({ getRegion: vi.fn(async () => bootstrap({ quests: [] })) }));
    render(<RegionPlayCompanion {...props({ claimedInteraction: interaction(PIP) })} />);
    expect(await screen.findByText('Ahoy! Enjoy the cove.')).toBeInTheDocument();
  });
});

describe('the chest', () => {
  it('asks the server for the challenge and shows its picture, question, and choices', async () => {
    const api = fakeApi();
    await atTheChest(api);
    expect(api.requestChestChallenge).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('img', { name: '2 coins and 3 coins more.' })).toBeInTheDocument();
    expect(screen.getByText('How many coins are there altogether?')).toBeInTheDocument();
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(
      expect.arrayContaining(['3', '4', '5', '6']),
    );
  });

  it('takes a typed answer for a number-input challenge', async () => {
    const typed = challenge({
      challenge: {
        skillId: 'subtraction-within-ten',
        operation: 'SUBTRACT',
        operands: [7, 3],
        responseMode: 'NUMBER_INPUT',
        choices: [],
      },
    });
    const api = fakeApi({
      requestChestChallenge: vi.fn(async () => typed),
      submitAnswer: vi.fn(async () => outcome(false)),
    });
    apis.set(CHILD_A, api);
    render(<RegionPlayCompanion {...props({ claimedInteraction: interaction(CHEST) })} />);
    const input = await screen.findByLabelText('Your answer');
    expect(screen.getByText('How many coins are left?')).toBeInTheDocument();
    const open = screen.getByRole('button', { name: 'Open it!' });
    expect(open).toBeDisabled();
    await userEvent.type(input, '4');
    await userEvent.click(open);
    await waitFor(() =>
      expect(api.submitAnswer).toHaveBeenCalledWith(
        typed.value.attemptId,
        { answer: 4, hintLevel: 0 },
        expect.any(AbortSignal),
      ),
    );
  });

  it('gives a hint that never says the answer, and reports how many were used', async () => {
    const api = fakeApi();
    await atTheChest(api);
    await userEvent.click(screen.getByRole('button', { name: 'Help me' }));
    expect(screen.getByText('Count the first pile of coins.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    await waitFor(() =>
      expect(api.submitAnswer).toHaveBeenCalledWith(
        expect.any(String),
        { answer: 5, hintLevel: 1 },
        expect.any(AbortSignal),
      ),
    );
  });

  it('without bank hints, opens the authored hints one at a time, then stops offering more', async () => {
    const api = fakeApi();
    await atTheChest(api);
    expect(screen.queryByText('Count the first pile of coins.')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Help me' }));
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Count the first pile of coins.',
    ]);
    await userEvent.click(screen.getByRole('button', { name: 'Help me' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Help me' })).not.toBeInTheDocument();
  });

  it("shows a bank question's reviewed hint only when asked, and still lets the server grade (LAI-AI-22)", async () => {
    const bankHint = 'Count the first pile, then keep counting the second pile.';
    const api = fakeApi({
      requestChestChallenge: vi.fn(async () => challenge({ hints: [bankHint] })),
    });
    await atTheChest(api);
    // Nothing is shown until the child asks: no timer, no automatic hint.
    expect(screen.queryByText(bankHint)).not.toBeInTheDocument();
    const help = screen.getByRole('button', { name: 'Help me' });
    expect(help).toBeEnabled();
    await userEvent.click(help);
    const hint = screen.getByText(bankHint);
    // Read aloud by assistive technology as it appears.
    expect(hint.closest('ol')).toHaveAttribute('aria-live', 'polite');
    // The bank hint replaces the authored strategy hints; the ladder has one rung.
    expect(screen.queryByText('Count the first pile of coins.')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Help me' })).not.toBeInTheDocument();
    // Every choice is still offered; using a hint never removes or marks one.
    for (const choice of ['3', '4', '5', '6']) {
      expect(screen.getByRole('button', { name: choice })).toBeEnabled();
    }
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    await waitFor(() =>
      expect(api.submitAnswer).toHaveBeenCalledWith(
        expect.any(String),
        { answer: 5, hintLevel: 1 },
        expect.any(AbortSignal),
      ),
    );
  });

  it('opens several bank hints one per request, in order', async () => {
    const api = fakeApi({
      requestChestChallenge: vi.fn(async () =>
        challenge({ hints: ['First look at each pile.', 'Then count every coin once.'] }),
      ),
    });
    await atTheChest(api);
    await userEvent.click(screen.getByRole('button', { name: 'Help me' }));
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'First look at each pile.',
    ]);
    await userEvent.click(screen.getByRole('button', { name: 'Help me' }));
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'First look at each pile.',
      'Then count every coin once.',
    ]);
    expect(screen.queryByRole('button', { name: 'Help me' })).not.toBeInTheDocument();
  });

  it('falls back to the authored hints when the hints field is malformed', async () => {
    const api = fakeApi({
      requestChestChallenge: vi.fn(async () => challenge({ hints: [7, null, ''] })),
    });
    await atTheChest(api);
    await userEvent.click(screen.getByRole('button', { name: 'Help me' }));
    expect(screen.getByText('Count the first pile of coins.')).toBeInTheDocument();
  });

  it('cheers a wrong answer on and offers another challenge from the server', async () => {
    const api = fakeApi({ submitAnswer: vi.fn(async () => outcome(false)) });
    await atTheChest(api);
    await userEvent.click(screen.getByRole('button', { name: '4' }));
    expect(
      await screen.findByText('Not quite. The lock is still shut. Let us try another one!'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Golden Doubloon')).not.toBeInTheDocument();
    vi.mocked(api.requestChestChallenge).mockResolvedValueOnce(
      challenge({ attemptId: 'attempt-2', attemptNumber: 2 }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: '5' })).toBeInTheDocument();
    expect(api.requestChestChallenge).toHaveBeenCalledTimes(2);
  });

  it('sends a double-tapped answer once and disables the choices while checking', async () => {
    const pending = deferred<AnswerOutcome>();
    const api = fakeApi({ submitAnswer: vi.fn(() => pending.promise) });
    await atTheChest(api);
    const five = screen.getByRole('button', { name: '5' });
    await act(async () => {
      five.click();
      five.click();
    });
    expect(api.submitAnswer).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: '5' })).toBeDisabled();
    expect(screen.getByText('Checking...')).toBeInTheDocument();
    await act(async () => pending.resolve(outcome(false)));
  });

  it('shows no reward, open chest, or quest change before the server confirms', async () => {
    const pending = deferred<AnswerOutcome>();
    const scene = fakeScene(false);
    const api = fakeApi({ submitAnswer: vi.fn(() => pending.promise) });
    await atTheChest(api, { sceneApi: scene });
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    expect(screen.queryByText('Golden Doubloon')).not.toBeInTheDocument();
    expect(scene.setChestOpen).not.toHaveBeenCalled();
    await act(async () => pending.resolve(outcome(false)));
    expect(screen.queryByText('Golden Doubloon')).not.toBeInTheDocument();
    expect(scene.setChestOpen).not.toHaveBeenCalled();
  });

  it('on the server’s yes: opens the chest in the world, reveals the doubloon, and completes the quest', async () => {
    const scene = fakeScene(false);
    const api = fakeApi();
    await atTheChest(api, { sceneApi: scene });
    vi.mocked(api.getRegion).mockResolvedValue(
      bootstrap(
        {
          session: sessionJson(),
          quests: [questJson({ status: 'COMPLETED', currentStageId: 'open-the-chest' })],
        },
        { isOpen: true },
      ),
    );
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    const reveal = await screen.findByRole('dialog', { name: 'Click! The chest is open!' });
    expect(reveal).toHaveTextContent('Golden Doubloon');
    expect(reveal).toHaveTextContent('You opened the chest and found a Golden Doubloon!');
    expect(reveal).toHaveTextContent('Quest complete! Treasure Rush');
    await waitFor(() => expect(scene.setChestOpen).toHaveBeenCalledWith('cove-chest', true));
    await waitFor(() => expect(api.getProgress).toHaveBeenCalledTimes(2)); // refreshed after the reward
  });

  it('reveals the reward once, and never for a replayed answer', async () => {
    const onCloseInteraction = vi.fn();
    const api = fakeApi();
    const view = await atTheChest(api, { onCloseInteraction });
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    await screen.findByRole('dialog', { name: 'Click! The chest is open!' });
    await userEvent.click(screen.getByRole('button', { name: 'Keep exploring' }));
    expect(onCloseInteraction).toHaveBeenCalled();
    view.rerender(
      <RegionPlayCompanion {...props({ claimedInteraction: null, onCloseInteraction })} />,
    );
    await act(async () => undefined);
    expect(
      screen.queryByRole('dialog', { name: 'Click! The chest is open!' }),
    ).not.toBeInTheDocument();
  });

  it('sounds a gentle retry once for a wrong answer, and nothing else (SM-P3-06)', async () => {
    const api = fakeApi({ submitAnswer: vi.fn(async () => outcome(false)) });
    const view = await atTheChest(api);
    const heard = listen();
    await userEvent.click(screen.getByRole('button', { name: '4' }));
    await screen.findByText('Not quite. The lock is still shut. Let us try another one!');
    view.rerender(<RegionPlayCompanion {...props({ claimedInteraction: interaction(CHEST) })} />);
    await act(async () => undefined);
    expect(heard).toEqual(['answerRetry']);
  });

  it('tells the sound where the chest is, so it can be heard from there (SM-P7)', async () => {
    const api = fakeApi();
    await atTheChest(api);
    const places: Array<[SoundCue, unknown]> = [];
    setSoundSink((cue, at) => places.push([cue, at]));
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    await screen.findByRole('dialog', { name: 'Click! The chest is open!' });
    const open = places.find(([cue]) => cue === 'chestOpen');
    expect(open?.[1]).toEqual({ entityId: 'cove-chest' });
    // Feedback stays flat: it is not given a place.
    expect(places.find(([cue]) => cue === 'answerRight')?.[1]).toBeUndefined();
  });

  it('sounds the right answer and the open chest only after the server says yes, once (SM-P3-04, 06)', async () => {
    const api = fakeApi();
    const view = await atTheChest(api);
    const heard = listen();
    expect(heard).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    await screen.findByRole('dialog', { name: 'Click! The chest is open!' });
    view.rerender(<RegionPlayCompanion {...props({ claimedInteraction: interaction(CHEST) })} />);
    await act(async () => undefined);
    // The default server answer also finishes the quest, so that moment follows, once.
    expect(heard).toEqual(['answerRight', 'chestOpen', 'questComplete']);
  });

  it('shows nothing celebratory when the server refuses a replay', async () => {
    const api = fakeApi({
      submitAnswer: vi.fn(async () => {
        throw new ApiError('conflict', { status: 409, code: 'attempt_already_answered' });
      }),
    });
    await atTheChest(api);
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    // Loads, re-reads once the session starts (its pinned content, LAI-0813), then re-reads the
    // truth after the refused replay.
    await waitFor(() => expect(api.getRegion).toHaveBeenCalledTimes(3));
    expect(screen.queryByText('Golden Doubloon')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('dialog', { name: 'Click! The chest is open!' }),
    ).not.toBeInTheDocument();
  });

  it('says an open chest is open, and asks for nothing', async () => {
    const api = fakeApi({ getRegion: vi.fn(async () => bootstrap({}, { isOpen: true })) });
    apis.set(CHILD_A, api);
    render(<RegionPlayCompanion {...props({ claimedInteraction: interaction(CHEST) })} />);
    expect(await screen.findByText('This chest is already open.')).toBeInTheDocument();
    await act(async () => undefined);
    expect(api.requestChestChallenge).not.toHaveBeenCalled();
  });

  it('says a chest with no challenge for this child is not ready', async () => {
    const api = fakeApi({
      getRegion: vi.fn(async () => bootstrap({}, { challengeAvailable: false })),
    });
    apis.set(CHILD_A, api);
    render(<RegionPlayCompanion {...props({ claimedInteraction: interaction(CHEST) })} />);
    expect(
      await screen.findByText('This chest is not ready yet. Come back soon!'),
    ).toBeInTheDocument();
    expect(api.requestChestChallenge).not.toHaveBeenCalled();
  });

  it('explains a failed request calmly and lets the child try again', async () => {
    const api = fakeApi({
      requestChestChallenge: vi
        .fn()
        .mockRejectedValueOnce(new ApiError('unavailable', { status: 503 }))
        .mockResolvedValue(challenge()),
    });
    apis.set(CHILD_A, api);
    render(<RegionPlayCompanion {...props({ claimedInteraction: interaction(CHEST) })} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That did not work. Let us try that again.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Try that again' }));
    expect(await screen.findByRole('button', { name: '5' })).toBeInTheDocument();
  });

  it('hands an expired sign-in to the app and asks for a grown-up', async () => {
    const api = fakeApi({
      requestChestChallenge: vi.fn(async () => {
        throw new ApiError('unauthenticated', { status: 401 });
      }),
    });
    apis.set(CHILD_A, api);
    render(<RegionPlayCompanion {...props({ claimedInteraction: interaction(CHEST) })} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Please ask a grown-up to sign in again.',
    );
    expect(refresh).toHaveBeenCalled();
  });
});

describe('panels and the keyboard', () => {
  it('focuses the panel heading, closes on Escape, and keeps movement keys from walking away', async () => {
    const onCloseInteraction = vi.fn();
    const keys: string[] = [];
    const listener = (event: KeyboardEvent) => keys.push(event.key);
    window.addEventListener('keydown', listener);
    try {
      await atTheChest(fakeApi(), { onCloseInteraction });
      expect(screen.getByRole('heading', { name: 'Treasure chest' })).toHaveFocus();
      await userEvent.keyboard('w{ArrowUp}e{Enter}');
      expect(keys).toEqual([]);
      await userEvent.keyboard('{Escape}');
      expect(onCloseInteraction).toHaveBeenCalled();
    } finally {
      window.removeEventListener('keydown', listener);
    }
  });

  it('does not trap focus: Tab moves on through the panel and out', async () => {
    await atTheChest(fakeApi());
    await userEvent.tab();
    expect(document.activeElement?.tagName).toBe('BUTTON');
  });
});

describe('the backpack', () => {
  it('shows the server’s inventory and quests, read through the progress API', async () => {
    const api = fakeApi({
      getProgress: vi.fn(async () => read(progressJson(), parse.playerProgress)),
    });
    apis.set(CHILD_A, api);
    render(<RegionPlayCompanion {...props()} />);
    const button = await screen.findByRole('button', { name: /Backpack/ });
    await waitFor(() => expect(button).toHaveTextContent('1'));
    await userEvent.click(button);
    const dialog = await screen.findByRole('dialog', { name: 'My backpack' });
    expect(dialog).toHaveTextContent('Golden Doubloon');
    expect(dialog).toHaveTextContent('Treasure Rush');
    expect(dialog).toHaveTextContent('Done');
  });

  it('says so when the backpack is empty', async () => {
    apis.set(CHILD_A, fakeApi());
    render(<RegionPlayCompanion {...props()} />);
    await userEvent.click(await screen.findByRole('button', { name: /Backpack/ }));
    expect(
      await screen.findByText('Nothing here yet. Open a chest to find treasure!'),
    ).toBeInTheDocument();
  });
});

describe('objective and hint (TR-12)', () => {
  it('puts the objective in the HUD from the server quest state, and gives the cue back on leaving', async () => {
    const setQuestCue = vi.fn();
    apis.set(CHILD_A, fakeApi());
    const view = render(<RegionPlayCompanion {...props({ setQuestCue })} />);
    await waitFor(() =>
      expect(setQuestCue).toHaveBeenLastCalledWith('Talk to Pirate Pip to start an adventure'),
    );
    view.unmount();
    expect(setQuestCue).toHaveBeenLastCalledWith(null);
  });

  it('shows the current stage, with a count only when it has more than one objective (TR-14)', async () => {
    const setQuestCue = vi.fn();
    apis.set(
      CHILD_A,
      fakeApi({
        getRegion: vi.fn(async () =>
          bootstrap({
            quests: [questJson({ status: 'ACTIVE', currentStageId: 'open-the-chest' })],
          }),
        ),
      }),
    );
    render(<RegionPlayCompanion {...props({ setQuestCue })} />);
    await waitFor(() => expect(setQuestCue).toHaveBeenLastCalledWith('Open the treasure chest'));
  });

  it('shows a hint only when asked, and puts it away', async () => {
    apis.set(CHILD_A, fakeApi());
    render(<RegionPlayCompanion {...props()} />);
    const hint = await screen.findByRole('button', { name: 'Hint' });
    await waitFor(() => expect(hint).toHaveAttribute('aria-expanded', 'false'));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await userEvent.click(hint);
    expect(await screen.findByRole('status')).toHaveTextContent(/Walk up to Pirate Pip/);
    await userEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('puts its controls in the stage slot when the view offers one, so they stay in full screen (TR-13)', async () => {
    const slot = document.createElement('div');
    document.body.append(slot);
    apis.set(CHILD_A, fakeApi());
    render(<RegionPlayCompanion {...props({ hudSlot: slot })} />);
    const hint = await screen.findByRole('button', { name: 'Hint' });
    expect(slot).toContainElement(hint);
    expect(slot).toContainElement(screen.getByRole('button', { name: /Backpack/ }));
    await userEvent.click(hint);
    expect(slot).toContainElement(await screen.findByRole('status'));
    slot.remove();
  });

  it('puts the Sound button in the stage slot, opens the mix controls and closes them (SM-P5)', async () => {
    const slot = document.createElement('div');
    document.body.append(slot);
    apis.set(CHILD_A, fakeApi());
    render(<RegionPlayCompanion {...props({ hudSlot: slot })} />);
    const sound = await screen.findByRole('button', { name: 'Sound' });
    expect(slot).toContainElement(sound);
    await userEvent.click(sound);
    const panel = await screen.findByRole('dialog', { name: 'Sound' });
    expect(within(panel).getByRole('slider', { name: 'Music' })).toBeInTheDocument();
    expect(within(panel).getByRole('slider', { name: 'Everything' })).toBeInTheDocument();
    // The game controls give way while it is open, and return when it closes.
    expect(screen.queryByRole('button', { name: 'Hint' })).not.toBeInTheDocument();
    await userEvent.click(within(panel).getByRole('button', { name: 'Close' }));
    expect(await screen.findByRole('button', { name: 'Hint' })).toBeInTheDocument();
    slot.remove();
  });

  it('hides the hint button while a panel is open', async () => {
    await atTheChest(fakeApi());
    expect(screen.queryByRole('button', { name: 'Hint' })).not.toBeInTheDocument();
  });
});

describe('switching children', () => {
  it('starts fresh for the new child, with nothing carried over', async () => {
    const apiA = fakeApi();
    const apiB = fakeApi({ getRegion: vi.fn(async () => bootstrap({}, { isOpen: true })) });
    apis.set(CHILD_A, apiA);
    apis.set(CHILD_B, apiB);
    const view = await atTheChest(apiA);
    view.rerender(
      <RegionPlayCompanion
        {...props({ childId: CHILD_B, claimedInteraction: interaction(CHEST) })}
      />,
    );
    expect(await screen.findByText('This chest is already open.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '5' })).not.toBeInTheDocument();
    await waitFor(() => expect(apiB.startSession).toHaveBeenCalled());
  });
});

describe('region-play registration', () => {
  it('is registered as both a scene and a view extension', () => {
    expect(SOURCE_WORLD_EXTENSIONS.get('region-play')).toBeDefined();
    expect(SOURCE_VIEW_EXTENSIONS.get('region-play')).toBe(regionPlayViewExtension);
  });

  it('claims only the interactions its binding names', () => {
    const context = { ageBand: 'SPROUT' as const, config };
    expect(regionPlayViewExtension.claimsInteraction(interaction(CHEST), context)).toBe(true);
    expect(
      regionPlayViewExtension.claimsInteraction(interaction('pirate-builder-bay:toolbox'), context),
    ).toBe(false);
    expect(
      regionPlayViewExtension.claimsInteraction(interaction(CHEST), { ...context, config: {} }),
    ).toBe(false);
  });
});

describe('beginning an adventure from the cove (ADR-041)', () => {
  const SIGNPOST = `${REGION}:launch:cove-bridge-signpost`;
  const withSignpost = (overrides: Record<string, unknown> = {}) =>
    bootstrap({
      objects: [signpostJson()],
      launchPoints: [launchPointJson()],
      ...overrides,
    });
  const launchConfig = buildRegionManifest(toRegionSceneModel(withSignpost()), {
    worldSlug: 'learning-adventure-island',
  }).manifest.extensions[0].config;

  function launchApi(overrides: Partial<PlayApi> = {}) {
    return fakeApi({
      getRegion: vi.fn(async () => withSignpost()),
      checkLaunchPoint: vi.fn(async () => read(launchCheckJson(), parse.launchTarget)),
      ...overrides,
    });
  }

  it('asks the server to check it (never to start it), then goes to the adventure with a way back here', async () => {
    const api = launchApi();
    apis.set(CHILD_A, api);
    render(
      <RegionPlayCompanion
        {...props({ config: launchConfig, claimedInteraction: interaction(SIGNPOST) })}
      />,
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Help Pip repair the Moonlight Bridge' }),
    );
    expect(api.checkLaunchPoint).toHaveBeenCalledWith(
      REGION,
      'signpost-repair-the-moonlight-bridge',
    );
    expect(navigate).toHaveBeenCalledWith(
      `/island/${CHILD_A}/locations/pirate-builder-bay/adventures/repair-the-moonlight-bridge` +
        `?returnTo=${encodeURIComponent(`/island/${CHILD_A}/explore/${REGION}`)}`,
    );
    expect(screen.getByText('The sign points to the broken bridge.')).toBeInTheDocument();
  });

  it('sends one request for a double tap', async () => {
    let finish: () => void = () => undefined;
    const api = launchApi({
      checkLaunchPoint: vi.fn(
        () =>
          new Promise<LaunchTarget>((resolve) => {
            finish = () => resolve(read(launchCheckJson(), parse.launchTarget));
          }),
      ),
    });
    apis.set(CHILD_A, api);
    render(
      <RegionPlayCompanion
        {...props({ config: launchConfig, claimedInteraction: interaction(SIGNPOST) })}
      />,
    );
    const button = await screen.findByRole('button', {
      name: 'Help Pip repair the Moonlight Bridge',
    });
    await userEvent.click(button);
    await userEvent.click(button);
    expect(api.checkLaunchPoint).toHaveBeenCalledTimes(1);
    await act(async () => finish());
  });

  it('stays in the cove and says so calmly when the server refuses', async () => {
    const api = launchApi({
      checkLaunchPoint: vi.fn(async () => {
        throw new ApiError('conflict', { code: 'content_unavailable' });
      }),
    });
    apis.set(CHILD_A, api);
    render(
      <RegionPlayCompanion
        {...props({ config: launchConfig, claimedInteraction: interaction(SIGNPOST) })}
      />,
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Help Pip repair the Moonlight Bridge' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This adventure is not ready right now. Keep exploring!',
    );
    expect(navigate).not.toHaveBeenCalled();
  });

  it('lets an NPC offer an adventure next to its quest', async () => {
    const api = launchApi({
      getRegion: vi.fn(async () =>
        bootstrap({ launchPoints: [launchPointJson({ entityId: 'cove-pip', objectKind: 'NPC' })] }),
      ),
    });
    apis.set(CHILD_A, api);
    render(<RegionPlayCompanion {...props({ claimedInteraction: interaction(PIP) })} />);
    await userEvent.click(
      await screen.findByRole('button', { name: 'Help Pip repair the Moonlight Bridge' }),
    );
    expect(api.checkLaunchPoint).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalled();
  });
});

describe("Pip's Missing Treasure (TR-14)", () => {
  const PEDESTAL = `${REGION}:chest:cove-ruins-pedestal`;
  const BEACH = `${REGION}:chest:cove-beach-chest`;
  const KEY = `${REGION}:pickup:cove-brass-key`;
  const STONE = (n: number) => `${REGION}:rune:cove-rune-stone-${n}`;
  const pips = (chests: Record<string, Record<string, unknown>> = {}) =>
    read(pipsBootstrapJson({ session: sessionJson() }, chests), parse.regionBootstrap);
  const pipsConfig = buildRegionManifest(toRegionSceneModel(pips()), {
    worldSlug: 'learning-adventure-island',
  }).manifest.extensions[0].config;
  const unlocked = { 'cove-ruins-pedestal': { locked: false, lockReason: null } };
  const keyItem = {
    itemId: 'old-brass-key',
    displayName: 'Old Brass Key',
    description: 'A heavy key.',
    category: 'QUEST_ITEM' as const,
    assetId: '',
    setId: null,
    journal: null,
  };
  const puzzle = (overrides = {}) =>
    challenge({
      targetEntityId: 'cove-ruins-pedestal',
      challenge: {
        skillId: 'addition-within-ten',
        operation: 'ADD',
        operands: [3, 4],
        responseMode: 'CHOICE',
        choices: [6, 7, 9],
      },
      ...overrides,
    });

  function playing(api: PlayApi, extra: Partial<LocationCompanionProps> = {}) {
    apis.set(CHILD_A, api);
    return props({ config: pipsConfig, ...extra });
  }

  it('tells the server each time the child talks to Pip, and nothing else', async () => {
    const api = fakeApi({ getRegion: vi.fn(async () => pips()) });
    const talk = interaction(PIP); // one visit: the view keeps the same claimed interaction
    const view = render(<RegionPlayCompanion {...playing(api, { claimedInteraction: talk })} />);
    await waitFor(() =>
      expect(api.talkToNpc).toHaveBeenCalledWith(SESSION_ID, 'cove-pip', expect.any(AbortSignal)),
    );
    expect(await screen.findByText(/Follow the flowers in the grove!/)).toBeInTheDocument();
    view.rerender(<RegionPlayCompanion {...playing(api, { claimedInteraction: talk })} />);
    await act(async () => undefined);
    expect(api.talkToNpc).toHaveBeenCalledTimes(1);
  });

  it('brings the finale when the server says returning to Pip completed the quest', async () => {
    const api = fakeApi({
      getRegion: vi.fn(async () => pips()),
      talkToNpc: vi.fn(async () => ({
        flagsSet: ['cove-treasure-returned'],
        questUpdates: [
          {
            questId: 'pips-missing-treasure',
            status: 'COMPLETED' as const,
            currentStageId: 'return-to-pip',
            justCompleted: true,
            newlyCompletedObjectiveIds: ['cove-return-to-pip'],
          },
        ],
        completionRewards: [
          {
            ruleId: 'reward-pips',
            items: [
              {
                ...keyItem,
                itemId: 'treasure-cove-explorer',
                displayName: 'Treasure Cove Explorer Badge',
                category: 'KEEPSAKE' as const,
              },
            ],
            message: 'You are a Treasure Cove Explorer!',
          },
        ],
      })),
    });
    render(<RegionPlayCompanion {...playing(api, { claimedInteraction: interaction(PIP) })} />);
    const finale = await screen.findByRole('dialog', { name: 'You found all my treasure!' });
    expect(finale).toHaveTextContent('Treasure Cove Explorer Badge');
    expect(finale).toHaveTextContent('You are a Treasure Cove Explorer!');
  });

  it('sounds the quest-complete moment once for the finale (SM-P3-06)', async () => {
    const api = fakeApi({
      getRegion: vi.fn(async () => pips()),
      talkToNpc: vi.fn(async () => ({
        flagsSet: [],
        questUpdates: [
          {
            questId: 'pips-missing-treasure',
            status: 'COMPLETED' as const,
            currentStageId: 'return-to-pip',
            justCompleted: true,
            newlyCompletedObjectiveIds: [],
          },
        ],
        completionRewards: [],
      })),
    });
    const claimed = interaction(PIP);
    const view = render(<RegionPlayCompanion {...playing(api, { claimedInteraction: claimed })} />);
    const heard = listen();
    await screen.findByRole('dialog', { name: 'You found all my treasure!' });
    view.rerender(<RegionPlayCompanion {...playing(api, { claimedInteraction: claimed })} />);
    await act(async () => undefined);
    expect(heard).toEqual(['questComplete']);
  });

  it('records a touched doubloon quietly, once, and counts it (TR2-06)', async () => {
    const coin = {
      entityId: 'cc-doubloon-01',
      label: 'Doubloon',
      x: 2,
      z: 2,
      elevation: 0.3,
      rotationY: 0,
      scale: 1,
      assetId: '',
      placeholder: { width: 0.3, height: 0.3, depth: 0.05 },
      kind: 'COLLECTIBLE',
      interactionId: '',
      pickup: true,
      collected: false,
      doubloon: true,
    };
    let found = 0;
    const region = () => {
      const json = pipsBootstrapJson({ session: sessionJson() });
      return read(
        {
          ...json,
          objects: [...json.objects, { ...coin, collected: found > 0 }],
          doubloons: { found, total: 1 },
        },
        parse.regionBootstrap,
      );
    };
    const api = fakeApi({
      getRegion: vi.fn(async () => region()),
      collectPickup: vi.fn(async () => {
        found = 1;
        return {
          value: {
            entityId: coin.entityId,
            pickedUp: true,
            collected: true,
            newItems: [],
            rewardMessage: null,
            questUpdates: [],
            completionRewards: [],
          },
          created: true,
        };
      }),
    });
    const bus = new WorldEngineEventBus();
    const sceneApi = fakeScene();
    render(<RegionPlayCompanion {...playing(api, { bus, sceneApi })} />);
    expect(await screen.findByText('Doubloons: 0 of 1')).toBeInTheDocument();
    const heard = listen(); // after mount: the companion's own audio registers a sink first
    await act(async () => {
      bus.emit('CollectiblePickedUp', { entityId: coin.entityId });
      bus.emit('CollectiblePickedUp', { entityId: coin.entityId });
      bus.emit('CollectiblePickedUp', { entityId: 'cove-brass-key' }); // not a doubloon
    });
    expect(await screen.findByText('Doubloons: 1 of 1')).toBeInTheDocument();
    expect(heard.filter((cue) => cue === 'doubloonCollect')).toHaveLength(1);
    expect(api.collectPickup).toHaveBeenCalledTimes(1);
    expect(api.collectPickup).toHaveBeenCalledWith(
      SESSION_ID,
      coin.entityId,
      expect.any(AbortSignal),
    );
    expect(screen.queryByRole('dialog', { name: 'You found something!' })).toBeNull();
  });

  it('on the stage, counts doubloons beside the backpack without adding a row (#197)', async () => {
    const withCount = (total: number) => {
      const json = pipsBootstrapJson({ session: sessionJson() });
      return read({ ...json, doubloons: { found: 0, total } }, parse.regionBootstrap);
    };
    const rows = async (total: number) => {
      const slot = document.createElement('div');
      document.body.append(slot);
      const api = fakeApi({ getRegion: vi.fn(async () => withCount(total)) });
      const view = render(<RegionPlayCompanion {...playing(api, { hudSlot: slot })} />);
      await waitFor(() => expect(api.getRegion).toHaveBeenCalled());
      const counter = total > 0 ? await screen.findByText(/Doubloons:/) : null;
      const backpack = await screen.findByRole('button', { name: /Backpack/ });
      const count = slot.children.length;
      if (counter) {
        expect(counter.parentElement).toBe(backpack.parentElement);
        // A status, not a control: it uses the stage class, which lets a click pass through.
        expect(counter.className).toMatch(/stageDoubloonCount/);
        expect(counter.closest('button')).toBeNull();
      }
      view.unmount();
      slot.remove();
      return { count, counter: Boolean(counter) };
    };
    const without = await rows(0);
    const withCoins = await rows(20);
    expect(without.counter).toBe(false);
    expect(withCoins.counter).toBe(true);
    expect(withCoins.count).toBe(without.count);
  });

  it('the stage doubloon count never takes a click from the camera View button (#197)', () => {
    const css = readFileSync(
      resolve(
        process.cwd(),
        'src/features/island-map/three/extensions/regionPlay/ui/RegionPlayPanels.module.css',
      ),
      'utf8',
    );
    const rules = [...css.matchAll(/(^|\n)([^{}]+)\{([^}]*)\}/g)].map((m) => ({
      selectors: m[2]!.split(',').map((s) => s.trim()),
      body: m[3]!,
    }));
    const stage = rules.filter((r) => r.selectors.includes('.stageDoubloonCount'));
    const declared = (prop: string) =>
      stage
        .map((r) => new RegExp(`(^|[;\\s])${prop}\\s*:\\s*([^;]+);`).exec(r.body)?.[2]?.trim())
        .filter(Boolean);
    // It ignores the pointer, so a tap or click on it reaches whatever is underneath.
    expect(declared('pointer-events').at(-1)).toBe('none');
    // It flows in the backpack's row; it is never positioned over the control column.
    expect(declared('position')).toEqual([]);
  });

  it('picks the key up through the server and shows what was found', async () => {
    const onCloseInteraction = vi.fn();
    const api = fakeApi({
      getRegion: vi.fn(async () => pips()),
      collectPickup: vi.fn(async () => ({
        value: {
          entityId: 'cove-brass-key',
          pickedUp: true,
          collected: true,
          newItems: [keyItem],
          rewardMessage: 'It is in your backpack.',
          questUpdates: [],
          completionRewards: [],
        },
        created: true,
      })),
    });
    render(
      <RegionPlayCompanion
        {...playing(api, { claimedInteraction: interaction(KEY), onCloseInteraction })}
      />,
    );
    const reveal = await screen.findByRole('dialog', { name: 'You found something!' });
    expect(reveal).toHaveTextContent('Old Brass Key');
    expect(api.collectPickup).toHaveBeenCalledTimes(1);
    expect(onCloseInteraction).toHaveBeenCalled();
  });

  // Found in browser acceptance: opening the beach chest re-rendered with a new bootstrap, and
  // the key's reveal came back on top of the chest's reward.
  it('reveals a pickup once, however often the scene or bootstrap changes afterwards', async () => {
    const api = fakeApi({
      getRegion: vi.fn(async () => pips()),
      collectPickup: vi.fn(async () => ({
        value: {
          entityId: 'cove-brass-key',
          pickedUp: true,
          collected: true,
          newItems: [keyItem],
          rewardMessage: null,
          questUpdates: [],
          completionRewards: [],
        },
        created: true,
      })),
    });
    const view = render(
      <RegionPlayCompanion {...playing(api, { claimedInteraction: interaction(KEY) })} />,
    );
    await screen.findByRole('dialog', { name: 'You found something!' });
    await userEvent.click(screen.getByRole('button', { name: 'Keep exploring' }));
    expect(screen.queryByRole('dialog', { name: 'You found something!' })).toBeNull();
    // A new scene handle makes every reaction callback new, as a new bootstrap does in play.
    view.rerender(<RegionPlayCompanion {...playing(api, { sceneApi: fakeScene() })} />);
    await act(async () => undefined);
    expect(screen.queryByRole('dialog', { name: 'You found something!' })).toBeNull();
  });

  it('brings the finale once, however often the scene changes afterwards', async () => {
    const api = fakeApi({
      getRegion: vi.fn(async () => pips()),
      talkToNpc: vi.fn(async () => ({
        flagsSet: [],
        questUpdates: [
          {
            questId: 'pips-missing-treasure',
            status: 'COMPLETED' as const,
            currentStageId: 'return-to-pip',
            justCompleted: true,
            newlyCompletedObjectiveIds: ['cove-return-to-pip'],
          },
        ],
        completionRewards: [],
      })),
    });
    // Closing gives the claim back, as the view does, so Pip is not talked to again.
    const onCloseInteraction = vi.fn(() =>
      view.rerender(<RegionPlayCompanion {...playing(api, { onCloseInteraction })} />),
    );
    const view = render(
      <RegionPlayCompanion
        {...playing(api, { claimedInteraction: interaction(PIP), onCloseInteraction })}
      />,
    );
    await screen.findByRole('dialog', { name: 'You found all my treasure!' });
    await userEvent.click(screen.getByRole('button', { name: 'Keep exploring' }));
    expect(api.talkToNpc).toHaveBeenCalledTimes(1);
    view.rerender(
      <RegionPlayCompanion {...playing(api, { sceneApi: fakeScene(), onCloseInteraction })} />,
    );
    await act(async () => undefined);
    expect(screen.queryByRole('dialog', { name: 'You found all my treasure!' })).toBeNull();
  });

  it('says a chest needs its key, with Pip’s clue, and asks for no challenge', async () => {
    const api = fakeApi({
      getRegion: vi.fn(async () =>
        pips({ 'cove-beach-chest': { lockReason: 'ITEM' }, 'cove-grove-chest': { isOpen: true } }),
      ),
    });
    render(<RegionPlayCompanion {...playing(api, { claimedInteraction: interaction(BEACH) })} />);
    expect(await screen.findByText(PLAY_COPY.chestNeedsKey)).toBeInTheDocument();
    expect(screen.getByText(/X in the sand/)).toBeInTheDocument();
    expect(api.requestChestChallenge).not.toHaveBeenCalled();
  });

  it('says a chest opened by the stage before it opens by itself, with Pip’s clue, and asks nothing (#102)', async () => {
    const api = fakeApi({
      getRegion: vi.fn(async () =>
        pips({
          'cove-beach-chest': {
            lockReason: 'PUZZLE',
            clue: 'Help me load my boat from the cargo crates by the chest.',
          },
          'cove-grove-chest': { isOpen: true },
        }),
      ),
    });
    render(<RegionPlayCompanion {...playing(api, { claimedInteraction: interaction(BEACH) })} />);
    expect(await screen.findByText(PLAY_COPY.chestOpensByPuzzle)).toBeInTheDocument();
    expect(screen.getByText(/load my boat/)).toBeInTheDocument();
    expect(api.requestChestChallenge).not.toHaveBeenCalled();
  });

  it('puts the puzzle’s numbers on the stones and answers with the stone the child touches', async () => {
    const scene = fakeScene();
    const api = fakeApi({
      getRegion: vi.fn(async () => pips(unlocked)),
      requestChestChallenge: vi.fn(async () => puzzle()),
      submitAnswer: vi.fn(async () => outcome(true, { chestOpened: true, newItems: [] })),
    });
    const view = render(
      <RegionPlayCompanion
        {...playing(api, { claimedInteraction: interaction(PEDESTAL), sceneApi: scene })}
      />,
    );
    expect(await screen.findByText(PLAY_COPY.puzzleTouch)).toBeInTheDocument();
    await waitFor(() =>
      expect(scene.setRuneNumbers).toHaveBeenLastCalledWith(
        new Map([
          ['cove-rune-stone-1', 6],
          ['cove-rune-stone-2', 7],
          ['cove-rune-stone-3', 9],
        ]),
      ),
    );
    view.rerender(
      <RegionPlayCompanion {...playing(api, { claimedInteraction: null, sceneApi: scene })} />,
    );
    view.rerender(
      <RegionPlayCompanion
        {...playing(api, { claimedInteraction: interaction(STONE(2)), sceneApi: scene })}
      />,
    );
    await waitFor(() => expect(api.submitAnswer).toHaveBeenCalledTimes(1));
    expect(api.submitAnswer).toHaveBeenCalledWith(
      ATTEMPT_ID,
      { answer: 7, hintLevel: 0 },
      expect.any(AbortSignal),
    );
  });

  it('asks the child to read the pedestal first when no puzzle is out', async () => {
    const showToast = vi.fn();
    const api = fakeApi({ getRegion: vi.fn(async () => pips(unlocked)) });
    render(
      <RegionPlayCompanion
        {...playing(api, { claimedInteraction: interaction(STONE(1)), showToast })}
      />,
    );
    await waitFor(() => expect(showToast).toHaveBeenCalledWith(PLAY_COPY.puzzleFirst));
    expect(api.submitAnswer).not.toHaveBeenCalled();
  });

  it('after a wrong stone, says so and asks the server for new numbers', async () => {
    const showToast = vi.fn();
    const api = fakeApi({
      getRegion: vi.fn(async () => pips(unlocked)),
      requestChestChallenge: vi.fn(async () => puzzle()),
      submitAnswer: vi.fn(async () => outcome(false)),
    });
    const view = render(
      <RegionPlayCompanion
        {...playing(api, { claimedInteraction: interaction(PEDESTAL), showToast })}
      />,
    );
    await screen.findByText(PLAY_COPY.puzzleTouch);
    view.rerender(
      <RegionPlayCompanion {...playing(api, { claimedInteraction: null, showToast })} />,
    );
    view.rerender(
      <RegionPlayCompanion
        {...playing(api, { claimedInteraction: interaction(STONE(1)), showToast })}
      />,
    );
    await waitFor(() => expect(showToast).toHaveBeenCalledWith(PLAY_COPY.puzzleWrong));
    await waitFor(() => expect(api.requestChestChallenge).toHaveBeenCalledTimes(2));
  });
});

describe('Lookout Point and the spyglass (TR-17, TR-20)', () => {
  const SPYGLASS = `${REGION}:chest:cove-lookout-spyglass`;
  const STONE = (n: number) => `${REGION}:rune:cove-rune-stone-${n}`;
  const QUEST_COMPLETE = {
    locationSlug: 'pirate-builder-bay',
    changeType: 'UNLOCK',
    changeKey: 'TREASURE_COVE_QUEST_COMPLETE',
    payload: {},
    createdAt: '2026-11-02T18:00:00.000000Z',
  };
  const unlockLayout = {
    unlock: {
      changeKey: 'TREASURE_COVE_QUEST_COMPLETE',
      openColliders: ['cove-ruins-gate:collider'],
      showWhenOpen: ['cove-bridge'],
      hideWhenOpen: ['cove-broken-bridge'],
      liftGates: ['cove-ruins-gate'],
    },
  };
  const region = { ...bootstrapJson().region, scene: { layout: unlockLayout } };
  const unlockedSpyglass = { 'cove-lookout-spyglass': { locked: false, lockReason: null } };

  const lookout = (done: boolean, chests: Record<string, Record<string, unknown>> = {}) =>
    read(
      pipsBootstrapJson(
        {
          region,
          session: sessionJson(),
          worldChanges: done ? [QUEST_COMPLETE] : [],
          ...(done
            ? { quests: [questJson({ questId: 'pips-missing-treasure', status: 'COMPLETED' })] }
            : {}),
        },
        done ? { ...unlockedSpyglass, ...chests } : chests,
      ),
      parse.regionBootstrap,
    );
  const lookoutConfig = buildRegionManifest(toRegionSceneModel(lookout(false)), {
    worldSlug: 'learning-adventure-island',
  }).manifest.extensions[0].config;

  const spyglassChallenge = (overrides = {}) =>
    challenge({
      targetEntityId: 'cove-lookout-spyglass',
      challenge: {
        skillId: 'counting-sets',
        operation: 'COUNT',
        operands: [4],
        responseMode: 'CHOICE',
        choices: [3, 4, 5],
      },
      ...overrides,
    });
  const replayOutcome = (correct: boolean) =>
    outcome(correct, {
      chestOpened: false,
      newItems: [],
      rewardMessage: null,
      questUpdates: [],
    });

  function visit(api: PlayApi, extra: Partial<LocationCompanionProps> = {}) {
    apis.set(CHILD_A, api);
    return props({ config: lookoutConfig, ...extra });
  }

  it('opens the gate and lays the bridge the moment the server reports the quest complete', async () => {
    const scene = fakeScene();
    const showToast = vi.fn();
    let done = false;
    const api = fakeApi({
      getRegion: vi.fn(async () => lookout(done)),
      talkToNpc: vi.fn(async () => {
        done = true;
        return {
          flagsSet: ['cove-treasure-returned'],
          questUpdates: [
            {
              questId: 'pips-missing-treasure',
              status: 'COMPLETED' as const,
              currentStageId: 'return-to-pip',
              justCompleted: true,
              newlyCompletedObjectiveIds: ['cove-return-to-pip'],
            },
          ],
          completionRewards: [],
        };
      }),
    });
    render(
      <RegionPlayCompanion
        {...visit(api, { claimedInteraction: interaction(PIP), sceneApi: scene, showToast })}
      />,
    );
    await waitFor(() => expect(scene.setUnlocked).toHaveBeenCalledWith(true));
    expect(showToast).toHaveBeenCalledWith(PLAY_COPY.bridgeOpened);
    expect(scene.reactNpc).toHaveBeenCalledWith('cove-pip', 'cheer');
  });

  it('re-reads the shared world once when the server records a change mid-visit (riddle bridge)', async () => {
    // The view raises `world:<key>` platform signals from its world snapshot, so a bridge a
    // solved challenge raises (Pirate's Leap) needs that snapshot re-read during the visit.
    const refreshWorld = vi.fn(async () => undefined);
    let done = false;
    const api = fakeApi({
      getRegion: vi.fn(async () => lookout(done)),
      talkToNpc: vi.fn(async () => {
        done = true;
        return {
          flagsSet: ['cove-treasure-returned'],
          questUpdates: [
            {
              questId: 'pips-missing-treasure',
              status: 'COMPLETED' as const,
              currentStageId: 'return-to-pip',
              justCompleted: true,
              newlyCompletedObjectiveIds: ['cove-return-to-pip'],
            },
          ],
          completionRewards: [],
        };
      }),
    });
    render(
      <RegionPlayCompanion
        {...visit(api, {
          claimedInteraction: interaction(PIP),
          sceneApi: fakeScene(),
          refreshWorld,
        })}
      />,
    );
    await waitFor(() => expect(refreshWorld).toHaveBeenCalledTimes(1));
    await act(async () => undefined);
    expect(refreshWorld).toHaveBeenCalledTimes(1);
  });

  it('does not re-read the world for changes the child already had on arrival', async () => {
    const refreshWorld = vi.fn(async () => undefined);
    const api = fakeApi({ getRegion: vi.fn(async () => lookout(true)) });
    render(<RegionPlayCompanion {...visit(api, { sceneApi: fakeScene(), refreshWorld })} />);
    await waitFor(() => expect(api.getRegion).toHaveBeenCalled());
    await act(async () => undefined);
    expect(refreshWorld).not.toHaveBeenCalled();
  });

  it('leaves the way shut for a child who has not earned it', async () => {
    const scene = fakeScene();
    const api = fakeApi({ getRegion: vi.fn(async () => lookout(false)) });
    render(<RegionPlayCompanion {...visit(api, { sceneApi: scene })} />);
    await waitFor(() => expect(api.getRegion).toHaveBeenCalled());
    await act(async () => undefined);
    expect(scene.setUnlocked).not.toHaveBeenCalled();
  });

  it('says nothing on a later visit, when the cove was built open already', async () => {
    const scene = fakeScene();
    (scene.setUnlocked as ReturnType<typeof vi.fn>).mockReturnValue(false);
    const showToast = vi.fn();
    const api = fakeApi({ getRegion: vi.fn(async () => lookout(true)) });
    render(<RegionPlayCompanion {...visit(api, { sceneApi: scene, showToast })} />);
    await waitFor(() => expect(scene.setUnlocked).toHaveBeenCalledWith(true));
    expect(showToast).not.toHaveBeenCalledWith(PLAY_COPY.bridgeOpened);
  });

  it('ignores a same-named world change from another place', async () => {
    const scene = fakeScene();
    const api = fakeApi({
      getRegion: vi.fn(async () =>
        read(
          pipsBootstrapJson({
            region,
            session: sessionJson(),
            worldChanges: [{ ...QUEST_COMPLETE, locationSlug: 'wonderwild-forest' }],
          }),
          parse.regionBootstrap,
        ),
      ),
    });
    render(<RegionPlayCompanion {...visit(api, { sceneApi: scene })} />);
    await waitFor(() => expect(api.getRegion).toHaveBeenCalled());
    await act(async () => undefined);
    expect(scene.setUnlocked).not.toHaveBeenCalled();
  });

  it('tells the child the spyglass is not ready yet, and asks the server for nothing', async () => {
    const api = fakeApi({ getRegion: vi.fn(async () => lookout(false)) });
    render(<RegionPlayCompanion {...visit(api, { claimedInteraction: interaction(SPYGLASS) })} />);
    expect(await screen.findByText(PLAY_COPY.chestNotYet)).toBeInTheDocument();
    expect(api.requestChestChallenge).not.toHaveBeenCalled();
  });

  it('asks a fresh question each time, thanks the child kindly, and never shows a chest or a reward', async () => {
    const user = userEvent.setup();
    const request = vi
      .fn()
      .mockResolvedValueOnce(spyglassChallenge())
      .mockResolvedValueOnce(
        spyglassChallenge({ attemptId: '22222222-2222-4222-8222-222222222222' }),
      );
    const api = fakeApi({
      getRegion: vi.fn(async () => lookout(true)),
      requestChestChallenge: request,
      submitAnswer: vi.fn(async () => replayOutcome(true)),
    });
    render(<RegionPlayCompanion {...visit(api, { claimedInteraction: interaction(SPYGLASS) })} />);
    await user.click(await screen.findByRole('button', { name: '4' }));
    const done = await screen.findByRole('dialog', { name: PLAY_COPY.replayGreat });
    expect(done).toHaveTextContent(PLAY_COPY.replayNote);
    expect(screen.queryByText(PLAY_COPY.chestOpened)).not.toBeInTheDocument();
    expect(screen.queryByText(PLAY_COPY.youFound)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: PLAY_COPY.replayAgain }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    expect(request).toHaveBeenCalledWith(
      SESSION_ID,
      'cove-lookout-spyglass',
      expect.any(AbortSignal),
    );
    expect(await screen.findByRole('button', { name: '4' })).toBeInTheDocument();
  });

  it('lets a wrong answer try again with a new question, and shows no thanks', async () => {
    const user = userEvent.setup();
    const request = vi.fn(async () => spyglassChallenge());
    const api = fakeApi({
      getRegion: vi.fn(async () => lookout(true)),
      requestChestChallenge: request,
      submitAnswer: vi.fn(async () => replayOutcome(false)),
    });
    render(<RegionPlayCompanion {...visit(api, { claimedInteraction: interaction(SPYGLASS) })} />);
    await user.click(await screen.findByRole('button', { name: '3' }));
    await user.click(await screen.findByRole('button', { name: PLAY_COPY.tryAgain }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('dialog', { name: PLAY_COPY.replayGreat })).not.toBeInTheDocument();
  });

  it('makes Pip listen when talked to, and the stones show the verdict (TR-18, TR-16)', async () => {
    const scene = fakeScene();
    const api = fakeApi({
      getRegion: vi.fn(async () =>
        lookout(false, { 'cove-ruins-pedestal': { locked: false, lockReason: null } }),
      ),
      requestChestChallenge: vi.fn(async () =>
        challenge({
          targetEntityId: 'cove-ruins-pedestal',
          challenge: {
            skillId: 'addition-within-ten',
            operation: 'ADD',
            operands: [3, 4],
            responseMode: 'CHOICE',
            choices: [6, 7, 9],
          },
        }),
      ),
      submitAnswer: vi.fn(async () => outcome(true, { chestOpened: true, newItems: [] })),
    });
    const view = render(
      <RegionPlayCompanion
        {...visit(api, { claimedInteraction: interaction(PIP), sceneApi: scene })}
      />,
    );
    await waitFor(() => expect(scene.reactNpc).toHaveBeenCalledWith('cove-pip', 'talk'));

    view.rerender(
      <RegionPlayCompanion
        {...visit(api, {
          claimedInteraction: interaction(`${REGION}:chest:cove-ruins-pedestal`),
          sceneApi: scene,
        })}
      />,
    );
    await screen.findByText(PLAY_COPY.puzzleTouch);
    view.rerender(
      <RegionPlayCompanion {...visit(api, { claimedInteraction: null, sceneApi: scene })} />,
    );
    view.rerender(
      <RegionPlayCompanion
        {...visit(api, { claimedInteraction: interaction(STONE(2)), sceneApi: scene })}
      />,
    );
    await waitFor(() => expect(scene.pressRune).toHaveBeenCalledWith('cove-rune-stone-2'));
    await waitFor(() => expect(scene.flashRunes).toHaveBeenCalledWith(true));
  });
});

describe("the engine bridge learns the child's progress (GE-073)", () => {
  const bridgeRegion = {
    ...bootstrapJson().region,
    scene: {
      engineBridge: {
        capabilities: [
          {
            id: 'gameplay.checkpoints',
            config: {
              checkpoints: [
                {
                  id: 'cp-start',
                  courseId: 'c',
                  position: { x: 0, y: 0, z: 0 },
                  yaw: 0,
                  label: 'the start',
                },
                {
                  id: 'cp-gate',
                  courseId: 'c',
                  position: { x: 0, y: 0, z: 9 },
                  yaw: 0,
                  label: 'the gate',
                  requiresSignalId: 'world:GATE_OPEN',
                },
                {
                  id: 'cp-far',
                  courseId: 'c',
                  position: { x: 0, y: 0, z: 19 },
                  yaw: 0,
                  label: 'far',
                  requiresSignalId: 'world:FAR_OPEN',
                },
              ],
              goals: [],
            },
          },
        ],
      },
    },
  };
  const change = (changeKey: string, locationSlug = bridgeRegion.locationSlug) => ({
    locationSlug,
    changeType: 'UNLOCK',
    changeKey,
    payload: {},
    createdAt: '2026-11-19T10:00:00.000000Z',
  });

  it('feeds world changes as signals, then resumes once at the earned checkpoints', async () => {
    const calls: string[] = [];
    const bridge = {
      setSignals: vi.fn((ids: readonly string[]) => calls.push(`signals:${ids.join(',')}`)),
      resume: vi.fn((ids: readonly string[]) => {
        calls.push(`resume:${ids.join(',')}`);
        return { placedAt: ids.at(-1) ?? null, unknown: [] };
      }),
    };
    const api = fakeApi({
      getRegion: vi.fn(async () =>
        read(
          bootstrapJson({
            region: bridgeRegion,
            session: sessionJson(),
            worldChanges: [change('GATE_OPEN'), change('FAR_OPEN', 'somewhere-else')],
          }),
          parse.regionBootstrap,
        ),
      ),
    });
    apis.set(CHILD_A, api);
    const extensionApi = (id: string) => (id === 'engineBridge' ? bridge : null);
    const view = render(<RegionPlayCompanion {...props({ extensionApi })} />);
    await waitFor(() => expect(bridge.resume).toHaveBeenCalledTimes(1));
    // Only this Area's changes count; signals go first so the gated checkpoint is open.
    expect(calls).toEqual(['signals:world:GATE_OPEN', 'resume:cp-gate']);
    view.rerender(<RegionPlayCompanion {...props({ extensionApi })} />);
    await act(async () => undefined);
    expect(bridge.resume).toHaveBeenCalledTimes(1);
  });

  it('does nothing for an Area without an engineBridge block', async () => {
    const bridge = { setSignals: vi.fn(), resume: vi.fn() };
    const api = fakeApi();
    apis.set(CHILD_A, api);
    render(<RegionPlayCompanion {...props({ extensionApi: () => bridge })} />);
    await waitFor(() => expect(api.getRegion).toHaveBeenCalled());
    await act(async () => undefined);
    expect(bridge.setSignals).not.toHaveBeenCalled();
    expect(bridge.resume).not.toHaveBeenCalled();
  });
});

describe('gameplay claims for the visit (GE-070, decision E15)', () => {
  afterEach(() => resetLocationClaimsForTests());

  it('restates the server’s answer as one valid CHEST_CHALLENGE claim bound to the session', async () => {
    const sink = vi.fn<(event: AnyGameplayEvent) => void>();
    setLocationClaimSink(sink);
    const api = fakeApi();
    await atTheChest(api, { sceneApi: fakeScene(false) });
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    await waitFor(() =>
      expect(sink.mock.calls.map(([event]) => event.type)).toContain('learning.answer.submitted'),
    );
    const events = sink.mock.calls.map(([event]) => event);
    for (const event of events) expect(validateGameplayEvent(event).ok).toBe(true);
    const answered = events.find((event) => event.type === 'learning.answer.submitted')!;
    expect(answered).toMatchObject({
      realmId: 'pirate-builder-bay',
      adventureId: REGION,
      areaId: REGION,
      sessionRef: SESSION_ID,
      payload: {
        learningRef: { kind: 'CHEST_CHALLENGE', chestEntityId: 'cove-chest' },
        choiceId: null,
      },
    });
    // A chest is a graded challenge, never a discovery.
    expect(events.some((event) => event.type === 'exploration.discovery.found')).toBe(false);
  });

  it('binds claims to the visit while it lasts, and to nothing once the child leaves', async () => {
    apis.set(CHILD_A, fakeApi());
    const view = render(<RegionPlayCompanion {...props()} />);
    await waitFor(() => expect(currentClaimsBinding()?.context.sessionRef).toBe(SESSION_ID));
    view.unmount();
    expect(currentClaimsBinding()).toBeNull();
  });

  it('never throws into play when nobody is listening', async () => {
    const api = fakeApi();
    await atTheChest(api, { sceneApi: fakeScene(false) });
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    await screen.findByRole('dialog', { name: 'Click! The chest is open!' });
  });
});

describe("the engine bridge learns the child's progress (GE-065)", () => {
  const bridgeRegion = {
    ...bootstrapJson().region,
    scene: {
      engineBridge: {
        capabilities: [
          {
            id: 'gameplay.checkpoints',
            config: {
              checkpoints: [
                {
                  id: 'cp-start',
                  courseId: 'c',
                  position: { x: 0, y: 0, z: 0 },
                  yaw: 0,
                  label: 'the start',
                },
                {
                  id: 'cp-gate',
                  courseId: 'c',
                  position: { x: 0, y: 0, z: 9 },
                  yaw: 0,
                  label: 'the gate',
                  requiresSignalId: 'world:GATE_OPEN',
                },
                {
                  id: 'cp-far',
                  courseId: 'c',
                  position: { x: 0, y: 0, z: 19 },
                  yaw: 0,
                  label: 'far',
                  requiresSignalId: 'world:FAR_OPEN',
                },
              ],
              goals: [],
            },
          },
        ],
      },
    },
  };
  const change = (changeKey: string, locationSlug = bridgeRegion.locationSlug) => ({
    locationSlug,
    changeType: 'UNLOCK',
    changeKey,
    payload: {},
    createdAt: '2026-11-19T10:00:00.000000Z',
  });

  it('feeds world changes as signals, then resumes once at the earned checkpoints', async () => {
    const calls: string[] = [];
    const bridge = {
      setSignals: vi.fn((ids: readonly string[]) => calls.push(`signals:${ids.join(',')}`)),
      resume: vi.fn((ids: readonly string[]) => {
        calls.push(`resume:${ids.join(',')}`);
        return { placedAt: ids.at(-1) ?? null, unknown: [] };
      }),
    };
    const api = fakeApi({
      getRegion: vi.fn(async () =>
        read(
          bootstrapJson({
            region: bridgeRegion,
            session: sessionJson(),
            worldChanges: [change('GATE_OPEN'), change('FAR_OPEN', 'somewhere-else')],
          }),
          parse.regionBootstrap,
        ),
      ),
    });
    apis.set(CHILD_A, api);
    const extensionApi = (id: string) => (id === 'engineBridge' ? bridge : null);
    const view = render(<RegionPlayCompanion {...props({ extensionApi })} />);
    await waitFor(() => expect(bridge.resume).toHaveBeenCalledTimes(1));
    // Only this Area's changes count; signals go first so the gated checkpoint is open.
    expect(calls).toEqual(['signals:world:GATE_OPEN', 'resume:cp-gate']);
    view.rerender(<RegionPlayCompanion {...props({ extensionApi })} />);
    await act(async () => undefined);
    expect(bridge.resume).toHaveBeenCalledTimes(1);
  });

  it('passes a change recorded mid-visit to the bridge (the riddle bridge), without resuming again', async () => {
    // GE-071 course v4: the riddle bridge is an engine platform, so this signal is the only way
    // it appears during the visit (the live platform system no longer draws it).
    const fed: string[][] = [];
    const bridge = {
      setSignals: vi.fn((ids: readonly string[]) => void fed.push([...ids])),
      resume: vi.fn((ids: readonly string[]) => ({ placedAt: ids.at(-1) ?? null, unknown: [] })),
    };
    let solved = false;
    const api = fakeApi({
      getRegion: vi.fn(async () =>
        read(
          bootstrapJson({
            region: bridgeRegion,
            session: sessionJson(),
            quests: [questJson()],
            worldChanges: solved ? [change('PIRATES_LEAP_RIDDLE_SOLVED')] : [],
          }),
          parse.regionBootstrap,
        ),
      ),
      talkToNpc: vi.fn(async () => {
        solved = true;
        return {
          flagsSet: [],
          questUpdates: [
            {
              questId: 'pips-missing-treasure',
              status: 'COMPLETED' as const,
              currentStageId: 'return-to-pip',
              justCompleted: true,
              newlyCompletedObjectiveIds: [],
            },
          ],
          completionRewards: [],
        };
      }),
    });
    apis.set(CHILD_A, api);
    const extensionApi = (id: string) => (id === 'engineBridge' ? bridge : null);
    render(
      <RegionPlayCompanion {...props({ extensionApi, claimedInteraction: interaction(PIP) })} />,
    );
    await waitFor(() => expect(fed.at(-1)).toEqual(['world:PIRATES_LEAP_RIDDLE_SOLVED']));
    expect(fed[0]).toEqual([]); // arrival: nothing solved yet
    expect(bridge.resume).toHaveBeenCalledTimes(1);
  });

  it('a first visit with no world changes resumes nowhere: no teleport past the course', async () => {
    const bridge = {
      setSignals: vi.fn(),
      resume: vi.fn((ids: readonly string[]) => ({ placedAt: ids.at(-1) ?? null, unknown: [] })),
    };
    const api = fakeApi({
      getRegion: vi.fn(async () =>
        read(
          bootstrapJson({ region: bridgeRegion, session: sessionJson(), worldChanges: [] }),
          parse.regionBootstrap,
        ),
      ),
    });
    apis.set(CHILD_A, api);
    render(<RegionPlayCompanion {...props({ extensionApi: () => bridge })} />);
    await waitFor(() => expect(bridge.resume).toHaveBeenCalledTimes(1));
    expect(bridge.setSignals).toHaveBeenCalledWith([]);
    expect(bridge.resume).toHaveBeenCalledWith([]);
    expect(bridge.resume.mock.results[0]?.value).toEqual({ placedAt: null, unknown: [] });
  });

  it('does nothing for an Area without an engineBridge block', async () => {
    const bridge = { setSignals: vi.fn(), resume: vi.fn() };
    const api = fakeApi();
    apis.set(CHILD_A, api);
    render(<RegionPlayCompanion {...props({ extensionApi: () => bridge })} />);
    await waitFor(() => expect(api.getRegion).toHaveBeenCalled());
    await act(async () => undefined);
    expect(bridge.setSignals).not.toHaveBeenCalled();
    expect(bridge.resume).not.toHaveBeenCalled();
  });
});

describe('a touched Area puzzle object is one move (#198)', () => {
  // Treasure Cove's stage 1 sign (`cove-treasure-map`, CHOOSE_ANSWER on the three waymarkers),
  // from the seed's own snapshot, as the region bootstrap serves it to a Pathfinder.
  const stages = JSON.parse(
    readFileSync(resolve(process.cwd(), '../lai/apps/regions/treasure_cove_stages.json'), 'utf8'),
  ) as {
    puzzles: {
      puzzleId: string;
      kind: string;
      entityIds: string[];
      body: { title: string; ageBands: Record<string, { variants: { answer: string }[] }> };
    }[];
  };
  const row = stages.puzzles.find((p) => p.puzzleId === 'cove-treasure-map')!;
  const signs = row.entityIds.map((entityId, index) => ({
    entityId,
    label: `Sign ${index + 1}`,
    x: index * 3,
    z: 4,
    elevation: 0,
    rotationY: 0,
    scale: 1,
    assetId: '',
    placeholder: { width: 0.6, height: 1.6, depth: 0.2 },
    kind: 'PROP',
    interactionId: '',
  }));
  const mapBootstrap = (solved: boolean) =>
    bootstrap({
      session: sessionJson(),
      objects: signs,
      puzzles: [
        {
          puzzleId: row.puzzleId,
          kind: row.kind,
          title: row.body.title,
          entityIds: row.entityIds,
          solved,
          locked: false,
          failedAttempts: 0,
          parameters: { intro: row.body.title, ...row.body.ageBands.PATHFINDER },
        },
      ],
    });
  const mapConfig = buildRegionManifest(toRegionSceneModel(mapBootstrap(false)), {
    worldSlug: 'learning-adventure-island',
  }).manifest.extensions[0].config;
  const touch = (entityId: string) => interaction(`${REGION}:puzzle:${entityId}`);

  it('after the right answer and its reward, nothing reopens the solved stage as practice', async () => {
    let solved = false;
    const api = fakeApi({
      getRegion: vi.fn(async () => mapBootstrap(solved)),
      solvePuzzle: vi.fn(async () => {
        solved = true;
        return read(puzzleOutcomeJson(), parse.puzzleOutcome);
      }),
    });
    apis.set(CHILD_A, api);
    const onCloseInteraction = vi.fn();
    // Every variant of the map points to the grove sign (the seed's own rule).
    const grove = row.entityIds.find((id) => id.endsWith('grove'))!;
    const touched = touch(grove);
    const view = render(
      <RegionPlayCompanion
        {...props({ config: mapConfig, claimedInteraction: touched, onCloseInteraction })}
      />,
    );
    // The first touch opens the quiz with nothing chosen (CC21, #568); touching the sign again
    // while the panel is open is the child's deliberate pick.
    await screen.findByRole('button', { name: AREA_COPY.checkAnswer });
    view.rerender(
      <RegionPlayCompanion
        {...props({ config: mapConfig, claimedInteraction: touch(grove), onCloseInteraction })}
      />,
    );
    await userEvent.click(await screen.findByRole('button', { name: AREA_COPY.checkAnswer }));
    await waitFor(() => expect(api.solvePuzzle).toHaveBeenCalledTimes(1));
    // The server's refresh (the chest opened) re-renders the companion while the touch is held.
    await waitFor(() => expect(api.getRegion).toHaveBeenCalledTimes(2));
    await userEvent.click(await screen.findByRole('button', { name: /Keep exploring|Close/ }));
    view.rerender(
      <RegionPlayCompanion
        {...props({ config: mapConfig, claimedInteraction: null, onCloseInteraction })}
      />,
    );
    await act(async () => undefined);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText(AREA_COPY.practiceBadge, { exact: false })).toBeNull();
    expect(api.solvePuzzle).toHaveBeenCalledTimes(1);
  });

  it('a wrong sign keeps "Not quite" while the server refresh re-renders the panel', async () => {
    const api = fakeApi({
      getRegion: vi.fn(async () => mapBootstrap(false)),
      solvePuzzle: vi.fn(async () =>
        read(
          puzzleOutcomeJson({ correct: false, feedback: 'TRY_AGAIN', solvedNow: false }),
          parse.puzzleOutcome,
        ),
      ),
    });
    apis.set(CHILD_A, api);
    const beach = row.entityIds.find((id) => id.endsWith('beach'))!;
    const view = render(
      <RegionPlayCompanion {...props({ config: mapConfig, claimedInteraction: touch(beach) })} />,
    );
    // Opens neutral (CC21, #568); the second touch of the sign is the deliberate pick.
    await screen.findByRole('button', { name: AREA_COPY.checkAnswer });
    view.rerender(
      <RegionPlayCompanion {...props({ config: mapConfig, claimedInteraction: touch(beach) })} />,
    );
    await userEvent.click(await screen.findByRole('button', { name: AREA_COPY.checkAnswer }));
    await waitFor(() => expect(api.getRegion).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(AREA_COPY.notQuiteAgain)).toBeInTheDocument();
  });
});
