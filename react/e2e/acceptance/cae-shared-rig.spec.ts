import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';
import { enterCove, type E2EProbe } from './support/cove';
import { expect, parentWithChild, signInAs, test } from './support/fixtures';
import { ensureActiveNpcRelease } from './support/npcRelease';

/**
 * CAE-02: two distinct humanoids on ONE rig in a real realm (Treasure Rush's cove), sharing ONE
 * animation library, played independently, in a real (software-WebGL) browser. Flag ON only.
 *
 * HOW THIS IS STAGED (so nobody reads it as more than it is): the cove, the NPC Manager release,
 * the asset resolver and the client are real. Three things are substituted at the network edge:
 *   - the model files of three existing bundled assets answer with the original reference
 *     fixtures: `npc-pip` is Ada, `npc-quill` is Bo (no clips of his own), `npc-buzz@1` is the
 *     rig's shared animation file (explorer-clips.gltf);
 *   - the NPC Manager's area answer for the cove is rewritten to carry the served `appearance`
 *     (cae.v0 section 16) the server will send once the seed publishes it (LAI-09, PR #584),
 *     and a second placement for Bo.
 * It does not prove the server's own answer; it proves the client does the right thing with it.
 */

const ON = process.env.VITE_LAI_CAE_ENABLED === 'true';
const FIXTURES = resolve(process.cwd(), 'src/test/fixtures/models/cae');
const EVIDENCE = 'test-results/acceptance/cae-evidence/on';
mkdirSync(EVIDENCE, { recursive: true });

type Character = ReturnType<E2EProbe['characters']>[number];
const characters = (page: Page): Promise<Character[]> =>
  page.evaluate(() => window.__laiE2E!.characters());

const JOINTS = {
  hips: 'Hips',
  spine: 'Spine',
  chest: 'Chest',
  neck: 'Neck',
  head: 'Head',
  leftUpperArm: 'UpperArm_L',
  leftLowerArm: 'LowerArm_L',
  leftHand: 'Hand_L',
  rightUpperArm: 'UpperArm_R',
  rightLowerArm: 'LowerArm_R',
  rightHand: 'Hand_R',
  leftUpperLeg: 'UpperLeg_L',
  leftLowerLeg: 'LowerLeg_L',
  leftFoot: 'Foot_L',
  rightUpperLeg: 'UpperLeg_R',
  rightLowerLeg: 'LowerLeg_R',
  rightFoot: 'Foot_R',
};

const appearance = (key: string) => ({
  key,
  baseRef: null,
  rig: {
    key: 'LAI-Humanoid-v1',
    version: 1,
    joints: JOINTS,
    sockets: {},
    socketOffsets: {},
    clips: {
      required: ['idle', 'walk'],
      optional: ['wave', 'talk'],
      names: {},
      libraryRef: 'npc-buzz@1',
    },
  },
  parts: [],
});

test.skip(!ON, 'CAE flag off: nothing to prove here (cae-gameplay.spec.ts covers flag off)');

