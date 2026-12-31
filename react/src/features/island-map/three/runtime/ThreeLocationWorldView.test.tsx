import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { IslandExitProvider, LeaveIslandButton } from '../../../portal/exit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorldEngineEventBus } from '../worldEngineEvents';
import { createLocationEngine, type LocationEngineAssets } from './createLocationEngine';
import type { ThreeLocationManifest } from './locationManifest';
import {
  InvalidLocationManifestError,
  LocationManifestNotFoundError,
  type LocationManifestRepository,
} from './locationManifestRepository';
import { WELCOME_HARBOR_MANIFEST } from './manifests/welcomeHarbor';
import { STORYKEEPER_CASTLE_MANIFEST } from './manifests/storykeeperCastle';
import { CASTLE_WRITING_ROOM_MANIFEST } from './manifests/castleWritingRoom';
import { GUIDED_INSTRUCTIONS } from './guidedInstructions';
import { ThreeLocationWorldView } from './ThreeLocationWorldView';

/**
 * The generic view's wiring, with the scene replaced by a stub that hands
 * back the event bus so each test can play the scene's part. The runtime
 * itself is covered by `createLocationEngine.test.ts`.
 */
const engine = vi.hoisted(() => ({
  bus: null as WorldEngineEventBus | null,
  options: null as { startCheckpointId?: string; startIsPortalArrival?: boolean } | null,
  deps: null as { assets?: unknown } | null,
  dispose: vi.fn(),
  interact: vi.fn(),
  /** LAI-JMP-01a: the perspective the fake engine is in. */
  mode: 'third-person' as 'first-person' | 'third-person',
  setSprintMode: vi.fn(),
  guideSetTarget: vi.fn(() => true),
}));

vi.mock('./createLocationEngine', () => ({
  DEFAULT_LOCATION_ENGINE_DEPS: { assets: 'bundled-assets' },
  createLocationEngine: vi.fn(
    (
      _parent: HTMLElement,
      bus: WorldEngineEventBus,
      _manifest: ThreeLocationManifest,
      options: {
        startCheckpointId?: string;
        startIsPortalArrival?: boolean;
        onCameraModeChange?: (mode: 'first-person' | 'third-person') => void;
      },
      deps: { assets?: unknown },
    ) => {
      engine.bus = bus;
      engine.options = options;
      engine.deps = deps;
      return {
        dispose: engine.dispose,
        interact: engine.interact,
        ready: Promise.resolve(),
        cameraMode: () => engine.mode,
        camera: { allowModeSwitch: true },
        locomotion: { sprintEnabled: true },
        setSprintMode: engine.setSprintMode,
        guide: { setTarget: engine.guideSetTarget, pulse: vi.fn(), bearing: () => null },
        setCameraMode: (mode: 'first-person' | 'third-person') => {
          engine.mode = mode;
          options.onCameraModeChange?.(mode);
          return true;
        },
      };
    },
  ),
}));

vi.mock('../../NpcConversation', () => ({
  NpcConversation: ({ npcId }: { npcId: string }) => (
    <div data-testid="npc-conversation">{npcId}</div>
  ),
}));

vi.mock('../../DiscoveryAction', () => ({
  DiscoveryAction: ({
    discoveryId,
    onDiscovered,
  }: {
    discoveryId: string;
    onDiscovered: () => void;
  }) => (
    <button type="button" onClick={onDiscovered}>
      discover {discoveryId}
    </button>
  ),
}));

vi.mock('../../../discovery/api', () => ({
  getWorldState: vi.fn(),
  recordCharacterMet: vi.fn(),
  saveCheckpoint: vi.fn(),
}));
vi.mock('../../../adventures/api', () => ({
  listAllWorldChanges: vi.fn(),
  recordWorldChangeOnce: vi.fn(),
  resumeOrStartSession: vi.fn(),
}));
vi.mock('../../../rewards/api', () => ({ getInventory: vi.fn() }));
vi.mock('../../../quests/api', () => ({ listQuestStates: vi.fn() }));
vi.mock('../../../island/api', () => ({ getCompanionProfile: vi.fn() }));
vi.mock('../../../child-profile/api', () => ({ getChildProfile: vi.fn(async () => null) }));

import { getWorldState, recordCharacterMet, saveCheckpoint } from '../../../discovery/api';
import { listAllWorldChanges, recordWorldChangeOnce } from '../../../adventures/api';
import { getInventory } from '../../../rewards/api';
import { listQuestStates } from '../../../quests/api';
import { getCompanionProfile } from '../../../island/api';
import { openThingsToDo } from '../../../../test/gameplayMenus';
import { resetCheckpointSaversForTests } from './checkpointSaver';

// LAI-ADV-LIFECYCLE-01c: savers are shared per child; each test starts with none pending.
beforeEach(() => resetCheckpointSaversForTests());

const getWorldStateMock = vi.mocked(getWorldState);
const listAllWorldChangesMock = vi.mocked(listAllWorldChanges);
const recordWorldChangeOnceMock = vi.mocked(recordWorldChangeOnce);

function repositoryOf(...manifests: ThreeLocationManifest[]): LocationManifestRepository {
  return {
    getPublished: async (regionId) => {
      const manifest = manifests.find((candidate) => candidate.regionId === regionId);
      if (!manifest) throw new LocationManifestNotFoundError(regionId);
      return manifest;
    },
    listRegionIds: () => manifests.map((manifest) => manifest.regionId),
  };
}

