import { expect, type Page, type Request } from '@playwright/test';
// Brings the `window.__laiE2E` declaration the specs read (installed under `vite --mode e2e`).
import './cove';

/**
 * Crocodile Creek (Treasure Rush 2.0, Place `crocodile-creek`) helpers for the acceptance suite.
 * Geometry mirrors `lai/apps/regions/crocodile_creek_layout.py`: tests stand the child where a
 * child could walk or jump to, and never answer, grade or award anything: Django does.
 */

export const creekPath = (childId: string) => `/island/${childId}/explore/crocodile-creek`;

export const STONE_TOP = 0.3;
export const LEDGE_TOP = 1.5;
/** Number stones a to e: [x, z] of the centre of the 1.2 m top. */
export const STONES: Record<string, [number, number]> = {
  a: [-1.2, 9.6],
  b: [0.6, 7.2],
  c: [-1.2, 4.8],
  d: [0.6, 2.4],
  e: [-1.2, 0.0],
};
/** The checkpoints (id, x, z). */
export const CHECKPOINTS = {
  trailhead: [0, 28],
  bank: [0, 13.5],
  snappy: [0, -4],
  falls: [0, -23],
  grotto: [-5.5, -27.5],
} as const;
export const FACING_NORTH = Math.PI; // the course runs toward -z

/** What the bootstrap serves for a puzzle: the child's band, answers included (as in the app). */
export interface ServedPuzzle {
  puzzleId: string;
  kind: string;
  solved: boolean;
  locked: boolean;
  parameters: {
    variants: {
      id: string;
      prompt: string;
      answer: string | string[];
      items?: { id: string; label: string; symbol?: string | null }[];
      options?: { id: string; label: string; symbol?: string | null }[];
    }[];
    itemEntities?: Record<string, string>;
    optionEntities?: Record<string, string>;
  };
}

export interface CreekBootstrap {
  puzzles: ServedPuzzle[];
  chests: { entityId: string; isOpen: boolean; locked: boolean }[];
  session?: { sessionId?: string };
  [key: string]: unknown;
}

/** Opens the creek and waits for the bootstrap, the scene and the probe; returns the bootstrap. */
export async function enterCreek(page: Page, childId: string): Promise<CreekBootstrap> {
  const bootstrap = page.waitForResponse(
    (r) => /\/regions\/crocodile-creek\/$/.test(r.url()) && r.request().method() === 'GET',
  );
  await page.goto(creekPath(childId));
  const response = await bootstrap;
  expect(response.status()).toBe(200);
  const body = (await response.json()) as CreekBootstrap;
  await waitForScene(page);
  return body;
}

export async function waitForScene(page: Page): Promise<void> {
  await expect(page.getByRole('button', { name: 'Hint', exact: true })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.__laiE2E?.entities().length ?? 0))
    .toBeGreaterThan(5);
}

export const puzzleOf = (bootstrap: CreekBootstrap, puzzleId: string): ServedPuzzle => {
  const found = bootstrap.puzzles.find((p) => p.puzzleId === puzzleId);
  expect(found, `puzzle ${puzzleId} is served`).toBeDefined();
  return found!;
};

/** Every permutation of `items`. */
function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((item, index) =>
    permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [
      item,
      ...rest,
    ]),
  );
}

/** An order of the puzzle's items that is the right answer of none of its variants. */
export function wrongOrder(puzzle: ServedPuzzle): string[] {
  const ids = (puzzle.parameters.variants[0].items ?? []).map((i) => i.id);
  const answers = new Set(puzzle.parameters.variants.map((v) => (v.answer as string[]).join()));
  const wrong = permutations(ids).find((order) => !answers.has(order.join()));
  expect(wrong, 'a wrong order exists').toBeDefined();
  return wrong!;
}

/** A solve (answer) request the app sent for a puzzle, as the server received it. */
export interface SolveRequest {
  puzzleId: string;
  /** `Date.now()` when the request left the page. */
  at: number;
  body: { variantId?: string; order?: string[]; choice?: string; commitMethod?: string };
}

/** Records every puzzle solve request the page makes from now on. */
export function recordSolves(page: Page): SolveRequest[] {
  const solves: SolveRequest[] = [];
  page.on('request', (request: Request) => {
    const match = /\/puzzles\/([^/]+)\/solve\/$/.exec(request.url());
    if (match && request.method() === 'POST') {
      // The app sends { submission: { variantId, order | choice }, hintsUsed, commitMethod? }.
      const sent = request.postDataJSON() as {
        submission?: SolveRequest['body'];
        commitMethod?: string;
      };
      solves.push({
        puzzleId: match[1],
        at: Date.now(),
        body: { ...sent.submission, commitMethod: sent.commitMethod },
      });
    }
  });
  return solves;
}

/** Stands on the grotto floor in front of a bell. */
export async function standInGrotto(page: Page, x: number): Promise<void> {
  await page.evaluate(([px]) => window.__laiE2E!.standAt(px, -24.4, Math.PI, 0), [x] as const);
}

