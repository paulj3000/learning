import { mkdirSync } from 'node:fs';
import { type Page } from '@playwright/test';
import { actionPrompts } from './support/cove';
import { expect, parentWithChild, signInAs, test } from './support/fixtures';

/**
 * Firepeak P0 (owner QA 2026-12-01 on main d17b530f; GitHub #100, Trello #256 and #200): the Heart
 * of Firepeak's explorer's map must answer every touch and name the right guide, and the route
 * must lead on through the forest to a basalt bridge a child walks across with no jump.
 *
 * Screenshots for the owner land in test-results/acceptance/firepeak-evidence/.
 */

const EVIDENCE = 'test-results/acceptance/firepeak-evidence';
mkdirSync(EVIDENCE, { recursive: true });
const HEART = 'firepeak-heart';
const FACING_SOUTH = Math.PI; // the Heart's route runs toward -z

interface ChoiceOption {
  id: string;
  label: string;
}
interface ChoiceVariant {
  id: string;
  prompt: string;
  options: ChoiceOption[];
  answer: string;
}
interface ServedPuzzle {
  puzzleId: string;
  kind: string;
  solved: boolean;
  locked: boolean;
  parameters: {
    features?: { id: string; label: string }[];
    guideName?: string;
    optionEntities?: Record<string, string>;
    variants?: ChoiceVariant[];
  };
}
interface Bootstrap {
  puzzles: ServedPuzzle[];
  npcs: { displayName: string }[];
}

async function evidence(page: Page, name: string) {
  await page.screenshot({ path: `${EVIDENCE}/${name}.png` });
}

/**
 * Holds a movement key until the player passes `untilZ` going south (or north, for a larger
 * target), or `maxMs` runs out. Progress is judged by position, not by stillness: frames on a
 * slow test host stall for a second at a time, which a "stopped moving" check takes for a wall.
 */
async function walkTo(page: Page, key: string, untilZ: number, maxMs = 40_000) {
  const south = untilZ < (await page.evaluate(() => window.__laiE2E!.player().z));
  await page.keyboard.down(key);
  const started = Date.now();
  let at = await page.evaluate(() => window.__laiE2E!.player());
  try {
    while (Date.now() - started < maxMs && (south ? at.z > untilZ : at.z < untilZ)) {
      await page.waitForTimeout(200);
      at = await page.evaluate(() => window.__laiE2E!.player());
    }
  } finally {
    await page.keyboard.up(key);
  }
  return at;
}

/**
 * Holds a key for `ms`: the furthest south the player reached, and whether they were ever moved
 * back north by more than 2 m in one step (the lava's safe return), never by walking.
 */
async function furthestSouth(page: Page, key: string, ms: number) {
  await page.keyboard.down(key);
  const started = Date.now();
  let lowest = Infinity;
  let last = (await page.evaluate(() => window.__laiE2E!.player())).z;
  let movedBack = false;
  try {
    while (Date.now() - started < ms) {
      const z = (await page.evaluate(() => window.__laiE2E!.player())).z;
      lowest = Math.min(lowest, z);
      if (z - last > 2) movedBack = true;
      last = z;
      await page.waitForTimeout(150);
    }
  } finally {
    await page.keyboard.up(key);
  }
  return { lowest, movedBack };
}

async function enterHeart(page: Page, childId: string): Promise<Bootstrap> {
  const bootstrap = page.waitForResponse(
    (r) => /\/regions\/firepeak-heart\/$/.test(r.url()) && r.request().method() === 'GET',
  );
  await page.goto(`/island/${childId}/explore/${HEART}`);
  const response = await bootstrap;
  expect(response.status()).toBe(200);
  await expect
    .poll(() => page.evaluate(() => window.__laiE2E?.entities().length ?? 0))
    .toBeGreaterThan(5);
  return (await response.json()) as Bootstrap;
}

async function openAt(page: Page, entityId: string, distance = 1.6) {
  expect(
    await page.evaluate(([id, d]) => window.__laiE2E!.standFacing(id, d), [
      entityId,
      distance,
    ] as const),
  ).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__laiE2E!.focused())).toBe(entityId);
  await expect(actionPrompts(page)).toHaveCount(1);
  await actionPrompts(page).click();
}

/** Closes whatever panel or reward is showing, the way a child would ("Not now", "Close"...). */
async function closePanels(page: Page) {
  // The reward card follows a right answer a moment later: wait for it, then close it the way a
  // child does, and keep closing until nothing is open.
  const reward = page.getByRole('button', { name: 'Keep exploring' });
  await reward.waitFor({ state: 'visible', timeout: 8000 }).catch(() => undefined);
  await expect(async () => {
    const keepExploring = page.getByRole('button', { name: 'Keep exploring' });
    if (await keepExploring.count()) await keepExploring.first().click();
    else if (await page.getByRole('dialog').count())
      await page.getByRole('dialog').first().press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 1500 });
  }).toPass({ timeout: 20_000 });
}

function solved(page: Page, puzzleId: string) {
  return page.waitForResponse(
    (r) =>
      r.url().includes(`/puzzles/${puzzleId}/solve/`) &&
      r.request().method() === 'POST' &&
      r.status() < 300,
  );
}

