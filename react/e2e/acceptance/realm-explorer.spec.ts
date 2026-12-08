import type { Page } from '@playwright/test';
import { expect, parentWithChild, signInAs, test, type Parent } from './support/fixtures';
// Brings the `window.__laiE2E` declaration (installed under `vite --mode e2e`).
import './support/cove';

/**
 * AP-03 Realm Explorer acceptance in a real browser against the local seeded Django (the real
 * content export plus Treasure Cove). Everything comes from Django except one test, which
 * stubs only the delivery URL of a picture to check how a published image is drawn; the
 * Django side of pictures is covered by `test_realm_explorer.py`.
 *
 * Screenshots for visual review land in test-results/acceptance/realms/.
 */

const SHOTS = 'test-results/acceptance/realms';

const VIEWPORTS = [
  { name: 'desktop-1920', width: 1920, height: 1080 },
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'tablet-1024', width: 1024, height: 768 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'mobile-375', width: 375, height: 812 },
  { name: 'mobile-360', width: 360, height: 780 },
  { name: 'mobile-320', width: 320, height: 640 },
] as const;

async function openRealms(page: Page, childId: string, query = '') {
  const catalog = page.waitForResponse(
    (r) => r.url().includes(`/children/${childId}/islands/`) && r.request().method() === 'GET',
  );
  await page.goto(`/island/${childId}/realms${query}`);
  expect((await catalog).status()).toBe(200);
  // The destination-first page (PR #104): the home Realm is shown as its published Places.
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the Realms' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Treasure Cove' })).toBeVisible();
}

