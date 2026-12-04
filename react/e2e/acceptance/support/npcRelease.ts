import type { APIRequestContext, Browser } from '@playwright/test';
import { adminLogin, adminUrl } from './admin';
import { expect, type Parent } from './fixtures';
import { areaNpcs, errors, field, messages, type RuntimeRead } from './npc';

/**
 * Makes sure an NPC release is ACTIVE, so a runtime spec can stand alone. npc-1-admin.spec.ts
 * leaves release 3 active when it runs first; on a fresh e2e Django (Pip and Quill seeded READY
 * but unpublished) this publishes one through the Admin's validate page, as staff would.
 * Returns the active release number.
 */
export async function ensureActiveNpcRelease(
  browser: Browser,
  request: APIRequestContext,
  parent: Parent,
  childId: string,
  area: string,
): Promise<number> {
  const active = async () => {
    const read = await areaNpcs(request, parent, childId, area);
    return read.status() === 200 ? ((await read.json()) as RuntimeRead).release : 0;
  };
  const before = await active();
  if (before > 0) return before;
  const page = await browser.newPage();
  try {
    await adminLogin(page, 'e2e-npc-publisher');
    await page.goto(adminUrl('npcs/npcrelease/validate/'));
    await expect(page.locator('#content')).toContainText('Ready: no problems found.');
    await field(page, 'notes').fill('E2E release for a runtime spec run on its own');
    await page.getByRole('button', { name: 'Publish a new release' }).click();
    await expect(messages(page), await errors(page)).toContainText(/Published NPC release \d+/);
  } finally {
    await page.close();
  }
  const after = await active();
  expect(after, 'an NPC release is active').toBeGreaterThan(0);
  return after;
}
