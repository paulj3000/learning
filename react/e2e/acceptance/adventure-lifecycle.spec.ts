import { randomUUID } from 'node:crypto';
import type { APIRequestContext, Locator, Page } from '@playwright/test';
import {
  api,
  expect,
  mintParent,
  parentWithChild,
  signInAs,
  test,
  type Parent,
} from './support/fixtures';
import './support/cove';

/**
 * LAI-ADV-LIFECYCLE-01d (LAI-15): the adventure entry lifecycle, in the browser, against the local
 * seeded Django. It runs on the integration branch that carries LAI-09's entry contract (01a),
 * LAI-12's entry gate and dialog (01b) and LAI-11's checkpoints and safe spawn (01c).
 *
 * The adventure is the Pathfinder bridge, "Repair the Moonlight Bridge", opened from its page
 * with a return to Welcome Harbor, as the 3D harbor bridge opens it. Each scenario's id:
 *
 * - LC-01 first entry starts at once, with no dialog;
 * - LC-02 leave and return asks; Continue resumes at the server's step;
 * - LC-03 Start Over asks again; "No, keep my place" changes nothing; "Yes, start over" restarts;
 * - LC-04 Go Back leaves and sends no choice;
 * - LC-05 a finished adventure offers Play Again; the replay keeps the world change and pays once;
 * - LC-06 an unfinished replay asks Continue or Start Over, and Continue resumes the replay;
 * - LC-07 a refresh mid-adventure asks again and resumes;
 * - LC-08 another device restarted meanwhile: this one is told, and never plays the set-aside attempt;
 * - LC-09 Back and Forward re-ask and never start a second attempt;
 * - LC-10 an expired sign-in starts nothing and shows no adventure;
 * - LC-11 a double tap on "Yes, start over" starts one attempt;
 * - LC-12 a network drop while a place checkpoint saves: the newest checkpoint lands once it recovers;
 * - LC-13 a sibling's adventure is their own;
 * - LC-14 the harbor bridge stays mended after Start Over and Play Again;
 * - LC-15 the dialog is a labelled modal that keeps focus, on desktop and tablet (`@tablet`).
 */

const SLUG = 'repair-the-moonlight-bridge';
const PLACE = 'pirate-builder-bay';
const harborPath = (childId: string) => `/island/${childId}/explore/welcome-harbor`;
const adventurePath = (childId: string) =>
  `/island/${childId}/locations/${PLACE}/adventures/${SLUG}?returnTo=${encodeURIComponent(harborPath(childId))}`;

// LAI-12's dialog copy (01b), matched by role and name.
const WELCOME_BACK = /^Welcome back to /;
const FINISHED = /^You finished /;
const CONFIRM_TITLE = 'Start this adventure from the beginning?';
const CONTINUE = 'Continue Adventure';
const START_OVER = 'Start Over';
const GO_BACK = 'Go Back';
const PLAY_AGAIN = 'Play Again';
const YES_START_OVER = 'Yes, start over';
const KEEP_MY_PLACE = 'No, keep my place';
const CHANGED_ELSEWHERE = 'Your adventure changed in another place. Here is where it is now.';

type Answer = Record<string, unknown>;
const PATH: [string, Answer][] = [
  ['inspect-bridge', { kind: 'narrative' }],
  ['count-planks', { kind: 'number-input', value: 4 }],
  ['choose-bundle', { kind: 'choice', optionId: 'bundle-2-2' }],
  ['order-planks', { kind: 'ordering', order: ['short-plank', 'medium-plank', 'long-plank'] }],
  ['instruction-one', { kind: 'narrative' }],
  ['instruction-two', { kind: 'narrative' }],
  ['instruction-three', { kind: 'narrative' }],
  ['place-final-plank', { kind: 'choice', optionId: 'middle-gap' }],
  ['bridge-repaired', { kind: 'world-change' }],
];

// --- Django, as the parent ------------------------------------------------------------------

interface Entry {
  state: 'NEW' | 'IN_PROGRESS' | 'COMPLETED' | 'COMPLETED_WITH_ACTIVE_REPLAY';
  actions: string[];
  openSession: { id: string; currentStepId: string | null } | null;
  completionCount: number;
  attemptCount: number;
}