/** A second, unrelated location, to show one view serves any manifest (acceptance A1). */
const TEST_COVE: ThreeLocationManifest = {
  ...WELCOME_HARBOR_MANIFEST,
  regionId: 'test-cove',
  title: 'Test Cove',
  npcs: [],
  collectibles: [],
  buildings: [],
  zones: [
    { rect: { id: 'cove-cave', minX: 0, maxX: 2, minZ: 0, maxZ: 2 }, enterMessage: 'A dark cave.' },
  ],
  interactions: [
    {
      id: 'cove-cave',
      type: 'DISCOVERY',
      trigger: 'ENTER',
      title: 'Peek into the cave',
      targetId: 'cove-secret',
      action: { kind: 'DISCOVER', discoveryId: 'cove-secret' },
    },
    {
      id: 'cove-boat',
      type: 'LOCATION',
      trigger: 'TAP',
      title: 'Sail on',
      targetId: 'boat',
      requirements: [{ type: 'DISCOVERY_PRESENT', discoveryId: 'cove-secret' }],
      action: { kind: 'NAVIGATE', to: 'worlds' },
    },
  ],
  copy: {
    loading: 'Loading Test Cove...',
    instructions: 'Explore the cove.',
    altNav: { label: 'Back to the island map', to: 'world' },
  },
};

/**
 * The harbour's gem, given the Phase 8 pickup binding: an authored toast and
 * one durable fact, gated on that same fact so it stays picked up.
 */
const GEM_FOUND = 'HARBOR_GEM_FOUND';
const WITH_PICKUP: ThreeLocationManifest = {
  ...WELCOME_HARBOR_MANIFEST,
  regionId: 'pickup-cove',
  locationSlug: 'pirate-builder-bay',
  collectibles: WELCOME_HARBOR_MANIFEST.collectibles.map((collectible) => ({
    ...collectible,
    requirements: [{ type: 'WORLD_CHANGE_ABSENT', changeKey: GEM_FOUND }],
    pickUpMessage: 'You found a shining gem.',
    worldChange: { changeType: 'COLLECTIBLE_FOUND', changeKey: GEM_FOUND },
  })),
};

/** A region that authors the checkpoint toasts and no reticle for Sprouts. */
const WITH_CASTLE_COPY: ThreeLocationManifest = {
  ...WELCOME_HARBOR_MANIFEST,
  regionId: 'copy-cove',
  noReticleBands: ['SPROUT'],
  copy: {
    ...WELCOME_HARBOR_MANIFEST.copy,
    progressUnavailable: 'We could not load your backpack just now.',
    checkpointToasts: {
      found: 'You found {checkpoint}.',
      returning: 'You are back at {checkpoint}.',
    },
  },
};

function renderView(
  regionId = 'welcome-harbor',
  repository = repositoryOf(WELCOME_HARBOR_MANIFEST, TEST_COVE),
  assets?: LocationEngineAssets,
) {
  return render(
    <MemoryRouter>
      <ThreeLocationWorldView
        childId="child-1"
        regionId={regionId}
        ageBand="PATHFINDER"
        repository={repository}
        assets={assets}
      />
    </MemoryRouter>,
  );
}

/** Plays the scene's part once the view has mounted it; fails rather than silently doing nothing. */
async function emit<Name extends Parameters<WorldEngineEventBus['emit']>[0]>(
  name: Name,
  detail: Parameters<WorldEngineEventBus['emit']>[1] & object,
) {
  await waitFor(() => expect(engine.bus).not.toBeNull());
  act(() => {
    engine.bus!.emit(name, detail as never);
  });
}

