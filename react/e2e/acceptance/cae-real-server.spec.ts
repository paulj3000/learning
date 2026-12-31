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
  page.evaluate(() => window.__laiE2E?.characters() ?? []);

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
      type Served = { key?: string; rig?: { key?: string } };
      const served: { value: Served | null } = { value: null };
      page.on('response', async (response) => {
        if (!/\/avatars?\//.test(response.url()) && !/avatar/.test(response.url())) return;
        if (response.request().method() !== 'GET') return;
        try {
          const json = (await response.json()) as { appearance?: Served };
          if (json && typeof json === 'object' && json.appearance) served.value = json.appearance;
        } catch {
          // not JSON
        }
      });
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
      const playerBuilt = async () =>
        (await characters(page)).some(
          (c) => c.path.includes('player-avatar') && (realm.avatar === 'FOX' || c.usedLibrary),
        );
      await expect.poll(playerBuilt, { timeout: 45_000 }).toBe(true);
      // The treasure cove's Pirate Pip is seeded as Bo with the captain's hat: wait for him too.
      if (realm.slug === 'treasure-rush-cove') {
        try {
          await expect
            .poll(
              async () =>
                (await characters(page)).some(
                  (c) =>
                    c.path.includes('npc:cove-pip') &&
                    c.usedLibrary &&
                    Object.keys(c.worn).includes('head'),
                ),
              { timeout: 45_000 },
            )
            .toBe(true);
        } catch (error) {
          writeFileSync(
            `${EVIDENCE}/${realm.name}-pip-failed.json`,
            JSON.stringify(await characters(page), null, 2),
          );
          throw error;
        }
      }
      // Storykeeper's Castle: Keeper Quill and Professor Orion (the real migration, seeded by
      // seed_npc_cae_looks) are on the published rig too.
      if (realm.slug === 'storykeeper-castle') {
        const castleNpcs = async () =>
          (await characters(page)).filter(
            (c) => c.path.includes('npc:castle-quill') || c.path.includes('npc:castle-orion'),
          );
        await expect
          .poll(async () => (await castleNpcs()).filter((c) => c.rigCompatible).length, {
            timeout: 45_000,
          })
          .toBe(2);
      }
      const all = await characters(page);
      const player = all.find((c) => c.path.includes('player-avatar'))!;
      writeFileSync(
        `${EVIDENCE}/${realm.name}.json`,
        JSON.stringify(
          { realm: realm.slug, avatar: realm.avatar, served, characters: all },
          null,
          2,
        ),
      );

      // The server's own answer named the seeded appearance (not a fallback model).
      expect(served.value?.key).toBe(
        realm.avatar === 'FOX' ? 'cae-appearance-ada' : 'cae-appearance-bo',
      );
      expect(served.value?.rig?.key).toBeTruthy();
      expect(player.rigCompatible).toBe(true);
      for (const clip of ['Idle', 'Walk', 'Talk', 'Wave', 'Jump'])
        expect(player.clips).toContain(clip);
      if (realm.avatar === 'OWL') expect(player.usedLibrary).toBe(true);

      // Motion: the bones move. Idle and Walk differ, and a playing Walk differs between frames.
      const pose = () => page.evaluate(() => window.__laiE2E!.characterPose('player-avatar'));
      const differs = (x: number[] | null, y: number[] | null) =>
        !!x && !!y && x.length === y.length && x.some((v, i) => Math.abs(v - y[i]!) > 1e-3);
      expect(
        await page.evaluate(() => window.__laiE2E!.playCharacter('player-avatar', 'idle')),
      ).toBe(true);
      await page.waitForTimeout(600);
      const idle = await pose();
      expect(
        await page.evaluate(() => window.__laiE2E!.playCharacter('player-avatar', 'walk')),
      ).toBe(true);
      await page.waitForTimeout(600);
      const walkA = await pose();
      await page.waitForTimeout(350);
      const walkB = await pose();
      expect(differs(idle, walkA), 'idle vs walk').toBe(true);
      expect(differs(walkA, walkB), 'walk between frames').toBe(true);

      if (realm.slug === 'treasure-rush-cove') {
        // A realm NPC on the published rig beside the player, one library on two characters.
        const pip = all.find((c) => c.path.includes('npc:cove-pip'))!;
        expect(pip.rigCompatible).toBe(true);
        expect(pip.usedLibrary).toBe(true);
        expect(pip.skeleton).not.toBeNull();
        expect(pip.skeleton).not.toBe(player.skeleton);
        // The captain's hat is worn on his head from the published mesh part.
        expect(Object.keys(pip.worn)).toContain('head');
        // They move independently: Pip talks while the player walks.
        expect(
          await page.evaluate(() => window.__laiE2E!.playCharacter('npc:cove-pip', 'talk')),
        ).toBe(true);
        await page.waitForTimeout(500);
        const pipA = await page.evaluate(() => window.__laiE2E!.characterPose('npc:cove-pip'));
        await page.waitForTimeout(350);
        const pipB = await page.evaluate(() => window.__laiE2E!.characterPose('npc:cove-pip'));
        expect(differs(pipA, pipB), 'Pip animates').toBe(true);
      }
      if (realm.slug === 'storykeeper-castle') {
        const quill = all.find((c) => c.path.includes('npc:castle-quill'))!;
        const orion = all.find((c) => c.path.includes('npc:castle-orion'))!;
        for (const npc of [quill, orion]) {
          expect(npc.rigCompatible).toBe(true);
          expect(npc.skeleton).not.toBeNull();
          expect(npc.skeleton).not.toBe(player.skeleton);
        }
        // Orion is on Bo, so his clips come from the shared library; he moves on his own.
        expect(orion.usedLibrary).toBe(true);
        const name = 'npc:castle-orion';
        const poseOf = async (state: string) => {
          expect(
            await page.evaluate(
              ([n, st]) => window.__laiE2E!.playCharacter(n!, st!),
              [name, state],
            ),
          ).toBe(true);
          await page.waitForTimeout(700);
          return page.evaluate((n) => window.__laiE2E!.characterPose(n), name);
        };
        const orionIdle = await poseOf('idle');
        const orionTalk = await poseOf('talk');
        expect(differs(orionIdle, orionTalk), 'Orion idle vs talk').toBe(true);
      }
      writeFileSync(`${EVIDENCE}/${realm.name}-served.json`, JSON.stringify(served.value, null, 2));
      await page.screenshot({ path: `${EVIDENCE}/${realm.name}.png` });

      // Transitions: leave and come back; the same characters are rebuilt from the server.
      await page.goto(
        `/island/${childId}/explore/${realm.slug === 'welcome-harbor' ? 'storykeeper-castle' : 'welcome-harbor'}`,
      );
      await page.waitForTimeout(3000);
      await page.goto(`/island/${childId}/explore/${realm.slug}`);
      await expect.poll(playerBuilt, { timeout: 45_000 }).toBe(true);
      await expect
        .poll(async () => (await characters(page)).length, { timeout: 45_000 })
        .toBe(all.length);
    });
  }
});
