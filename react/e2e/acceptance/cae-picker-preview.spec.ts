import { mkdirSync, writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, parentWithChild, signInAs, test } from './support/fixtures';

/**
 * CAE picker preview in a real (software-WebGL) browser, against the e2e Django seeded with
 * Ada and Bo (LAI_E2E_SEED_CAE=1). The parent dashboard's "Make your avatar" picker mounts the
 * shared character runtime's preview on a canvas. Flag ON: for Ada and for Bo the preview mounts
 * and draws the base model, draws something different when a pending hat is chosen, returns when
 * the choice is taken back, and frees what it created when the parent leaves the dashboard
 * (counted WebGL create and delete calls). Flag OFF: there is no picker and no preview.
 */
const ON = process.env.VITE_LAI_CAE_ENABLED === 'true';
const SEEDED = process.env.LAI_E2E_SEED_CAE === '1';
const EVIDENCE = `test-results/acceptance/cae-evidence/picker-${ON ? 'on' : 'off'}`;
mkdirSync(EVIDENCE, { recursive: true });

const COUNTERS = `
  window.__gl = { created: { buffer: 0, texture: 0, program: 0, vao: 0, framebuffer: 0, renderbuffer: 0 },
                  deleted: { buffer: 0, texture: 0, program: 0, vao: 0, framebuffer: 0, renderbuffer: 0 } };
  for (const proto of [WebGLRenderingContext.prototype, window.WebGL2RenderingContext?.prototype]) {
    if (!proto) continue;
    for (const [kind, make, drop] of [
      ['buffer', 'createBuffer', 'deleteBuffer'],
      ['texture', 'createTexture', 'deleteTexture'],
      ['program', 'createProgram', 'deleteProgram'],
      ['vao', 'createVertexArray', 'deleteVertexArray'],
      ['framebuffer', 'createFramebuffer', 'deleteFramebuffer'],
      ['renderbuffer', 'createRenderbuffer', 'deleteRenderbuffer'],
    ]) {
      const create = proto[make];
      const remove = proto[drop];
      if (create) proto[make] = function (...a) { window.__gl.created[kind]++; return create.apply(this, a); };
      if (remove) proto[drop] = function (...a) { if (a[0]) window.__gl.deleted[kind]++; return remove.apply(this, a); };
    }
  }
`;

type Counts = Record<string, number>;
const gl = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { __gl: { created: Counts; deleted: Counts } }).__gl as {
        created: Counts;
        deleted: Counts;
      },
  );