/**
 * Walks to an answer entity's prompt by standing in front of it at the given height and waits
 * until the one action prompt names it (like `approach`, but for raised ground).
 */
export async function approachAt(
  page: Page,
  entityId: string,
  label: string,
  stand: { x: number; z: number; y: number; yaw: number },
) {
  // On raised ground the eye is above the prop: look down a little, as a child would.
  const pitches = [0, -0.3, -0.55, -0.8];
  let tries = 0;
  await expect
    .poll(async () => {
      // Stand there again each time: the host may still be placing the child (a resume spawn).
      await page.evaluate((s) => window.__laiE2E!.standAt(s.x, s.z, s.yaw, s.y), stand);
      await page.evaluate(
        (pitch) => window.__laiE2E!.look(pitch),
        pitches[tries++ % pitches.length],
      );
      await page.waitForTimeout(250);
      return page.evaluate(() => window.__laiE2E!.focused());
    })
    .toBe(entityId)
    .catch(async (error: Error) => {
      const info = await page.evaluate(
        (id) => ({
          entity: window.__laiE2E!.entities().find((e) => e.entityId === id),
          player: window.__laiE2E!.player(),
          height: window.__laiE2E!.height(),
          focused: window.__laiE2E!.focused(),
        }),
        entityId,
      );
      throw new Error(`${error.message}\nfocus diagnostics: ${JSON.stringify(info)}`);
    });
  const prompt = page
    .locator('button[data-hud="action-prompt"]')
    .and(page.getByRole('button', { name: new RegExp(`^[A-Z][^:]*: ${label}$`) }));
  await expect(prompt).toHaveCount(1);
  return prompt;
}

/** Where the child launches from to hop onto stone `letter`: the previous stone, or the bank. */
function launchPoint(letter: string): { x: number; z: number; y: number } {
  const index = 'abcde'.indexOf(letter);
  const [tx, tz] = STONES[letter];
  // The creek's water starts at z 11 (and counts the child's footprint): run up from z 12.6.
  if (index === 0) return { x: tx, z: 11.8, y: 0 };
  const [px, pz] = STONES['abcde'[index - 1]];
  // The near edge of the previous stone, so the hop is the 1.2 m gap and a little.
  const length = Math.hypot(tx - px, tz - pz);
  return { x: px + ((tx - px) / length) * 0.45, z: pz + ((tz - pz) / length) * 0.45, y: STONE_TOP };
}

export interface HopResult {
  landed: boolean;
  /** `Date.now()` when the child touched down on the target (0 if they did not). */
  landedAt: number;
  /** The last few (x, z, height) samples, for the failure message. */
  trace: string[];
}

/**
 * A real hop onto a number stone: stands at the near edge of the neighbouring stone (or the
 * bank), faces the target, holds W and presses Space (real keys). `release` says when W comes up:
 * `'landing'` (as soon as the child is standing on the target) or `'midair'` (while still rising,
 * so the child drops onto the stone with no forward key). The commit itself is the engine's.
 */
export async function hopOnto(
  page: Page,
  letter: string,
  release: 'landing' | 'midair' = 'landing',
): Promise<HopResult> {
  const [tx, tz] = STONES[letter];
  const from = launchPoint(letter);
  const yaw = Math.atan2(tx - from.x, tz - from.z);
  // The host may still be placing the child (session start, resume): stand there until it holds.
  await expect
    .poll(
      async () => {
        await page.evaluate((s) => window.__laiE2E!.standAt(s.x, s.z, s.yaw, s.y), {
          ...from,
          yaw,
        });
        await page.waitForTimeout(400);
        const at = await page.evaluate(() => window.__laiE2E!.player());
        return Math.hypot(at.x - from.x, at.z - from.z) < 0.3;
      },
      { timeout: 15000 },
    )
    .toBe(true);
  // The keys go down and up inside the page, timed by its own animation frames (the host's round
  // trips are slower than a hop): real key events on the window, the ones the game listens to.
  // A standing jump: W and Space together, as a child taps both.
  const result = await page.evaluate(
    ({ tx, tz, top, mode }) =>
      new Promise<{ landed: boolean; landedAt: number; trace: string[] }>((resolve) => {
        // The child's footprint overlaps the edge: a drop on the corner still stands on the stone.
        const reach = mode === 'midair' ? 1 : 0.65;
        const fire = (type: 'keydown' | 'keyup', key: string, code: string) =>
          window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true }));
        const probe = window.__laiE2E!;
        const trace: string[] = [];
        const started = performance.now();
        let down = true;
        const lift = () => {
          if (down) fire('keyup', 'w', 'KeyW');
          down = false;
        };
        fire('keydown', 'w', 'KeyW');
        fire('keydown', ' ', 'Space');
        setTimeout(() => fire('keyup', ' ', 'Space'), 40);
        const tick = () => {
          const at = probe.player();
          const y = probe.height();
          trace.push(`${at.x.toFixed(2)},${at.z.toFixed(2)},${y.toFixed(2)}`);
          if (mode === 'midair' && y > 1.0) lift(); // near the top of the jump
          const onTarget =
            Math.abs(at.x - tx) < reach && Math.abs(at.z - tz) < reach && Math.abs(y - top) < 0.06;
          if (onTarget) {
            // Forward is still held at touch-down, and comes up a moment later so the child
            // stops on the stone instead of walking off it.
            setTimeout(lift, 90);
            resolve({ landed: true, landedAt: Date.now(), trace });
          } else if (performance.now() - started > 8000) {
            lift();
            resolve({ landed: false, landedAt: 0, trace });
          } else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    { tx, tz, top: STONE_TOP, mode: release },
  );
  await page.waitForTimeout(1500); // the commit time, in slow host frames
  return { landed: result.landed, landedAt: result.landedAt, trace: result.trace.slice(0, 30) };
}

