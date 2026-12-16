import { mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import type { APIRequestContext, Page } from '@playwright/test';
import {
  api,
  expect,
  mintParent,
  parentWithChild,
  signInAs,
  test,
  type AgeBand,
  type Parent,
} from './support/fixtures';
import './support/cove';

/**
 * P0 BR19/BR20 (owner QA 2026-12-14, Explorer, main fae774bd; Trello KEcFgIgI): the Welcome
 * Harbor bridge. After the last right answer the child saw "We could not open this adventure
 * right now." (BR19), and back in the harbor the bridge still looked broken and could not be
 * crossed (BR20), although Django had recorded BRIDGE_REPAIRED.
 *
 * This plays the real bridge in the real 3D harbor against the local seeded Django, for every
 * band the harbor's bridge serves (`resolveAdventureForAgeBand`): Sprouts get
 * three-planks-for-the-bridge, Pathfinders repair-the-moonlight-bridge, Explorers
 * the-tide-gate-calculation. The IDs are the manager's BR-FIX list:
 *
 * - BR-FIX-01 a new child finds the bridge broken, and the gap stops the walk;
 * - BR-FIX-02 walking up to the bridge offers this band's adventure, which returns to the harbor;
 * - BR-FIX-04 right answers move on, and Django records the bridge's world change once;
 * - BR-FIX-05 the last answer ends on "Adventure complete!", never the could-not-open alert;
 * - BR-FIX-07 the finish leads back to Welcome Harbor, and the mended deck is there;
 * - BR-FIX-08 the child walks across the deck to the far bank with no jump;
 * - BR-FIX-09 a refresh keeps the deck, and reopening the finished adventure asks calmly (Play Again);
 * - BR-FIX-11 leaving and coming back keeps the deck, and the walk-up offers the crossing;
 * - BR-FIX-12 a child who mended the bridge before this fix sees it mended on first entry;
 * - BR-FIX-13 a sibling's harbor is untouched by their brother's or sister's repair;
 * - BR-FIX-16 one of the harbor's start-up reads fails, and the deck still shows; then it recovers;
 * - BR-FIX-17 the band journeys run on desktop and on the tablet project (`@tablet`);
 * - BR-FIX-18 nothing else in the harbor changes, and no other world change is written.
 *
 * On main 86865e2f, BR-FIX-05 and BR-FIX-07 fail for the Sprout and Explorer bridges, which end on
 * an unauthored `complete` step (PR #480). The Pathfinder bridge ends on an authored COMPLETE
 * step, so it is the control. Screenshots: test-results/acceptance/br-fix/.
 */

const SHOTS = 'test-results/acceptance/br-fix';
mkdirSync(SHOTS, { recursive: true });

const COULD_NOT_OPEN = 'We could not open this adventure right now.';
const BACK_TO_HARBOR = 'Back to Welcome Harbor';
const BROKEN_TITLE = 'The broken bridge to Pirate Builder Bay';
const REPAIRED_TITLE = 'The repaired bridge to Pirate Builder Bay';

/**
 * The canal the bridge crosses runs from x = 10 to x = 12 (manifests/welcomeHarbor.ts), and the
 * harbor's east edge is x = 12, so the deck ends at the edge: a child who crossed stands past
 * 11.2 on the deck (the edge stops their body at about 11.6). The gap stops them before x = 10.
 */
const CROSSED_X = 11.2;
const GAP_X = 10;
/** West bank, just outside the bridge's walk-in zone (x 8 to 10), facing east (+x). */
const WEST_BANK = { x: 7.2, z: 0, yaw: Math.PI / 2 };

type Answer =
  | { kind: 'narrative' }
  | { kind: 'world-change' }
  | { kind: 'number-input'; value: number }
  | { kind: 'choice'; optionId: string }
  | { kind: 'ordering'; order: string[] };

/** One authored step: its id and the right answer, and how a child gives it on screen. */
interface Step {
  id: string;
  answer: Answer;
  /** On screen: press Continue, type a number, tap a labelled choice, or reorder. */
  ui:
    | { do: 'continue' }
    | { do: 'auto' }
    | { do: 'number'; value: number }
    | { do: 'choose'; label: string }
    | { do: 'order'; labels: string[] };
}

interface BandBridge {
  band: AgeBand;
  slug: string;
  keys: string[];
  steps: Step[];
}

const narrative = (id: string): Step => ({
  id,
  answer: { kind: 'narrative' },
  ui: { do: 'continue' },
});
const worldChange = (id: string): Step => ({
  id,
  answer: { kind: 'world-change' },
  ui: { do: 'auto' },
});
const number = (id: string, value: number): Step => ({
  id,
  answer: { kind: 'number-input', value },
  ui: { do: 'number', value },
});
const choose = (id: string, optionId: string, label: string): Step => ({
  id,
  answer: { kind: 'choice', optionId },
  ui: { do: 'choose', label },
});

/** The authored right answers (react/src/features/adventures/content). */
const BRIDGES: Record<AgeBand, BandBridge> = {
  SPROUT: {
    band: 'SPROUT',
    slug: 'three-planks-for-the-bridge',
    keys: ['BRIDGE_REPAIRED'],
    steps: [
      narrative('pip-needs-help'),
      choose('count-the-gaps', 'three', 'Three holes'),
      choose('which-plank-fits', 'plank', 'A flat wooden plank'),
      choose('why-it-fits', 'cross', 'We can walk across'),
      narrative('pip-says-thank-you'),
      worldChange('bridge-mended'),
    ],
  },
  PATHFINDER: {
    band: 'PATHFINDER',
    slug: 'repair-the-moonlight-bridge',
    keys: ['BRIDGE_REPAIRED'],
    steps: [
      narrative('inspect-bridge'),
      number('count-planks', 4),
      choose('choose-bundle', 'bundle-2-2', '2 planks and 2 planks'),
      {
        id: 'order-planks',
        answer: { kind: 'ordering', order: ['short-plank', 'medium-plank', 'long-plank'] },
        ui: { do: 'order', labels: ['Short plank', 'Medium plank', 'Long plank'] },
      },
      narrative('instruction-one'),
      narrative('instruction-two'),
      narrative('instruction-three'),
      choose('place-final-plank', 'middle-gap', 'The middle gap'),
      worldChange('bridge-repaired'),
    ],
  },
  EXPLORER: {
    band: 'EXPLORER',
    slug: 'the-tide-gate-calculation',
    keys: ['BRIDGE_REPAIRED', 'TIDE_GATE_SET'],
    steps: [
      narrative('explorer-bridge-arrives'),
      number('planks-still-in-place', 11),
      number('nails-for-the-new-planks', 20),
      worldChange('bridge-mended'),
      narrative('pip-has-a-problem'),
      number('read-the-tide-board', 125),
      number('how-much-clearance', 15),
      choose('predict-the-risk', 'over', 'The water would come over the deck'),
      choose('choose-the-gate-height', 'one-fifty', '150 centimetres'),
      narrative('pip-sets-the-gate'),
      worldChange('tide-gate-set'),
    ],
  },
};

const harborPath = (childId: string) => `/island/${childId}/explore/welcome-harbor`;

// --- API: what Django recorded ----------------------------------------------------------------

async function worldChangeKeys(
  request: APIRequestContext,
  parent: Parent,
  childId: string,
): Promise<string[]> {
  const response = await api(request, parent).get(`children/${childId}/world-changes/`);
  expect(response.status()).toBe(200);
  const body = (await response.json()) as { worldChanges: { changeKey: string }[] };
  return body.worldChanges.map((change) => change.changeKey).sort();
}

/**
 * Plays the band's bridge to the end through the same runner endpoints the app uses: a child
 * who mended the bridge before this fix (BR-FIX-12), or a sibling's repair (BR-FIX-13).
 */
async function repairThroughApi(
  request: APIRequestContext,
  parent: Parent,
  childId: string,
  bridge: BandBridge,
  /** Leave this many steps unanswered, for the child to finish on screen. */
  leave = 0,
): Promise<void> {
  const client = api(request, parent);
  const started = await client.post(`children/${childId}/content/adventures/${bridge.slug}/start/`);
  expect(started.status(), await started.text()).toBeLessThan(300);
  const sessionId = ((await started.json()) as { session: { id: string } }).session.id;
  for (const step of bridge.steps.slice(0, bridge.steps.length - leave)) {
    const response = await client.post(`children/${childId}/sessions/${sessionId}/answers/`, {
      stepId: step.id,
      answer: step.answer,
      requestId: randomUUID(),
    });
    expect(response.status(), `${step.id}: ${await response.text()}`).toBe(200);
    expect(((await response.json()) as { action: string }).action, step.id).toBe('ADVANCE');
  }
}

// --- The 3D harbor ----------------------------------------------------------------------------

async function enterHarbor(page: Page, childId: string): Promise<void> {
  await page.goto(harborPath(childId));
  await waitForHarbor(page);
}

async function waitForHarbor(page: Page): Promise<void> {
  await expect(page).toHaveURL(new RegExp(`${harborPath('[^/]+')}(\\?|$)`));
  await expect
    .poll(() => page.evaluate(() => window.__laiE2E?.entities().length ?? 0))
    .toBeGreaterThan(5);
}

/** What the scene draws at the bridge: the mended deck, or the broken stubs and their sign. */
async function bridgeDrawn(page: Page): Promise<'repaired' | 'broken' | 'unclear'> {
  const [deck, stubs] = await page.evaluate(() => [
    window.__laiE2E!.object('harbor-bridge-deck'),
    window.__laiE2E!.object('harbor-bridge-stubs'),
  ]);
  if (deck?.visible && !stubs?.visible) return 'repaired';
  if (stubs?.visible && !deck?.visible) return 'broken';
  return 'unclear';
}

async function expectBridge(page: Page, state: 'repaired' | 'broken') {
  await expect.poll(() => bridgeDrawn(page), { timeout: 20_000 }).toBe(state);
}

/** Closes the walk-up panel the way a child does, if one is open. */
async function notNow(page: Page) {
  const button = page.getByRole('button', { name: 'Not now' });
  if (await button.count()) await button.first().click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

/**
 * Stands on the west bank facing the canal and holds "forward" (W) for up to `maxMs`: how far
 * east the child got. Space (jump) is never pressed. Walking into the bridge's walk-in zone opens
 * its panel, which a child closes with "Not now" before walking on, so this does the same. Judged
 * by position, not stillness: frames on a slow test host stall for a second at a time.
 */
async function walkEastOverCanal(page: Page, maxMs = 15_000): Promise<number> {
  await notNow(page);
  await page.evaluate(({ x, z, yaw }) => window.__laiE2E!.standAt(x, z, yaw), WEST_BANK);
  await page.waitForTimeout(300);
  let furthest = (await page.evaluate(() => window.__laiE2E!.player())).x;
  const notNowButton = page.getByRole('button', { name: 'Not now' });
  await page.keyboard.down('w');
  const started = Date.now();
  try {
    while (Date.now() - started < maxMs && furthest < CROSSED_X + 0.2) {
      await page.waitForTimeout(200);
      if (await notNowButton.count()) {
        await page.keyboard.up('w');
        await notNowButton.first().click();
        await page.keyboard.down('w');
      }
      furthest = Math.max(furthest, (await page.evaluate(() => window.__laiE2E!.player())).x);
    }
  } finally {
    await page.keyboard.up('w');
  }
  return furthest;
}

/** Walks into the bridge's walk-in zone from outside it and returns the panel that opens there. */
async function walkUpToBridge(page: Page) {
  await notNow(page);
  await page.evaluate(() => window.__laiE2E!.standAt(5, 0, Math.PI / 2));
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__laiE2E!.standAt(9, 0, Math.PI / 2));
  const panel = page.getByRole('dialog');
  await expect(panel).toHaveCount(1);
  return panel;
}

// --- The adventure on screen ------------------------------------------------------------------

/** Answers every step on screen, as a child does, and returns once the last answer is sent. */
async function playOnScreen(page: Page, bridge: BandBridge, shot: string) {
  for (const [index, step] of bridge.steps.entries()) {
    const ui = step.ui;
    // A world-change step sends itself; BR-FIX-04 checks what Django recorded.
    if (ui.do === 'auto') continue;
    const sent = page.waitForResponse(
      (r) => r.url().includes('/answers/') && r.request().method() === 'POST',
    );
    if (ui.do === 'continue') {
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
    } else if (ui.do === 'number') {
      await page.locator('#number-input-answer').fill(String(ui.value));
      await page.getByRole('button', { name: 'Check my answer' }).click();
    } else if (ui.do === 'choose') {
      await page.getByRole('button', { name: ui.label, exact: true }).click();
    } else {
      // Reorder whatever order was served, moving each plank up into its place.
      await expect(page.getByRole('button', { name: 'Check my order' })).toBeVisible();
      for (const [target, label] of ui.labels.entries()) {
        const served = await page
          .locator('li')
          .filter({ has: page.getByRole('button', { name: /^Move .+ up$/ }) })
          .allInnerTexts();
        const at = served.findIndex((text) => text.includes(label));
        expect(at, label).toBeGreaterThanOrEqual(target);
        for (let i = at; i > target; i -= 1) {
          await page.getByRole('button', { name: `Move ${label} up` }).click();
        }
      }
      await page.getByRole('button', { name: 'Check my order' }).click();
    }
    const response = await sent;
    expect(response.status(), step.id).toBe(200);
    const verdict = (await response.json()) as { action: string; correctness?: string };
    expect(verdict.action, `${bridge.slug}/${step.id}`).toBe('ADVANCE');
    if (index === 1) await page.screenshot({ path: `${SHOTS}/${shot}-03-answering.png` });
  }
}

async function expectFinished(page: Page) {
  await expect(page.getByRole('heading', { name: 'Adventure complete!' })).toBeVisible();
  await expect(page.getByText(COULD_NOT_OPEN)).toHaveCount(0);
  await expect(page.getByRole('link', { name: BACK_TO_HARBOR })).toBeVisible();
}

// --- The band journeys ------------------------------------------------------------------------

for (const bridge of Object.values(BRIDGES)) {
  test(`BR-FIX ${bridge.band}: mend the harbor bridge, finish, go back and cross (${bridge.slug}) @tablet`, async ({
    page,
    request,
    problems,
  }, testInfo) => {
    void problems;
    const shot = `${testInfo.project.name}-${bridge.band.toLowerCase()}`;
    const { parent, childId } = await parentWithChild(request, `br-${bridge.band}`, {
      nickname: 'Robin',
      ageBand: bridge.band,
    });
    await signInAs(page, parent);
    let entitiesBefore: string[] = [];

    await test.step('BR-FIX-01: a new child finds the bridge broken and cannot cross', async () => {
      expect(await worldChangeKeys(request, parent, childId)).toEqual([]);
      await enterHarbor(page, childId);
      await expectBridge(page, 'broken');
      entitiesBefore = (await page.evaluate(() => window.__laiE2E!.entities()))
        .map((entity) => entity.entityId)
        .sort();
      const furthest = await walkEastOverCanal(page, 6000);
      expect(furthest, 'the gap stops the child on the west bank').toBeLessThan(GAP_X);
      await page.screenshot({ path: `${SHOTS}/${shot}-01-broken.png` });
    });

    await test.step('BR-FIX-02: the walk-up offers this band’s bridge adventure', async () => {
      const panel = await walkUpToBridge(page);
      await expect(panel).toContainText(BROKEN_TITLE);
      await panel.getByRole('button', { name: 'Start the adventure' }).click();
      await expect(page).toHaveURL(new RegExp(`/${bridge.slug}\\?returnTo=`));
      expect(decodeURIComponent(new URL(page.url()).search)).toContain(
        `returnTo=${harborPath(childId)}`,
      );
      await page.screenshot({ path: `${SHOTS}/${shot}-02-started.png` });
    });

    await test.step('BR-FIX-04: right answers move on and Django records the repair once', async () => {
      await playOnScreen(page, bridge, shot);
      await expect
        .poll(() => worldChangeKeys(request, parent, childId))
        .toEqual([...bridge.keys].sort());
    });

    await test.step('BR-FIX-05: the last answer ends on a finish, not an error', async () => {
      await expectFinished(page);
      await page.screenshot({ path: `${SHOTS}/${shot}-05-finished.png` });
    });

    await test.step('BR-FIX-07: back to Welcome Harbor, where the deck is mended', async () => {
      await page.getByRole('link', { name: BACK_TO_HARBOR }).click();
      await waitForHarbor(page);
      await expectBridge(page, 'repaired');
      await page.screenshot({ path: `${SHOTS}/${shot}-07-back-repaired.png` });
    });

    await test.step('BR-FIX-08: walk across the deck to the far bank, no jump', async () => {
      const furthest = await walkEastOverCanal(page);
      expect(furthest, 'walked over the canal on the deck').toBeGreaterThan(CROSSED_X);
      await page.screenshot({ path: `${SHOTS}/${shot}-08-crossed.png` });
    });

    await test.step('BR-FIX-09: a refresh keeps the deck; reopening asks calmly', async () => {
      await page.reload();
      await waitForHarbor(page);
      await expectBridge(page, 'repaired');
      // Back to the finished adventure and refresh it. Since the adventure lifecycle
      // (LAI-ADV-LIFECYCLE-01) nothing replays by itself: the entry dialog says it is finished
      // and offers Play Again or Go Back, never an error.
      await page.goBack();
      await expect(page).toHaveURL(new RegExp(`/${bridge.slug}\\?returnTo=`));
      await page.reload();
      const finished = page.getByRole('dialog', { name: /^You finished / });
      await expect(finished.getByRole('button', { name: 'Play Again' })).toBeVisible();
      await expect(finished.getByRole('button', { name: 'Go Back' })).toBeVisible();
      await expect(page.getByText(COULD_NOT_OPEN)).toHaveCount(0);
      await page.screenshot({ path: `${SHOTS}/${shot}-09-reopened.png` });
      // The replay changes nothing on the island.
      expect(await worldChangeKeys(request, parent, childId)).toEqual([...bridge.keys].sort());
    });

    await test.step('BR-FIX-11: leave and come back; the walk-up now offers the crossing', async () => {
      await page.goto(`/island/${childId}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await enterHarbor(page, childId);
      await expectBridge(page, 'repaired');
      const panel = await walkUpToBridge(page);
      await expect(panel).toContainText(REPAIRED_TITLE);
      await expect(panel.getByRole('button', { name: 'Start the adventure' })).toHaveCount(0);
      await page.screenshot({ path: `${SHOTS}/${shot}-11-revisit.png` });
    });

    await test.step('BR-FIX-18: nothing else in the harbor changed', async () => {
      const entitiesAfter = (await page.evaluate(() => window.__laiE2E!.entities()))
        .map((entity) => entity.entityId)
        .sort();
      expect(entitiesAfter).toEqual(entitiesBefore);
      expect(await worldChangeKeys(request, parent, childId)).toEqual([...bridge.keys].sort());
      // The broken-state markers are gone with the gap; the bay's sign took the bridge sign's place.
      const signs = await page.evaluate(() => [
        window.__laiE2E!.object('harbor-bridge-signpost'),
        window.__laiE2E!.object('harbor-bay-signpost'),
      ]);
      expect(signs[0]?.visible ?? false).toBe(false);
      expect(signs[1]?.visible).toBe(true);
    });
  });
}

// --- BR-FIX-07 on its own, and BR-FIX-12 an existing child ----------------------------------

for (const bridge of [BRIDGES.SPROUT, BRIDGES.EXPLORER]) {
  test(`BR-FIX-05/07 ${bridge.band}: the last answer on screen leads back to a mended harbor`, async ({
    page,
    request,
    problems,
  }) => {
    void problems;
    const { parent, childId } = await parentWithChild(request, `br-finish-${bridge.band}`, {
      nickname: 'Sam',
      ageBand: bridge.band,
    });
    // Every step but the closing narrative and its world change is already answered.
    await repairThroughApi(request, parent, childId, bridge, 2);
    await signInAs(page, parent);
    const path = `/island/${childId}/locations/pirate-builder-bay/adventures/${bridge.slug}`;
    await page.goto(`${path}?returnTo=${encodeURIComponent(harborPath(childId))}`);
    // The entry dialog (LAI-ADV-LIFECYCLE-01) asks first: continue the attempt already under way.
    await page
      .getByRole('dialog', { name: /^Welcome back to / })
      .getByRole('button', { name: 'Continue Adventure' })
      .click();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();

    // Soft, so BR-FIX-07 is judged on its own even when BR-FIX-05 fails.
    await test.step('BR-FIX-05: the finish, not an error', async () => {
      await expect.soft(page.getByRole('heading', { name: 'Adventure complete!' })).toBeVisible();
      await expect.soft(page.getByText(COULD_NOT_OPEN)).toHaveCount(0);
      await expect
        .poll(() => worldChangeKeys(request, parent, childId))
        .toEqual([...bridge.keys].sort());
    });

    await test.step('BR-FIX-07: back to Welcome Harbor, where the deck is mended', async () => {
      await expect(page.getByRole('link', { name: BACK_TO_HARBOR })).toBeVisible();
      await page.getByRole('link', { name: BACK_TO_HARBOR }).click();
      await waitForHarbor(page);
      await expectBridge(page, 'repaired');
    });
  });

  test(`BR-FIX-12 ${bridge.band}: a child who mended the bridge before the fix finds it mended`, async ({
    page,
    request,
    problems,
  }) => {
    void problems;
    const { parent, childId } = await parentWithChild(request, `br-old-${bridge.band}`, {
      nickname: 'Lee',
      ageBand: bridge.band,
    });
    // An existing save, as the owner's: mended through the runner, finished, never seen in 3D.
    await repairThroughApi(request, parent, childId, bridge);
    expect(await worldChangeKeys(request, parent, childId)).toEqual([...bridge.keys].sort());
    await signInAs(page, parent);
    await enterHarbor(page, childId);
    await expectBridge(page, 'repaired');
    expect(await walkEastOverCanal(page)).toBeGreaterThan(CROSSED_X);
    const panel = await walkUpToBridge(page);
    await expect(panel).toContainText(REPAIRED_TITLE);
  });
}

// --- BR-FIX-13: a sibling ---------------------------------------------------------------------

test('BR-FIX-13: one child’s repair leaves the sibling’s harbor broken', async ({
  page,
  request,
  problems,
}) => {
  void problems;
  const parent = mintParent('br-sibling');
  const client = api(request, parent);
  expect((await client.post('me/')).status()).toBeLessThan(300);
  const child = async (nickname: string, ageBand: AgeBand, readingMode: string) => {
    const created = await client.post('children/', {
      avatarKey: 'OTTER',
      nickname,
      ageBand,
      readingMode,
    });
    expect(created.status(), await created.text()).toBe(201);
    return ((await created.json()) as { id: string }).id;
  };
  const older = await child('Ada', 'EXPLORER', 'INDEPENDENT');
  const younger = await child('Ben', 'PATHFINDER', 'READ_ALONG');
  await repairThroughApi(request, parent, older, BRIDGES.EXPLORER);

  expect(await worldChangeKeys(request, parent, younger)).toEqual([]);
  await signInAs(page, parent);
  await enterHarbor(page, younger);
  await expectBridge(page, 'broken');
  expect(await walkEastOverCanal(page, 6000)).toBeLessThan(GAP_X);
  const panel = await walkUpToBridge(page);
  await expect(panel).toContainText(BROKEN_TITLE);
  await expect(panel.getByRole('button', { name: 'Start the adventure' })).toBeVisible();

  // And the older child's harbor is still mended.
  await enterHarbor(page, older);
  await expectBridge(page, 'repaired');
});

// --- BR-FIX-16: one start-up read fails, then recovers ----------------------------------------

test('BR-FIX-16: a failed backpack read does not hide the mended bridge; it recovers', async ({
  page,
  request,
  problems,
}) => {
  const { parent, childId } = await parentWithChild(request, 'br-read-fails', {
    nickname: 'Kit',
    ageBand: 'EXPLORER',
  });
  await repairThroughApi(request, parent, childId, BRIDGES.EXPLORER);
  await signInAs(page, parent);

  // The backpack (rewards) read is one of the five harbor start-up reads and says nothing about
  // the bridge. It fails while the harbor opens.
  const rewards = new RegExp(`/api/v1/children/${childId}/rewards/$`);
  problems.allowStatus(rewards, 503);
  problems.allowConsole(/Failed to load resource: the server responded with a status of 503/);
  await page.route(rewards, (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({ status: 503, contentType: 'application/json', body: '{}' })
      : route.continue(),
  );
  await enterHarbor(page, childId);
  await expectBridge(page, 'repaired');
  expect(await walkEastOverCanal(page)).toBeGreaterThan(CROSSED_X);
  await page.screenshot({ path: `${SHOTS}/read-fails-16-repaired.png` });

  // The read recovers: the next visit is whole and the deck is still there.
  await page.unroute(rewards);
  await page.reload();
  await waitForHarbor(page);
  await expectBridge(page, 'repaired');
});
