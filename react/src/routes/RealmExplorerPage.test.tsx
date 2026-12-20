import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  firepeakTestPlaces,
  northPoleTestIsland,
  testCatalog,
  testIsland,
} from '../features/realms/testCatalog';
import { ApiError } from '../api/errors';

/** AP-03: the Realm Explorer and a Realm's preview, with the Django API. */

const mocks = vi.hoisted(() => ({
  config: { baseUrl: '' } as { baseUrl: string },
  getIslandsFor: vi.fn(),
  getChildProfile: vi.fn(),
  resolve: vi.fn(),
  getDestinationAccess: vi.fn(),
}));

vi.mock('../api/config', () => ({
  get DJANGO_API_CONFIG() {
    return mocks.config;
  },
}));
vi.mock('../api/play/islandsApi', async (original) => ({
  ...(await original<typeof import('../api/play/islandsApi')>()),
  getIslandsFor: mocks.getIslandsFor,
}));
vi.mock('../features/child-profile/api', () => ({
  getChildProfile: mocks.getChildProfile,
  getChildPhotoUrl: vi.fn().mockResolvedValue(null),
}));
vi.mock('../features/portal/destinations/accessApi', () => ({
  getDestinationAccess: mocks.getDestinationAccess,
}));

/**
 * Django's `GET destinations/` answer (NAV-ENGINE-02a): every card Place and server Area open,
 * except the Heart of Firepeak's Area, locked on its prerequisite until `heartOpen`.
 */
function accessAnswer({ heartOpen = false } = {}) {
  return {
    version: 1,
    places: [
      'pirate-builder-bay',
      'storykeeper-castle',
      'castle-writing-room',
      'wonderwild-forest',
      'firepeak-volcano',
      'firepeak-heart',
      'north-pole-village',
      'dragons-sanctuary',
      'fossil-ridge-camp',
    ].map((slug) => ({ slug, open: true })),
    areas: [
      { regionId: 'treasure-rush-cove', open: true },
      { regionId: 'crocodile-creek', open: true },
      { regionId: 'firepeak-volcano', open: true },
      { regionId: 'north-pole-village', open: true },
      heartOpen
        ? { regionId: 'firepeak-heart', open: true }
        : {
            regionId: 'firepeak-heart',
            open: false,
            reason: 'PREREQUISITE',
            missing: ['FIREPEAK_VOLCANO_AWAKENED'],
          },
    ],
  };
}
vi.mock('../api/assets/djangoAssetResolver', () => ({
  djangoAssetResolverFor: () => ({ resolve: mocks.resolve }),
}));

import { RealmExplorerPage } from './RealmExplorerPage';
import { RealmDetailPage } from './RealmDetailPage';
import { clearRealmCatalogCache } from '../features/realms/useRealmCatalog';
import { notePrincipal, resetPrincipalsForTests } from '../api/principalCaches';

/** A link's path without its query (the registry may add `?returnTo=`). */
function pathOf(link: HTMLElement): string {
  return (link.getAttribute('href') ?? '').split('?')[0]!;
}

function Where() {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
}

