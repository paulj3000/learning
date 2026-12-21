import { mkdirSync, writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, parentWithChild, signInAs, test } from './support/fixtures';
import type { E2EProbe } from './support/cove';

/**
 * CAE-02 real-server proof (flag ON only; needs LAI_E2E_SEED_CAE=1 on the e2e Django).
 *
 * No route rewriting: the e2e Django has run `seed_cae_reference` (Ada, Bo, the shared animation
 * library and the captain's hat, published as dev/QA-only assets), the child's avatar is the seeded
 * FOX (Ada) or OWL (Bo), and the browser reads the server's own avatar answer. In each of the four
 * realms the player's character must be drawn on the published rig. The captain's hat is a
 * selectable part, not part of the default look, so it is not covered here.
 * Evidence: test-results/acceptance/cae-evidence/real-server/.
 */
const READY = process.env.VITE_LAI_CAE_ENABLED === 'true' && process.env.LAI_E2E_SEED_CAE === '1';
const EVIDENCE = 'test-results/acceptance/cae-evidence/real-server';
mkdirSync(EVIDENCE, { recursive: true });

type Character = ReturnType<E2EProbe['characters']>[number];

const REALMS = [
  { name: 'welcome-harbor', slug: 'welcome-harbor', avatar: 'FOX' },
  { name: 'treasure-rush-cove', slug: 'treasure-rush-cove', avatar: 'OWL' },
  { name: 'storykeepers-castle', slug: 'storykeeper-castle', avatar: 'FOX' },
  { name: 'firepeak-volcano', slug: 'firepeak-volcano', avatar: 'OWL' },
] as const;

const characters = (page: Page): Promise<Character[]> =>
  page.evaluate(() => window.__laiE2E!.characters());

test.describe('CAE real-server proof', () => {
  test.skip(!READY, 'needs VITE_LAI_CAE_ENABLED=true and LAI_E2E_SEED_CAE=1');

  for (const realm of REALMS) {
    test(`${realm.name}: the player is drawn on the published rig with the shared library`, async ({
      page,
      request,
      problems,
    }) => {
      test.setTimeout(240_000);
      problems.allowConsole(/backpack/i);
      problems.allowConsole(
        /Failed to load resource: the server responded with a status of (4|5)\d\d/,
      );
      const { parent, childId } = await parentWithChild(request, `cae-real-${realm.name}`, {
        nickname: 'Quinn',
        ageBand: 'PATHFINDER',
        avatarKey: realm.avatar,
      });
      await signInAs(page, parent);
      await page.goto(`/island/${childId}/explore/${realm.slug}`);
      await expect
        .poll(() => page.evaluate(() => window.__laiE2E?.entities().length ?? 0), {
          timeout: 45_000,
        })
        .toBeGreaterThan(5);
      // The avatar loads its model, the served library and the hat after the scene is up.
      await expect
        .poll(
          async () =>
            (await characters(page)).some(
              (c) => c.path.includes('player-avatar') && (realm.avatar === 'FOX' || c.usedLibrary),
            ),
          {
            timeout: 45_000,
          },
        )
        .toBe(true);
      const all = await characters(page);
      writeFileSync(
        `${EVIDENCE}/${realm.name}.json`,
        JSON.stringify({ realm: realm.slug, avatar: realm.avatar, characters: all }, null, 2),
      );
      const player = all.find((c) => c.path.includes('player-avatar'))!;
      // The seeded rig: LAI-Humanoid-v1 compatible, the five states of the published clip set.
      expect(player.rigCompatible).toBe(true);
      for (const clip of ['Idle', 'Walk', 'Talk', 'Wave', 'Jump'])
        expect(player.clips).toContain(clip);
      // Bo's clips come from the shared library (the poll above waited for it).
      if (realm.avatar === 'OWL') expect(player.usedLibrary).toBe(true);
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${EVIDENCE}/${realm.name}.png` });
    });
  }
});
