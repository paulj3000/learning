import type { Page } from '@playwright/test';
import { api, expect, parentWithChild, signInAs, test, type Parent } from './support/fixtures';
import {
  answerInPanel,
  answerResponse,
  approach,
  challengeResponse,
  covePath,
  enterCove,
  issuedFrom,
  pictureAnswer,
  walk,
} from './support/cove';
import {
  backToPlay,
  chooseByWalking,
  collect,
  enterCoveStages,
  leavePanel,
  orderByTouching,
  stageOf,
  stagePanel,
} from './support/coveStages';
import { ensureActiveNpcRelease } from './support/npcRelease';

/**
 * Treasure Rush acceptance (TR-12 to TR-20) in a real browser against a local Django: the
 * whole of Pip's Missing Treasure for one child, then controls, full screen, persistence and
 * the refusals. The quest is the five play-based stages of the #102 redesign
 * (docs/TREASURE_RUSH_GAME_DESIGN.md): the child walks to each stage object, uses its prompt
 * and finishes in the stage's panel, choosing what the served stage asks, exactly as the panel
 * shows it. Django grades every answer. The spyglass replay is still a counting challenge, so
 * its answer is the number the coin picture shows (`pictureAnswer`).
 */

/** The stage panels' words (`AREA_COPY` in react/src/features/region-play/areaPuzzleUi.ts). */
const LOCKED_STAGE = 'Finish the part before this one first.';
const NOT_QUITE = 'Not quite. Let us look again!';

/** Holds a movement key until the player is where `arrived` says, or the timeout passes. */
async function walkUntil(
  page: Page,
  key: string,
  arrived: (at: { x: number; z: number }) => boolean,
  timeout = 30_000,
) {
  await page.keyboard.down(key);
  try {
    await expect
      .poll(async () => arrived(await page.evaluate(() => window.__laiE2E!.player())), {
        intervals: [200],
        timeout,
      })
      .toBe(true);
  } finally {
    await page.keyboard.up(key);
  }
}

/** Closes the open panel; the HUD's Hint button comes back only once no panel is open. */
async function closePanel(page: Page) {
  await page
    .getByRole('button', { name: /^(Close|Keep exploring|Got it)$/ })
    .first()
    .click();
  // With the managed Pip, a conversation the child started (E at Pip) waits behind a world panel
  // (the finale) and opens once it closes: close that too.
  const pip = page.getByRole('dialog', { name: 'Pirate Pip' });
  await page.waitForTimeout(500);
  if (await pip.count()) await pip.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('button', { name: 'Hint' })).toBeVisible();
}

// The child who finishes the quest below; the TR17 block at the end of the file reuses them.
let questParent: Parent | undefined;
let questChild: string | undefined;