function client(request: APIRequestContext, parent: Parent, childId: string) {
  const http = api(request, parent);
  const base = `children/${childId}/adventures/${SLUG}/entry/`;
  return {
    async entry(): Promise<Entry> {
      const response = await http.get(base);
      expect(response.status(), await response.text()).toBe(200);
      return (await response.json()) as Entry;
    },
    async decide(choice: string, extra: Record<string, string> = {}): Promise<string> {
      const response = await http.post(`${base}${choice}/`, { requestId: randomUUID(), ...extra });
      expect(response.status(), await response.text()).toBeLessThan(300);
      const body = (await response.json()) as {
        session: { id?: string; session?: { id: string } };
      };
      return body.session.session?.id ?? body.session.id!;
    },
    async answer(sessionId: string, steps: [string, Answer][]) {
      for (const [stepId, answer] of steps) {
        const response = await http.post(`children/${childId}/sessions/${sessionId}/answers/`, {
          stepId,
          answer,
          requestId: randomUUID(),
        });
        expect(response.status(), `${stepId}: ${await response.text()}`).toBe(200);
      }
    },
    async worldChangeKeys(): Promise<string[]> {
      const response = await http.get(`children/${childId}/world-changes/`);
      expect(response.status()).toBe(200);
      const body = (await response.json()) as { worldChanges: { changeKey: string }[] };
      return body.worldChanges.map((change) => change.changeKey).sort();
    },
    /** The backpack and the reward rules granted, sorted: a replay must add nothing. */
    async rewards(): Promise<{ ownedItemIds: string[]; grantedRuleIds: string[] }> {
      const response = await http.get(`children/${childId}/rewards/`);
      expect(response.status()).toBe(200);
      const body = (await response.json()) as { ownedItemIds: string[]; grantedRuleIds: string[] };
      return {
        ownedItemIds: [...body.ownedItemIds].sort(),
        grantedRuleIds: [...body.grantedRuleIds].sort(),
      };
    },
    async lastCheckpointId(): Promise<string | null> {
      const response = await http.get(`children/${childId}/world-state/`);
      expect(response.status()).toBe(200);
      return (
        ((await response.json()) as { lastCheckpointId?: string | null }).lastCheckpointId ?? null
      );
    },
  };
}

async function pathfinder(request: APIRequestContext, label: string) {
  const { parent, childId } = await parentWithChild(request, label, {
    nickname: 'Robin',
    ageBand: 'PATHFINDER',
  });
  return { parent, childId, django: client(request, parent, childId) };
}

// --- The page -------------------------------------------------------------------------------

async function openAdventure(page: Page, childId: string) {
  await page.goto(adventurePath(childId));
}

function entryDialog(page: Page, name: RegExp | string): Locator {
  return page.getByRole('dialog', { name });
}

/** The step on screen, by what only that step shows. */
async function expectStep(
  page: Page,
  stepId: 'inspect-bridge' | 'count-planks' | 'choose-bundle' | 'order-planks',
) {
  if (stepId === 'inspect-bridge') {
    await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible();
  } else if (stepId === 'count-planks') {
    await expect(page.locator('#number-input-answer')).toBeVisible();
  } else if (stepId === 'order-planks') {
    await expect(page.getByRole('button', { name: 'Check my order' })).toBeVisible();
  } else {
    await expect(page.getByRole('button', { name: /bundle/i }).first()).toBeVisible();
  }
}

