import { render, screen } from '@testing-library/react';
import { read } from '../../../../../api/parse';
import * as parse from '../../../../../api/play/parse';
import type { PlayApi } from '../../../../../api/play/playApi';
import { buildRegionManifest } from '../../../../region-play/regionManifest';
import { toRegionSceneModel } from '../../../../region-play/sceneModel';
import { FIREPEAK, firepeakBootstrapJson } from '../../../../../test/firepeakFixtures';
import type { WorldInteraction } from '../../../worldObjects';
import { WorldEngineEventBus } from '../../worldEngineEvents';
import type { LocationCompanionProps } from '../../runtime/viewExtensionRegistry';
import { RegionPlayCompanion } from './RegionPlayCompanion';
import type { RegionPlaySceneApi } from './regionPlayScene';

/**
 * Firepeak P0 (#100, owner QA 2026-12-01): the puzzle event was rebuilt on every render, so any
 * re-render while a puzzle panel was open replayed the child's press. A choice snapped back to
 * the target they walked up to (their tap was lost), a carried stone was dropped, a valve turned
 * again. One press is one move, however often the companion re-renders.
 */

vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => vi.fn(),
}));
vi.mock('../../../../auth/AuthContext', () => ({
  useAuth: () => ({ refresh: vi.fn(async () => undefined) }),
}));
const apis = new Map<string, PlayApi>();
vi.mock('../../../../../api/play/playApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../../api/play/playApi')>()),
  playApiFor: (childId: string) => apis.get(childId),
}));

const CHILD = '5b1e6f0a-0000-4000-8000-0000000000c1';
const solved = ['firepeak-telescope'];
const bootstrap = () =>
  read(firepeakBootstrapJson({ solved, session: true }), parse.regionBootstrap);

function fakeApi(): PlayApi {
  return {
    getRegion: vi.fn(async () => bootstrap()),
    startSession: vi.fn(),
    getSession: vi.fn(),
    changeSession: vi.fn(),
    acceptQuest: vi.fn(),
    requestChestChallenge: vi.fn(),
    submitAnswer: vi.fn(),
    getProgress: vi.fn(async () => ({
      inventory: [],
      quests: [],
      worldChanges: [],
      skills: [],
    })),
    solvePuzzle: vi.fn(),
    startLaunchPoint: vi.fn(),
    collectPickup: vi.fn(),
    talkToNpc: vi.fn(),
  } as unknown as PlayApi;
}

function fakeScene(): RegionPlaySceneApi {
  return {
    setChestOpen: vi.fn(),
    isChestOpen: () => undefined,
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
    setUnlocked: vi.fn(() => true),
    isUnlocked: () => false,
    pressRune: vi.fn(),
    flashRunes: vi.fn(),
    reactNpc: vi.fn(),
    entityPositionReader: vi.fn(() => undefined),
    unlockPositionReader: vi.fn(() => undefined),
    listenerSource: () => ({ matrixWorld: { elements: new Array(16).fill(0) } }),
    onFrame: vi.fn(() => () => undefined),
  } as unknown as RegionPlaySceneApi;
}

const config = buildRegionManifest(toRegionSceneModel(bootstrap()), {
  worldSlug: 'learning-adventure-island',
}).manifest.extensions[0].config;

function pressed(entityId: string): WorldInteraction {
  return {
    id: `${FIREPEAK}:puzzle:${entityId}`,
    type: 'OBJECT',
    trigger: 'TAP',
    title: 't',
    targetId: entityId,
    action: { kind: 'SHOW_MESSAGE', message: 'm' },
  };
}

function props(overrides: Partial<LocationCompanionProps> = {}): LocationCompanionProps {
  return {
    childId: CHILD,
    regionId: FIREPEAK,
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

describe('one press is one move (Firepeak P0 #100)', () => {
  it('a re-render while the crossing panel is open does not drop the stone the child picked up', async () => {
    apis.set(CHILD, fakeApi());
    const claim = pressed('firepeak-stone-small');
    const sceneApi = fakeScene();
    const view = render(
      <RegionPlayCompanion {...props({ claimedInteraction: claim, sceneApi })} />,
    );
    expect(await screen.findByText(/You are carrying: Small stone/)).toBeInTheDocument();

    // The same press, the companion re-rendered for something else (a new prop, a timer...).
    for (let i = 0; i < 3; i += 1) {
      view.rerender(
        <RegionPlayCompanion
          {...props({ claimedInteraction: claim, sceneApi, showToast: vi.fn() })}
        />,
      );
    }
    expect(screen.getByText(/You are carrying: Small stone/)).toBeInTheDocument();
  });
});