/** Every destination card: a home Place (`data-place`) or a Realm (`data-realm`). */
const CARDS = '[data-place], [data-realm]';

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test.describe.serial('Realm Explorer (AP-03)', () => {
  let parent: Parent;
  let childId: string;

  test.beforeAll(async ({ request }) => {
    ({ parent, childId } = await parentWithChild(request, 'ap03-realms', {
      nickname: 'Robin',
      ageBand: 'PATHFINDER',
    }));
  });

  for (const viewport of VIEWPORTS) {
    test(`lays out at ${viewport.width}px without overflow or overlap`, async ({
      page,
      problems,
    }) => {
      void problems;
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await signInAs(page, parent);
      await openRealms(page, childId);

      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      // Two tracks from 48rem (768px), one below, never three (`min-[48rem]:grid-cols-2` in
      // RealmExplorerPage; admin.css must not override).
      const tracks = await page
        .locator(CARDS)
        .first()
        .evaluate(
          (el) => getComputedStyle(el.closest('ul')!).gridTemplateColumns.split(' ').length,
        );
      expect(tracks).toBe(viewport.width >= 768 ? 2 : 1);
      // The branding is visible at every size: in the sidebar from 768px, else the top bar.
      const brandHolder =
        viewport.width >= 768
          ? page.getByRole('navigation', { name: 'Island' })
          : page.getByRole('banner');
      await expect(brandHolder.getByText(/Learning Adventure Island/)).toBeVisible();
      // The first two cards in reading order, whatever else the catalog holds. The featured
      // destinations lead: Treasure Rush (Pirate Builder Bay's Place), then the bay itself
      // (LAI-NAV-01: one card per destination), then Storykeeper's Castle.
      const cards = page.locator(CARDS);
      expect(await cards.count()).toBeGreaterThanOrEqual(3);
      await expect(cards.nth(0)).toHaveAttribute('data-place', 'pirate-builder-bay');
      await expect(cards.nth(1)).toHaveAttribute('data-place', 'pirate-builder-bay');
      await expect(cards.nth(2)).toHaveAttribute('data-place', 'storykeeper-castle');
      const lastCardEl = cards.last();
      const [a, b] = [await cards.nth(0).boundingBox(), await cards.nth(1).boundingBox()];
      expect(a && b).toBeTruthy();
      if (a && b) {
        // Two columns from tablet up, one on phones.
        if (viewport.width >= 768) expect(Math.abs(a.y - b.y)).toBeLessThan(2);
        else expect(b.y).toBeGreaterThan(a.y + a.height - 1);
      }

      // The header and navigation never cover the page, at the top or the bottom.
      const nav = await page.getByRole('navigation', { name: 'Island' }).boundingBox();
      const banner = await page.getByRole('banner').boundingBox();
      const hero = await page
        .getByRole('heading', { level: 1, name: 'Explore the Realms' })
        .boundingBox();
      expect(nav && banner && hero).toBeTruthy();
      if (nav && banner && hero) {
        expect(hero.y).toBeGreaterThanOrEqual(banner.y + banner.height);
        if (viewport.width < 768) {
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          // The island-overview link closes the page, so it must clear the bottom bar.
          const overview = await page
            .getByRole('link', { name: 'See all places on Adventure Island' })
            .boundingBox();
          const lastCard = await lastCardEl.boundingBox();
          const navNow = await page.getByRole('navigation', { name: 'Island' }).boundingBox();
          expect(overview && lastCard && navNow).toBeTruthy();
          if (overview && lastCard && navNow) {
            expect(overview.y).toBeGreaterThanOrEqual(lastCard.y + lastCard.height - 1);
            expect(overview.y + overview.height).toBeLessThanOrEqual(navNow.y + 1);
          }
        } else {
          expect(hero.x).toBeGreaterThanOrEqual(nav.x + nav.width);
        }
      }

      // Touch targets: every filter chip, card action and the overview link is at least 48px tall.
      for (const target of await page
        .locator(
          '[data-portal="realm-filters"] button, [data-place] a, [data-realm] a, [data-portal="realm-explorer"] > a',
        )
        .all()) {
        const box = await target.boundingBox();
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(48);
      }

      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: `${SHOTS}/explorer-${viewport.name}.png`, fullPage: true });
    });
  }

  test('filters with real catalog data, without reloading', async ({ page, problems }) => {
    void problems;
    await page.setViewportSize({ width: 1280, height: 900 });
    await signInAs(page, parent);
    await openRealms(page, childId);
    const subjects = page.getByRole('group', { name: 'Subject' });
    // Only subjects some published Realm teaches are offered.
    await expect(subjects.getByRole('button')).toHaveText([
      /All Realms/,
      /Math/,
      /Reading/,
      /Science/,
      /Creativity/,
    ]);
    // How many destinations the seeded catalog publishes: the home Realm's Places plus the other
    // Realms (it grows: North Pole joined in GE-090-D7). The count is worded "destinations".
    const total = await page.locator(CARDS).count();
    expect(total).toBeGreaterThanOrEqual(2);
    await expect(page.getByText(`Showing all ${total} destinations`)).toBeVisible();
    // A full reload would drop this marker; filtering must keep it.
    await page.evaluate(() => {
      (window as unknown as { realmMarker?: number }).realmMarker = 1;
    });

    await subjects.getByRole('button', { name: 'Creativity' }).click();
    await expect(page).toHaveURL(/\?subject=CREATIVITY$/);
    await expect(page.getByRole('article', { name: 'Creature Care Cove' })).toHaveCount(0);
    // Creativity keeps only the destinations that teach it (at least one, not all).
    const creative = await page.locator(CARDS).count();
    expect(creative).toBeGreaterThanOrEqual(1);
    expect(creative).toBeLessThan(total);
    await expect(
      page.getByText(`Showing ${creative} of ${total} destinations`, { exact: true }),
    ).toBeVisible();

    await subjects.getByRole('button', { name: 'Science' }).click();
    await expect(page.getByRole('article', { name: 'Creature Care Cove' })).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/explorer-filter-science.png`, fullPage: true });

    await subjects.getByRole('button', { name: 'All Realms' }).click();
    await expect(page.getByText(`Showing all ${total} destinations`)).toBeVisible();
    expect(
      await page.evaluate(() => (window as unknown as { realmMarker?: number }).realmMarker),
    ).toBe(1);
  });

  test('a locked Realm shows its lock and hint, and has no way in', async ({ page, problems }) => {
    void problems;
    await signInAs(page, parent);
    await openRealms(page, childId);
    const cove = page.getByRole('article', { name: 'Creature Care Cove' });
    await expect(cove.getByText('Locked')).toBeVisible();
    await expect(cove.getByText('Not open yet.')).toBeVisible();
    await expect(cove.getByText(/Help Pip at Pirate Builder Bay/)).toBeVisible();
    await expect(cove.getByRole('link')).toHaveCount(0);
    await expect(cove.getByRole('button')).toHaveCount(0);
  });

  test('is usable by keyboard alone, with a visible focus ring', async ({ page, problems }) => {
    void problems;
    await signInAs(page, parent);
    await openRealms(page, childId);
    const math = page.getByRole('group', { name: 'Subject' }).getByRole('button', { name: 'Math' });
    for (let i = 0; i < 40 && !(await math.evaluate((el) => el === document.activeElement)); i++) {
      await page.keyboard.press('Tab');
    }
    await expect(math).toBeFocused();
    const outline = await math.evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).not.toBe('none');
    await page.keyboard.press('Enter');
    await expect(math).toHaveAttribute('aria-pressed', 'true');
    await page.screenshot({ path: `${SHOTS}/explorer-keyboard-focus.png` });
  });

  test('respects reduced motion', async ({ page, problems }) => {
    void problems;
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await signInAs(page, parent);
    await openRealms(page, childId);
    const duration = await page
      .getByRole('article', { name: 'Treasure Cove' })
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    // global.css's reduced-motion rule (0.01ms) wins over the card's own transition.
    expect(Number.parseFloat(duration)).toBeLessThan(0.01);
  });

  test('previews a Realm, keeps the filter on the way back', async ({ page, problems }) => {
    void problems;
    await page.setViewportSize({ width: 1280, height: 900 });
    await signInAs(page, parent);
    await openRealms(page, childId, '?subject=MATH');
    // The home overview is a secondary link now, not a card.
    await page.getByRole('link', { name: 'See all places on Adventure Island' }).click();
    await expect(page).toHaveURL(
      new RegExp(`/island/${childId}/realms/learning-adventure-island$`),
    );
    await expect(
      page.getByRole('heading', { level: 1, name: 'Learning Adventure Island' }),
    ).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Island' }).getByRole('link', { name: 'Realms' }),
    ).toHaveAttribute('aria-current', 'page');
    const places = page.getByRole('region', { name: 'Places in Learning Adventure Island' });
    const cove = places.getByRole('article', { name: 'Treasure Cove' });
    await expect(cove.getByRole('link', { name: 'Explore Treasure Cove in 3D' })).toBeVisible();
    const bay = places.getByRole('article', { name: 'Pirate Builder Bay' });
    await expect(bay.getByRole('link', { name: 'Visit Pirate Builder Bay' })).toBeVisible();
    await expect(places.getByRole('article', { name: 'Storykeeper Castle' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Start Exploring' })).toBeVisible();
    // No Three.js scene is created just to show cards.
    expect(await page.locator('canvas').count()).toBe(0);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `${SHOTS}/detail-desktop-1280.png`, fullPage: true });

    await page.setViewportSize({ width: 360, height: 780 });
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `${SHOTS}/detail-mobile-360.png`, fullPage: true });

    await page.getByRole('link', { name: 'Back to Realms' }).click();
    await expect(page).toHaveURL(new RegExp(`/island/${childId}/realms\\?subject=MATH$`));
    await expect(
      page.getByRole('group', { name: 'Subject' }).getByRole('button', { name: 'Math' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('launches Treasure Cove in 3D, and leaves back to the Realms without a question', async ({
    page,
    problems,
  }) => {
    void problems;
    await page.setViewportSize({ width: 1280, height: 900 });
    await signInAs(page, parent);
    await openRealms(page, childId);
    const bootstrap = page.waitForResponse(
      (r) => /\/regions\/treasure-rush-cove\/$/.test(r.url()) && r.request().method() === 'GET',
    );
    const entry = page
      .getByRole('article', { name: 'Treasure Cove' })
      .getByRole('link', { name: 'Explore Treasure Cove in 3D' });
    await expect(entry).toHaveAttribute('href', `/island/${childId}/explore/treasure-rush-cove`);
    await entry.click();
    expect((await bootstrap).status()).toBe(200);
    await expect(page.getByRole('button', { name: 'Hint' })).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => window.__laiE2E?.entities().length ?? 0))
      .toBeGreaterThan(5);

    await page.getByRole('button', { name: 'Leave island' }).first().click();
    await expect(page).toHaveURL(new RegExp(`/island/${childId}/realms$`));
    await expect(
      page.getByText('Your adventure is saved. Where would you like to go next?'),
    ).toBeVisible();
    await expect(page.getByRole('spinbutton')).toHaveCount(0);
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Leave island' })).toHaveCount(0);
    await page.screenshot({ path: `${SHOTS}/after-leave.png` });
  });

  test('progress from Django updates after visiting', async ({ page, problems }) => {
    void problems;
    await signInAs(page, parent);
    await openRealms(page, childId);
    // The previous test entered Treasure Cove, which opens a 3D session: the Place card now
    // reports the saved adventure (it outranks "Explored") and offers Continue into the Area.
    const rush = page.getByRole('article', { name: 'Treasure Cove' });
    await expect(rush.getByText('Adventure in progress')).toBeVisible();
    await expect(rush.getByRole('link', { name: 'Continue in Treasure Cove' })).toHaveAttribute(
      'href',
      `/island/${childId}/explore/treasure-rush-cove`,
    );
  });

  test('draws a published picture, and the drawing when it fails', async ({ page, problems }) => {
    // The deliberately missing picture logs the browser's own 404 line.
    problems.allowConsole(/Failed to load resource/);
    await page.setViewportSize({ width: 1280, height: 900 });
    // Only the delivery is stubbed: the catalog names a picture and the resolver serves it.
    await page.route(`**/api/v1/children/${childId}/islands/`, async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as {
        islands: {
          islandId: string;
          thumbnailAssetId: string | null;
          places: { placeId: string; thumbnailAssetId: string | null }[];
        }[];
      };
      for (const island of body.islands) {
        // The home Realm is shown as its Places; Treasure Rush is the Pirate Builder Bay Place.
        if (island.islandId === 'learning-adventure-island') {
          for (const place of island.places)
            if (place.placeId === 'pirate-builder-bay') place.thumbnailAssetId = 'e2e-home-art';
        }
        if (island.islandId === 'creature-care-cove') island.thumbnailAssetId = 'e2e-broken-art';
      }
      await route.fulfill({ response, json: body });
    });
    const expires = new Date(Date.now() + 3_600_000).toISOString();
    await page.route(`**/api/v1/children/${childId}/assets/**`, (route) =>
      route.fulfill({
        json: {
          assets: ['e2e-home-art', 'e2e-broken-art'].map((ref) => ({
            ref,
            id: ref,
            status: 'resolved',
            kind: 'image',
            family: 'image',
            format: 'png',
            url: `/e2e-art/${ref}.png`,
            urlExpiresAt: expires,
          })),
        },
      }),
    );
    // A 1x1 ocean-blue PNG for the first, a 404 for the second.
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk2PnqPwAFWQKlS+Q+3QAAAABJRU5ErkJggg==',
      'base64',
    );
    await page.route('**/e2e-art/e2e-home-art.png', (route) =>
      route.fulfill({ body: png, contentType: 'image/png' }),
    );
    await page.route('**/e2e-art/e2e-broken-art.png', (route) => route.fulfill({ status: 404 }));

    await signInAs(page, parent);
    await page.goto(`/island/${childId}/realms`);
    const homeImage = page
      .getByRole('article', { name: 'Treasure Cove' })
      .locator('img[alt="Treasure Rush"]');
    await expect(homeImage).toHaveAttribute('loading', 'eager');
    await expect
      .poll(() => homeImage.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBe(1);
    const cove = page.getByRole('article', { name: 'Creature Care Cove' });
    await expect(cove.locator('img')).toHaveCount(0);
    await expect(cove.getByRole('img', { name: 'Creature Care Cove' })).toBeVisible();
  });
});
