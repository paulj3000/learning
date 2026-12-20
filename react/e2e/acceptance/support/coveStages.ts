import { expect, type Locator, type Page, type Response } from '@playwright/test';
import { approach, covePath } from './cove';

/**
 * Treasure Cove's five play-based stages (#102, docs/TREASURE_RUSH_GAME_DESIGN.md) as a child
 * plays them: walk to a stage object and use its prompt, then finish in the stage's panel. The
 * stage content is `lai/apps/regions/treasure_cove_stages.json`; Django grades every answer, and
 * these helpers only read what the app was served, exactly as the panel does.
 */

/** A stage puzzle as the bootstrap serves it: the child's band, answers included (as in the app). */
export interface ServedStage {
  puzzleId: string;
  kind: 'COLLECT_OBJECT' | 'CHOOSE_ANSWER' | 'ORDER_SEQUENCE' | string;
  entityIds: string[];
  solved: boolean;
  locked: boolean;
  parameters: {
    discoveryMessage?: string;
    variants?: StageVariant[];
    itemEntities?: Record<string, string>;
    optionEntities?: Record<string, string>;
  };
}

export interface StageVariant {
  id: string;
  prompt: string;
  answer: string | string[];
  items?: { id: string; label: string }[];
  options?: { id: string; label: string }[];
}

interface CoveBootstrap {
  puzzles: ServedStage[];
}

/** Opens the cove like `enterCove` and returns the stages the bootstrap served. */
export async function enterCoveStages(page: Page, childId: string): Promise<ServedStage[]> {
  const bootstrap = page.waitForResponse(
    (r) => /\/regions\/treasure-rush-cove\/$/.test(r.url()) && r.request().method() === 'GET',
  );
  await page.goto(covePath(childId));
  const response = await bootstrap;
  expect(response.status()).toBe(200);
  const body = (await response.json()) as CoveBootstrap;
  await expect(page.getByRole('button', { name: 'Hint', exact: true })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.__laiE2E?.entities().length ?? 0))
    .toBeGreaterThan(5);
  return body.puzzles;
}

export function stageOf(stages: ServedStage[], puzzleId: string): ServedStage {
  const found = stages.find((stage) => stage.puzzleId === puzzleId);
  expect(found, `stage ${puzzleId} is served`).toBeDefined();
  return found!;
}