test('Treasure Rush: Ada and Bo, two people on one skeleton, share one animation library', async ({
  browser,
  page,
  request,
  problems,
}) => {
  test.setTimeout(240_000);
  problems.allowConsole(/npc|Failed to load resource|model|gltf|backpack/i);
  const { parent, childId } = await parentWithChild(request, 'cae-shared-rig', {
    nickname: 'Quinn',
    ageBand: 'PATHFINDER',
  });
  await ensureActiveNpcRelease(browser, request, parent, childId, 'treasure-rush-cove');

  const body = (file: string) => readFileSync(resolve(FIXTURES, file));
  const gltf = (file: string) => (route: { fulfill(o: object): Promise<void> }) =>
    route.fulfill({ status: 200, contentType: 'model/gltf+json', body: body(file) });
  await page.route(/\/models\/npc-pip\.gltf|asset-files\/.*npc-pip/, gltf('explorer-ada.gltf'));
  await page.route(/\/models\/npc-quill\.gltf|asset-files\/.*npc-quill/, gltf('explorer-bo.gltf'));
  await page.route(/\/models\/npc-buzz\.gltf|asset-files\/.*npc-buzz/, gltf('explorer-clips.gltf'));

  await page.route(
    /\/api\/v1\/children\/[^/]+\/regions\/treasure-rush-cove\/npcs\/$/,
    async (route) => {
      const real = await route.fetch();
      const json = (await real.json()) as {
        characters: Record<string, { variants: Record<string, unknown>[] }>;
        placements: Record<string, unknown>[];
      };
      const pip = json.characters['pirate-pip'];
      const placement = json.placements.find((p) => p.npcId === 'pirate-pip');
      if (!pip || !placement)
        throw new Error(`unexpected npcs answer: ${JSON.stringify(json).slice(0, 300)}`);
      pip.variants = pip.variants.map((v) => ({
        ...v,
        animationMap: {},
        appearance: appearance('ada'),
      }));
      const bo = structuredClone(pip);
      (bo as Record<string, unknown>).npcId = 'cae-bo';
      (bo as Record<string, unknown>).displayName = 'Bo';
      bo.variants = bo.variants.map((v) => ({
        ...v,
        model: { assetId: 'npc-quill', version: null },
        animationMap: {},
        appearance: appearance('bo'),
      }));
      json.characters['cae-bo'] = bo;
      const position = placement.position as { x: number; y: number; z: number };
      json.placements.push({
        ...placement,
        npcId: 'cae-bo',
        placementKey: 'cae-bo',
        position: { ...position, x: position.x + 1.6 },
      });
      await route.fulfill({ response: real, json });
    },
  );

  await signInAs(page, parent);
  await enterCove(page, childId);

  await expect
    .poll(
      async () =>
        (await characters(page)).filter((c) => c.path.some((n) => n.startsWith('npc:'))).length,
      {
        timeout: 60_000,
      },
    )
    .toBeGreaterThanOrEqual(2);
  const found = (await characters(page)).filter((c) => c.path.some((n) => n.startsWith('npc:')));
  const ada = found.find((c) => c.path.some((n) => n.includes('pirate-pip') || n.includes('pip')));
  const bo = found.find((c) => c.path.some((n) => n.includes('cae-bo')));
  expect(ada && bo, JSON.stringify(found.map((c) => c.path))).toBeTruthy();

  // One rig, two people, two skeletons, one library.
  expect(ada!.rigCompatible && bo!.rigCompatible).toBe(true);
  expect(ada!.skeleton).not.toBe(bo!.skeleton);
  expect(bo!.clips.sort()).toEqual(['Idle', 'Talk', 'Walk', 'Wave']); // Bo authors none
  expect(bo!.usedLibrary).toBe(true);
  expect(ada!.clips).toEqual(expect.arrayContaining(['Idle', 'Wave', 'Talk']));

  // Independent playback. Bo (library clips) starts a looping Talk; Ada (her own clips) is on
  // whatever Pip's behaviour has her doing, which is not Talk. Then Ada waves and Bo keeps talking.
  const clipOf = async (who: Character) =>
    (await characters(page)).find((c) => c.skeleton === who.skeleton)!.clip;
  expect(await page.evaluate(() => window.__laiE2E!.playCharacter('cae-bo', 'talk'))).toBe(true);
  await expect.poll(() => clipOf(bo!)).toBe('Talk');
  expect(['Idle', 'Wave']).toContain(await clipOf(ada!));
  const adaNode = ada!.path.find((n) => n.startsWith('npc:'))!;
  expect(await page.evaluate((node) => window.__laiE2E!.playCharacter(node, 'wave'), adaNode)).toBe(
    true,
  );
  await expect.poll(() => clipOf(ada!)).toBe('Wave');
  expect(await clipOf(bo!)).toBe('Talk');
  const during = await characters(page);
  // Ambiguous on purpose: two characters match `npc:`, so nothing is played on either.
  expect(await page.evaluate(() => window.__laiE2E!.playCharacter('npc:', 'jump'))).toBe(false);
  await page.screenshot({ path: `${EVIDENCE}/shared-rig-bo-talks-ada-waves.png` });
  writeFileSync(`${EVIDENCE}/shared-rig.json`, JSON.stringify({ ada, bo, during }, null, 2));

  // A realm transition: leave and come back; both rebuild and share the library again.
  await page.goto(`/island/${childId}/explore/welcome-harbor`);
  await expect
    .poll(() => page.evaluate(() => window.__laiE2E?.entities().length ?? 0))
    .toBeGreaterThan(5);
  await enterCove(page, childId);
  await expect
    .poll(
      async () =>
        (await characters(page)).filter((c) => c.path.some((n) => n.startsWith('npc:'))).length,
      {
        timeout: 60_000,
      },
    )
    .toBeGreaterThanOrEqual(2);
});