async function expectNoAdventureDialog(page: Page) {
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

// --- Scenarios ------------------------------------------------------------------------------

test('LC-01: first entry starts at once, with no dialog', async ({ page, request, problems }) => {
  void problems;
  const { parent, childId, django } = await pathfinder(request, 'lc-first');
  await signInAs(page, parent);
  await openAdventure(page, childId);
  await expectStep(page, 'inspect-bridge');
  await expectNoAdventureDialog(page);
  const entry = await django.entry();
  expect(entry.state).toBe('IN_PROGRESS');
  expect(entry.attemptCount).toBe(1);
});

test('LC-02/LC-04: leave and return asks; Go Back sends nothing; Continue resumes', async ({
  page,
  request,
  problems,
}) => {
  void problems;
  const { parent, childId, django } = await pathfinder(request, 'lc-continue');
  const sessionId = await django.decide('start');
  await django.answer(sessionId, PATH.slice(0, 3));
  await signInAs(page, parent);

  // Go Back: leaves to the harbor and sends no choice.
  const choices: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && /\/entry\/[a-z-]+\/$/.test(r.url())) choices.push(r.url());
  });
  await openAdventure(page, childId);
  const dialog = entryDialog(page, WELCOME_BACK);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: CONTINUE })).toBeVisible();
  await expect(dialog.getByRole('button', { name: START_OVER })).toBeVisible();
  await dialog.getByRole('button', { name: GO_BACK }).click();
  await expect(page).toHaveURL(new RegExp(`${harborPath('[^/]+')}`));
  expect(choices).toEqual([]);
  expect((await django.entry()).openSession?.currentStepId).toBe('order-planks');

  // Return and continue at the server's step.
  await openAdventure(page, childId);
  await entryDialog(page, WELCOME_BACK).getByRole('button', { name: CONTINUE }).click();
  await expectStep(page, 'order-planks');
  const entry = await django.entry();
  expect(entry.openSession?.id).toBe(sessionId);
  expect(entry.attemptCount).toBe(1);
});

test('LC-03/LC-11: Start Over confirms; keeping my place changes nothing; a double tap restarts once', async ({
  page,
  request,
  problems,
}) => {
  void problems;
  const { parent, childId, django } = await pathfinder(request, 'lc-restart');
  const first = await django.decide('start');
  await django.answer(first, PATH.slice(0, 2));
  await signInAs(page, parent);
  await openAdventure(page, childId);

  await entryDialog(page, WELCOME_BACK).getByRole('button', { name: START_OVER }).click();
  const confirm = entryDialog(page, CONFIRM_TITLE);
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: KEEP_MY_PLACE }).click();
  await expect(entryDialog(page, WELCOME_BACK)).toBeVisible();
  expect((await django.entry()).openSession?.id).toBe(first);

  await entryDialog(page, WELCOME_BACK).getByRole('button', { name: START_OVER }).click();
  await entryDialog(page, CONFIRM_TITLE).getByRole('button', { name: YES_START_OVER }).dblclick();
  await expectStep(page, 'inspect-bridge');
  const entry = await django.entry();
  expect(entry.openSession?.id).not.toBe(first);
  expect(entry.openSession?.currentStepId).toBe('inspect-bridge');
  expect(entry.attemptCount).toBe(2);
});

test('LC-05/LC-06/LC-14: Play Again keeps the mended bridge and pays once; an unfinished replay continues @tablet', async ({
  page,
  request,
  problems,
}) => {
  void problems;
  const { parent, childId, django } = await pathfinder(request, 'lc-replay');
  const first = await django.decide('start');
  await django.answer(first, PATH);
  const keys = await django.worldChangeKeys();
  const rewards = await django.rewards();
  expect(keys).toContain('BRIDGE_REPAIRED');
  await signInAs(page, parent);

  await openAdventure(page, childId);
  const finished = entryDialog(page, FINISHED);
  await expect(finished).toBeVisible();
  await expect(finished.getByRole('button', { name: CONTINUE })).toHaveCount(0);
  await finished.getByRole('button', { name: PLAY_AGAIN }).click();
  await expectStep(page, 'inspect-bridge');
  const replay = (await django.entry()).openSession!.id;
  expect(replay).not.toBe(first);
  await django.answer(replay, PATH.slice(0, 1));

  // Leave mid-replay: the harbor bridge is still mended.
  await page.goto(harborPath(childId));
  await expect
    .poll(
      () => page.evaluate(() => window.__laiE2E?.object('harbor-bridge-deck')?.visible ?? null),
      {
        timeout: 20_000,
      },
    )
    .toBe(true);

  // The unfinished replay asks Continue or Start Over, and Continue resumes it.
  await openAdventure(page, childId);
  const again = entryDialog(page, WELCOME_BACK);
  await expect(again.getByRole('button', { name: START_OVER })).toBeVisible();
  await again.getByRole('button', { name: CONTINUE }).click();
  await expectStep(page, 'count-planks');
  const entry = await django.entry();
  expect(entry.state).toBe('COMPLETED_WITH_ACTIVE_REPLAY');
  expect(entry.openSession?.id).toBe(replay);

  // Finish the replay: nothing permanent is recorded or paid twice.
  await django.answer(replay, PATH.slice(1));
  expect(await django.worldChangeKeys()).toEqual(keys);
  expect(await django.rewards()).toEqual(rewards);
  expect((await django.entry()).completionCount).toBe(2);
});