/** How many pixels of the canvas differ from its corner colour, and a hash of the picture. */
async function drawn(page: Page, shot: Buffer): Promise<{ opaque: number; hash: string }> {
  return page.evaluate(async (b64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${b64}`;
    await image.decode();
    const c = document.createElement('canvas');
    c.width = image.width;
    c.height = image.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const [r0, g0, b0] = [d[0]!, d[1]!, d[2]!];
    let opaque = 0;
    let hash = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (Math.abs(d[i]! - r0) + Math.abs(d[i + 1]! - g0) + Math.abs(d[i + 2]! - b0) > 24) {
        opaque++;
        hash = (hash * 31 + d[i]! * 3 + d[i + 1]! * 5 + d[i + 2]!) | 0;
      }
    }
    return { opaque, hash: String(hash) };
  }, shot.toString('base64'));
}

const PEOPLE = [
  { name: 'ada', avatar: 'FOX' },
  { name: 'bo', avatar: 'OWL' },
] as const;

test.describe(`CAE picker preview, flag ${ON ? 'ON' : 'OFF'}`, () => {
  for (const person of PEOPLE) {
    test(`${person.name}: the preview ${ON ? 'mounts, draws, redraws and disposes' : 'is absent'}`, async ({
      page,
      request,
      problems,
    }) => {
      test.skip(ON && !SEEDED, 'needs LAI_E2E_SEED_CAE=1');
      test.setTimeout(180_000);
      problems.allowConsole(/backpack/i);
      problems.allowConsole(
        /Failed to load resource: the server responded with a status of (4|5)\d\d/,
      );
      await page.addInitScript(COUNTERS);
      // Still frames, so the same look is the same picture (no idle motion between samples).
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const { parent } = await parentWithChild(request, `cae-picker-${person.name}`, {
        nickname: 'Quinn',
        ageBand: 'PATHFINDER',
        avatarKey: person.avatar,
      });
      await signInAs(page, parent);
      await page.goto('/home');
      await expect(page.getByRole('heading', { name: /Quinn.s dashboard/i })).toBeVisible({
        timeout: 30_000,
      });
      const canvas = page.getByRole('img', { name: /preview of your avatar/i });

      if (!ON) {
        await page.waitForTimeout(2000);
        await expect(canvas).toHaveCount(0);
        await expect(page.getByRole('heading', { name: 'Make your avatar' })).toHaveCount(0);
        return;
      }

      await expect(page.getByRole('heading', { name: 'Make your avatar' })).toBeVisible({
        timeout: 30_000,
      });
      // Mounts and draws the base model.
      await expect(canvas).toBeVisible({ timeout: 30_000 });
      await expect
        .poll(async () => (await drawn(page, await canvas.screenshot())).opaque, {
          timeout: 45_000,
        })
        .toBeGreaterThan(500);
      const base = await drawn(page, await canvas.screenshot());
      await canvas.screenshot({ path: `${EVIDENCE}/${person.name}-base.png` });

      // A pending change redraws: pick an unlocked, unselected hat.
      const hats = page.getByRole('group', { name: 'Hat' }).getByRole('radio');
      const options = await hats.count();
      expect(options).toBeGreaterThan(1);
      let picked = -1;
      for (let i = 0; i < options; i++) {
        const radio = hats.nth(i);
        if ((await radio.isEnabled()) && !(await radio.isChecked())) {
          await radio.check({ force: true });
          picked = i;
          break;
        }
      }
      expect(picked).toBeGreaterThanOrEqual(0);
      let changed = base;
      await expect
        .poll(
          async () => {
            changed = await drawn(page, await canvas.screenshot());
            return changed.hash !== base.hash;
          },
          { timeout: 30_000 },
        )
        .toBe(true);
      await canvas.screenshot({ path: `${EVIDENCE}/${person.name}-pending-hat.png` });
      expect(changed.opaque).toBeGreaterThan(500);

      // Taking the choice back returns exactly the base picture.
      await page.getByRole('button', { name: 'Back to how it was' }).click();
      await expect
        .poll(async () => (await drawn(page, await canvas.screenshot())).hash, {
          timeout: 30_000,
        })
        .toBe(base.hash);

      // Open and leave three times in one page. Each leave frees what the preview made; the
      // residue (three.js renderer state, freed by the browser with the context) is the same
      // amount every open (10 textures and 1 program). It is bounded per open, but it does add
      // up across opens until the browser collects the canvas's context.
      const left = (c: { created: Counts; deleted: Counts }, kind: string) =>
        c.created[kind]! - c.deleted[kind]!;
      const residues: Record<string, number>[] = [];
      let totals: { created: Counts; deleted: Counts } | null = null;
      let baseline: { created: Counts; deleted: Counts } | null = null;
      for (let round = 1; round <= 3; round++) {
        if (round > 1) {
          baseline = await gl(page);
          await page.goBack();
          await expect(canvas).toBeVisible({ timeout: 30_000 });
          await expect
            .poll(async () => (await drawn(page, await canvas.screenshot())).hash, {
              timeout: 45_000,
            })
            .toBe(base.hash);
        }
        const before = await gl(page);
        await page.locator('a[href$="/edit"]').first().click();
        await expect(canvas).toHaveCount(0);
        await page.waitForTimeout(1500);
        const after = await gl(page);
        const round_ = Object.fromEntries(
          ['buffer', 'texture', 'program', 'vao'].map((k) => [
            k,
            left(after, k) - (baseline ? left(baseline, k) : 0),
          ]),
        );
        residues.push(round_);
        totals = after;
        if (round === 1) {
          writeFileSync(
            `${EVIDENCE}/${person.name}-gl.json`,
            JSON.stringify({ person: person.name, picked, base, changed, before, after }, null, 2),
          );
        }
      }
      writeFileSync(
        `${EVIDENCE}/${person.name}-residue.json`,
        JSON.stringify(
          { perRound: residues, created: totals?.created, deleted: totals?.deleted },
          null,
          2,
        ),
      );
      // What the preview made is freed on leaving, apart from a small residue per mount:
      // vertex arrays are all freed; buffers, textures and programs stay within a few.
      for (const round of residues) {
        expect(round.vao).toBe(0);
        expect(round.buffer).toBeLessThanOrEqual(5);
        expect(round.texture).toBeLessThanOrEqual(12);
        expect(round.program).toBeLessThanOrEqual(3);
      }
      // Measured: the first open leaves a little more (3 buffers, 2 programs: one-off shader and
      // renderer setup), then every open leaves the same 0 buffers, 10 textures, 1 program. So the
      // residue is a fixed amount per open, never growing within an open; it is freed only when
      // the browser collects the canvas's context (see the note on forceContextLoss in the PR).
      for (const kind of ['buffer', 'texture', 'program']) {
        expect(residues[2]![kind], kind).toBe(residues[1]![kind]);
        expect(residues[1]![kind]!, kind).toBeLessThanOrEqual(residues[0]![kind]!);
      }
    });
  }
});