function renderAt(path: string, state?: unknown) {
  return render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: path.split('?')[0],
          search: path.includes('?') ? `?${path.split('?')[1]}` : '',
          state,
        },
      ]}
    >
      <Routes>
        <Route path="/island/:childId/realms" element={<RealmExplorerPage />} />
        <Route path="/island/:childId/realms/:realmId" element={<RealmDetailPage />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

const card = (name: string) => screen.getByRole('article', { name });

beforeEach(() => {
  vi.clearAllMocks();
  clearRealmCatalogCache();
  mocks.config = { baseUrl: '' };
  mocks.getDestinationAccess.mockResolvedValue(accessAnswer());
  mocks.getChildProfile.mockResolvedValue({
    id: 'child-1',
    nickname: 'Robin',
    ageBand: 'PATHFINDER',
    avatarKey: 'fox',
    avatarPhotoKey: null,
  });
  mocks.getIslandsFor.mockResolvedValue(testCatalog());
  mocks.resolve.mockResolvedValue({ source: 'BUNDLED', family: 'image', url: '/x.png' });
});

describe('RealmExplorerPage (AP-03)', () => {
  it('never serves a cached catalog to the next person on a shared device (LAI-AUTH-06)', async () => {
    resetPrincipalsForTests();
    notePrincipal('parent', 'parent-1');
    const first = renderAt('/island/child-1/realms');
    expect(await screen.findByRole('article', { name: 'Treasure Cove' })).toBeVisible();
    first.unmount();
    // Still fresh, so the same person coming back is served from the cache.
    const again = renderAt('/island/child-1/realms');
    expect(await screen.findByRole('article', { name: 'Treasure Cove' })).toBeVisible();
    again.unmount();
    expect(mocks.getIslandsFor).toHaveBeenCalledTimes(1);

    // Parent 1 signs out and parent 2 signs in, within the freshness window. Opening the old URL
    // (browser history) must ask the server, which scopes the answer, not reuse the cache.
    notePrincipal('parent', null);
    notePrincipal('parent', 'parent-2');
    renderAt('/island/child-1/realms');
    await waitFor(() => expect(mocks.getIslandsFor).toHaveBeenCalledTimes(2));
  });

  it('shows the hero, the child, and cards for the published destinations', async () => {
    renderAt('/island/child-1/realms');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Explore the Realms' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Choose your next adventure. Discover hidden treasures, solve mysteries and explore magical worlds.',
      ),
    ).toBeInTheDocument();
    expect(await screen.findByRole('article', { name: 'Treasure Cove' })).toBeVisible();
    expect(card('Storykeeper Castle')).toBeInTheDocument();
    expect(card('Firepeak Volcano')).toBeInTheDocument();
    expect(card('Creature Care Cove')).toBeInTheDocument();
    expect(
      screen.queryByRole('article', { name: 'Learning Adventure Island' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'See all places on Adventure Island' }),
    ).toHaveAttribute('href', '/island/child-1/realms/learning-adventure-island');
    expect(within(screen.getByRole('banner')).getByText('Robin')).toBeInTheDocument();
    // Child-scoped: the catalog of the child in the URL, and no one else's.
    expect(mocks.getIslandsFor).toHaveBeenCalledWith('child-1');
    expect(mocks.getIslandsFor).toHaveBeenCalledTimes(1);
  });

  it('marks Realms as current in the navigation and offers no "Leave island" here', async () => {
    renderAt('/island/child-1/realms');
    await screen.findByRole('article', { name: 'Treasure Cove' });
    expect(screen.getByRole('link', { name: 'Realms' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('button', { name: 'Leave island' })).not.toBeInTheDocument();
  });

  it('gives each home destination its own existing route and educational subjects', async () => {
    renderAt('/island/child-1/realms');
    const treasure = await screen.findByRole('article', { name: 'Treasure Cove' });
    expect(
      within(treasure).getByRole('link', { name: 'Explore Treasure Cove in 3D' }),
    ).toHaveAttribute('href', '/island/child-1/explore/treasure-rush-cove');
    // LAI-NAV-01: the cove card opens only the cove; the bay is its own card.
    expect(
      within(treasure).queryByRole('link', { name: 'Visit Pirate Builder Bay' }),
    ).not.toBeInTheDocument();
    expect(within(treasure).getAllByRole('link')).toHaveLength(1);
    expect(within(treasure).getByText('Explored')).toBeInTheDocument();
    expect(within(treasure).getByRole('list', { name: 'Learn: Math' })).toBeInTheDocument();
    // LAI-NAV-02d: the castle card opens the castle itself, not its Place page, in every band.
    expect(
      within(card('Storykeeper Castle')).getByRole('link', {
        name: 'Visit Storykeeper Castle',
      }),
    ).toHaveAttribute(
      'href',
      `/island/child-1/explore/storykeeper-castle?returnTo=${encodeURIComponent('/island/child-1/realms')}`,
    );
    // LAI-NAV-03: Firepeak Volcano's card opens its registered destination, and only that.
    const volcanoLinks = within(card('Firepeak Volcano')).getAllByRole('link');
    expect(volcanoLinks.map((link) => link.textContent)).toEqual(['🧭Visit Firepeak Volcano']);
    expect(pathOf(volcanoLinks[0]!)).toBe('/island/child-1/explore/firepeak-volcano');
    expect(screen.queryByRole('article', { name: 'django-only-meadow' })).not.toBeInTheDocument();
  });

  it('shows a published North Pole alongside the home destinations without fabricating a route', async () => {
    const catalog = testCatalog();
    catalog.islands.push(
      testIsland('north-pole', {
        title: 'North Pole',
        tagline: 'Find the missing Christmas star.',
        // North Pole Village's 3D Area, as Django serves it (#98).
        places: northPoleTestIsland().places,
        seasonal: { slug: 'christmas', theme: 'CHRISTMAS', featured: true, inWindow: true },
      }),
    );
    mocks.getIslandsFor.mockResolvedValue(catalog);
    renderAt('/island/child-1/realms');
    const north = await screen.findByRole('article', { name: 'North Pole' });
    // LAI-NAV-03 R1: North Pole's only destination opens straight from the card; the preview
    // stays as a secondary link.
    expect(within(north).getByRole('link', { name: 'Start exploring North Pole' })).toHaveAttribute(
      'href',
      '/island/child-1/explore/north-pole-village',
    );
    expect(within(north).getByRole('link', { name: 'More about North Pole' })).toHaveAttribute(
      'href',
      '/island/child-1/realms/north-pole',
    );
    expect(within(north).getByText('Seasonal')).toBeInTheDocument();
    expect(within(north).getByText('Featured')).toBeInTheDocument();
    expect(screen.getByText('Showing all 6 destinations')).toBeInTheDocument();
    expect(
      screen
        .getAllByRole('article')
        .map((article) => within(article).getByRole('heading').textContent),
    ).toEqual([
      'Treasure Cove',
      'Pirate Builder Bay',
      'Storykeeper Castle',
      'Firepeak Volcano',
      'North Pole',
      'Creature Care Cove',
    ]);
  });

  it('does not expose individual places or entry links from a locked home Realm', async () => {
    const catalog = testCatalog();
    mocks.getIslandsFor.mockResolvedValue({
      ...catalog,
      islands: catalog.islands.map((island) =>
        island.isHome ? { ...island, unlocked: false } : island,
      ),
    });
    renderAt('/island/child-1/realms');
    const home = await screen.findByRole('article', { name: 'Adventure Island' });
    expect(within(home).getByText('Locked')).toBeInTheDocument();
    expect(within(home).queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Treasure Cove' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'See all places on Adventure Island' }),
    ).not.toBeInTheDocument();
  });

  it('shows a locked Realm with a lock and its hint, and nothing to press', async () => {
    renderAt('/island/child-1/realms');
    await screen.findByRole('article', { name: 'Treasure Cove' });
    const cove = card('Creature Care Cove');
    expect(within(cove).getByText('Locked')).toBeInTheDocument();
    expect(within(cove).getByText(/Help Pip at Pirate Builder Bay first\./)).toBeInTheDocument();
    expect(within(cove).queryByRole('link')).not.toBeInTheDocument();
    expect(within(cove).queryByRole('button')).not.toBeInTheDocument();
  });

  it('offers Continue straight into the 3D Area with an open session', async () => {
    mocks.getIslandsFor.mockResolvedValue(testCatalog({ resume: true }));
    renderAt('/island/child-1/realms');
    const home = await screen.findByRole('article', { name: 'Treasure Cove' });
    expect(within(home).getByRole('link', { name: 'Continue in Treasure Cove' })).toHaveAttribute(
      'href',
      '/island/child-1/explore/treasure-rush-cove',
    );
  });

  it('filters without leaving the page, and the URL keeps the choice', async () => {
    renderAt('/island/child-1/realms');
    await screen.findByRole('article', { name: 'Treasure Cove' });
    const subjects = screen.getByRole('group', { name: 'Subject' });
    expect(
      within(subjects)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['🌍All Realms', '🔢Math', '📖Reading', '🔬Science', '🎨Creativity']);

    await userEvent.click(within(subjects).getByRole('button', { name: 'Creativity' }));
    expect(within(subjects).getByRole('button', { name: 'Creativity' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.queryByRole('article', { name: 'Creature Care Cove' })).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: '' })).toBeDefined();
    expect(card('Storykeeper Castle')).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Treasure Cove' })).not.toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 5 destinations')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Ages 3 to 4' }));
    expect(card('Storykeeper Castle')).toBeInTheDocument();

    await userEvent.click(within(subjects).getByRole('button', { name: 'All Realms' }));
    await userEvent.click(screen.getByRole('button', { name: 'All ages' }));
    expect(screen.getByText('Showing all 5 destinations')).toBeInTheDocument();
    expect(mocks.getIslandsFor).toHaveBeenCalledTimes(1);
  });

  it('reads a filter from the URL, and explains when nothing matches', async () => {
    mocks.getIslandsFor.mockResolvedValue({
      ...testCatalog(),
      islands: testCatalog().islands.filter((island) => island.isHome),
    });
    renderAt('/island/child-1/realms?subject=SCIENCE&age=SPROUT');
    expect(await screen.findByRole('article', { name: 'Firepeak Volcano' })).toBeInTheDocument();
    renderAt('/island/child-1/realms?subject=MATH&age=UNKNOWN');
    expect((await screen.findAllByText('Showing 2 of 4 destinations')).length).toBeGreaterThan(0);
  });

  it('offers a way back to every Realm when the filter matches none', async () => {
    mocks.getIslandsFor.mockResolvedValue({
      ...testCatalog(),
      islands: testCatalog().islands.filter((island) => !island.isHome),
    });
    renderAt('/island/child-1/realms?subject=SCIENCE&age=SPROUT');
    expect(await screen.findByText('No destinations match that choice yet.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show all Realms' }));
    expect(screen.getByRole('article', { name: 'Creature Care Cove' })).toBeInTheDocument();
  });

  it('says calmly while loading, and offers to try again after an error', async () => {
    mocks.getIslandsFor.mockRejectedValueOnce(new Error('offline'));
    renderAt('/island/child-1/realms');
    expect(screen.getByText('Finding your Realms...')).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'We could not load the Realms right now.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('article', { name: 'Treasure Cove' })).toBeInTheDocument();
    expect(mocks.getIslandsFor).toHaveBeenCalledTimes(2);
  });

  it('says so when no Realm is published for this child yet', async () => {
    mocks.getIslandsFor.mockResolvedValue({ autoSelectIslandId: null, islands: [] });
    renderAt('/island/child-1/realms');
    expect(
      await screen.findByText('New Realms are on their way. Come back soon.'),
    ).toBeInTheDocument();
  });

  it('says calmly that the island is saved after "Leave island" (AP-04)', async () => {
    renderAt('/island/child-1/realms', { leftIsland: true });
    expect(
      screen.getByText('Your adventure is saved. Where would you like to go next?'),
    ).toBeInTheDocument();
  });

  it('draws every card without a picture download when no picture is published', async () => {
    renderAt('/island/child-1/realms');
    await screen.findByRole('article', { name: 'Treasure Cove' });
    expect(document.querySelector('img[src="/x.png"]')).toBeNull();
    expect(mocks.resolve).not.toHaveBeenCalled();
  });

  it('says why a load failed, and stops waiting, when the island does not answer', async () => {
    mocks.getIslandsFor.mockRejectedValueOnce(new ApiError('network', { code: 'timeout' }));
    renderAt('/island/child-1/realms');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('We could not load the Realms right now.');
    expect(alert).toHaveTextContent('The island is taking too long to answer.');
    expect(screen.queryByText('Finding your Realms...')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('article', { name: 'Treasure Cove' })).toBeInTheDocument();
  });

  it('asks for a grown-up to sign in again when the session has expired', async () => {
    mocks.getIslandsFor.mockRejectedValueOnce(new ApiError('unauthenticated'));
    renderAt('/island/child-1/realms');
    expect(
      await screen.findByRole('link', { name: 'Ask a grown-up to sign in again' }),
    ).toHaveAttribute('href', '/sign-in');
  });
});

