import { render, screen } from '@testing-library/react';
import type { AgeBandValue } from '../child-profile/constants';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { WonderwildForestWorldView } from './WonderwildForestWorldView';
import { listAllWorldChanges, resumeOrStartSession } from '../adventures/api';
import { getAdventureTemplate } from '../adventures/content';
import { BUZZ_AND_THE_WAGGLE_DANCE } from '../adventures/content/buzzAndTheWaggleDance';

vi.mock('phaser', () => ({
  default: { AUTO: 0, Scale: { FIT: 0, CENTER_BOTH: 0 } },
}));

vi.mock('./scenes/WonderwildForestScene', () => ({
  WonderwildForestScene: class {},
  WORLD_WIDTH: 960,
  WORLD_HEIGHT: 640,
}));

vi.mock('./PhaserGameContainer', () => ({
  PhaserGameContainer: () => <div data-testid="phaser-game-container" />,
}));

vi.mock('../adventures/api', () => ({
  listAllWorldChanges: vi.fn(),
  resumeOrStartSession: vi.fn(),
}));

// Only `getAdventureTemplate` is stubbed; `isAdventureForAgeBand` keeps its
// real implementation so the age gate is exercised rather than mocked away.
vi.mock('../adventures/content', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../adventures/content')>()),
  getAdventureTemplate: vi.fn(),
}));

// Phase 26: every world view now joins world changes with the backpack and
// the child's own discoveries (`useExplorableWorld`), so both reads have to
// resolve or the whole context falls back to empty.
vi.mock('../rewards/api', () => ({
  getInventory: vi.fn(),
}));

vi.mock('../discovery/api', () => ({
  getWorldState: vi.fn(),
  recordCharacterMet: vi.fn(),
  recordDiscovery: vi.fn(),
  getDiscoveryDefinition: vi.fn(),
}));

import { getInventory } from '../rewards/api';
import {
  getDiscoveryDefinition,
  recordCharacterMet,
  recordDiscovery,
  getWorldState,
} from '../discovery/api';

const listAllWorldChangesMock = vi.mocked(listAllWorldChanges);
const getInventoryMock = vi.mocked(getInventory);
const getWorldStateMock = vi.mocked(getWorldState);
const getDiscoveryDefinitionMock = vi.mocked(getDiscoveryDefinition);
const recordDiscoveryMock = vi.mocked(recordDiscovery);
const recordCharacterMetMock = vi.mocked(recordCharacterMet);
const resumeOrStartSessionMock = vi.mocked(resumeOrStartSession);
const getAdventureTemplateMock = vi.mocked(getAdventureTemplate);

// Defaults to the band every world-startable adventure is authored for,
// so existing cases keep meaning what they said; the age-gate case passes
// a different one.
/** The Adventure page, as far as these tests need: which adventure was opened. */
function AdventureRoute() {
  const { templateSlug } = useParams();
  return (
    <>
      <p>Adventure route</p>
      <p data-testid="adventure-slug">{templateSlug}</p>
    </>
  );
}

