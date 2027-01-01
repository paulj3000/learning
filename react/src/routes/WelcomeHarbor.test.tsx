import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** AP-02 and AP-03: the child homepage on the Django API (the only backend, AMP-03). */

const mocks = vi.hoisted(() => ({
  getChildProfile: vi.fn(),
  getIslandsFor: vi.fn(),
  getChildHomeFor: vi.fn(),
  getCompanionProfile: vi.fn(),
  listAllWorldChanges: vi.fn(),
  loadCatalogSnapshot: vi.fn(),
}));

const avatarCustomizer = vi.hoisted(() => vi.fn());
vi.mock('../features/characters/AvatarCustomizer', () => ({
  AvatarCustomizer: (props: { childId: string; viewer?: string }) => {
    avatarCustomizer(props.childId, props.viewer);
    return <div data-testid="avatar-customizer" />;
  },
}));
vi.mock('../api/config', () => ({ DJANGO_API_CONFIG: { baseUrl: '' } }));
vi.mock('../api/play/islandsApi', () => ({ getIslandsFor: mocks.getIslandsFor }));
vi.mock('../api/play/homeApi', () => ({ getChildHomeFor: mocks.getChildHomeFor }));
vi.mock('../features/child-profile/api', () => ({ getChildProfile: mocks.getChildProfile }));
vi.mock('../features/island/api', () => ({
  getCompanionProfile: mocks.getCompanionProfile,
  getOrCreateCompanionProfile: vi.fn(),
}));
vi.mock('../features/adventures/api', () => ({ listAllWorldChanges: mocks.listAllWorldChanges }));
vi.mock('../features/catalog/availabilityApi', () => ({
  loadCatalogSnapshot: mocks.loadCatalogSnapshot,
}));

import { WALK_HARBOR_LABEL, WelcomeHarbor } from './WelcomeHarbor';

const AREA = { regionId: 'treasure-rush-cove', title: 'Treasure Cove', available: true };

function islandsView() {
  return {
    autoSelectIslandId: null,
    islands: [
      {
        islandId: 'learning-adventure-island',
        title: 'Learning Adventure Island',
        tagline: 'Home',
        isHome: true,
        ageBands: ['PATHFINDER'],
        subjects: ['Counting'],
        thumbnailAssetId: null,
        unlocked: true,
        lockedHint: null,
        progress: { placesExplored: 1, placesTotal: 2 },
        places: [
          {
            placeId: 'pirate-builder-bay',
            title: 'Pirate Builder Bay',
            tagline: 'Build',
            adventureCount: 2,
            explored: true,
            area: AREA,
          },
          {
            placeId: 'storykeeper-castle',
            title: 'Storykeeper Castle',
            tagline: 'Stories',
            adventureCount: 1,
            explored: false,
            area: null,
          },
        ],
      },
      {
        islandId: 'creature-care-cove',
        title: 'Creature Care Cove',
        tagline: 'Cove',
        isHome: false,
        ageBands: ['PATHFINDER'],
        subjects: ['Caring routines'],
        thumbnailAssetId: null,
        unlocked: false,
        lockedHint: 'Help Pip at Pirate Builder Bay.',
        progress: { placesExplored: 0, placesTotal: 2 },
        places: [],
      },
    ],
  };
}

const HOME = {
  lastRegion: null,
  resume: [
    {
      regionId: 'treasure-rush-cove',
      title: 'Treasure Cove',
      description: 'Help Pip.',
      placeTitle: 'Pirate Builder Bay',
      available: true,
      status: 'IN_PROGRESS',
      chestsTotal: 4,
      chestsOpened: 2,
      canResume: true,
    },
  ],
  nextRegions: [],
  featured: null,
  progress: {
    completedSessions: 1,
    worldChanges: 1,
    items: 1,
    questsCompleted: 0,
    questsActive: 1,
  },
  recentItems: [{ itemId: 'coin', displayName: 'Gold coin' }],
};

function renderHome(state?: unknown) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/island/child-1', state }]}>
      <Routes>
        <Route path="/island/:childId" element={<WelcomeHarbor />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getChildProfile.mockResolvedValue({
    id: 'child-1',
    nickname: 'Robin',
    ageBand: 'PATHFINDER',
    avatarKey: 'fox',
  });
  mocks.getIslandsFor.mockResolvedValue(islandsView());
  mocks.getChildHomeFor.mockResolvedValue(HOME);
});