/** The server's grading of the next solve request for this stage. */
export function stageSolved(page: Page, puzzleId: string): Promise<Response> {
  return page.waitForResponse(
    (r) => r.url().includes(`/puzzles/${puzzleId}/solve/`) && r.request().method() === 'POST',
  );
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A panel item or option button: its label, after the optional verb and symbol words. */
const itemName = (label: string) => new RegExp(`^(?:Add: )?(?:[^,]+, )?${escape(label)}$`);

/** The open stage panel. */
export const stagePanel = (page: Page): Locator => page.getByRole('dialog');

/** Which of the served variants the open panel shows, found by its prompt. */
export async function shownVariant(page: Page, stage: ServedStage): Promise<StageVariant> {
  const panel = stagePanel(page);
  await expect(panel).toBeVisible();
  const variants = stage.parameters.variants ?? [];
  let shown: StageVariant | undefined;
  await expect
    .poll(async () => {
      const text = await panel.innerText();
      shown = variants.find((variant) => text.includes(variant.prompt));
      return shown?.id ?? null;
    })
    .not.toBeNull();
  return shown!;
}

/** Walks to a stage object and uses its prompt (the click a child makes, or E). */
export async function touch(page: Page, entityId: string): Promise<void> {
  await (await approach(page, entityId)).click();
}

/** Closes every panel that is open (a reveal, then the chest it opened), back to play. */
export async function backToPlay(page: Page): Promise<void> {
  const close = page.getByRole('button', { name: /^(Keep exploring|Close|Got it|Continue)$/ });
  for (let i = 0; i < 4 && (await stagePanel(page).count()) > 0; i += 1) {
    await close.first().click();
    await page.waitForTimeout(300);
  }
  await expect(stagePanel(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Hint', exact: true })).toBeVisible();
}

/** Leaves an unfinished stage panel by its "Not now" button, back to the world. */
export async function leavePanel(page: Page): Promise<void> {
  await stagePanel(page).getByRole('button', { name: 'Not now' }).click();
  await expect(stagePanel(page)).toHaveCount(0);
}

/** Finds a COLLECT_OBJECT stage's object: walk to it, pick it up, see what it was. */
export async function collect(page: Page, stage: ServedStage): Promise<void> {
  const [entityId] = stage.entityIds;
  await touch(page, entityId);
  const graded = stageSolved(page, stage.puzzleId);
  await stagePanel(page)
    .getByRole('button', { name: /^Pick up/ })
    .click();
  expect((await (await graded).json()).correct).toBe(true);
  if (stage.parameters.discoveryMessage) {
    await expect(page.getByText(stage.parameters.discoveryMessage).first()).toBeVisible();
  }
  await backToPlay(page);
}

/**
 * Answers a CHOOSE_ANSWER stage by walking to an answer object: the touch opens the panel and
 * chooses nothing; a tap on the answer chooses it, and "Check my answer" sends it. Returns whether the server called it right.
 */
export async function chooseByWalking(
  page: Page,
  stage: ServedStage,
  pick: (variant: StageVariant) => string,
  firstTouch: string = stage.entityIds[0],
): Promise<{ correct: boolean; variant: StageVariant }> {
  await touch(page, firstTouch);
  const variant = await shownVariant(page, stage);
  const optionId = pick(variant);
  const entity = stage.parameters.optionEntities?.[optionId];
  expect(entity, `option ${optionId} has an object in the world`).toBeDefined();
  if (entity !== firstTouch) {
    // Walk to the chosen object instead: leave the panel, touch that one.
    await leavePanel(page);
    await touch(page, entity!);
  }
  // CC21: touching an answer object only opens the panel and chooses nothing. The child's
  // deliberate pick is a tap on the answer in the panel.
  const option = variant.options!.find((o) => o.id === optionId)!;
  const answer = stagePanel(page)
    .getByRole('group', { name: 'Choose one' })
    .getByRole('button', { name: itemName(option.label) });
  await expect(answer).toHaveAttribute('aria-pressed', 'false');
  await answer.click();
  await expect(answer).toHaveAttribute('aria-pressed', 'true');
  const graded = stageSolved(page, stage.puzzleId);
  await stagePanel(page).getByRole('button', { name: 'Check my answer' }).click();
  return { correct: (await (await graded).json()).correct as boolean, variant };
}

/**
 * Plays an ORDER_SEQUENCE stage: touching the first object in the world adds it, and the panel
 * takes the rest in the order the served variant asks. Returns whether the server called it right.
 */
export async function orderByTouching(page: Page, stage: ServedStage): Promise<boolean> {
  const entities = stage.parameters.itemEntities ?? {};
  // Any object opens the panel; which variant it shows decides the order.
  await touch(page, stage.entityIds[0]);
  const variant = await shownVariant(page, stage);
  const order = variant.answer as string[];
  const panel = stagePanel(page);
  const startOver = panel.getByRole('button', { name: 'Start over' });
  if ((await startOver.count()) > 0 && (await startOver.isEnabled())) await startOver.click();
  expect(
    order.every((id) => entities[id]),
    'every item is an object in the world',
  ).toBe(true);
  for (const id of order) {
    const item = variant.items!.find((i) => i.id === id)!;
    await panel
      .getByRole('group', { name: 'Add' })
      .getByRole('button', { name: itemName(item.label) })
      .click();
  }
  const graded = stageSolved(page, stage.puzzleId);
  await panel.getByRole('button', { name: 'Check my order' }).click();
  return (await (await graded).json()).correct as boolean;
}