test('LC-07/LC-09: refresh, Back and Forward ask again and never start a second attempt', async ({
  page,
  request,
  problems,
}) => {
  void problems;
  const { parent, childId, django } = await pathfinder(request, 'lc-refresh');
  await signInAs(page, parent);
  await page.goto(harborPath(childId));
  await openAdventure(page, childId);
  await expectStep(page, 'inspect-bridge');
  const sessionId = (await django.entry()).openSession!.id;
  await django.answer(sessionId, PATH.slice(0, 1));

  await page.reload();
  await entryDialog(page, WELCOME_BACK).getByRole('button', { name: CONTINUE }).click();
  await expectStep(page, 'count-planks');

  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${harborPath('[^/]+')}`));
  await page.goForward();
  await expect(entryDialog(page, WELCOME_BACK)).toBeVisible();
  await entryDialog(page, WELCOME_BACK).getByRole('button', { name: CONTINUE }).click();
  await expectStep(page, 'count-planks');

  const entry = await django.entry();
  expect(entry.openSession?.id).toBe(sessionId);
  expect(entry.attemptCount).toBe(1);
});

test('LC-08: another device restarted meanwhile; this one never plays the set-aside attempt', async ({
  page,
  browser,
  request,
  problems,
}) => {
  const { parent, childId, django } = await pathfinder(request, 'lc-devices');
  const first = await django.decide('start');
  await django.answer(first, PATH.slice(0, 2));
  await signInAs(page, parent);
  await openAdventure(page, childId);
  await expect(entryDialog(page, WELCOME_BACK)).toBeVisible();

  // The second device restarts.
  const other = await browser.newContext();
  const tablet = await other.newPage();
  await signInAs(tablet, parent);
  await openAdventure(tablet, childId);
  await entryDialog(tablet, WELCOME_BACK).getByRole('button', { name: START_OVER }).click();
  await entryDialog(tablet, CONFIRM_TITLE).getByRole('button', { name: YES_START_OVER }).click();
  await expectStep(tablet, 'inspect-bridge');
  const fresh = (await django.entry()).openSession!.id;
  expect(fresh).not.toBe(first);
  await other.close();

  // This device's dialog still names the set-aside attempt. Its Continue sends that attempt's id,
  // so the server refuses it (409 stale_session), and the gate reads the state again and says so.
  // The child then continues the attempt that is open now, from its first step; the set-aside
  // attempt is never played again.
  problems.allowStatus(/\/entry\/continue\/$/, 409);
  problems.allowConsole(/status of 409/);
  await entryDialog(page, WELCOME_BACK).getByRole('button', { name: CONTINUE }).click();
  await expect(page.getByText(CHANGED_ELSEWHERE)).toBeVisible();
  await entryDialog(page, WELCOME_BACK).getByRole('button', { name: CONTINUE }).click();
  await expectStep(page, 'inspect-bridge');
  await expectNoAdventureDialog(page);
  const entry = await django.entry();
  expect(entry.openSession?.id).toBe(fresh);
  expect(entry.attemptCount).toBe(2);
});

test('LC-10: an expired sign-in starts nothing and shows no adventure', async ({
  page,
  request,
  problems,
}) => {
  const { parent, childId, django } = await pathfinder(request, 'lc-expired');
  problems.allowStatus(/\/adventures\/[^/]+\/entry\//, 401);
  problems.allowConsole(/401|Unauthorized/i);
  await signInAs(page, parent);
  await page.route(/\/api\/v1\/children\/[^/]+\/adventures\/[^/]+\/entry\//, (route) =>
    route.fulfill({ status: 401, contentType: 'application/json', body: '{"detail":"expired"}' }),
  );
  await openAdventure(page, childId);
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toHaveCount(0);
  await expect(page.locator('#number-input-answer')).toHaveCount(0);
  await page.unroute(/\/api\/v1\/children\/[^/]+\/adventures\/[^/]+\/entry\//);
  expect((await django.entry()).state).toBe('NEW');
});

test('LC-12: a network drop while the place checkpoint saves; the newest checkpoint lands', async ({
  page,
  request,
  problems,
}) => {
  const { parent, childId, django } = await pathfinder(request, 'lc-network');
  problems.allowStatus(/\/world-state\/$/, 503);
  problems.allowConsole(/503|Service Unavailable/i);
  await signInAs(page, parent);
  await page.goto(harborPath(childId));
  await expect
    .poll(() => page.evaluate(() => window.__laiE2E?.entities().length ?? 0))
    .toBeGreaterThan(5);

  let dropped = 0;
  await page.route(/\/api\/v1\/children\/[^/]+\/world-state\/$/, (route) => {
    if (route.request().method() === 'PATCH' && dropped < 3) {
      dropped += 1;
      return route.fulfill({ status: 503, body: '' });
    }
    return route.continue();
  });
  // Walk out of the dock's zone, then into the lookout's, then the shed's: the shed is newest.
  for (const [x, z] of [
    [0, 3],
    [-7, -3],
    [0, 0],
    [7, -3],
  ] as const) {
    await page.evaluate(([px, pz]) => window.__laiE2E!.standAt(px, pz, 0), [x, z]);
    await page.waitForTimeout(400);
  }
  await expect.poll(() => dropped, { timeout: 10_000 }).toBeGreaterThan(0);
  await expect
    .poll(() => django.lastCheckpointId(), { timeout: 30_000 })
    .toBe('welcome-harbor:shed');
});

test('LC-13: a sibling’s adventure is their own', async ({ page, request, problems }) => {
  void problems;
  const parent = mintParent('lc-sibling');
  const http = api(request, parent);
  expect((await http.post('me/')).status()).toBeLessThan(300);
  const child = async (nickname: string) => {
    const created = await http.post('children/', {
      avatarKey: 'OTTER',
      nickname,
      ageBand: 'PATHFINDER',
      readingMode: 'READ_ALONG',
    });
    expect(created.status(), await created.text()).toBe(201);
    return ((await created.json()) as { id: string }).id;
  };
  const older = await child('Ada');
  const younger = await child('Ben');
  const mine = client(request, parent, older);
  const session = await mine.decide('start');
  await mine.answer(session, PATH.slice(0, 2));

  await signInAs(page, parent);
  await openAdventure(page, younger);
  await expectStep(page, 'inspect-bridge');
  await expectNoAdventureDialog(page);
  expect((await mine.entry()).openSession?.currentStepId).toBe('choose-bundle');
  expect((await client(request, parent, younger).entry()).openSession?.id).not.toBe(session);
});

test('LC-15: the dialog is a labelled modal that keeps focus @tablet', async ({
  page,
  request,
  problems,
}) => {
  void problems;
  const { parent, childId, django } = await pathfinder(request, 'lc-a11y');
  const sessionId = await django.decide('start');
  await django.answer(sessionId, PATH.slice(0, 1));
  await signInAs(page, parent);
  await openAdventure(page, childId);

  const dialog = entryDialog(page, WELCOME_BACK);
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  const buttons = dialog.getByRole('button');
  for (const name of [CONTINUE, START_OVER, GO_BACK]) {
    const button = dialog.getByRole('button', { name });
    await expect(button).toBeVisible();
    const box = (await button.boundingBox())!;
    // Large touch targets for young children (UX_AND_ACCESSIBILITY: at least 44 px).
    expect(box.height, name).toBeGreaterThanOrEqual(44);
  }
  // Focus starts inside the dialog and stays there while tabbing.
  const inside = () => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
  await expect.poll(inside).toBe(true);
  const count = await buttons.count();
  for (let i = 0; i < count + 2; i += 1) {
    await page.keyboard.press('Tab');
    expect(await inside(), `after Tab ${i + 1}`).toBe(true);
  }
  // The confirmation is its own labelled modal, and keeping my place returns focus to the dialog.
  await dialog.getByRole('button', { name: START_OVER }).click();
  const confirm = entryDialog(page, CONFIRM_TITLE);
  await expect(confirm).toHaveAttribute('aria-modal', 'true');
  await expect.poll(inside).toBe(true);
  await confirm.getByRole('button', { name: KEEP_MY_PLACE }).click();
  await expect(entryDialog(page, WELCOME_BACK)).toBeVisible();
  await expect.poll(inside).toBe(true);
  expect((await django.entry()).openSession?.id).toBe(sessionId);
});