function renderWorldView(ageBand: AgeBandValue = 'PATHFINDER') {
  return render(
    <MemoryRouter initialEntries={['/island/child-1/world/wonderwild-forest']}>
      <Routes>
        <Route
          path="/island/:childId/world/wonderwild-forest"
          element={
            <WonderwildForestWorldView childId="child-1" avatarKey="FOX" ageBand={ageBand} />
          }
        />
        <Route
          path="/island/:childId/locations/:locationSlug/adventures/:templateSlug"
          element={<AdventureRoute />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('WonderwildForestWorldView', () => {
  beforeEach(() => {
    listAllWorldChangesMock.mockReset();
    getInventoryMock.mockReset();
    getWorldStateMock.mockReset();
    getDiscoveryDefinitionMock.mockReset();
    recordDiscoveryMock.mockReset();
    recordCharacterMetMock.mockReset();
    getInventoryMock.mockResolvedValue({ ownedItemIds: [], grantedRuleIds: [] });
    getWorldStateMock.mockResolvedValue({ discoveredIds: [], metCharacterIds: [] });
    recordCharacterMetMock.mockResolvedValue(undefined);
    resumeOrStartSessionMock.mockReset();
    getAdventureTemplateMock.mockReset();
  });

  it('shows a loading state before world changes resolve', async () => {
    listAllWorldChangesMock.mockReturnValue(new Promise(() => {}));

    renderWorldView();

    expect(screen.getByText(/loading wonderwild forest/i)).toBeInTheDocument();
  });

  it('lists every always-available interaction as an accessible alternative to walking', async () => {
    listAllWorldChangesMock.mockResolvedValue([]);

    renderWorldView();

    expect(await screen.findByText('The buzzing bee hive')).toBeInTheDocument();
    expect(screen.getByText('Peek at the hive')).toBeInTheDocument();
    expect(screen.getByText('A quiet pond')).toBeInTheDocument();
    expect(screen.getByText('A pile of leaves')).toBeInTheDocument();
    expect(screen.getByText('A shadowy cave')).toBeInTheDocument();
    expect(screen.getByText('A quiet clearing')).toBeInTheDocument();
    expect(screen.getByText('The path back to Welcome Harbor')).toBeInTheDocument();
    expect(screen.queryByText('The hive you already discovered')).not.toBeInTheDocument();
  });

  it('starts the real adventure session and navigates there from the accessible list', async () => {
    const user = userEvent.setup();
    listAllWorldChangesMock.mockResolvedValue([]);
    getAdventureTemplateMock.mockReturnValue(BUZZ_AND_THE_WAGGLE_DANCE);
    resumeOrStartSessionMock.mockResolvedValue({
      id: 'session-1',
      currentStepId: BUZZ_AND_THE_WAGGLE_DANCE.entryStepId,
    } as never);

    renderWorldView();
    await user.click(await screen.findByText('The buzzing bee hive'));
    await user.click(screen.getByRole('button', { name: /start the adventure/i }));

    // LAI-ADV-LIFECYCLE-01b: it only navigates; the Adventure page's entry gate decides.
    expect(await screen.findByTestId('adventure-slug')).toHaveTextContent(
      BUZZ_AND_THE_WAGGLE_DANCE.slug,
    );
    expect(resumeOrStartSessionMock).not.toHaveBeenCalled();
    expect(await screen.findByText('Adventure route')).toBeInTheDocument();
  });

  it('offers the already-discovered narration instead of the adventure once the hive is discovered', async () => {
    listAllWorldChangesMock.mockResolvedValue([{ changeKey: 'WAGGLE_DANCE_DISCOVERED' } as never]);

    renderWorldView();

    expect(await screen.findByText('The hive you already discovered')).toBeInTheDocument();
    expect(screen.queryByText('The buzzing bee hive')).not.toBeInTheDocument();
    expect(screen.getByText('Peek at the hive')).toBeInTheDocument();
  });

  it('shows a plain message for a SHOW_MESSAGE interaction instead of trying to start a session', async () => {
    const user = userEvent.setup();
    listAllWorldChangesMock.mockResolvedValue([]);

    renderWorldView();
    await user.click(await screen.findByText('A pile of leaves'));

    expect(await screen.findByText(/red, gold, and brown leaves/i)).toBeInTheDocument();
    expect(resumeOrStartSessionMock).not.toHaveBeenCalled();
  });

  it('dismisses the interaction panel without navigating', async () => {
    const user = userEvent.setup();
    listAllWorldChangesMock.mockResolvedValue([]);

    renderWorldView();
    await user.click(await screen.findByText('A pile of leaves'));
    await user.click(screen.getByRole('button', { name: /not now/i }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  /**
   * Phase 26 (docs/ROADMAP.md Phase 26). A `DISCOVER` action is the one kind
   * that writes: it records the find on open, rather than behind a button,
   * because the child already did the thing that finds a secret.
   */
  describe('secrets', () => {
    it('records the find and shows the reveal line when the child opens one', async () => {
      const user = userEvent.setup();
      listAllWorldChangesMock.mockResolvedValue([]);
      getDiscoveryDefinitionMock.mockReturnValue({
        id: 'wonderwild-glowworm-cave',
        locationSlug: 'x',
        kind: 'HIDDEN_OBJECT',
        title: 'A shadowy cave',
        revealMessage: 'You found something wonderful.',
        lockedMessage: 'Something is here, but not yet.',
        requirements: [{ type: 'ALWAYS' }],
      });
      recordDiscoveryMock.mockResolvedValue({
        outcome: {
          discoveryId: 'wonderwild-glowworm-cave',
          title: 'A shadowy cave',
          status: 'FOUND_NOW',
          message: 'You found something wonderful.',
        },
        rewardMessages: ['A shell is yours to keep.'],
        newItemIds: ['moon-shell'],
      });

      renderWorldView();
      await user.click(await screen.findByText('A shadowy cave'));

      expect(await screen.findByText('You found something wonderful.')).toBeInTheDocument();
      // The authored celebration rides along in the same panel, so finding a
      // thing and getting the thing are one beat rather than two screens.
      expect(screen.getByText('A shell is yours to keep.')).toBeInTheDocument();
      expect(recordDiscoveryMock).toHaveBeenCalledWith(
        'child-1',
        expect.objectContaining({ id: 'wonderwild-glowworm-cave' }),
      );
    });

    it('shows the calm locked line, not an error, for a secret that will not open yet', async () => {
      const user = userEvent.setup();
      listAllWorldChangesMock.mockResolvedValue([]);
      getDiscoveryDefinitionMock.mockReturnValue({
        id: 'wonderwild-glowworm-cave',
        locationSlug: 'x',
        kind: 'LOCKED_DOOR',
        title: 'A shadowy cave',
        revealMessage: 'It opens.',
        lockedMessage: 'It is locked, and the keyhole is an odd shape.',
        requirements: [{ type: 'ITEM_OWNED', itemId: 'driftwood-key' }],
      });
      recordDiscoveryMock.mockResolvedValue({
        outcome: {
          discoveryId: 'wonderwild-glowworm-cave',
          title: 'A shadowy cave',
          status: 'LOCKED',
          message: 'It is locked, and the keyhole is an odd shape.',
        },
        rewardMessages: [],
        newItemIds: [],
      });

      renderWorldView();
      await user.click(await screen.findByText('A shadowy cave'));

      expect(
        await screen.findByText('It is locked, and the keyhole is an odd shape.'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  it('offers the unmarked walk-in secret in the accessible list too', async () => {
    listAllWorldChangesMock.mockResolvedValue([]);

    renderWorldView();

    expect(await screen.findByText('A green light under the ferns')).toBeInTheDocument();
  });

  /**
   * Wonderwild Forest is authored for Pathfinders only, so a Sprout is told
   * so rather than being started into it. Pirate Builder Bay covers all three
   * bands; this is the other half of `resolveAdventureForAgeBand`.
   */
  it('refuses to start anything for a band the location has no adventure for', async () => {
    const user = userEvent.setup();
    listAllWorldChangesMock.mockResolvedValue([]);

    renderWorldView('SPROUT');
    await user.click(await screen.findByText('The buzzing bee hive'));

    expect(await screen.findByText(/not available for your age yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /start the adventure/i })).not.toBeInTheDocument();
    expect(resumeOrStartSessionMock).not.toHaveBeenCalled();
  });
});