describe('WelcomeHarbor (AP-02, AP-03; Django is the only backend)', () => {
  it('makes no avatar request and mounts no picker while the CAE flag is off', async () => {
    vi.stubEnv('VITE_LAI_CAE_ENABLED', '');
    avatarCustomizer.mockClear();
    renderHome();
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByTestId('avatar-customizer')).not.toBeInTheDocument();
    expect(avatarCustomizer).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it("mounts the child's own picker when the CAE flag is on (it shows nothing until the grown-up allows it)", async () => {
    vi.stubEnv('VITE_LAI_CAE_ENABLED', 'true');
    avatarCustomizer.mockClear();
    renderHome();
    expect(await screen.findByTestId('avatar-customizer')).toBeInTheDocument();
    expect(avatarCustomizer).toHaveBeenCalledWith(expect.any(String), 'child');
    vi.unstubAllEnvs();
  });

  it('draws the dashboard and the way to the Realm Explorer, and reads only the home summary', async () => {
    renderHome();
    expect(
      await screen.findByRole('heading', { name: 'Continue your adventure' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Keep going' })).toHaveAttribute(
      'href',
      '/island/child-1/explore/treasure-rush-cove',
    );

    const teaser = screen.getByRole('region', { name: /Realm Explorer/ });
    expect(within(teaser).getByRole('link', { name: 'Explore the Realms' })).toHaveAttribute(
      'href',
      '/island/child-1/realms',
    );
    // The Realms have their own page now; Home neither lists them nor reads the catalog.
    expect(screen.queryByRole('region', { name: 'Where to next?' })).not.toBeInTheDocument();
    expect(mocks.getIslandsFor).not.toHaveBeenCalled();

    expect(mocks.getChildHomeFor).toHaveBeenCalledWith('child-1');
    expect(mocks.getCompanionProfile).not.toHaveBeenCalled();
    expect(mocks.listAllWorldChanges).not.toHaveBeenCalled();
    expect(mocks.loadCatalogSnapshot).not.toHaveBeenCalled();
  });

  it('says calmly that the adventure is saved after "Leave island" (AP-04), and only then', async () => {
    renderHome({ leftIsland: true });
    expect(
      await screen.findByText('Your adventure is saved.', { exact: false }),
    ).toBeInTheDocument();
    cleanup();
    renderHome();
    await screen.findByRole('heading', { name: 'Continue your adventure' });
    expect(screen.queryByText(/Your adventure is saved/)).not.toBeInTheDocument();
  });

  it('draws the homepage with the Adventure Portal theme inside the child shell (AP-01)', async () => {
    renderHome();
    const hero = await screen.findByRole('region', { name: 'Welcome Harbor' });
    expect(
      within(hero).getByRole('heading', { level: 1, name: 'Welcome Harbor' }),
    ).toBeInTheDocument();
    expect(within(hero).getByText('Welcome back, Robin!')).toBeInTheDocument();
    expect(hero).toHaveAttribute('data-portal', 'welcome-hero');
    expect(hero).toHaveClass('bg-ocean-700', 'text-white');
    expect(hero.closest('[data-shell="child"]')).not.toBeNull();
    expect(screen.getByRole('navigation', { name: 'Island' })).toBeInTheDocument();
    const library = screen.getByRole('link', { name: 'Open the adventure library (new!)' });
    expect(library).toHaveAttribute('href', '/island/child-1/library');
    expect(library).toHaveAttribute('data-slot', 'portal-button');
    expect(library).toHaveClass('bg-purple-700', 'min-h-14');
  });

  it('keeps the way to the Realms when the home summary fails, and says so calmly', async () => {
    mocks.getChildHomeFor.mockRejectedValue(new Error('offline'));
    renderHome();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You can still explore the Realms below.',
    );
    expect(screen.getByRole('link', { name: 'Explore the Realms' })).toBeInTheDocument();
  });

  it('shows the calm error when the child profile itself cannot load', async () => {
    mocks.getChildProfile.mockRejectedValue(new Error('offline'));
    renderHome();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong loading the island.',
    );
    expect(screen.getByRole('link', { name: 'Back to your family page' })).toHaveAttribute(
      'href',
      '/home',
    );
  });

  it('says so when the child profile does not exist', async () => {
    mocks.getChildProfile.mockResolvedValue(null);
    renderHome();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'We could not find that child profile.',
    );
    expect(screen.getByRole('link', { name: 'Back to your family page' })).toHaveAttribute(
      'href',
      '/home',
    );
  });
});

