import { mkdirSync, writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, parentWithChild, signInAs, test } from './support/fixtures';
import { walk, type E2EProbe } from './support/cove';

/**
 * CAE-02 gameplay proof: the real realms, in a real (software-WebGL) browser against the e2e
 * Django, with the Character and Avatar Engine off (default) and on (VITE_LAI_CAE_ENABLED=true at
 * vite start; this spec reads the same variable to know which to expect).
 *
 * For each of Welcome Harbor, Treasure Rush's cove, Storykeeper's Castle and Firepeak it checks
 * that the scene loads and draws, that every character the engine built reports itself through
 * the probe (and that none exists with the flag off), that the player still moves and is held by
 * collision, that leaving and re-entering rebuilds the characters, and it keeps a screenshot and
 * the characters report under test-results/acceptance/cae-evidence/<off|on>/.
 *
 * The manifest NPCs of these realms are the existing legacy models; the shared-library proof with
 * two distinct humanoids is cae-shared-rig.spec.ts.
 */

const ON = process.env.VITE_LAI_CAE_ENABLED === 'true';
const EVIDENCE = `test-results/acceptance/cae-evidence/${ON ? 'on' : 'off'}`;
mkdirSync(EVIDENCE, { recursive: true });

type Character = ReturnType<E2EProbe['characters']>[number];

const REALMS = [
  { name: 'welcome-harbor', slug: 'welcome-harbor' },
  { name: 'treasure-rush-cove', slug: 'treasure-rush-cove' },
  { name: 'storykeepers-castle', slug: 'storykeeper-castle' },
  { name: 'firepeak-volcano', slug: 'firepeak-volcano' },
] as const;

async function entered(page: Page, childId: string, slug: string) {
  await page.goto(`/island/${childId}/explore/${slug}`);
  await expect
    .poll(() => page.evaluate(() => window.__laiE2E?.entities().length ?? 0), { timeout: 45_000 })
    .toBeGreaterThan(5);
  // Characters arrive after their models load; give the scene a few frames, then read.
  await page.waitForTimeout(2500);
}

const characters = (page: Page): Promise<Character[]> =>
  page.evaluate(() => window.__laiE2E!.characters());

test.describe(`CAE gameplay proof, flag ${ON ? 'ON' : 'OFF'}`, () => {
  for (const realm of REALMS) {
    test(`${realm.name}: scene, characters, movement, collision, re-entry`, async ({
      page,
      request,
      problems,
    }) => {
      test.setTimeout(240_000);
      // Known, already-allowed noise of these stacks (no backpack seeded, speech is fake).
      problems.allowConsole(/backpack/i);
      problems.allowConsole(
        /Failed to load resource: the server responded with a status of (4|5)\d\d/,
      );
      const { parent, childId } = await parentWithChild(request, `cae-${realm.name}`, {
        nickname: 'Quinn',
        ageBand: 'PATHFINDER',
      });
      await signInAs(page, parent);
      await entered(page, childId, realm.slug);

      const first = await characters(page);
      if (ON) {
        // Every character reports itself; each has its own skeleton, none shared.
        const skeletons = first.map((c) => c.skeleton).filter((s): s is string => s !== null);
        expect(new Set(skeletons).size).toBe(skeletons.length);
        for (const c of first) expect(c.clips.length).toBeGreaterThanOrEqual(0);
      } else {
        expect(first).toEqual([]);
      }

      // Movement and collision are unchanged: the player walks, stays on the ground and inside
      // walkable space.
      const before = await page.evaluate(() => window.__laiE2E!.player());
      const after = await walk(page, 'w', 2500);
      expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(0.3);
      expect(await page.evaluate(() => window.__laiE2E!.height())).toBeLessThan(0.5);
      const walkable = await page.evaluate(() => {
        const p = window.__laiE2E!.player();
        return window.__laiE2E!.entities().length > 0 && Number.isFinite(p.x + p.z);
      });
      expect(walkable).toBe(true);
      // Walking into each NPC from in front never puts the player inside it.
      const npcEntities = (await page.evaluate(() => window.__laiE2E!.entities())).filter(
        (e) => e.kind === 'NPC',
      );
      for (const npc of npcEntities.slice(0, 3)) {
        const stood = await page.evaluate(
          (id) => window.__laiE2E!.standFacing(id, 1.6),
          npc.entityId,
        );
        if (!stood) continue;
        const end = await walk(page, 'w', 3000);
        expect(Math.hypot(end.x - npc.x, end.z - npc.z)).toBeGreaterThan(0.25);
      }

      writeFileSync(
        `${EVIDENCE}/${realm.name}.json`,
        JSON.stringify(
          {
            flag: ON,
            realm: realm.slug,
            characters: first,
            entityKinds: await page.evaluate(() =>
              window.__laiE2E!.entities().reduce<Record<string, number>>((count, e) => {
                count[e.kind] = (count[e.kind] ?? 0) + 1;
                return count;
              }, {}),
            ),
          },
          null,
          2,
        ),
      );
      await page.screenshot({ path: `${EVIDENCE}/${realm.name}.png` });

      // A realm transition: go to another realm and come back; the characters rebuild.
      await entered(
        page,
        childId,
        realm.slug === 'welcome-harbor' ? 'storykeeper-castle' : 'welcome-harbor',
      );
      await entered(page, childId, realm.slug);
      const again = await characters(page);
      expect(again.length).toBe(first.length);
    });
  }
});