describe('ThreeLocationWorldView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    engine.bus = null;
    engine.options = null;
    engine.deps = null;
    getWorldStateMock.mockResolvedValue({
      discoveredIds: [],
      metCharacterIds: [],
      lastCheckpointId: 'welcome-harbor:shed',
    });
    vi.mocked(recordCharacterMet).mockResolvedValue(undefined);
    vi.mocked(saveCheckpoint).mockResolvedValue(undefined);
    listAllWorldChangesMock.mockResolvedValue([]);
    recordWorldChangeOnceMock.mockResolvedValue(undefined);
    vi.mocked(getInventory).mockResolvedValue({ ownedItemIds: [], grantedRuleIds: [] });
    vi.mocked(listQuestStates).mockResolvedValue([]);
    vi.mocked(getCompanionProfile).mockResolvedValue(null);
  });

  it('shows the manifest’s copy and spawns at the saved checkpoint', async () => {
    renderView();
    expect(await screen.findByText(/Walk up to Pip and press E/)).toBeInTheDocument();
    await waitFor(() => expect(engine.options?.startCheckpointId).toBe('welcome-harbor:shed'));
    // D-NAV-16: the scene repeats no standard exit; the top bar's "Back to Welcome Harbor" is it.
    expect(screen.queryByRole('link', { name: /Welcome Harbor|harbor|island map/i })).toBeNull();
    // LAI-NAV-04 (R3): the scene names itself, and the tab does too.
    expect(screen.getByRole('heading', { level: 1, name: 'Welcome Harbor' })).toBeInTheDocument();
    expect(document.title).toBe('Welcome Harbor | Learning Adventure Island');
  });

  it('builds the scene with the bundled models unless it is given other assets (TR-10)', async () => {
    const assetsGiven = async () => {
      await waitFor(() => expect(engine.deps).not.toBeNull());
      return engine.deps?.assets;
    };
    renderView();
    expect(await assetsGiven()).toBe('bundled-assets');
    cleanup();
    const django = { loadModel: vi.fn(), instanced: vi.fn(), withLod: vi.fn() };
    engine.deps = null;
    renderView('welcome-harbor', undefined, django);
    expect(await assetsGiven()).toBe(django);
  });

  it('still opens the region when the world reads fail, spawning at the default checkpoint', async () => {
    getWorldStateMock.mockRejectedValue(new Error('offline'));
    renderView();
    await screen.findByText(/Walk up to Pip/);
    await waitFor(() => expect(engine.options).not.toBeNull());
    expect(engine.options?.startCheckpointId).toBeUndefined();
  });

  it('says calmly when a location has no manifest', async () => {
    renderView('nowhere');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "This part of the island isn't open yet.",
    );
    expect(screen.getByRole('link', { name: 'Back to Welcome Harbor' })).toHaveAttribute(
      'href',
      '/island/child-1',
    );
  });

  it('refuses to render an invalid manifest', async () => {
    const broken: LocationManifestRepository = {
      getPublished: async () => {
        throw new InvalidLocationManifestError('welcome-harbor', []);
      },
      listRegionIds: () => [],
    };
    renderView('welcome-harbor', broken);
    expect(await screen.findByRole('alert')).toHaveTextContent("couldn't be loaded");
    expect(engine.bus).toBeNull();
  });

  it('saves only this location’s authored checkpoints', async () => {
    renderView();
    await screen.findByText(/Walk up to Pip/);
    await emit('PlayerEnteredZone', { zoneId: 'welcome-harbor:lookout' });
    await emit('PlayerEnteredZone', { zoneId: 'pirate-builder-bay:dock' });
    expect(saveCheckpoint).toHaveBeenCalledTimes(1);
    expect(saveCheckpoint).toHaveBeenCalledWith('child-1', 'welcome-harbor:lookout');
  });

  describe('child switching (production readiness: world-state persistence)', () => {
    // One repository for the whole test, so a rerender changes only childId. A repository built
    // inside viewFor would be a new object on every render and reload the world on its own,
    // hiding a missing childId in the load effect's dependencies.
    const stableRepository = repositoryOf(WELCOME_HARBOR_MANIFEST, TEST_COVE);

    function viewFor(childId: string) {
      return (
        <MemoryRouter>
          <ThreeLocationWorldView
            childId={childId}
            regionId="welcome-harbor"
            ageBand="PATHFINDER"
            repository={stableRepository}
          />
        </MemoryRouter>
      );
    }

    beforeEach(() => {
      getWorldStateMock.mockImplementation(async (childId: string) => ({
        discoveredIds: [],
        metCharacterIds: [],
        lastCheckpointId: childId === 'child-1' ? 'welcome-harbor:shed' : 'welcome-harbor:lookout',
      }));
    });

    it('reads each child’s own world state, and a save lands on the child who is playing', async () => {
      const first = render(viewFor('child-1'));
      await screen.findByText(/Walk up to Pip/);
      await waitFor(() => expect(engine.options?.startCheckpointId).toBe('welcome-harbor:shed'));
      first.unmount();
      engine.bus = null;
      engine.options = null;

      render(viewFor('child-2'));
      await screen.findByText(/Walk up to Pip/);
      await waitFor(() => expect(engine.options?.startCheckpointId).toBe('welcome-harbor:lookout'));
      expect(getWorldStateMock).toHaveBeenCalledWith('child-1');
      expect(getWorldStateMock).toHaveBeenCalledWith('child-2');
      await emit('PlayerEnteredZone', { zoneId: 'welcome-harbor:lookout' });
      expect(saveCheckpoint).toHaveBeenCalledWith('child-2', 'welcome-harbor:lookout');
      expect(saveCheckpoint).not.toHaveBeenCalledWith('child-1', expect.anything());
    });

    it('a route that switches child in place reloads the new child’s state', async () => {
      const view = render(viewFor('child-1'));
      await screen.findByText(/Walk up to Pip/);
      await waitFor(() => expect(engine.options?.startCheckpointId).toBe('welcome-harbor:shed'));
      view.rerender(viewFor('child-2'));
      await waitFor(() => expect(getWorldStateMock).toHaveBeenCalledWith('child-2'));
      await waitFor(() => expect(engine.options?.startCheckpointId).toBe('welcome-harbor:lookout'));
      await emit('PlayerEnteredZone', { zoneId: 'welcome-harbor:lookout' });
      expect(saveCheckpoint).not.toHaveBeenCalledWith('child-1', expect.anything());
    });
  });

  describe('arriving through a portal (NAV-ENGINE-04b)', () => {
    function Where() {
      const location = useLocation();
      return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
    }
    function renderCastle(path: string) {
      return render(
        <MemoryRouter initialEntries={[path]}>
          <Where />
          <ThreeLocationWorldView
            childId="child-1"
            regionId="storykeeper-castle"
            ageBand="PATHFINDER"
            // The castle's doors and checkpoints, without the extensions the fake engine lacks.
            repository={repositoryOf({ ...STORYKEEPER_CASTLE_MANIFEST, extensions: [] })}
          />
        </MemoryRouter>,
      );
    }
    const CASTLE = '/island/child-1/explore/storykeeper-castle';

    beforeEach(() => {
      getWorldStateMock.mockResolvedValue({
        discoveredIds: [],
        metCharacterIds: [],
        lastCheckpointId: 'castle-writing-room:entry',
      });
    });

    it('back from the Writing Room, starts in the Great Library, saves it, then drops `from`', async () => {
      renderCastle(`${CASTLE}?from=castle-writing-room`);
      await waitFor(() =>
        expect(engine.options?.startCheckpointId).toBe('storykeeper-castle:library'),
      );
      await waitFor(() =>
        expect(saveCheckpoint).toHaveBeenCalledWith('child-1', 'storykeeper-castle:library'),
      );
      await waitFor(() =>
        expect(screen.getByTestId('where')).toHaveTextContent(new RegExp(`^${CASTLE}$`)),
      );
      expect(saveCheckpoint).toHaveBeenCalledTimes(1);
      expect(engine.options?.startCheckpointId).toBe('storykeeper-castle:library');
      // LAI-ADV-LIFECYCLE-01c: an arrival needs a clear footing, not a walking route.
      expect(engine.options?.startIsPortalArrival).toBe(true);
    });

    it('keeps `from` through a failed save and drops it once the retry lands (LAI-ADV-LIFECYCLE-01c)', async () => {
      vi.mocked(saveCheckpoint).mockRejectedValueOnce(new Error('offline'));
      renderCastle(`${CASTLE}?from=castle-writing-room`);
      await waitFor(() => expect(saveCheckpoint).toHaveBeenCalledTimes(1));
      expect(screen.getByTestId('where')).toHaveTextContent('?from=castle-writing-room');
      // The saver retries after a second; only then is `from` dropped.
      await waitFor(() => expect(saveCheckpoint).toHaveBeenCalledTimes(2), { timeout: 3000 });
      await waitFor(() =>
        expect(screen.getByTestId('where')).toHaveTextContent(new RegExp(`^${CASTLE}$`)),
      );
      expect(vi.mocked(saveCheckpoint).mock.calls).toEqual([
        ['child-1', 'storykeeper-castle:library'],
        ['child-1', 'storykeeper-castle:library'],
      ]);
    });

    it('keeps `from` while the save fails, so a refresh arrives at the same checkpoint', async () => {
      vi.mocked(saveCheckpoint).mockRejectedValue(new Error('offline'));
      renderCastle(`${CASTLE}?from=castle-writing-room`);
      await waitFor(() => expect(saveCheckpoint).toHaveBeenCalled());
      expect(screen.getByTestId('where')).toHaveTextContent('?from=castle-writing-room');
      expect(engine.options?.startCheckpointId).toBe('storykeeper-castle:library');
    });

    it('without a portal, keeps the old fallback and saves nothing on arrival', async () => {
      renderCastle(CASTLE);
      await screen.findByTestId('where');
      await waitFor(() => expect(engine.bus).not.toBeNull());
      expect(engine.options?.startCheckpointId).toBe('castle-writing-room:entry');
      expect(saveCheckpoint).not.toHaveBeenCalled();
    });

    it('ignores a `from` the castle has no door to', async () => {
      renderCastle(`${CASTLE}?from=wonderwild-forest`);
      await waitFor(() => expect(engine.bus).not.toBeNull());
      expect(engine.options?.startCheckpointId).toBe('castle-writing-room:entry');
      expect(saveCheckpoint).not.toHaveBeenCalled();
    });
  });

  /** AP-04: the view inside child mode's exit, as `IslandLayout` provides it. */
  function renderInChildMode(regionId = 'welcome-harbor') {
    return render(
      <MemoryRouter initialEntries={[`/island/child-1/explore/${regionId}`]}>
        <Routes>
          <Route path="/island/:childId/realms" element={<p>Realm Explorer page</p>} />
          <Route
            path="*"
            element={
              <IslandExitProvider childId="child-1">
                <LeaveIslandButton />
                <ThreeLocationWorldView
                  childId="child-1"
                  regionId={regionId}
                  ageBand="PATHFINDER"
                  repository={repositoryOf(WELCOME_HARBOR_MANIFEST, TEST_COVE)}
                />
              </IslandExitProvider>
            }
          />
        </Routes>
      </MemoryRouter>,
    );
  }

  it('Leave island waits for a checkpoint save still in flight, then returns to the explorer (AP-04)', async () => {
    let finishSave: () => void = () => undefined;
    vi.mocked(saveCheckpoint).mockImplementation(
      () => new Promise<void>((resolve) => (finishSave = resolve)),
    );
    renderInChildMode();
    await screen.findByText(/Walk up to Pip/);
    await emit('PlayerEnteredZone', { zoneId: 'welcome-harbor:lookout' });

    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    expect(screen.queryByText('Realm Explorer page')).not.toBeInTheDocument();

    await act(async () => finishSave());
    expect(await screen.findByText('Realm Explorer page')).toBeInTheDocument();
    expect(engine.dispose).toHaveBeenCalled();
  });

  it('during an open encounter, Leave island confirms with plain buttons and asks nothing (AP-04)', async () => {
    renderInChildMode('test-cove');
    await screen.findByText('Explore the cove.');
    await emit('PlayerEnteredZone', { zoneId: 'cove-cave' });
    expect(screen.getByRole('dialog', { name: 'Peek into the cave' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Leave island' }));
    expect(screen.getByRole('dialog', { name: 'Leave the island now?' })).toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();

    const leave = screen.getAllByRole('button', { name: 'Leave island' });
    await userEvent.click(leave[leave.length - 1]);
    expect(await screen.findByText('Realm Explorer page')).toBeInTheDocument();
  });

  it('shows the authored toast on entering a building', async () => {
    renderView();
    await screen.findByText(/Walk up to Pip/);
    await emit('PlayerEnteredZone', { zoneId: 'lookout-tower:interior' });
    expect(screen.getByText("You're inside the lookout tower.")).toBeInTheDocument();
  });

  it('records meeting an NPC when the child walks up to them', async () => {
    renderView();
    await screen.findByText(/Walk up to Pip/);
    await emit('NpcApproached', { entityId: 'pirate-pip' });
    expect(recordCharacterMet).toHaveBeenCalledWith('child-1', 'pirate-pip');
  });

  it('labels the NPC in the crosshair and opens their conversation on interact', async () => {
    renderView();
    await screen.findByText(/Walk up to Pip/);
    await emit('InteractableFocused', { entityId: 'pirate-pip' });
    expect(screen.getByText('Pip: press E to talk')).toBeInTheDocument();

    await emit('ObjectInteracted', { entityId: 'pirate-pip', interactionId: 'pirate-pip:talk' });
    expect(screen.getByRole('dialog', { name: 'Say hello to Pip' })).toBeInTheDocument();
    expect(screen.getByTestId('npc-conversation')).toHaveTextContent('pirate-pip');
  });

  it('offers everything in a non-graphical list', async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(await screen.findByRole('button', { name: 'Things to do' }));
    await user.click(screen.getByRole('button', { name: 'Say hello to Pip' }));
    expect(screen.getByRole('dialog', { name: 'Say hello to Pip' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await openThingsToDo();
    await user.click(screen.getByRole('button', { name: "Interact with what you're looking at" }));
    expect(engine.interact).toHaveBeenCalledTimes(1);
  });

  it('renders an unrelated location through the same view, with walk-in and gated interactions (A1)', async () => {
    const user = userEvent.setup();
    renderView('test-cove');
    expect(await screen.findByText('Explore the cove.')).toBeInTheDocument();
    // D-NAV-16: an authored exit to the Phaser harbor is never offered; the standard exits cover it.
    expect(screen.queryByRole('link', { name: 'Back to the island map' })).toBeNull();
    await openThingsToDo();
    expect(screen.queryByRole('button', { name: 'Sail on' })).not.toBeInTheDocument();

    await emit('PlayerEnteredZone', { zoneId: 'cove-cave' });
    expect(screen.getByText('A dark cave.')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Peek into the cave' })).toBeInTheDocument();

    getWorldStateMock.mockResolvedValue({ discoveredIds: ['cove-secret'], metCharacterIds: [] });
    await user.click(screen.getByRole('button', { name: 'discover cove-secret' }));
    await openThingsToDo();
    expect(await screen.findByRole('button', { name: 'Sail on' })).toBeInTheDocument();
  });

  it('records a picked-up collectible as one durable fact, with the authored toast (Phase 8)', async () => {
    renderView('pickup-cove', repositoryOf(WITH_PICKUP));
    await screen.findByText(/Walk up to Pip/);
    await emit('CollectiblePickedUp', { entityId: 'harbor-collectible-gem' });

    expect(screen.getByText('You found a shining gem.')).toBeInTheDocument();
    expect(recordWorldChangeOnceMock).toHaveBeenCalledWith(
      'child-1',
      'pirate-builder-bay',
      'COLLECTIBLE_FOUND',
      GEM_FOUND,
      'exploration:harbor-collectible-gem',
    );
    // The write path is idempotent, so a second pickup is still one find.
    await emit('CollectiblePickedUp', { entityId: 'harbor-collectible-gem' });
    expect(recordWorldChangeOnceMock).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(listAllWorldChangesMock).toHaveBeenCalledTimes(3));
  });

  it('records nothing for a collectible the manifest binds to no world change', async () => {
    renderView();
    await screen.findByText(/Walk up to Pip/);
    await emit('CollectiblePickedUp', { entityId: 'harbor-collectible-gem' });
    expect(recordWorldChangeOnceMock).not.toHaveBeenCalled();

    await emit('CollectiblePickedUp', { entityId: 'not-a-collectible' });
    expect(recordWorldChangeOnceMock).not.toHaveBeenCalled();
  });

  it('keeps showing the region when recording a pickup fails', async () => {
    recordWorldChangeOnceMock.mockRejectedValue(new Error('offline'));
    renderView('pickup-cove', repositoryOf(WITH_PICKUP));
    await screen.findByText(/Walk up to Pip/);
    await emit('CollectiblePickedUp', { entityId: 'harbor-collectible-gem' });
    expect(screen.getByText('You found a shining gem.')).toBeInTheDocument();
  });

  it('says the region’s own line about a checkpoint, found and returning (Phase 9)', async () => {
    const repository = repositoryOf(WITH_CASTLE_COPY);
    renderView('copy-cove', repository);
    // The saved checkpoint, said once as the region opens.
    expect(await screen.findByText('You are back at the dockside shed.')).toBeInTheDocument();

    await emit('PlayerEnteredZone', { zoneId: 'welcome-harbor:lookout' });
    expect(await screen.findByText('You found the lookout tower.')).toBeInTheDocument();
  });

  it('says nothing about checkpoints in a region that authors no line', async () => {
    renderView();
    await screen.findByText(/Walk up to Pip/);
    expect(screen.queryByText(/You are back at/)).not.toBeInTheDocument();
    await emit('PlayerEnteredZone', { zoneId: 'welcome-harbor:lookout' });
    expect(screen.queryByText(/You found/)).not.toBeInTheDocument();
  });

  it('keeps the crosshair label from a band the region says should not have one', async () => {
    const repository = repositoryOf(WITH_CASTLE_COPY);
    render(
      <MemoryRouter>
        <ThreeLocationWorldView
          childId="child-1"
          regionId="copy-cove"
          ageBand="SPROUT"
          repository={repository}
        />
      </MemoryRouter>,
    );
    await screen.findByText(/Walk up to Pip|Tap the ground/);
    await emit('InteractableFocused', { entityId: 'pirate-pip' });
    expect(screen.queryByText(/press E to talk/)).not.toBeInTheDocument();
  });

  it('tells a Sprout to tap, and every other band the place’s own line', async () => {
    const repository = repositoryOf(WITH_CASTLE_COPY);
    const view = render(
      <MemoryRouter>
        <ThreeLocationWorldView
          childId="child-1"
          regionId="copy-cove"
          ageBand="SPROUT"
          repository={repository}
        />
      </MemoryRouter>,
    );
    await screen.findByText(GUIDED_INSTRUCTIONS);
    expect(screen.getByText(GUIDED_INSTRUCTIONS)).toBeInTheDocument();
    expect(screen.queryByText(/WASD|mouse|arrow keys/i)).not.toBeInTheDocument();
    expect(GUIDED_INSTRUCTIONS.split(/\s+/).length).toBeLessThanOrEqual(12);
    expect(GUIDED_INSTRUCTIONS).not.toMatch(/\u2014|\u2013/);
    view.unmount();
    renderView('copy-cove', repository);
    await screen.findByText(/Walk up to Pip/);
    expect(screen.getByText(WITH_CASTLE_COPY.copy.instructions)).toBeInTheDocument();
    expect(screen.queryByText(GUIDED_INSTRUCTIONS)).not.toBeInTheDocument();
  });

  it('says so calmly when the child’s progress could not be read', async () => {
    getWorldStateMock.mockRejectedValue(new Error('offline'));
    renderView('copy-cove', repositoryOf(WITH_CASTLE_COPY));
    expect(
      await screen.findByText('We could not load your backpack just now.'),
    ).toBeInTheDocument();
  });

  it('stops listening and disposes the scene on unmount', async () => {
    const view = renderView();
    await screen.findByText(/Walk up to Pip/);
    const bus = engine.bus;
    view.unmount();
    expect(engine.dispose).toHaveBeenCalledTimes(1);
    act(() => {
      bus?.emit('PlayerEnteredZone', { zoneId: 'welcome-harbor:dock' });
    });
    expect(saveCheckpoint).not.toHaveBeenCalled();
  });
});

describe('ThreeLocationWorldView camera view (LAI-JMP-01a)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    engine.mode = 'third-person';
    engine.options = null;
    getWorldStateMock.mockResolvedValue({
      discoveredIds: [],
      metCharacterIds: [],
      lastCheckpointId: undefined,
    });
    listAllWorldChangesMock.mockResolvedValue([]);
    vi.mocked(getInventory).mockResolvedValue({ ownedItemIds: [], grantedRuleIds: [] });
    vi.mocked(listQuestStates).mockResolvedValue([]);
    vi.mocked(getCompanionProfile).mockResolvedValue(null);
  });

  it('starts the scene in the child’s saved view', async () => {
    window.localStorage.setItem('lai:camera-mode:child-1', 'first-person');
    renderView();
    await waitFor(() =>
      expect((engine.options as { cameraMode?: string } | null)?.cameraMode).toBe('first-person'),
    );
  });

  it('offers a Camera view setting, and remembers a change for next time', async () => {
    renderView();
    await userEvent.click(await screen.findByRole('button', { name: 'Settings' }));
    const eyes = await screen.findByRole('radio', { name: 'Through my eyes' });
    expect(screen.getByRole('radio', { name: 'Behind my explorer' })).toBeChecked();
    await userEvent.click(eyes);
    await waitFor(() => expect(eyes).toBeChecked());
    expect(window.localStorage.getItem('lai:camera-mode:child-1')).toBe('first-person');
    window.localStorage.clear();
  });

  /** GE-101 (issue #101): settings and the exploration list are stage menus, closed by default. */
  it('keeps settings and the exploration list on the stage, closed, with nothing below it', async () => {
    const { container } = renderView();
    await screen.findByRole('button', { name: 'Settings' });
    const stage = container.querySelector('[data-world-stage]')!;
    const toolbar = stage.querySelector('[data-stage-toolbar]')!;
    for (const name of ['Things to do', 'Settings'])
      expect(toolbar).toContainElement(screen.getByRole('button', { name }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    // Nothing that used to sit below the stage (and took half a phone's full screen) is left there.
    expect(container.querySelectorAll('fieldset, details')).toHaveLength(0);
  });

  it('opening and closing the menus never rebuilds the scene or changes the camera', async () => {
    const user = userEvent.setup();
    renderView();
    const settings = await screen.findByRole('button', { name: 'Settings' });
    const builds = vi.mocked(createLocationEngine).mock.calls.length;
    await user.click(settings);
    await user.click(screen.getByRole('button', { name: 'Things to do' }));
    await user.keyboard('{Escape}');
    await user.click(settings);
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(vi.mocked(createLocationEngine).mock.calls.length).toBe(builds);
    expect(engine.dispose).not.toHaveBeenCalled();
    expect(engine.mode).toBe('third-person');
    expect(engine.setSprintMode).not.toHaveBeenCalled();
  });

  it('closes the exploration list when an item in it opens a dialogue', async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(await screen.findByRole('button', { name: 'Things to do' }));
    await user.click(screen.getByRole('button', { name: 'Say hello to Pip' }));
    expect(screen.queryByRole('dialog', { name: 'Things to do here' })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Say hello to Pip' })).toBeInTheDocument();
  });
});

describe('ThreeLocationWorldView sprint setting (running & sprinting)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    engine.options = null;
    getWorldStateMock.mockResolvedValue({
      discoveredIds: [],
      metCharacterIds: [],
      lastCheckpointId: undefined,
    });
    listAllWorldChangesMock.mockResolvedValue([]);
    vi.mocked(getInventory).mockResolvedValue({ ownedItemIds: [], grantedRuleIds: [] });
    vi.mocked(listQuestStates).mockResolvedValue([]);
    vi.mocked(getCompanionProfile).mockResolvedValue(null);
  });

  it('starts the scene with the child’s saved sprint mode', async () => {
    window.localStorage.setItem('lai:sprint-mode:child-1', 'toggle');
    renderView();
    await waitFor(() =>
      expect((engine.options as { sprintMode?: string } | null)?.sprintMode).toBe('toggle'),
    );
  });

  it('offers hold or tap Shift, applies a change at once and remembers it', async () => {
    renderView();
    await userEvent.click(await screen.findByRole('button', { name: 'Settings' }));
    const tap = await screen.findByRole('radio', { name: 'Tap Shift to switch' });
    expect(screen.getByRole('radio', { name: 'Hold Shift' })).toBeChecked();
    await userEvent.click(tap);
    expect(tap).toBeChecked();
    expect(engine.setSprintMode).toHaveBeenCalledWith('toggle');
    expect(window.localStorage.getItem('lai:sprint-mode:child-1')).toBe('toggle');
    window.localStorage.clear();
  });
});