async function readTheMap(page: Page, map: ServedPuzzle, band: string, touch = false) {
  await openAt(page, 'fh-map-sign');
  const dialog = page.getByRole('dialog', { name: "Read the explorer's map" });
  await expect(dialog).toBeVisible();
  await expect(dialog).not.toContainText('Professor Ember');
  await evidence(page, `${band}-02-map-open`);
  const places = dialog.getByRole('group', { name: "Read the explorer's map" });
  for (const feature of map.parameters.features!) {
    const place = places.getByRole('button', { name: feature.label });
    // The tablet project taps (touch events), the desktop project clicks.
    if (touch) await place.tap();
    else await place.click();
    await expect(place).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(dialog).toContainText(`You found all ${map.parameters.features!.length}!`);
  await evidence(page, `${band}-03-map-all-found`);
  const done = solved(page, 'fh-landing-map');
  const tell = dialog.getByRole('button', { name: 'Tell Flint' });
  if (touch) await tell.tap();
  else await tell.click();
  expect(((await (await done).json()) as { correct: boolean }).correct).toBe(true);
  await evidence(page, `${band}-04-map-reward`);
  await closePanels(page);
}

/** Opens a choice puzzle at its first answer target and checks the right option in the panel. */
async function answerChoice(page: Page, puzzle: ServedPuzzle, band: string) {
  const params = puzzle.parameters;
  const first = Object.values(params.optionEntities!)[0]!;
  // Not on the pad: standing on an answer target is choosing it by landing (#128).
  await openAt(page, first, 2.6);
  const dialog = page.getByRole('dialog').first();
  await expect(dialog).toBeVisible();
  const text = (await dialog.textContent()) ?? '';
  const variant = params.variants!.find((v) => text.includes(v.prompt));
  expect(variant, `a served prompt for ${puzzle.puzzleId} is on screen`).toBeDefined();
  const right = variant!.options.find((o) => o.id === variant!.answer)!;
  const option = dialog
    .getByRole('group', { name: 'Choose one' })
    .getByRole('button', { name: new RegExp(`(^|, )${right.label}$`) });
  await option.click();
  // The child's tap stays chosen (it is not replaced by the target they walked up to).
  await expect(option).toHaveAttribute('aria-pressed', 'true');
  // Firepeak P0: a re-render used to replay the touch and put the walked-up target back.
  await page.waitForTimeout(1500);
  await expect(option, 'still chosen a moment later').toHaveAttribute('aria-pressed', 'true');
  await evidence(page, `${band}-${puzzle.puzzleId}`);
  const done = solved(page, puzzle.puzzleId);
  await dialog.getByRole('button', { name: 'Check my answer' }).click();
  const response = await done;
  expect(
    ((await response.json()) as { correct: boolean }).correct,
    `${puzzle.puzzleId}: sent ${response.request().postData()} for "${variant!.prompt}" (${right.label})`,
  ).toBe(true);
  await closePanels(page);
}

test.describe('Firepeak: the Heart of Firepeak', () => {
  for (const ageBand of ['PATHFINDER', 'EXPLORER'] as const) {
    test(`map, forest and the basalt bridge with no jump (${ageBand}) @tablet`, async ({
      page,
      request,
    }, testInfo) => {
      const touch = testInfo.project.name === 'tablet';
      const shot = touch ? `tablet-${ageBand}` : ageBand;
      test.setTimeout(240_000);
      const { parent, childId } = await parentWithChild(request, `fp-heart-${ageBand}`, {
        nickname: 'Ash',
        ageBand,
      });
      await signInAs(page, parent);
      const served = await enterHeart(page, childId);
      const byId = new Map(served.puzzles.map((p) => [p.puzzleId, p]));
      const names = new Set(served.npcs.map((n) => n.displayName));
      expect(byId.get('fh-landing-map')!.parameters.guideName).toBe('Flint');
      expect(names.has('Flint')).toBe(true);
      await evidence(page, `${shot}-01-landing`);

      // 1. The explorer's map: every place answers, and the finish button names Flint.
      await readTheMap(page, byId.get('fh-landing-map')!, shot, touch);

      // 2. Emberwood Forest: the crystal pattern, then counting the embers.
      await answerChoice(page, byId.get('fh-emberwood-pattern')!, shot);
      await answerChoice(page, byId.get('fh-emberwood-count')!, shot);

      // 3. The lava with no bridge yet: stepping in is safe, the child is put back on the bank.
      await page.evaluate((yaw) => window.__laiE2E!.standAt(0, 34.5, yaw), FACING_SOUTH);
      const tried = await furthestSouth(page, 'w', 12_000);
      expect(tried.lowest, 'walked into the lava (it starts at z 30)').toBeLessThan(30);
      expect(tried.movedBack, 'the lava put the child back toward the bank').toBe(true);
      await expect
        .poll(() => page.evaluate(() => window.__laiE2E!.player().z), { timeout: 10_000 })
        .toBeGreaterThan(30);
      await evidence(page, `${shot}-05-lava-before-bridge`);

      // 4. The stone numbers build the basalt bridge.
      await answerChoice(page, byId.get('fh-lava-numbers')!, shot);
      await evidence(page, `${shot}-06-bridge-built`);

      // 5. Walk across on the bridge, never pressing Jump.
      await page.evaluate((yaw) => window.__laiE2E!.standAt(0, 34.5, yaw), FACING_SOUTH);
      const across = await walkTo(page, 'w', 12.4);
      expect(across.z, 'walked over the lava on the bridge to the far bank').toBeLessThan(13.5);
      await evidence(page, `${shot}-07-far-bank`);

      // 6. Choose the right path; the cavern gate opens for the next part.
      await answerChoice(page, byId.get('fh-lava-compare')!, shot);

      // 7. Leave and come back: progress and the bridge are still there.
      const again = await enterHeart(page, childId);
      const state = new Map(again.puzzles.map((p) => [p.puzzleId, p]));
      for (const id of ['fh-landing-map', 'fh-emberwood-pattern', 'fh-emberwood-count']) {
        expect(state.get(id)!.solved, id).toBe(true);
      }
      expect(state.get('fh-lava-numbers')!.solved).toBe(true);
      expect(state.get('fh-lava-compare')!.solved).toBe(true);
      expect(state.get('fh-caverns-shapes')!.locked).toBe(false);
      await page.evaluate((yaw) => window.__laiE2E!.standAt(0, 34.5, yaw), FACING_SOUTH);
      expect((await walkTo(page, 'w', 12.4)).z, 'the bridge is still there').toBeLessThan(13.5);
      await evidence(page, `${shot}-08-reentry-bridge`);
    });
  }
});

test.describe('Firepeak: Firepeak Volcano', () => {
  test('telescope names Ember; a picked-up stone stays carried; walk across on the stones', async ({
    page,
    request,
  }) => {
    test.setTimeout(240_000);
    const { parent, childId } = await parentWithChild(request, 'fp-volcano', {
      nickname: 'Ash',
      ageBand: 'PATHFINDER',
    });
    await signInAs(page, parent);
    const bootstrap = page.waitForResponse(
      (r) => /\/regions\/firepeak-volcano\/$/.test(r.url()) && r.request().method() === 'GET',
    );
    await page.goto(`/island/${childId}/explore/firepeak-volcano`);
    const served = (await (await bootstrap).json()) as Bootstrap;
    await expect
      .poll(() => page.evaluate(() => window.__laiE2E?.entities().length ?? 0))
      .toBeGreaterThan(5);
    const byId = new Map(served.puzzles.map((p) => [p.puzzleId, p]));
    expect(byId.get('firepeak-telescope')!.parameters.guideName).toBe('Professor Ember');
    await evidence(page, 'VOLCANO-01-base-camp');

    // 1. The telescope: its three features, then tell Professor Ember (who is at Base Camp).
    await openAt(page, 'firepeak-telescope');
    const telescope = page.getByRole('dialog', { name: 'Look through the telescope' });
    for (const name of ['Crater', 'Lava flow', 'Steam vent'])
      await telescope.getByRole('button', { name }).click();
    let done = solved(page, 'firepeak-telescope');
    await telescope.getByRole('button', { name: 'Tell Professor Ember' }).click();
    expect(((await (await done).json()) as { correct: boolean }).correct).toBe(true);
    await closePanels(page);

    // 2. The crossing. Pressing a stone picks it up, and it stays picked up (P0: a re-render
    //    used to replay the press and drop it, so nothing seemed to happen).
    await openAt(page, 'firepeak-stone-small');
    const crossing = page.getByRole('dialog', { name: 'Repair the lava crossing' });
    await expect(crossing).toContainText('You are carrying: Small stone');
    await page.waitForTimeout(2000);
    await expect(crossing, 'still carrying a moment later').toContainText(
      'You are carrying: Small stone',
    );
    await evidence(page, 'VOLCANO-02-carrying');
    const stoneFor: Record<string, string> = {
      'Near gap': 'Small stone',
      'Middle gap': 'Middle stone',
      'Far gap': 'Long stone',
    };
    for (const [gap, stone] of Object.entries(stoneFor)) {
      if (!(await crossing.textContent())?.includes(`You are carrying: ${stone}`))
        await crossing.getByRole('button', { name: `Pick up: ${stone}` }).click();
      await crossing
        .getByRole('listitem')
        .filter({ hasText: gap })
        .getByRole('button', { name: 'Put it here' })
        .click();
    }
    await evidence(page, 'VOLCANO-03-stones-placed');
    done = solved(page, 'firepeak-crossing');
    await crossing.getByRole('button', { name: 'Check the crossing' }).click();
    expect(((await (await done).json()) as { correct: boolean }).correct).toBe(true);
    await closePanels(page);

    // 3. Walk over the stones with no jump.
    await page.evaluate((yaw) => window.__laiE2E!.standAt(0, 12, yaw), FACING_SOUTH);
    const across = await walkTo(page, 'w', 1.0);
    expect(across.z, 'walked over the lava on the stones').toBeLessThan(1.5);
    await evidence(page, 'VOLCANO-04-across');
  });
});
