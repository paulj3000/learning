import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { listAllWorldChanges, getChildProfile, placeArea } = vi.hoisted(() => ({
  listAllWorldChanges: vi.fn(),
  getChildProfile: vi.fn(),
  placeArea: vi.fn(() => null as null | { regionId: string; title: string; available: boolean }),
}));

vi.mock('../features/adventures/api', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('../features/adventures/api');
  return { ...actual, listAllWorldChanges };
});
vi.mock('../features/child-profile/api', () => ({ getChildProfile }));
vi.mock('../features/region-play/usePlaceArea', () => ({ usePlaceArea: placeArea }));

import { IslandLocationPage } from './IslandLocationPage';
import type { AgeBandValue } from '../features/child-profile/constants';

/**
 * Covers WF-2's route decision
 * (`docs/WONDERWILD_FOREST_3D_ROADMAP.md`): the 3D forest is the **front
 * door** for Pathfinders and Explorers, and Sprouts keep the card-based route
 * as their default per ADR-008 until the accessibility playtest owed from
 * Phase 32 has run.
 *
 * Both halves are asserted, because "primary for two bands, not the third"
 * is exactly the kind of thing that quietly becomes "primary for everyone".
 */

function renderLocation(
  slug: string,
  ageBand: AgeBandValue,
  worldChanges: readonly { changeKey: string }[] = [],
) {
  getChildProfile.mockResolvedValue({
    id: 'child-1',
    nickname: 'Robin',
    ageBand,
    interests: [],
    avatarKey: 'fox',
  });
  listAllWorldChanges.mockResolvedValue(worldChanges);
  return render(
    <MemoryRouter initialEntries={[`/island/child-1/locations/${slug}`]}>
      <Routes>
        <Route path="/island/:childId/locations/:locationSlug" element={<IslandLocationPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Wonderwild Forest route, by age band', () => {
  it('offers the 3D forest first to a Pathfinder, unlabelled as a preview', async () => {
    renderLocation('wonderwild-forest', 'PATHFINDER');
    const walkIn = await screen.findByRole('link', { name: 'Walk into the forest' });
    // Engine Phase 9: the forest runs on the generic route now.
    expect(walkIn).toHaveAttribute('href', '/island/child-1/explore/wonderwild-forest');
    // The framing this replaces. A front door is not a "preview".
    expect(screen.queryByText(/preview/i)).not.toBeInTheDocument();
  });

  it('offers the 3D forest to an Explorer too', async () => {
    renderLocation('wonderwild-forest', 'EXPLORER');
    expect(await screen.findByRole('link', { name: 'Walk into the forest' })).toBeInTheDocument();
  });

  it('offers a Sprout the 3D forest too (D-NAV-02-E), with no Phaser view (D2)', async () => {
    renderLocation('wonderwild-forest', 'SPROUT');
    expect(await screen.findByRole('link', { name: 'Walk into the forest' })).toHaveAttribute(
      'href',
      '/island/child-1/explore/wonderwild-forest',
    );
    expect(screen.queryByRole('link', { name: /Try exploring the forest/ })).toBeNull();
  });
});

/**
 * Owner decision 2026-11-28: the 3D bay is the bay's front door for Pathfinders and Explorers,
 * as the castle's is. The bay used to offer two links both labelled "(new!)", the older Phaser
 * view among them, with the 3D bay framed as an "early 3D preview". Sprouts keep the Phaser view
 * first (ADR-008). The Phaser view stays reachable for every band until LAI-2202 retires it.
 */
describe('Pirate Builder Bay entry, by age band', () => {
  const BAY_3D = '/island/child-1/explore/pirate-builder-bay';
  const BAY_PHASER = '/island/child-1/world/pirate-builder-bay';

  it.each(['PATHFINDER', 'EXPLORER'] as const)(
    'offers a %s the 3D bay as the first action, not as a preview',
    async (band) => {
      placeArea.mockReturnValue(null);
      renderLocation('pirate-builder-bay', band);
      const walkIn = await screen.findByRole('link', { name: 'Walk into the bay' });
      expect(walkIn).toHaveAttribute('href', BAY_3D);
      for (const later of screen.queryAllByRole('link', { name: /^Start: |from above/ })) {
        expect(
          walkIn.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
      }
      expect(screen.queryByText(/preview|\(new!\)/i)).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'See the bay from above instead' })).toHaveAttribute(
        'href',
        BAY_PHASER,
      );
    },
  );

  it('keeps the Phaser view first for a Sprout, with the 3D bay plainly offered', async () => {
    placeArea.mockReturnValue(null);
    renderLocation('pirate-builder-bay', 'SPROUT');
    const above = await screen.findByRole('link', { name: 'See the bay from above' });
    expect(above).toHaveAttribute('href', BAY_PHASER);
    const walkIn = screen.getByRole('link', { name: 'Walk into the bay' });
    expect(walkIn).toHaveAttribute('href', BAY_3D);
    expect(above.compareDocumentPosition(walkIn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText(/preview|\(new!\)/i)).not.toBeInTheDocument();
  });

  it.each(['SPROUT', 'PATHFINDER', 'EXPLORER'] as const)(
    "never offers the bay's linked Treasure Cove Area on the bay's page to a %s (LAI-NAV-01, R2)",
    async (band) => {
      placeArea.mockReturnValue({
        regionId: 'treasure-rush-cove',
        title: 'Treasure Cove',
        available: true,
      });
      renderLocation('pirate-builder-bay', band);
      const walkIn = await screen.findByRole('link', { name: 'Walk into the bay' });
      expect(walkIn).toHaveAttribute('href', BAY_3D);
      expect(screen.queryByRole('link', { name: /Treasure Cove/ })).not.toBeInTheDocument();
      for (const link of screen.getAllByRole('link')) {
        expect(link.getAttribute('href')).not.toContain('treasure-rush-cove');
      }
    },
  );
});

