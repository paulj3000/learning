import type { Locator, Page } from '@playwright/test';
import { expect, parentWithChild, signInAs, test } from './support/fixtures';
import { CHECKPOINTS, FACING_NORTH, enterCreek } from './support/creek';

/**
 * LAI-JMP-06: platforming controls and accessibility across devices, in a real browser against
 * the local seeded Django. Crocodile Creek (Treasure Rush 2.0) is the course: its trailhead is
 * open, flat ground, so a jump there leaves the ground and lands again with nothing in the way.
 *
 * Covers what no other spec does: the touch Jump button (tablet and a Galaxy S22 Ultra-like
 * phone), its size and that no other control or the hint covers it, a gamepad A-button jump,
 * jumping with reduced motion, and that the hint stays legible on a phone. Keyboard Space jumps
 * and water recovery to a checkpoint are already in `crocodile-creek.spec.ts`.
 *
 * Runs at merge readiness only (development policy: unit tests during feature work). Real
 * devices, a real gamepad and audio by ear stay on the owner checklist
 * (`docs/qa/LAI_JMP_06_PLATFORMING_ACCESSIBILITY_QA.md`).
 */

/** Galaxy S22 Ultra in Chrome, default display size: 384 x 824 CSS px at 3.75 device pixels. */
const S22_ULTRA = {
  viewport: { width: 384, height: 824 },
  deviceScaleFactor: 3.75,
  isMobile: true,
  hasTouch: true,
} as const;

/** WCAG 2.5.5 target size, and the project's own minimum for a child's Jump button. */
const MIN_TARGET_PX = 44;
const MIN_JUMP_PX = 72;
/** The hint must read comfortably on a phone. */
const MIN_HINT_FONT_PX = 16;

const feetHeight = (page: Page) => page.evaluate(() => window.__laiE2E!.height());

/** The player leaves the ground, then lands back on the flat trailhead. */
async function expectJumpAndLand(page: Page) {
  await expect.poll(() => feetHeight(page), { timeout: 5000 }).toBeGreaterThan(0.2);
  await expect.poll(() => feetHeight(page), { timeout: 15000 }).toBeLessThan(0.01);
}

/** Stand on the open trailhead, facing the course, and settle on the ground. */
async function standOnTrailhead(page: Page) {
  const [x, z] = CHECKPOINTS.trailhead;
  await page.evaluate(([px, pz, yaw]) => window.__laiE2E!.standAt(px, pz, yaw), [
    x,
    z,
    FACING_NORTH,
  ] as const);
  await expect.poll(() => feetHeight(page)).toBeLessThan(0.01);
}

type Box = { x: number; y: number; width: number; height: number };

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** The other on-stage controls a thumb might hit instead of Jump. */
function stageControls(page: Page): Record<string, Locator> {
  return {
    Hint: page.getByRole('button', { name: 'Hint', exact: true }),
    Backpack: page.getByRole('button', { name: /^Backpack/ }),
    View: page.getByRole('button', { name: /^View: .*Change view$/ }),
    'Full screen': page.getByRole('button', { name: 'Full screen' }),
    Exit: page.getByRole('link', { name: 'Go back to Treasure Cove' }).first(),
  };
}

/**
 * The touch Jump button: present, large, inside the screen, covered by nothing, and a tap jumps.
 * Returns its box for further checks.
 */
async function checkTouchJump(page: Page): Promise<Box> {
  const coarse = await page.evaluate(() => window.matchMedia('(any-pointer: coarse)').matches);
  expect(coarse, 'the browser reports a touch screen, so the Jump button should show').toBe(true);
  const jump = page.getByRole('button', { name: 'Jump', exact: true });
  await expect(jump).toBeVisible();
  const box = (await jump.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.width).toBeGreaterThanOrEqual(MIN_JUMP_PX);
  expect(box.height).toBeGreaterThanOrEqual(MIN_JUMP_PX);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
  // Right half: the left half of the stage is the move drag.
  expect(box.x).toBeGreaterThanOrEqual(viewport.width / 2);

  for (const [name, control] of Object.entries(stageControls(page))) {
    if ((await control.count()) === 0 || !(await control.isVisible())) continue;
    const other = (await control.boundingBox())!;
    expect(overlaps(box, other), `Jump and ${name} do not overlap`).toBe(false);
    if (name !== 'Exit') {
      expect(other.height, `${name} is touch size`).toBeGreaterThanOrEqual(MIN_TARGET_PX);
    }
  }

  await standOnTrailhead(page);
  await jump.tap();
  await expectJumpAndLand(page);
  return box;
}