describe('My Island entry on the child homepage (MLI-06, D7)', () => {
  it('draws nothing for My Island while the flag is off, and the rest of the page is unchanged', async () => {
    vi.stubEnv('VITE_LAI_MY_ISLAND_ENABLED', 'false');
    const { container } = renderHome();
    await screen.findByRole('link', { name: 'Explore the Realms' });
    expect(screen.queryByText(/my island/i)).toBeNull();
    expect(container.querySelector('[data-portal="my-island-entry"]')).toBeNull();
    // Every existing tile is still there, in the same order, with the same links.
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('/island/child-1/realms');
  });

  it('shows one link to the generic island route when the flag is on', async () => {
    vi.stubEnv('VITE_LAI_MY_ISLAND_ENABLED', 'true');
    renderHome();
    const link = await screen.findByRole('link', { name: 'Visit My Island' });
    expect(link.getAttribute('href')).toBe('/island/child-1/explore/my-island');
    expect(screen.getAllByRole('link', { name: /my island/i })).toHaveLength(1);
    expect(screen.getByRole('heading', { name: /my island/i })).toBeTruthy();
  });

  it.each(['false'])('stays off for %j', async (value) => {
    vi.stubEnv('VITE_LAI_MY_ISLAND_ENABLED', value);
    renderHome();
    await screen.findByRole('link', { name: 'Explore the Realms' });
    expect(screen.queryByRole('link', { name: 'Visit My Island' })).toBeNull();
  });

  it('is on by default, when the flag is unset or empty', async () => {
    vi.stubEnv('VITE_LAI_MY_ISLAND_ENABLED', '');
    renderHome();
    expect(await screen.findByRole('link', { name: 'Visit My Island' })).toBeTruthy();
  });

  it.each(['FALSE', '0', 'no', ' false'])(
    'is still on for %j (only the exact string false turns it off)',
    async (value) => {
      vi.stubEnv('VITE_LAI_MY_ISLAND_ENABLED', value);
      renderHome();
      expect(await screen.findByRole('link', { name: 'Visit My Island' })).toBeTruthy();
    },
  );

  it('adds nothing but the entry: the flag-on page has the flag-off links plus one', async () => {
    vi.stubEnv('VITE_LAI_MY_ISLAND_ENABLED', 'false');
    const off = renderHome();
    await screen.findByRole('link', { name: 'Explore the Realms' });
    const offHrefs = [...off.container.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    off.unmount();
    cleanup();
    vi.stubEnv('VITE_LAI_MY_ISLAND_ENABLED', 'true');
    const on = renderHome();
    await screen.findByRole('link', { name: 'Visit My Island' });
    const onHrefs = [...on.container.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(onHrefs.filter((href) => !offHrefs.includes(href))).toEqual([
      '/island/child-1/explore/my-island',
    ]);
    expect(offHrefs.every((href) => onHrefs.includes(href))).toBe(true);
  });
});

describe('Welcome Harbor identity and entry (LAI-NAV-04, owner decision D1)', () => {
  it('offers the 3D harbor as the primary entry for a Pathfinder', async () => {
    renderHome();
    const walk = await screen.findByRole('region', { name: /The harbor bridge is broken/ });
    expect(within(walk).getByRole('link', { name: WALK_HARBOR_LABEL })).toHaveAttribute(
      'href',
      '/island/child-1/explore/welcome-harbor',
    );
    expect(screen.queryByRole('link', { name: 'Explore the harbor in 3D (new!)' })).toBeNull();
    // Owner rule 2026-12-06: no Phaser view in the primary flow. D2 (2026-12-08): nor the early
    // 3D preview tile; every /world/ URL is off the harbor (they still resolve).
    for (const link of screen.getAllByRole('link')) {
      expect(link.getAttribute('href') ?? '').not.toMatch(/\/world($|\/)/);
    }
    expect(screen.queryByText(/early 3D preview/)).toBeNull();
  });

  it('offers Clockwork Harbor as its own tile (owner decision 2026-12-06)', async () => {
    renderHome();
    expect(await screen.findByRole('link', { name: 'Visit Clockwork Harbor' })).toHaveAttribute(
      'href',
      '/island/child-1/explore/clockwork-harbor',
    );
  });

  it('keeps the card hub for a Sprout, with the 3D harbor as an extra tile', async () => {
    mocks.getChildProfile.mockResolvedValue({
      id: 'child-1',
      nickname: 'Robin',
      ageBand: 'SPROUT',
      avatarKey: 'parrot',
    });
    renderHome();
    expect(
      await screen.findByRole('link', { name: 'Explore the harbor in 3D (new!)' }),
    ).toHaveAttribute('href', '/island/child-1/explore/welcome-harbor');
    expect(screen.queryByRole('region', { name: /The harbor bridge is broken/ })).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Welcome Harbor' })).toBeInTheDocument();
  });
});