/**
 * #99 (owner playtest 2026-11-26): the child could not enter the castle. Storykeeper Castle has
 * no Django 3D Area (bundled manifest, ADR-033), so the Place page's `area` link never appears
 * for it, and the 3D castle was reachable only through a link labelled an "early 3D preview",
 * below the card tale and the Phaser view. The 3D castle is now the front door for Pathfinders
 * and Explorers; Sprouts keep the card route first (contract C-10, ADR-008).
 */
describe('Storykeeper Castle entry, by age band (#99)', () => {
  const CASTLE_3D = '/island/child-1/explore/storykeeper-castle';

  it.each(['PATHFINDER', 'EXPLORER'] as const)(
    'offers a %s the 3D castle as the first action, not as a preview',
    async (band) => {
      placeArea.mockReturnValue(null);
      renderLocation('storykeeper-castle', band);
      const enter = await screen.findByRole('link', { name: 'Enter the castle' });
      expect(enter).toHaveAttribute('href', CASTLE_3D);
      // Above the card tale and the view from above, so it reads as the way in.
      for (const later of screen.queryAllByRole('link', { name: /^Start: |from above/ })) {
        expect(
          enter.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
      }
      expect(screen.queryByText(/preview/i)).not.toBeInTheDocument();
      // D2 (2026-12-08): the Phaser view is off child navigation; its URL still resolves.
      expect(screen.queryByRole('link', { name: /from above/ })).toBeNull();
    },
  );

  it('keeps the card route first for a Sprout, with the 3D castle plainly offered', async () => {
    placeArea.mockReturnValue(null);
    renderLocation('storykeeper-castle', 'SPROUT');
    const walk = await screen.findByRole('link', { name: 'Walk inside the castle' });
    expect(walk).toHaveAttribute('href', CASTLE_3D);
    expect(screen.queryByRole('link', { name: 'Enter the castle' })).not.toBeInTheDocument();
    // D2: no Phaser castle for a Sprout either.
    expect(screen.queryByRole('link', { name: /Try exploring the castle/ })).toBeNull();
    expect(screen.queryByText(/preview/i)).not.toBeInTheDocument();
  });

  it.each([
    ['SPROUT', "Start: Quill's Picture Story", '/adventures/quills-picture-story'],
    ['PATHFINDER', "Start: The Storykeeper's Tale", '/adventures/the-storykeepers-tale'],
  ] as const)("offers a %s its own band's castle adventure", async (band, name, path) => {
    // Before #99 every band was offered the first template (a Pathfinder one), so a Sprout
    // was told "not available for your age yet" beside its own Picture Story.
    placeArea.mockReturnValue(null);
    renderLocation('storykeeper-castle', band);
    expect(await screen.findByRole('link', { name })).toHaveAttribute(
      'href',
      `/island/child-1/locations/storykeeper-castle${path}`,
    );
    expect(screen.queryByText(/not available for your age/)).not.toBeInTheDocument();
  });

  it('tells an Explorer their castle adventure starts inside, never "not available"', async () => {
    placeArea.mockReturnValue(null);
    renderLocation('storykeeper-castle', 'EXPLORER');
    expect(await screen.findByText(/Look for the secret door in the Great Library/)).toBeVisible();
    expect(screen.queryByText(/not available for your age/)).not.toBeInTheDocument();
    // No other band's adventure is offered to them.
    expect(screen.queryByRole('link', { name: /^Start: / })).not.toBeInTheDocument();
  });

  it.each(['SPROUT', 'PATHFINDER', 'EXPLORER'] as const)(
    'gives a %s exactly one link into the 3D castle',
    async (band) => {
      placeArea.mockReturnValue(null);
      renderLocation('storykeeper-castle', band);
      await screen.findByRole('link', { name: 'Back to the map' });
      const into3d = screen
        .getAllByRole('link')
        .filter((link) => link.getAttribute('href') === CASTLE_3D);
      expect(into3d).toHaveLength(1);
    },
  );
});

describe('a Place with a published 3D Area (ADR-041)', () => {
  // Pirate Builder Bay's linked Area is a different destination (LAI-NAV-01), so the generic
  // Place/Area behaviour is shown on another Place.
  it('offers exploring its 3D Area first, and keeps its adventures', async () => {
    placeArea.mockReturnValue({
      regionId: 'castle-gardens',
      title: 'Castle Gardens',
      available: true,
    });
    renderLocation('storykeeper-castle', 'PATHFINDER');
    const explore = await screen.findByRole('link', { name: 'Explore Castle Gardens' });
    expect(explore).toHaveAttribute('href', '/island/child-1/explore/castle-gardens');
    expect(screen.getByRole('link', { name: /^Start: / })).toBeInTheDocument();
    expect(placeArea).toHaveBeenCalledWith('child-1', 'storykeeper-castle');
  });

  it('has no Explore link for a Place without one, which still works', async () => {
    placeArea.mockReturnValue(null);
    renderLocation('pirate-builder-bay', 'PATHFINDER');
    expect(await screen.findByRole('link', { name: /^Start: / })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Explore / })).not.toBeInTheDocument();
  });
});