describe('RealmExplorerPage: Pirate Builder Bay direct entry (LAI-NAV-01)', () => {
  const bayCard = () => screen.findByRole('article', { name: 'Pirate Builder Bay' });

  it.each(['PATHFINDER', 'EXPLORER'])('opens the 3D bay directly for a %s', async (ageBand) => {
    mocks.getChildProfile.mockResolvedValue({
      id: 'child-1',
      nickname: 'Robin',
      ageBand,
      avatarKey: 'fox',
      avatarPhotoKey: null,
    });
    renderAt('/island/child-1/realms');
    const bay = await bayCard();
    expect(within(bay).getByRole('link', { name: 'Visit Pirate Builder Bay' })).toHaveAttribute(
      'href',
      `/island/child-1/explore/pirate-builder-bay?returnTo=${encodeURIComponent('/island/child-1/realms')}`,
    );
  });

  it('starts Three Planks for the Bridge directly for a Sprout', async () => {
    mocks.getChildProfile.mockResolvedValue({
      id: 'child-1',
      nickname: 'Robin',
      ageBand: 'SPROUT',
      avatarKey: 'fox',
      avatarPhotoKey: null,
    });
    renderAt('/island/child-1/realms');
    const bay = await bayCard();
    expect(within(bay).getByRole('link', { name: 'Visit Pirate Builder Bay' })).toHaveAttribute(
      'href',
      '/island/child-1/locations/pirate-builder-bay/adventures/three-planks-for-the-bridge' +
        `?returnTo=${encodeURIComponent('/island/child-1/realms')}`,
    );
  });

  it("never points the bay card at Treasure Cove, and keeps the bay's page as a fallback", async () => {
    renderAt('/island/child-1/realms');
    const bay = await bayCard();
    for (const link of within(bay).getAllByRole('link')) {
      expect(link.getAttribute('href')).not.toContain('treasure-rush-cove');
    }
    expect(within(bay).getByRole('link', { name: 'More ways to play here' })).toHaveAttribute(
      'href',
      '/island/child-1/locations/pirate-builder-bay',
    );
  });
});