describe('ThreeLocationWorldView guidance setting (NAV-ENGINE-03c)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    getWorldStateMock.mockResolvedValue({
      discoveredIds: [],
      metCharacterIds: [],
      lastCheckpointId: undefined,
    });
    listAllWorldChangesMock.mockResolvedValue([]);
    vi.mocked(getInventory).mockResolvedValue({ ownedItemIds: [], grantedRuleIds: [] });
    vi.mocked(listQuestStates).mockResolvedValue([]);
    vi.mocked(getCompanionProfile).mockResolvedValue(null);
  });

  const GUIDED: ThreeLocationManifest = { ...TEST_COVE, guidance: { nextActivity: true } };

  it('offers usual, always or never where the scene guides, and remembers the choice per child', async () => {
    renderView(GUIDED.regionId, repositoryOf(WELCOME_HARBOR_MANIFEST, GUIDED));
    await userEvent.click(await screen.findByRole('button', { name: 'Settings' }));
    const group = await screen.findByRole('group', { name: 'Show the way to my next goal' });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Usual for me' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Do not show' }));
    expect(screen.getByRole('radio', { name: 'Do not show' })).toBeChecked();
    expect(window.localStorage.getItem('lai:guidance:child-1')).toBe('off');
    await userEvent.click(screen.getByRole('radio', { name: 'Usual for me' }));
    // "Usual" stores nothing, so a later change to the band profiles reaches this child.
    expect(window.localStorage.getItem('lai:guidance:child-1')).toBeNull();
  });

  it('starts from the saved choice', async () => {
    window.localStorage.setItem('lai:guidance:child-1', 'on');
    renderView(GUIDED.regionId, repositoryOf(WELCOME_HARBOR_MANIFEST, GUIDED));
    await userEvent.click(await screen.findByRole('button', { name: 'Settings' }));
    expect(await screen.findByRole('radio', { name: 'Always show' })).toBeChecked();
  });

  it('shows no guidance choice where the scene does not guide', async () => {
    renderView();
    await userEvent.click(await screen.findByRole('button', { name: 'Settings' }));
    await screen.findByRole('radio', { name: 'Hold Shift' });
    expect(screen.queryByRole('group', { name: 'Show the way to my next goal' })).toBeNull();
  });
});