describe('the Writing Room offers each band its own story (#99, same cause)', () => {
  it.each(['SPROUT', 'PATHFINDER', 'EXPLORER'] as const)(
    'offers a %s "Write a story", not "not available"',
    async (band) => {
      placeArea.mockReturnValue(null);
      renderLocation('castle-writing-room', band);
      expect(await screen.findByRole('link', { name: 'Write a story' })).toHaveAttribute(
        'href',
        '/island/child-1/locations/castle-writing-room/write',
      );
      expect(screen.queryByText(/not available for your age/)).not.toBeInTheDocument();
    },
  );
});

describe('Fossil Ridge Camp route, by age band (LAI-2206)', () => {
  const UNLOCKED = [{ changeKey: 'DINOSAUR_EXPEDITION_COMPLETE' }];

  it.each(['SPROUT', 'PATHFINDER', 'EXPLORER'] as const)(
    'offers a %s the 3D camp as its plain way in, with no Phaser camp (owner 2026-12-06, D2)',
    async (band) => {
      renderLocation('fossil-ridge-camp', band, UNLOCKED);
      expect(await screen.findByRole('link', { name: 'Walk into the camp' })).toHaveAttribute(
        'href',
        '/island/child-1/explore/fossil-ridge-camp',
      );
      expect(screen.queryByRole('link', { name: /Try exploring the camp/ })).toBeNull();
      expect(screen.queryByText(/preview/i)).toBeNull();
    },
  );

  it('offers no way into either camp before the dinosaur mystery is finished', async () => {
    renderLocation('fossil-ridge-camp', 'PATHFINDER');
    expect(await screen.findByText(/not been discovered yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /camp/i })).not.toBeInTheDocument();
  });
});

