import { render, waitFor } from '@testing-library/react';
import { nextAreaStep } from '../../../../region-play/regionPlayUi';
import { read } from '../../../../../api/parse';
import * as parse from '../../../../../api/play/parse';
import type { PlayApi } from '../../../../../api/play/playApi';
import { buildRegionManifest } from '../../../../region-play/regionManifest';
import { toRegionSceneModel } from '../../../../region-play/sceneModel';
import { FIREPEAK, firepeakBootstrapJson } from '../../../../../test/firepeakFixtures';
import { WorldEngineEventBus } from '../../worldEngineEvents';
import type { LocationCompanionProps } from '../../runtime/viewExtensionRegistry';
import { RegionPlayCompanion } from './RegionPlayCompanion';
import type { RegionPlaySceneApi } from './regionPlayScene';

/**
 * GitHub #221: where the view passes a guide (the manifest opted in), region play marks the next
 * unsolved, unlocked puzzle's entity, pulses a new one, and clears the mark when it goes.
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

describe('next-activity guidance (GitHub #221)', () => {
  const b = bootstrap();
  const labels = new Map(b.objects.map((object) => [object.entityId, object.label]));
  const expected = nextAreaStep(b.puzzles, (id) => labels.get(id) ?? null)?.entityId ?? null;

  it("marks the next puzzle's entity, without a pulse for the first mark, and clears it on unmount", async () => {
    expect(expected).not.toBeNull();
    apis.set(CHILD, fakeApi());
    const guide = { setTarget: vi.fn(), pulse: vi.fn(), preference: 'default' as const };
    const view = render(<RegionPlayCompanion {...props({ guide })} />);
    await waitFor(() => expect(guide.setTarget).toHaveBeenCalledWith(expected));
    expect(guide.pulse).not.toHaveBeenCalled();
    view.unmount();
    expect(guide.setTarget).toHaveBeenLastCalledWith(null);
  });

  it('does nothing without a guide (the manifest did not opt in)', async () => {
    apis.set(CHILD, fakeApi());
    const view = render(<RegionPlayCompanion {...props({ guide: null })} />);
    await waitFor(() => expect(apis.get(CHILD)!.getRegion).toHaveBeenCalled());
    view.unmount();
  });

  it('a Django Area opts in with scene.guidance.nextActivity; otherwise the manifest has none', () => {
    const plain = buildRegionManifest(toRegionSceneModel(bootstrap()), {
      worldSlug: 'learning-adventure-island',
    }).manifest;
    expect(plain.guidance).toBeUndefined();
    const opted = bootstrap();
    const model = toRegionSceneModel({
      ...opted,
      region: {
        ...opted.region,
        scene: { ...opted.region.scene, guidance: { nextActivity: true } },
      },
    });
    expect(
      buildRegionManifest(model, { worldSlug: 'learning-adventure-island' }).manifest.guidance,
    ).toEqual({ nextActivity: true });
  });
});