/**
 * `entryRequirements` (SC-R10-01, documented in `docs/engine/03_GENERIC_3D_WORLD_RUNTIME.md`,
 * "Entry requirements"): optional, a list read as an AND, evaluated against the same world snapshot
 * as everything else, and closed whenever the snapshot could not be read. Absent means open.
 */
describe('entryRequirements', () => {
  const GATED_BY = (...requirements: NonNullable<ThreeLocationManifest['entryRequirements']>) =>
    ({
      ...TEST_COVE,
      regionId: 'gated-cove',
      entryRequirements: requirements,
      copy: { ...TEST_COVE.copy, locked: 'Not discovered yet.' },
    }) satisfies ThreeLocationManifest;

  const renderGated = (manifest: ThreeLocationManifest) =>
    renderView(manifest.regionId, repositoryOf(manifest));

  beforeEach(() => {
    vi.clearAllMocks();
    engine.bus = null;
    getWorldStateMock.mockResolvedValue({ discoveredIds: [], metCharacterIds: [] });
    listAllWorldChangesMock.mockResolvedValue([]);
    vi.mocked(getInventory).mockResolvedValue({ ownedItemIds: [], grantedRuleIds: [] });
    vi.mocked(listQuestStates).mockResolvedValue([]);
    vi.mocked(getCompanionProfile).mockResolvedValue(null);
  });

  it('is open when the manifest has none (absent means open, every existing region)', async () => {
    renderView('test-cove', repositoryOf(TEST_COVE));
    expect(await screen.findByText('Explore the cove.')).toBeInTheDocument();
    expect(screen.queryByText('Not discovered yet.')).not.toBeInTheDocument();
  });

  it('shows the authored locked copy and builds no engine while a requirement is unmet', async () => {
    renderGated(GATED_BY({ type: 'WORLD_CHANGE_PRESENT', changeKey: 'A_KEY' }));
    expect(await screen.findByText('Not discovered yet.')).toBeInTheDocument();
    expect(engine.bus).toBeNull();
    expect(screen.getByRole('link', { name: 'Back to Welcome Harbor' })).toHaveAttribute(
      'href',
      '/island/child-1',
    );
  });

  it('opens once the requirement holds', async () => {
    listAllWorldChangesMock.mockResolvedValue([{ changeKey: 'A_KEY' }] as never);
    renderGated(GATED_BY({ type: 'WORLD_CHANGE_PRESENT', changeKey: 'A_KEY' }));
    expect(await screen.findByText('Explore the cove.')).toBeInTheDocument();
  });

  it('is an AND: every requirement must hold, not just one', async () => {
    listAllWorldChangesMock.mockResolvedValue([{ changeKey: 'A_KEY' }] as never);
    renderGated(
      GATED_BY(
        { type: 'WORLD_CHANGE_PRESENT', changeKey: 'A_KEY' },
        { type: 'WORLD_CHANGE_PRESENT', changeKey: 'B_KEY' },
      ),
    );
    expect(await screen.findByText('Not discovered yet.')).toBeInTheDocument();
    cleanup();
    listAllWorldChangesMock.mockResolvedValue([
      { changeKey: 'A_KEY' },
      { changeKey: 'B_KEY' },
    ] as never);
    renderGated(
      GATED_BY(
        { type: 'WORLD_CHANGE_PRESENT', changeKey: 'A_KEY' },
        { type: 'WORLD_CHANGE_PRESENT', changeKey: 'B_KEY' },
      ),
    );
    expect(await screen.findByText('Explore the cove.')).toBeInTheDocument();
  });

  it('fails closed: a failed progress read has no keys, so a gated place stays shut', async () => {
    listAllWorldChangesMock.mockRejectedValue(new Error('offline'));
    renderGated(GATED_BY({ type: 'WORLD_CHANGE_PRESENT', changeKey: 'A_KEY' }));
    // BR20: unknown progress is said as unknown (with a retry), never as "not discovered".
    expect(await screen.findByText(/could not load your island progress/i)).toBeInTheDocument();
    expect(screen.queryByText('Not discovered yet.')).toBeNull();
    expect(engine.bus).toBeNull();
  });

  it('falls back to a calm default when a gated manifest authors no locked copy', async () => {
    renderGated({
      ...GATED_BY({ type: 'WORLD_CHANGE_PRESENT', changeKey: 'A_KEY' }),
      copy: TEST_COVE.copy,
    });
    expect(await screen.findByText(/has not been discovered yet/i)).toBeInTheDocument();
  });
});