describe("Dragon's Sanctuary walk link, by unlock (LAI-2205)", () => {
  // Owner decision 2026-11-29: the sanctuary stays locked until the child has unlocked it.
  // The page uses the same `unlockRequirement` the 3D manifest's `entryRequirements` reads.
  it('offers no way in before the Ember Mountain story is finished', async () => {
    renderLocation('dragons-sanctuary', 'PATHFINDER');
    expect(await screen.findByText(/not been discovered yet/i)).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /Try exploring the sanctuary/ }),
    ).not.toBeInTheDocument();
  });

  it('offers the 3D sanctuary once it is unlocked, without a "(new!)" label', async () => {
    renderLocation('dragons-sanctuary', 'PATHFINDER', [
      { changeKey: 'DRAGON_OF_EMBER_MOUNTAIN_COMPLETE' },
    ]);
    expect(
      await screen.findByRole('link', { name: 'Try exploring the sanctuary' }),
    ).toHaveAttribute('href', '/island/child-1/explore/dragons-sanctuary');
    expect(screen.queryByText(/\(new!\)/)).not.toBeInTheDocument();
  });
});

describe('secret Place story chapters (LAI-NAV-03 M-SEC-1, owner decision D-B)', () => {
  const SANCTUARY_OPEN = [{ changeKey: 'DRAGON_OF_EMBER_MOUNTAIN_COMPLETE' }];
  const chapterHref = (slug: string) =>
    `/island/child-1/locations/dragons-sanctuary/adventures/${slug}`;

  it("lists every Dragon's Sanctuary chapter for a Pathfinder, so the page offers what its card counts", async () => {
    renderLocation('dragons-sanctuary', 'PATHFINDER', SANCTUARY_OPEN);
    const list = await screen.findByRole('list', { name: 'Story chapters' });
    const links = within(list).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Start: The Broken Path',
      'Start: The Whispering Forest',
      'Start: Dragon Tracks',
      'Start: Save the Dragon',
    ]);
    expect(links[0]).toHaveAttribute('href', chapterHref('dragon-chapter-1-broken-path'));
    // The 3D sanctuary stays offered beside the chapters.
    expect(screen.getByRole('link', { name: 'Try exploring the sanctuary' })).toBeInTheDocument();
  });

  it('marks a chapter already played by its world change, kept at the story slug', async () => {
    renderLocation('dragons-sanctuary', 'PATHFINDER', [
      ...SANCTUARY_OPEN,
      { changeKey: 'MOUNTAIN_PATH_REPAIRED', locationSlug: 'ember-mountain' },
    ] as { changeKey: string }[]);
    expect(
      await screen.findByRole('link', { name: 'Play "The Broken Path" again' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start: The Whispering Forest' })).toBeInTheDocument();
  });

  it('leaves a Place with no story chapters exactly as before: one Start link, no list', async () => {
    renderLocation('wonderwild-forest', 'PATHFINDER');
    expect(
      await screen.findByRole('link', { name: 'Start: Buzz and the Waggle Dance' }),
    ).toHaveAttribute(
      'href',
      '/island/child-1/locations/wonderwild-forest/adventures/buzz-and-the-waggle-dance',
    );
    expect(screen.queryByRole('list', { name: 'Story chapters' })).not.toBeInTheDocument();
  });

  it('keeps chapter links free of a returnTo, so finishing returns to this Place page', async () => {
    renderLocation('dragons-sanctuary', 'PATHFINDER', SANCTUARY_OPEN);
    const list = await screen.findByRole('list', { name: 'Story chapters' });
    for (const link of within(list).getAllByRole('link')) {
      expect(link.getAttribute('href')).not.toContain('?');
    }
  });

  it('lists both Fossil Ridge Camp chapters for an Explorer', async () => {
    const open = [{ changeKey: 'DINOSAUR_EXPEDITION_COMPLETE' }];
    renderLocation('fossil-ridge-camp', 'EXPLORER', open);
    const list = await screen.findByRole('list', { name: 'Story chapters' });
    expect(within(list).getAllByRole('link')).toHaveLength(2);
  });
});

describe('Creature Care Cove Places need the voyage first (LAI-NAV-01)', () => {
  const HINT = /The little boat at the end of the dock is not ready yet/;

  it.each(['cove-care-beach', 'lantern-tide-pools'])(
    'shows the calm locked note, not the Place, at %s before the bay is helped',
    async (slug) => {
      renderLocation(slug, 'PATHFINDER');
      expect(await screen.findByText(HINT)).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /^Start/ })).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Back to the map' })).toBeInTheDocument();
    },
  );

  it.each(['BRIDGE_REPAIRED', 'TIDE_GATE_SET'])(
    'opens the beach once %s is recorded',
    async (key) => {
      renderLocation('cove-care-beach', 'PATHFINDER', [{ changeKey: key }]);
      expect(await screen.findByRole('heading', { name: 'The Care Beach' })).toBeInTheDocument();
      expect(screen.queryByText(HINT)).not.toBeInTheDocument();
    },
  );

  it('never locks a home-Island Place', async () => {
    renderLocation('pirate-builder-bay', 'PATHFINDER');
    expect(await screen.findByRole('heading', { name: 'Pirate Builder Bay' })).toBeInTheDocument();
  });
});