describe('RealmDetailPage (AP-03)', () => {
  it('previews the Realm and its Places, each with its own way in', async () => {
    renderAt('/island/child-1/realms/learning-adventure-island');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Learning Adventure Island' }),
    ).toBeInTheDocument();
    expect(screen.getByText('The island where you started.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start Exploring' })).toHaveAttribute(
      'href',
      '/island/child-1/locations/storykeeper-castle',
    );
    expect(screen.queryByRole('link', { name: 'Continue Adventure' })).not.toBeInTheDocument();

    const places = screen.getByRole('region', { name: 'Places in Learning Adventure Island' });
    // LAI-NAV-01: the bay's linked Area is its own card, and the bay's card opens the bay.
    const cove = within(places).getByRole('article', { name: 'Treasure Cove' });
    expect(within(cove).getByRole('link', { name: 'Explore Treasure Cove in 3D' })).toHaveAttribute(
      'href',
      '/island/child-1/explore/treasure-rush-cove',
    );
    expect(within(cove).getAllByRole('link')).toHaveLength(1);
    expect(within(cove).getByText('Explored')).toBeInTheDocument();
    const bay = within(places).getByRole('article', { name: 'Pirate Builder Bay' });
    expect(within(bay).getByRole('link', { name: 'Visit Pirate Builder Bay' })).toHaveAttribute(
      'href',
      '/island/child-1/explore/pirate-builder-bay?returnTo=' +
        encodeURIComponent('/island/child-1/realms/learning-adventure-island'),
    );
    expect(within(bay).getByRole('link', { name: 'More ways to play here' })).toHaveAttribute(
      'href',
      '/island/child-1/locations/pirate-builder-bay',
    );
    expect(within(bay).queryByRole('link', { name: /Treasure Cove/ })).not.toBeInTheDocument();
    const firepeak = within(places).getByRole('article', { name: 'Firepeak Volcano' });
    expect(within(firepeak).getAllByRole('link')).toHaveLength(1);
    expect(within(places).getAllByRole('article')).toHaveLength(4);
  });

  it('offers Continue Adventure when a session is open', async () => {
    mocks.getIslandsFor.mockResolvedValue(testCatalog({ resume: true }));
    renderAt('/island/child-1/realms/learning-adventure-island');
    expect(await screen.findByRole('link', { name: 'Continue Adventure' })).toHaveAttribute(
      'href',
      '/island/child-1/explore/treasure-rush-cove',
    );
    expect(screen.getByRole('link', { name: 'Continue in Treasure Cove' })).toBeInTheDocument();
  });

  it('returns to the Realms with the filter the child chose', async () => {
    renderAt('/island/child-1/realms/learning-adventure-island', {
      realmSearch: '?subject=MATH',
    });
    await screen.findByRole('heading', { level: 1, name: 'Learning Adventure Island' });
    expect(screen.getByRole('link', { name: 'Back to Realms' })).toHaveAttribute(
      'href',
      '/island/child-1/realms?subject=MATH',
    );
  });

  it('ignores a "back" value that is not a filter', async () => {
    renderAt('/island/child-1/realms/learning-adventure-island', {
      realmSearch: '//evil.example/x',
    });
    await screen.findByRole('heading', { level: 1, name: 'Learning Adventure Island' });
    expect(screen.getByRole('link', { name: 'Back to Realms' })).toHaveAttribute(
      'href',
      '/island/child-1/realms',
    );
  });

  it('shows a locked Realm’s hint and no way in, even from a typed URL', async () => {
    renderAt('/island/child-1/realms/creature-care-cove');
    expect(await screen.findByText(/Help Pip at Pirate Builder Bay first\./)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Start Exploring' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Places in/ })).not.toBeInTheDocument();
  });

  it('sails to another open Realm through its hub', async () => {
    mocks.getIslandsFor.mockResolvedValue(testCatalog({ coveUnlocked: true }));
    renderAt('/island/child-1/realms/creature-care-cove');
    expect(await screen.findByRole('link', { name: 'Start Exploring' })).toHaveAttribute(
      'href',
      '/island/child-1/worlds/creature-care-cove',
    );
    expect(screen.getByText('Sail to Creature Care Cove to visit.')).toBeInTheDocument();
  });

  it('says so for a Realm this child cannot see', async () => {
    renderAt('/island/child-1/realms/somewhere-else');
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not find that Realm.');
    expect(screen.getByRole('link', { name: 'Back to Realms' })).toBeInTheDocument();
  });

  it('reuses the Explorer’s fresh catalog instead of reading it again', async () => {
    const first = renderAt('/island/child-1/realms');
    await screen.findByRole('article', { name: 'Treasure Cove' });
    first.unmount();
    renderAt('/island/child-1/realms/learning-adventure-island');
    await screen.findByRole('heading', { level: 1, name: 'Learning Adventure Island' });
    await waitFor(() => expect(mocks.getIslandsFor).toHaveBeenCalledTimes(1));
  });
});