/**
 * BR20 (owner QA 2026-12-14): the harbor read its five progress reads all-or-nothing, so one
 * unrelated failure dropped BRIDGE_REPAIRED and rebuilt the broken bridge, its gap collider and the
 * broken-bridge adventure entry. Each read now stands alone, and the scene is never built on a
 * world-change read that failed.
 */
describe('ThreeLocationWorldView world snapshot (BR20)', () => {
  const REPAIRED = {
    id: 'wc-1',
    childProfileId: 'child-1',
    locationSlug: 'welcome-harbor',
    changeType: 'BRIDGE_REPAIRED',
    changeKey: 'BRIDGE_REPAIRED',
    sourceSessionId: 'session-1',
    createdAt: '2026-12-14T00:00:00Z',
  };
  const builtKeys = () =>
    (engine.options as { worldState?: { worldChangeKeys?: readonly string[] } } | null)?.worldState
      ?.worldChangeKeys;

  beforeEach(() => {
    vi.clearAllMocks();
    engine.bus = null;
    engine.options = null;
    getWorldStateMock.mockResolvedValue({
      discoveredIds: [],
      metCharacterIds: [],
      lastCheckpointId: 'welcome-harbor:shed',
    });
    listAllWorldChangesMock.mockResolvedValue([REPAIRED]);
    vi.mocked(getInventory).mockResolvedValue({ ownedItemIds: [], grantedRuleIds: [] });
    vi.mocked(listQuestStates).mockResolvedValue([]);
    vi.mocked(getCompanionProfile).mockResolvedValue(null);
  });

  it.each([
    ['the world state', () => getWorldStateMock.mockRejectedValue(new Error('offline'))],
    ['the companion', () => vi.mocked(getCompanionProfile).mockRejectedValue(new Error('500'))],
    ['the backpack', () => vi.mocked(getInventory).mockRejectedValue(new Error('500'))],
    ['the quests', () => vi.mocked(listQuestStates).mockRejectedValue(new Error('parse'))],
  ])('keeps BRIDGE_REPAIRED when %s cannot be read', async (_name, fail) => {
    fail();
    renderView();
    await waitFor(() => expect(engine.options).not.toBeNull());
    expect(builtKeys()).toEqual(['BRIDGE_REPAIRED']);
    // The broken-bridge adventure entry is never offered again to a child who mended it.
    await openThingsToDo();
    expect(screen.queryByRole('button', { name: /The broken bridge/ })).toBeNull();
  });

  it('never builds the scene on a failed world-change read; it says so calmly and can retry', async () => {
    const user = userEvent.setup();
    listAllWorldChangesMock.mockRejectedValueOnce(new Error('offline'));
    renderView();
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.getByText(/could not load your island progress/i)).toBeInTheDocument();
    // No broken bridge presented as fact: nothing is built until the keys are known.
    expect(engine.options).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(engine.options).not.toBeNull());
    expect(builtKeys()).toEqual(['BRIDGE_REPAIRED']);
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('waits for world changes a layout reads only through a signal, under any key (requiresSignalId)', async () => {
    // No WORLD_CHANGE_* requirement anywhere: only a platform raised by a world-change signal, the
    // way Django layouts write it (crocodile_creek_layout.py, firepeak_heart_layout.py).
    const signalled = {
      ...CASTLE_WRITING_ROOM_MANIFEST,
      regionId: 'signal-room',
      platforms: [{ id: 'signal-ledge', requiresSignalId: 'world:LEDGE_RAISED' }],
    } as unknown as ThreeLocationManifest;
    // Copy that merely mentions "world:" is not a dependency: that room still opens.
    const wordy: ThreeLocationManifest = {
      ...CASTLE_WRITING_ROOM_MANIFEST,
      regionId: 'wordy-room',
      copy: {
        ...CASTLE_WRITING_ROOM_MANIFEST.copy,
        instructions: 'Explore the world: walk around.',
      },
    };
    listAllWorldChangesMock.mockRejectedValue(new Error('offline'));
    const first = renderView('signal-room', repositoryOf(signalled, wordy));
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(engine.options).toBeNull();
    first.unmount();
    renderView('wordy-room', repositoryOf(signalled, wordy));
    expect(await screen.findByText('Explore the world: walk around.')).toBeInTheDocument();
    await waitFor(() => expect(engine.options).not.toBeNull());
  });

  it('a failed refresh keeps the keys already read; it never takes the mended bridge away', async () => {
    const user = userEvent.setup();
    const cove: ThreeLocationManifest = {
      ...TEST_COVE,
      interactions: [
        ...TEST_COVE.interactions,
        {
          id: 'cove-bridge',
          type: 'LOCATION',
          trigger: 'TAP',
          title: 'Cross the mended bridge',
          targetId: 'boat',
          requirements: [{ type: 'WORLD_CHANGE_PRESENT', changeKey: 'BRIDGE_REPAIRED' }],
          action: { kind: 'NAVIGATE', to: 'worlds' },
        },
      ],
    };
    renderView('test-cove', repositoryOf(cove));
    await screen.findByText('Explore the cove.');
    await openThingsToDo();
    expect(await screen.findByRole('button', { name: 'Cross the mended bridge' })).toBeVisible();

    await emit('PlayerEnteredZone', { zoneId: 'cove-cave' });
    listAllWorldChangesMock.mockRejectedValue(new Error('offline'));
    await user.click(screen.getByRole('button', { name: 'discover cove-secret' }));
    await waitFor(() => expect(listAllWorldChangesMock).toHaveBeenCalledTimes(2));
    await openThingsToDo();
    expect(await screen.findByRole('button', { name: 'Cross the mended bridge' })).toBeVisible();
  });
});