/** A wrong order (right for no variant) of the puzzle's items that ends with `last`. */
export function wrongOrderEndingIn(puzzle: ServedPuzzle, last: string): string[] {
  const ids = (puzzle.parameters.variants[0].items ?? []).map((i) => i.id);
  const answers = new Set(puzzle.parameters.variants.map((v) => (v.answer as string[]).join()));
  const found = permutations(ids).find(
    (order) => order.at(-1) === last && !answers.has(order.join()),
  );
  expect(found, `a wrong order ending in ${last} exists`).toBeDefined();
  return found!;
}

/** What the probe knows about a named scene object (`window.__laiE2E.object`). */
export interface ObjectInfo {
  visible: boolean;
  x: number;
  y: number;
  z: number;
  box: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
  } | null;
}

export const objectInfo = (page: Page, name: string): Promise<ObjectInfo | null> =>
  page.evaluate((n) => window.__laiE2E!.object(n), name);

/** Waits for a named scene object to exist, and returns it. */
export async function sceneObject(page: Page, name: string): Promise<ObjectInfo> {
  await expect
    .poll(async () => (await objectInfo(page, name)) !== null, {
      message: `scene object ${name} exists`,
    })
    .toBe(true)
    .catch(async (error: Error) => {
      const stem = name.replace(/^engine\.[a-z]+\./, '').slice(0, 8);
      const names = await page.evaluate(() => window.__laiE2E!.objectNames());
      const near = names.filter((n) => n.includes(stem) || /^(cc-|engine\.)/.test(n));
      throw new Error(
        `${error.message}\nscene names: ${JSON.stringify([...new Set(near)].slice(0, 120))}`,
      );
    });
  return (await objectInfo(page, name))!;
}

export interface JumpFrom {
  x: number;
  z: number;
  y: number;
  yaw: number;
}

/**
 * A standing jump from a spot (real key events on the window, timed by animation frames):
 * `forwardMs` holds W for that long after Space (0 for a straight-up jump). Returns the height
 * gained at the top of the jump and where the child ended.
 */
export async function jumpFrom(
  page: Page,
  from: JumpFrom,
  forwardMs: number,
): Promise<{ apex: number; end: { x: number; z: number; y: number } }> {
  await expect
    .poll(
      async () => {
        await page.evaluate((s) => window.__laiE2E!.standAt(s.x, s.z, s.yaw, s.y), from);
        await page.waitForTimeout(350);
        const at = await page.evaluate(() => ({
          ...window.__laiE2E!.player(),
          y: window.__laiE2E!.height(),
        }));
        return Math.hypot(at.x - from.x, at.z - from.z) < 0.3 && Math.abs(at.y - from.y) < 0.2;
      },
      { timeout: 15000 },
    )
    .toBe(true);
  return page.evaluate(
    ({ forwardMs: hold }) =>
      new Promise<{ apex: number; end: { x: number; z: number; y: number } }>((resolve) => {
        const fire = (type: 'keydown' | 'keyup', key: string, code: string) =>
          window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true }));
        const probe = window.__laiE2E!;
        const base = probe.height();
        let apex = 0;
        let left = false;
        const started = performance.now();
        if (hold > 0) fire('keydown', 'w', 'KeyW');
        fire('keydown', ' ', 'Space');
        setTimeout(() => fire('keyup', ' ', 'Space'), 40);
        if (hold > 0) setTimeout(() => fire('keyup', 'w', 'KeyW'), hold);
        const tick = () => {
          const y = probe.height();
          apex = Math.max(apex, y - base);
          if (y > base + 0.1) left = true;
          const at = probe.player();
          const done = (left && Math.abs(y - base) < 0.06) || performance.now() - started > 5000;
          if (done) {
            if (hold > 0) fire('keyup', 'w', 'KeyW');
            resolve({ apex, end: { x: at.x, z: at.z, y } });
          } else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    { forwardMs },
  );
}