/**
 * Owner decision D2 (2026-12-08): the Phaser "from above" views come off child navigation. Only
 * the bay keeps its view from above: the Sprouts' non-3D route into the bay (ADR-008, R6). Sprouts
 * Bolt's Workshop keeps its Phaser walk-in for every band until LAI-2208's 3D workshop passes
 * its tests (owner decision (b), 2026-12-08), a temporary exception for that place only.
 */
describe('D2: no child place page links to a Phaser world', () => {
  const PLACES = [
    'pirate-builder-bay',
    'wonderwild-forest',
    'storykeeper-castle',
    'castle-writing-room',
    'fossil-ridge-camp',
    'bolts-workshop',
    'dragons-sanctuary',
  ] as const;
  // Every secret Place open, so each page body really renders (a locked page shows no links).
  const UNLOCKED = [
    { changeKey: 'DINOSAUR_EXPEDITION_COMPLETE' },
    { changeKey: 'DRAGON_OF_EMBER_MOUNTAIN_COMPLETE' },
    { changeKey: 'ROBOT_RESCUE_COMPLETE' },
  ];

  it.each(
    PLACES.flatMap((slug) =>
      (['SPROUT', 'PATHFINDER', 'EXPLORER'] as const).map((band) => [slug, band] as const),
    ),
  )('%s (%s): no /world/ link but the bay view from above', async (slug, band) => {
    renderLocation(slug, band, UNLOCKED);
    await screen.findByRole('link', { name: 'Back to the map' });
    // A locked page can never pass silently: the place itself is shown.
    expect(screen.queryByText(/not been discovered yet/)).toBeNull();
    const world = screen
      .getAllByRole('link')
      .map((link) => link.getAttribute('href') ?? '')
      .filter((href) => /\/world\//.test(href));
    // The bay's view from above (R6) and the Bolt's Workshop walk-in (a temporary exception
    // until the 3D workshop passes its tests, owner decision (b) 2026-12-08) are the only
    // Phaser links left.
    const allowed =
      slug === 'pirate-builder-bay' || slug === 'bolts-workshop'
        ? [`/island/child-1/world/${slug}`]
        : [];
    expect(world).toEqual(allowed);
  });

  it.each(['SPROUT', 'PATHFINDER', 'EXPLORER'] as const)(
    'keeps the bay view from above as the non-3D route for a %s (R6)',
    async (band) => {
      renderLocation('pirate-builder-bay', band);
      expect(await screen.findByRole('link', { name: /^See the bay from above/ })).toHaveAttribute(
        'href',
        '/island/child-1/world/pirate-builder-bay',
      );
    },
  );
});

describe("Bolt's Workshop keeps its Phaser walk-in for every band (temporary, owner (b) 2026-12-08)", () => {
  const UNLOCKED = [{ changeKey: 'ROBOT_RESCUE_COMPLETE' }];

  it.each(['SPROUT', 'PATHFINDER', 'EXPLORER'] as const)(
    'offers a %s "Try exploring the workshop (new!)" until the 3D workshop passes (LAI-2208)',
    async (band) => {
      renderLocation('bolts-workshop', band, UNLOCKED);
      expect(
        await screen.findByRole('link', { name: 'Try exploring the workshop (new!)' }),
      ).toHaveAttribute('href', '/island/child-1/world/bolts-workshop');
    },
  );
});