test.describe.serial("Pip's Missing Treasure, start to finish", () => {
  let parent: Parent;
  let childId: string;

  test.beforeAll(async ({ request }) => {
    ({ parent, childId } = await parentWithChild(request, 'tr-quest', {
      nickname: 'Robin',
      ageBand: 'PATHFINDER',
    }));
    questParent = parent;
    questChild = childId;
  });

  test('parent dashboard launches the child into Treasure Cove', async ({ page, problems }) => {
    void problems;
    await signInAs(page, parent);
    await page.goto('/home');
    await expect(page.getByRole('heading', { level: 1, name: "Robin's dashboard" })).toBeVisible();
    await page.getByRole('link', { name: 'Enter island' }).click();
    await expect(page).toHaveURL(new RegExp(`/island/${childId}`));
    await enterCove(page, childId);
    await expect(page.getByText('Talk to Pirate Pip to start an adventure')).toBeVisible();
  });

  test('the quest: five stages, the finale, the bridge and the spyglass', async ({
    page,
    problems,
  }) => {
    void problems;
    // The whole quest, played in order: a few minutes under software WebGL.
    test.setTimeout(420_000);
    await signInAs(page, parent);
    const stages = await enterCoveStages(page, childId);
    const stage = (puzzleId: string) => stageOf(stages, puzzleId);

    await test.step('the grove chest is hidden until the first chest is open', async () => {
      await page.evaluate(() => window.__laiE2E!.standFacing('cove-grove-chest'));
      await expect(page.getByRole('button', { name: /^Open: / })).toHaveCount(0);
      expect(await page.evaluate(() => window.__laiE2E!.focused())).toBeNull();
    });

    await test.step('a chest out of order is refused kindly', async () => {
      await (await approach(page, 'cove-beach-chest')).click();
      await expect(page.getByText(/Not yet!|not ready yet/)).toBeVisible();
      await closePanel(page);
    });

    await test.step('a later stage is refused kindly: the rune stones wait for the cave', async () => {
      // Since #102 the rune stones are stage 4's switches, not the old pedestal's answers.
      await (await approach(page, 'cove-rune-stone-1')).click();
      await expect(page.getByText(LOCKED_STAGE)).toBeVisible();
      await expect(stagePanel(page)).toHaveCount(0);
    });

    await test.step('Pip offers the quest and the child chooses to accept it (E key)', async () => {
      await approach(page, 'cove-pip');
      await page.keyboard.press('e');
      const dialog = page.getByRole('dialog', { name: 'Pirate Pip' });
      await expect(dialog.getByText('Will you help me?')).toBeVisible();
      await dialog.getByRole('button', { name: 'Yes, I will help!' }).click();
      // The legacy Pip confirms with "Quest accepted!" and "Keep exploring"; the managed Pip
      // (an NPC release is active once the NPC specs have run) says his thank-you line instead.
      await expect(dialog).toContainText(/Quest accepted!|Thank you, friend!/);
      await dialog.getByRole('button', { name: /^(Keep exploring|Continue)$/ }).click();
      await expect(page.getByText("Find Pip's treasures: 0 of 4")).toBeVisible();
    });

    await test.step('Hint names the next step only when asked', async () => {
      const hint = page.getByRole('button', { name: 'Hint' });
      await expect(hint).toHaveAttribute('aria-expanded', 'false');
      await hint.click();
      await expect(page.getByRole('status').filter({ hasText: /\w/ }).first()).toBeVisible();
      await page.getByRole('button', { name: 'Got it' }).click();
      await expect(hint).toHaveAttribute('aria-expanded', 'false');
    });

    await test.step('stage 1, the missing map: three pieces, then the sign it points to', async () => {
      for (const id of ['cove-map-piece-1', 'cove-map-piece-2', 'cove-map-piece-3']) {
        await collect(page, stage(id));
      }
      const map = stage('cove-treasure-map');
      // A wrong sign opens nothing and says so kindly; the map always points to the grove.
      const wrong = await chooseByWalking(
        page,
        map,
        (v) => v.options!.find((o) => o.id !== v.answer)!.id,
        'cove-way-beach',
      );
      expect(wrong.correct).toBe(false);
      await expect(stagePanel(page).getByText(NOT_QUITE)).toBeVisible();
      await leavePanel(page);
      const right = await chooseByWalking(page, map, (v) => v.answer as string, 'cove-way-grove');
      expect(right.correct).toBe(true);
      await backToPlay(page);
      await expect(page.getByText("Find Pip's treasures: 1 of 4")).toBeVisible();
    });

    await test.step('stage 2, Crocodile Creek: the stepping stones in order', async () => {
      expect(await orderByTouching(page, stage('cove-crocodile-creek'))).toBe(true);
      await backToPlay(page);
      await expect(page.getByText("Find Pip's treasures: 2 of 4")).toBeVisible();
    });

    await test.step('stage 3, the supply dock: the crates wait for the key', async () => {
      await (await approach(page, 'cove-beach-chest')).click();
      await expect(
        page.getByText('This chest is locked. You need a key to open it!'),
      ).toBeVisible();
      await closePanel(page);
      await (await approach(page, 'cove-dock-crate-a')).click();
      await expect(page.getByText(LOCKED_STAGE)).toBeVisible();
      await expect(stagePanel(page)).toHaveCount(0);
      await (await approach(page, 'cove-brass-key')).click();
      await expect(page.getByRole('heading', { name: 'You found something!' })).toBeVisible();
      await closePanel(page);
      const dock = await chooseByWalking(
        page,
        stage('cove-supply-dock'),
        (v) => v.answer as string,
      );
      expect(dock.correct).toBe(true);
      await backToPlay(page);
      await expect(page.getByText("Find Pip's treasures: 3 of 4")).toBeVisible();
    });

    await test.step('stage 4, the forgotten cave: three carvings, then the rune stones', async () => {
      for (const id of ['cove-cave-carving-1', 'cove-cave-carving-2', 'cove-cave-carving-3']) {
        await collect(page, stage(id));
      }
      expect(await orderByTouching(page, stage('cove-forgotten-cave'))).toBe(true);
      await backToPlay(page);
    });

    await test.step("stage 5, Pip's lost treasure: the torches in order", async () => {
      expect(await orderByTouching(page, stage('cove-lost-treasure'))).toBe(true);
      await backToPlay(page);
      // All four found: the HUD sends the child back to Pip (TR-14).
      await expect(page.getByText('Bring the treasure back to Pip')).toBeVisible();
    });

    await test.step('the gate holds before the finale', async () => {
      await page.evaluate(() => window.__laiE2E!.standAt(0, -33.5, Math.PI));
      const stopped = await walk(page, 'w');
      expect(stopped.z).toBeGreaterThan(-35.5);
    });

    await test.step('the finale: Pip ends the quest, the bridge opens', async () => {
      await approach(page, 'cove-pip');
      await page.keyboard.press('e');
      await expect(page.getByRole('heading', { name: 'You found all my treasure!' })).toBeVisible();
      await closePanel(page);
      await expect(
        page.getByText('The gate is open and the bridge is mended! Walk across to Lookout Point.'),
      ).toBeVisible();
    });

    await test.step('the bridge carries the child to Lookout Point, its sides hold', async () => {
      await page.evaluate(() => window.__laiE2E!.standAt(0, -33.5, Math.PI));
      // Hold the key until the child is across: on a slow software-WebGL host a stalled frame
      // looks like standing still, which ends `walk` early (#198).
      await walkUntil(page, 'w', (at) => at.z < -40.4);
      // Off the bridge's side into the channel: the side colliders stop the child.
      await page.evaluate(() => window.__laiE2E!.standAt(0, -38.4, Math.PI / 2));
      const side = await walk(page, 'w');
      expect(side.x).toBeLessThan(1.7);
    });

    await test.step('the spyglass is a replay: kind note, play again, no reward', async () => {
      const before = await (
        await api(page.request, parent).get(`children/${childId}/progress/`)
      ).json();
      let issuedPromise = challengeResponse(page);
      await (await approach(page, 'cove-lookout-spyglass')).click();
      let issued = await issuedFrom(await issuedPromise);
      let graded = answerResponse(page);
      await answerInPanel(page, issued, pictureAnswer(issued));
      expect((await (await graded).json()).correct).toBe(true);
      await expect(page.getByText('Great counting!')).toBeVisible();
      await expect(page.getByText('You found')).toHaveCount(0);
      issuedPromise = challengeResponse(page);
      await page.getByRole('button', { name: 'Play again' }).click();
      issued = await issuedFrom(await issuedPromise);
      graded = answerResponse(page);
      await answerInPanel(page, issued, pictureAnswer(issued));
      expect((await (await graded).json()).correct).toBe(true);
      await closePanel(page);
      const after = await (
        await api(page.request, parent).get(`children/${childId}/progress/`)
      ).json();
      expect(after.inventory).toEqual(before.inventory);
    });

    await test.step('backpack: each keepsake once, quest done', async () => {
      await page.getByRole('button', { name: /^Backpack/ }).click();
      const items = page.getByRole('list', { name: 'My backpack' }).getByRole('listitem');
      const names = await items.allInnerTexts();
      expect(names.length).toBeGreaterThanOrEqual(4);
      expect(new Set(names).size).toBe(names.length);
      await expect(page.getByRole('list', { name: 'My quests' })).toContainText('Done');
      await closePanel(page);
    });
  });

  test('progress survives a reload: no new celebration, bridge already there', async ({
    page,
    problems,
  }) => {
    void problems;
    await signInAs(page, parent);
    await enterCove(page, childId);
    await page.reload();
    await enterCove(page, childId);
    await expect(page.getByText('The gate is open and the bridge is mended!')).toHaveCount(0);
    await page.evaluate(() => window.__laiE2E!.standAt(0, -33.5, Math.PI));
    await walkUntil(page, 'w', (at) => at.z < -40.4);
    await (await approach(page, 'cove-chest')).click();
    await expect(page.getByText('This chest is already open.')).toBeVisible();
  });
});