test.describe('touch Jump button', () => {
  test('a tablet shows a large Jump button that nothing covers, and a tap jumps @tablet', async ({
    page,
    request,
    problems,
    hasTouch,
  }) => {
    void problems;
    test.skip(!hasTouch, 'touch projects only (the tablet project, or the phone below)');
    const { parent, childId } = await parentWithChild(request, 'jmp6-tablet', {
      nickname: 'Tia',
      ageBand: 'PATHFINDER',
    });
    await signInAs(page, parent);
    await enterCreek(page, childId);
    await checkTouchJump(page);
  });

  test.describe('Galaxy S22 Ultra-like phone', () => {
    test.use(S22_ULTRA);

    test('Jump is large and clear, a tap jumps, and the hint is legible and off Jump', async ({
      page,
      request,
      problems,
    }) => {
      void problems;
      const { parent, childId } = await parentWithChild(request, 'jmp6-phone', {
        nickname: 'Pia',
        ageBand: 'SPROUT',
      });
      await signInAs(page, parent);
      await enterCreek(page, childId);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const jumpBox = await checkTouchJump(page);

      // The hint: opened only when asked, big enough to read, inside the screen, never over Jump.
      const hint = page.getByRole('button', { name: 'Hint', exact: true });
      await hint.tap();
      const bubble = page
        .getByRole('status')
        .filter({ has: page.getByRole('button', { name: 'Got it' }) });
      await expect(bubble).toBeVisible();
      const text = bubble.locator('p').first();
      const fontPx = await text.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(fontPx).toBeGreaterThanOrEqual(MIN_HINT_FONT_PX);
      const bubbleBox = (await bubble.boundingBox())!;
      expect(bubbleBox.x).toBeGreaterThanOrEqual(0);
      expect(bubbleBox.x + bubbleBox.width).toBeLessThanOrEqual(S22_ULTRA.viewport.width + 1);
      expect(overlaps(bubbleBox, jumpBox), 'the hint does not cover Jump').toBe(false);
      // Jump still works with the hint open: reading a hint never stops play.
      await page.getByRole('button', { name: 'Jump', exact: true }).tap();
      await expectJumpAndLand(page);
      const close = bubble.getByRole('button', { name: 'Got it' });
      expect((await close.boundingBox())!.height).toBeGreaterThanOrEqual(MIN_TARGET_PX);
      await close.tap();
      await expect(bubble).toHaveCount(0);
    });
  });
});

test.describe('keyboard, gamepad and reduced motion', () => {
  test('a gamepad A button jumps once per press, and lands', async ({
    page,
    request,
    problems,
  }) => {
    void problems;
    // A standard-mapping pad whose A button the test holds and lets go, read each frame as a real
    // one would be. Nothing else about input changes.
    await page.addInitScript(() => {
      const state = { a: false };
      (window as unknown as { __jmp6Pad: typeof state }).__jmp6Pad = state;
      const pad = () => ({
        id: 'LAI-JMP-06 test pad',
        index: 0,
        connected: true,
        mapping: 'standard',
        timestamp: performance.now(),
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, (_, i) => {
          const pressed = i === 0 && state.a;
          return { pressed, touched: pressed, value: pressed ? 1 : 0 };
        }),
      });
      Object.defineProperty(navigator, 'getGamepads', {
        configurable: true,
        value: () => [pad(), null, null, null],
      });
    });
    const setA = (down: boolean) =>
      page.evaluate((value) => {
        (window as unknown as { __jmp6Pad: { a: boolean } }).__jmp6Pad.a = value;
      }, down);

    const { parent, childId } = await parentWithChild(request, 'jmp6-pad', {
      nickname: 'Gus',
      ageBand: 'PATHFINDER',
    });
    await signInAs(page, parent);
    await enterCreek(page, childId);
    await standOnTrailhead(page);
    await setA(true);
    await expectJumpAndLand(page);
    // Still held after landing: no second jump until A is let go (no accidental bunny hops).
    await page.waitForTimeout(1000);
    expect(await feetHeight(page)).toBeLessThan(0.01);
    await setA(false);
    await page.waitForTimeout(200);
    await setA(true);
    await expectJumpAndLand(page);
    await setA(false);
  });

  test.describe('reduced motion', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });

    test('jumping and the camera view still work with reduced motion @tablet', async ({
      page,
      request,
      problems,
      hasTouch,
    }) => {
      void problems;
      const { parent, childId } = await parentWithChild(request, 'jmp6-motion', {
        nickname: 'Ren',
        ageBand: 'EXPLORER',
      });
      await signInAs(page, parent);
      await enterCreek(page, childId);
      expect(
        await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches),
      ).toBe(true);
      await standOnTrailhead(page);
      if (hasTouch) {
        await page.getByRole('button', { name: 'Jump', exact: true }).tap();
      } else {
        await page.keyboard.press('Space');
      }
      await expectJumpAndLand(page);
      const view = page.getByRole('button', { name: /^View: .*Change view$/ });
      const before = await view.getAttribute('aria-label');
      await view.click({ timeout: 5000 });
      await expect.poll(() => view.getAttribute('aria-label')).not.toBe(before);
    });
  });
});