describe('entering North Pole and Firepeak from Realms (#98, #100)', () => {
  function catalogWith(options: { resume?: boolean; northPoleAvailable?: boolean } = {}) {
    const view = testCatalog();
    const home = view.islands.find((island) => island.isHome);
    if (!home) throw new Error('no home Realm');
    home.places = [...home.places, ...firepeakTestPlaces().slice(1)];
    view.islands.push(
      northPoleTestIsland({ resume: options.resume, available: options.northPoleAvailable }),
    );
    return view;
  }

  it('Start Exploring on North Pole opens North Pole Village, not "could not find"', async () => {
    mocks.getIslandsFor.mockResolvedValue(catalogWith());
    renderAt('/island/child-1/realms/north-pole');
    await userEvent.click(await screen.findByRole('link', { name: 'Start Exploring' }));
    expect(screen.getByTestId('where')).toHaveTextContent(
      '/island/child-1/explore/north-pole-village',
    );
    expect(screen.queryByText(/could not find/i)).not.toBeInTheDocument();
  });

  it('enters North Pole Village straight from the Realm Explorer card (LAI-NAV-03 R1)', async () => {
    mocks.getIslandsFor.mockResolvedValue(catalogWith());
    renderAt('/island/child-1/realms');
    const northPole = await screen.findByRole('article', { name: 'North Pole' });
    // The primary (first) link is the destination itself, not the preview.
    await userEvent.click(within(northPole).getAllByRole('link')[0]);
    expect(screen.getByTestId('where')).toHaveTextContent(
      '/island/child-1/explore/north-pole-village',
    );
  });

  it('still reaches North Pole through its preview from the secondary card link', async () => {
    mocks.getIslandsFor.mockResolvedValue(catalogWith());
    renderAt('/island/child-1/realms');
    const northPole = await screen.findByRole('article', { name: 'North Pole' });
    await userEvent.click(within(northPole).getByRole('link', { name: 'More about North Pole' }));
    await userEvent.click(await screen.findByRole('link', { name: 'Start Exploring' }));
    expect(screen.getByTestId('where')).toHaveTextContent(
      '/island/child-1/explore/north-pole-village',
    );
  });

  it('offers Continue Adventure into North Pole Village after leaving mid-quest', async () => {
    mocks.getIslandsFor.mockResolvedValue(catalogWith({ resume: true }));
    renderAt('/island/child-1/realms/north-pole', { leftIsland: true });
    await userEvent.click(await screen.findByRole('link', { name: 'Continue Adventure' }));
    expect(screen.getByTestId('where')).toHaveTextContent(
      '/island/child-1/explore/north-pole-village',
    );
  });

  it('shows no way into North Pole when nothing there is open for this child', async () => {
    mocks.getIslandsFor.mockResolvedValue(catalogWith({ northPoleAvailable: false }));
    renderAt('/island/child-1/realms/north-pole');
    expect(
      await screen.findByText('New places are on their way. Come back soon.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Start Exploring' })).not.toBeInTheDocument();
  });

  it('gives each Firepeak Place its own card, title and 3D entry on the Realm Explorer', async () => {
    mocks.getDestinationAccess.mockResolvedValue(accessAnswer({ heartOpen: true }));
    mocks.getIslandsFor.mockResolvedValue(catalogWith());
    renderAt('/island/child-1/realms');
    const volcano = await screen.findByRole('article', { name: 'Firepeak Volcano' });
    const heart = card('Heart of Firepeak');
    expect(pathOf(within(volcano).getByRole('link', { name: 'Visit Firepeak Volcano' }))).toBe(
      '/island/child-1/explore/firepeak-volcano',
    );
    expect(
      pathOf(await within(heart).findByRole('link', { name: 'Visit Heart of Firepeak' })),
    ).toBe('/island/child-1/explore/firepeak-heart');
    const titles = screen
      .getAllByRole('article')
      .map((article) => within(article).getByRole('heading').textContent);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('enters the Heart of Firepeak from the home Realm preview', async () => {
    mocks.getDestinationAccess.mockResolvedValue(accessAnswer({ heartOpen: true }));
    mocks.getIslandsFor.mockResolvedValue(catalogWith());
    renderAt('/island/child-1/realms/learning-adventure-island');
    const places = await screen.findByRole('region', {
      name: 'Places in Learning Adventure Island',
    });
    const heart = within(places).getByRole('article', { name: 'Heart of Firepeak' });
    await userEvent.click(
      await within(heart).findByRole('link', { name: 'Visit Heart of Firepeak' }),
    );
    expect(screen.getByTestId('where')).toHaveTextContent('/island/child-1/explore/firepeak-heart');
  });

  describe("the Heart's prerequisite on its card (LAI-NAV-03, LAI 06 gate; Django's answer since NAV-ENGINE-02c)", () => {
    const heartCard = async () => {
      mocks.getIslandsFor.mockResolvedValue(catalogWith());
      renderAt('/island/child-1/realms');
      return screen.findByRole('article', { name: 'Heart of Firepeak' });
    };

    it('shows the calm locked note, and no way in, until the volcano is finished', async () => {
      const heart = await heartCard();
      expect(
        await within(heart).findByText(
          'The way into the mountain opens after you help Professor Ember at Firepeak Volcano.',
        ),
      ).toBeInTheDocument();
      expect(within(heart).queryByRole('link')).not.toBeInTheDocument();
    });

    it("keeps the card's own 3D link while Django's access is still loading (unknown, not locked)", async () => {
      mocks.getDestinationAccess.mockReturnValue(new Promise(() => undefined));
      const heart = await heartCard();
      expect(
        within(heart).getByRole('link', { name: 'Explore Heart of Firepeak in 3D' }),
      ).toHaveAttribute('href', '/island/child-1/explore/firepeak-heart');
      expect(within(heart).queryByText(/way into the mountain/)).not.toBeInTheDocument();
    });

    it("keeps the card's own 3D link when Django's access fails to load", async () => {
      mocks.getDestinationAccess.mockRejectedValue(new Error('offline'));
      const heart = await heartCard();
      await waitFor(() => expect(mocks.getDestinationAccess).toHaveBeenCalledWith('child-1'));
      expect(
        within(heart).getByRole('link', { name: 'Explore Heart of Firepeak in 3D' }),
      ).toHaveAttribute('href', '/island/child-1/explore/firepeak-heart');
      expect(within(heart).queryByText(/way into the mountain/)).not.toBeInTheDocument();
    });
  });
});

describe('RealmExplorerPage: Storykeeper Castle direct entry (LAI-NAV-02)', () => {
  const castleCard = () => screen.findByRole('article', { name: 'Storykeeper Castle' });
  const childWith = (ageBand: string) =>
    mocks.getChildProfile.mockResolvedValue({
      id: 'child-1',
      nickname: 'Robin',
      ageBand,
      avatarKey: 'fox',
      avatarPhotoKey: null,
    });

  const REALMS = encodeURIComponent('/island/child-1/realms');
  const castleLocked = () => {
    const answer = accessAnswer();
    answer.places = answer.places.map((place) =>
      place.slug === 'storykeeper-castle'
        ? ({ slug: place.slug, open: false, reason: 'PREREQUISITE' } as typeof place)
        : place,
    );
    mocks.getDestinationAccess.mockResolvedValue(answer);
  };

  // LAI-NAV-02d (owner decision 2026-12-20, superseding D-NAV-02-A): every band, Sprouts
  // included, enters the 3D castle at its entrance straight from the Realms page.
  it.each(['SPROUT', 'PATHFINDER', 'EXPLORER'])(
    'opens the 3D castle directly for a %s',
    async (ageBand) => {
      childWith(ageBand);
      renderAt('/island/child-1/realms');
      const castle = await castleCard();
      expect(
        within(castle).getByRole('link', { name: 'Visit Storykeeper Castle' }),
      ).toHaveAttribute('href', `/island/child-1/explore/storykeeper-castle?returnTo=${REALMS}`);
    },
  );

  it.each(['SPROUT', 'PATHFINDER', 'EXPLORER'])(
    "never auto-launches Quill's Picture Story for a %s, and keeps the castle's own page",
    async (ageBand) => {
      childWith(ageBand);
      renderAt('/island/child-1/realms');
      const castle = await castleCard();
      for (const link of within(castle).getAllByRole('link')) {
        expect(link.getAttribute('href')).not.toContain('/adventures/');
      }
      // The accessible, non-3D way in, where Quill's Picture Story stays an optional choice.
      expect(within(castle).getByRole('link', { name: 'More ways to play here' })).toHaveAttribute(
        'href',
        '/island/child-1/locations/storykeeper-castle',
      );
    },
  );

  it.each(['SPROUT', 'PATHFINDER', 'EXPLORER'])(
    'offers no way in while Django says the castle is locked, for a %s',
    async (ageBand) => {
      childWith(ageBand);
      castleLocked();
      renderAt('/island/child-1/realms');
      const castle = await castleCard();
      await waitFor(() =>
        expect(within(castle).queryByRole('link', { name: 'Visit Storykeeper Castle' })).toBeNull(),
      );
      for (const link of within(castle).queryAllByRole('link')) {
        expect(link.getAttribute('href')).not.toContain('/explore/storykeeper-castle');
        expect(link.getAttribute('href')).not.toContain('/adventures/');
      }
    },
  );

  it.each([
    [
      'still loading',
      () => mocks.getDestinationAccess.mockReturnValue(new Promise(() => undefined)),
    ],
    ['failed', () => mocks.getDestinationAccess.mockRejectedValue(new Error('offline'))],
  ])(
    "keeps only the castle's guarded page while Django's answer is %s (no client bypass)",
    async (_label, answer) => {
      childWith('SPROUT');
      answer();
      renderAt('/island/child-1/realms');
      const castle = await castleCard();
      await waitFor(() => expect(mocks.getDestinationAccess).toHaveBeenCalledWith('child-1'));
      for (const link of within(castle).getAllByRole('link')) {
        expect(link.getAttribute('href')).not.toContain('/explore/storykeeper-castle');
        expect(link.getAttribute('href')).not.toContain('/adventures/');
      }
    },
  );
});

/**
 * QA-STAB-01, Trello 9AxxeyUm (owner QA 02.01 E07 on fae774bd): before the unlock, Django's catalog
 * serves the Heart of Firepeak's Area with `available: false` and `lockedReason:
 * PREREQUISITES_NOT_MET` (serializers `region_entry`). The tests above serve it available and let
 * only `destinations/` lock it, so they passed while a real Explorer saw no Heart card at all.
 */
describe('the Heart of Firepeak card as Django really serves it before the unlock (9AxxeyUm E07)', () => {
  function serverCatalog({ heartUnlocked = false }: { heartUnlocked?: boolean } = {}) {
    const view = testCatalog();
    const home = view.islands.find((island) => island.isHome);
    if (!home) throw new Error('no home Realm');
    const heart = firepeakTestPlaces()[1];
    home.places = [
      ...home.places,
      {
        ...heart!,
        area: heartUnlocked
          ? heart!.area
          : { ...heart!.area!, available: false, lockedReason: 'PREREQUISITES_NOT_MET' },
      },
    ];
    return view;
  }

  it('shows the Heart card, locked, with the Professor Ember hint and no way in', async () => {
    mocks.getIslandsFor.mockResolvedValue(serverCatalog());
    renderAt('/island/child-1/realms');
    const heart = await screen.findByRole('article', { name: 'Heart of Firepeak' });
    expect(
      await within(heart).findByText(
        'The way into the mountain opens after you help Professor Ember at Firepeak Volcano.',
      ),
    ).toBeInTheDocument();
    expect(within(heart).queryByRole('link')).not.toBeInTheDocument();
  });

  it('keeps the card locked, with no way in, while Django’s access is still loading', async () => {
    mocks.getDestinationAccess.mockReturnValue(new Promise(() => undefined));
    mocks.getIslandsFor.mockResolvedValue(serverCatalog());
    renderAt('/island/child-1/realms');
    const heart = await screen.findByRole('article', { name: 'Heart of Firepeak' });
    expect(within(heart).getByText(/way into the mountain opens/)).toBeInTheDocument();
    expect(within(heart).queryByRole('link')).not.toBeInTheDocument();
    expect(within(heart).queryByText(/Sail to/)).not.toBeInTheDocument();
  });

  it('keeps the card locked when Django’s access fails to load', async () => {
    mocks.getDestinationAccess.mockRejectedValue(new Error('offline'));
    mocks.getIslandsFor.mockResolvedValue(serverCatalog());
    renderAt('/island/child-1/realms');
    const heart = await screen.findByRole('article', { name: 'Heart of Firepeak' });
    await waitFor(() => expect(mocks.getDestinationAccess).toHaveBeenCalledWith('child-1'));
    expect(within(heart).getByText(/way into the mountain opens/)).toBeInTheDocument();
    expect(within(heart).queryByRole('link')).not.toBeInTheDocument();
  });

  it('opens the Heart from its card once the volcano is finished', async () => {
    mocks.getDestinationAccess.mockResolvedValue(accessAnswer({ heartOpen: true }));
    mocks.getIslandsFor.mockResolvedValue(serverCatalog({ heartUnlocked: true }));
    renderAt('/island/child-1/realms');
    const heart = await screen.findByRole('article', { name: 'Heart of Firepeak' });
    await userEvent.click(
      await within(heart).findByRole('link', { name: 'Visit Heart of Firepeak' }),
    );
    expect(screen.getByTestId('where')).toHaveTextContent('/island/child-1/explore/firepeak-heart');
  });

  it('shows the locked Heart in the home Realm preview too', async () => {
    mocks.getIslandsFor.mockResolvedValue(serverCatalog());
    renderAt('/island/child-1/realms/learning-adventure-island');
    const places = await screen.findByRole('region', {
      name: 'Places in Learning Adventure Island',
    });
    const heart = within(places).getByRole('article', { name: 'Heart of Firepeak' });
    expect(within(heart).getByText(/way into the mountain opens/)).toBeInTheDocument();
    expect(within(heart).queryByRole('link')).not.toBeInTheDocument();
  });

  it('still shows a Sprout no Heart card: Django sends a Sprout no Firepeak Area', async () => {
    mocks.getChildProfile.mockResolvedValue({
      id: 'child-1',
      nickname: 'Robin',
      ageBand: 'SPROUT',
      avatarKey: 'fox',
      avatarPhotoKey: null,
    });
    const view = testCatalog();
    const home = view.islands.find((island) => island.isHome)!;
    // Django's `visible_regions` filters Firepeak's Areas out by band, for both Places.
    home.places = [...home.places, firepeakTestPlaces()[1]!].map((place) =>
      place.placeId.startsWith('firepeak-') ? { ...place, area: null } : place,
    );
    mocks.getIslandsFor.mockResolvedValue(view);
    renderAt('/island/child-1/realms');
    await screen.findByRole('article', { name: 'Treasure Cove' });
    expect(screen.queryByRole('article', { name: 'Heart of Firepeak' })).not.toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Firepeak Volcano' })).not.toBeInTheDocument();
  });
});