test.describe('controls, full screen and exit', () => {
  test('keyboard walking moves the player and walls stop them @tablet', async ({
    page,
    request,
    problems,
  }) => {
    void problems;
    const { parent, childId } = await parentWithChild(request, 'tr-controls', {
      nickname: 'Sam',
      ageBand: 'SPROUT',
    });
    await signInAs(page, parent);
    await enterCove(page, childId);
    const start = await page.evaluate(() => window.__laiE2E!.player());
    const moved = await walk(page, 'ArrowUp', 1500);
    expect(Math.hypot(moved.x - start.x, moved.z - start.z)).toBeGreaterThan(0.5);
    // The island edge holds: walking outward never leaves the bounds.
    await page.evaluate(() => window.__laiE2E!.standAt(0, 0, -Math.PI / 2));
    const edge = await walk(page, 'w', 15000);
    expect(Math.abs(edge.x)).toBeLessThan(40);
  });

  test('a touch drag on the left of the stage walks the player @tablet', async ({
    page,
    request,
    problems,
  }, info) => {
    void problems;
    test.skip(info.project.name !== 'tablet', 'touch input is a tablet-project check');
    const { parent, childId } = await parentWithChild(request, 'tr-touch', {
      nickname: 'Pia',
      ageBand: 'SPROUT',
    });
    await signInAs(page, parent);
    await enterCove(page, childId);
    const box = (await page.locator('canvas').boundingBox())!;
    const x = box.x + box.width * 0.25;
    const y = box.y + box.height * 0.7;
    const start = await page.evaluate(() => window.__laiE2E!.player());
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', dy: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y: y + dy, id: 1 }],
      });
    await touch('touchStart', 0);
    // Drag up (forward) and hold; the move vector stays while the finger is down.
    await touch('touchMove', -60);
    await expect
      .poll(async () => {
        const now = await page.evaluate(() => window.__laiE2E!.player());
        return Math.hypot(now.x - start.x, now.z - start.z);
      })
      .toBeGreaterThan(0.5);
    await touch('touchEnd', 0);
  });

  test('the action prompt works by tap or click and is the only one @tablet', async ({
    page,
    request,
    problems,
  }) => {
    void problems;
    const { parent, childId } = await parentWithChild(request, 'tr-tap', {
      nickname: 'Ada',
      ageBand: 'EXPLORER',
    });
    await signInAs(page, parent);
    await enterCove(page, childId);
    const prompt = await approach(page, 'cove-pip');
    if ((await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) === true) {
      await prompt.tap();
      // No keyboard is assumed on a touch device, so the E badge is not shown.
      await expect(prompt.locator('kbd')).toHaveCount(0);
    } else {
      await prompt.click();
    }
    await expect(page.getByRole('dialog', { name: 'Pirate Pip' })).toBeVisible();
    await page.getByRole('button', { name: 'Maybe later' }).click();
    await expect(page.getByText("Find Pip's treasures")).toHaveCount(0);
    // Walking away takes focus and the prompt away.
    await page.evaluate(() => window.__laiE2E!.standAt(-30, -2, 0));
    await expect(page.getByRole('button', { name: /^Talk: Pirate Pip$/ })).toHaveCount(0);
  });

  test('full screen keeps Backpack, Hint and Exit, and exits cleanly', async ({
    page,
    request,
    problems,
  }) => {
    void problems;
    const { parent, childId } = await parentWithChild(request, 'tr-fullscreen', {
      nickname: 'Kit',
      ageBand: 'PATHFINDER',
    });
    await signInAs(page, parent);
    await enterCove(page, childId);
    await page.getByRole('button', { name: 'Full screen' }).click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
    for (const name of ['Hint', 'Backpack', 'Exit full screen']) {
      await expect(page.getByRole('button', { name: new RegExp(`^${name}`) })).toBeVisible();
    }
    // D-NAV-16: the standard exits stay inside the stage in full screen.
    await expect(
      page.getByRole('button', { name: 'Back to Welcome Harbor' }).first(),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Backpack' }).click();
    await expect(page.getByRole('heading', { name: 'My backpack' })).toBeVisible();
    await closePanel(page);
    await page.getByRole('button', { name: 'Exit full screen' }).click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
    await expect(page.getByRole('button', { name: 'Full screen' })).toBeVisible();
  });

  test('exit needs no arithmetic challenge and nothing is lost', async ({
    page,
    request,
    problems,
  }) => {
    void problems;
    const { parent, childId } = await parentWithChild(request, 'tr-exit', {
      nickname: 'Lou',
      ageBand: 'PATHFINDER',
    });
    await signInAs(page, parent);
    await enterCove(page, childId);
    // D-NAV-16b: from the 3D cove, the harbor exit lands in the 3D harbor.
    await page.getByRole('button', { name: 'Back to Welcome Harbor' }).first().click();
    await expect(page).toHaveURL(new RegExp(`/island/${childId}/explore/welcome-harbor$`));
    await expect(page.getByText(/How many coins/)).toHaveCount(0);
    await page.goto(covePath(childId));
    await expect(page.getByRole('button', { name: 'Hint' })).toBeVisible();
  });
});

// Last in the file on purpose: publishing the NPC release gives the later specs' children the
// managed Pip, which they were not written for. Needs the quest block above to have run.
test.describe.serial("TR17: Pip offers Pirate's Leap after the quest", () => {
  test('the offer, accepting it, and replaying grants nothing twice', async ({
    page,
    browser,
    request,
    problems,
  }) => {
    void problems;
    test.skip(!questParent || !questChild, 'needs the quest block above to have run');
    const parent = questParent!;
    const childId = questChild!;
    test.setTimeout(180_000);
    // The managed Pip needs an ACTIVE NPC release (seeded with the Pirate's Leap lines).
    await ensureActiveNpcRelease(browser, request, parent, childId, 'treasure-rush-cove');
    await signInAs(page, parent);
    await enterCove(page, childId);
    const client = api(page.request, parent);
    const status = async () => {
      const region = (await (
        await client.get(`children/${childId}/regions/treasure-rush-cove/`)
      ).json()) as {
        quests: { questId: string; status: string }[];
      };
      return region.quests.find((q) => q.questId === 'pirates-leap')?.status;
    };
    expect(await status()).toBe('AVAILABLE');
    const pip = page.getByRole('dialog', { name: 'Pirate Pip' });

    await test.step('the thanks, then the offer; "Maybe later" starts nothing', async () => {
      await approach(page, 'cove-pip');
      await page.keyboard.press('e');
      await expect(pip).toContainText('You found the treasure! Thank you, friend.');
      await pip.getByRole('button', { name: /^(Continue|Next)$/ }).click();
      await expect(pip).toContainText("Pirate's Leap");
      await pip.getByRole('button', { name: 'Maybe later' }).click();
      await expect(pip).toHaveCount(0);
      expect(await status()).toBe('AVAILABLE');
    });

    await test.step("accepting is the child's own tap; Pip then speaks of the course under way", async () => {
      await page.keyboard.press('e');
      await pip.getByRole('button', { name: /^(Continue|Next)$/ }).click();
      await pip.getByRole('button', { name: 'Yes, let us leap!' }).click();
      await expect.poll(status).toBe('ACTIVE');
      await pip.getByRole('button', { name: 'Close', exact: true }).click();
      const inventoryBefore = (await (await client.get(`children/${childId}/progress/`)).json())
        .inventory;
      await page.keyboard.press('e');
      await expect(pip).toContainText("Your Pirate's Leap is under way");
      await pip.getByRole('button', { name: 'Start the course again' }).click();
      await pip.getByRole('button', { name: 'Close', exact: true }).click();
      expect(await status()).toBe('ACTIVE'); // nothing reset
      expect((await (await client.get(`children/${childId}/progress/`)).json()).inventory).toEqual(
        inventoryBefore,
      );
    });
  });
});
