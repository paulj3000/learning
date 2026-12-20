import type { Browser, BrowserContext, Page } from '@playwright/test';
import {
  api,
  expect,
  mintParent,
  parentWithChild,
  signInAs,
  test,
  type PageProblems,
  type Parent,
} from './support/fixtures';

/**
 * Independent child sign-in (ADR-075, PR #119), end to end on the fake child pool: Django's
 * `LAI_CHILD_IDENTITY_PROVIDER=fake` (tests/e2e/django_server.py), so nothing reaches Cognito.
 *
 * `page` is the child's device and never holds a parent token. The parent works on their own
 * browser context (`parentPage`), signed in with freshly minted tokens per test so every
 * access-granting action is inside the five-minute recent sign-in window.
 *
 * Journeys: the parent turns sign-in on from the dashboard; a child signs in with their own
 * username and lands on their own island with no profile picker; wrong details get one kind
 * answer; parent and child stay separate; two children share one device; remember me and
 * forgetting a device; pause and resume; a password reset; sign out everywhere; removing the
 * sign-in keeps the profile.
 */

const CHILD_FORM = 'I am a child';
const ASK_GROWN_UP =
  'That did not work. Please check your username and password, or ask your grown-up.';

/** Unique per run: login names are unique across every family. */
const RUN = Math.random().toString(36).slice(2, 8);
const ROBIN = { username: `star.${RUN}`, password: 'Kelp-Lantern-48', next: 'Tide-Compass-73' };
const KIT = { username: `moss.${RUN}`, password: 'Fern-Harbor-19' };

/**
 * Expected answers on the child's device, not failures: a signed-out page asks whether there is
 * a child session (401) and then tries a remembered device (403), and wrong or refused details
 * are a 403. The browser logs each as a failed resource load.
 */
function allowSignedOutAnswers(problems: PageProblems) {
  problems.allowStatus(/\/api\/v1\/child-auth\/session\/$/, 401);
  problems.allowStatus(/\/api\/v1\/child-auth\/session\/$/, 403);
  problems.allowStatus(/\/api\/v1\/child-auth\/session\/restore\/$/, 403);
  problems.allowConsole(/Failed to load resource: the server responded with a status of 40[13]/);
}

let parent: Parent;
let robinId: string;
let kitId: string;

/** A fresh sign-in for the same parent (new `auth_time`). */
function freshParent(): Parent {
  return mintParent('child-sign-in', { sub: parent.sub });
}

async function parentPage(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  const baseURL = test.info().project.use.baseURL;
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  await signInAs(page, freshParent());
  return { context, page };
}

async function openManagement(page: Page, childId: string) {
  await page.goto(`/home/children/${childId}/sign-in`);
  await expect(page.getByRole('heading', { level: 1, name: 'Sign-in and devices' })).toBeVisible();
}

async function childSignIn(
  page: Page,
  login: { username: string; password: string },
  options: { remember?: boolean } = {},
) {
  if (!/\/sign-in$/.test(page.url())) await page.goto('/sign-in');
  const form = page.getByRole('form', { name: CHILD_FORM });
  await form.getByLabel('Username', { exact: true }).fill(login.username);
  await form.getByLabel('Password', { exact: true }).fill(login.password);
  if (options.remember) await form.getByLabel('Remember me on this device').check();
  await form.getByRole('button', { name: 'Start my adventure' }).click();
}

async function expectOnIsland(page: Page, childId: string) {
  await expect(page).toHaveURL(new RegExp(`/island/${childId}/realms$`));
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the Realms' })).toBeVisible();
}

/** Reloading the island with a refused session sends the child back to the sign-in page. */
async function expectSentToSignIn(page: Page, childId: string) {
  await page.goto(`/island/${childId}/realms`);
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole('form', { name: CHILD_FORM })).toBeVisible();
}

async function sessionChildId(page: Page): Promise<string | null> {
  const response = await page.request.get('/api/v1/child-auth/session/');
  if (response.status() !== 200) return null;
  return ((await response.json()) as { child: { id: string } }).child.id;
}

async function enableByApi(
  request: Parameters<typeof api>[0],
  childId: string,
  login: { username: string; password: string },
) {
  const client = api(request, freshParent());
  const shown = (await (await client.get(`children/${childId}/consents/child-sign-in/`)).json())
    .consent;
  const consent = await client.post(`children/${childId}/consents/child-sign-in/`, {
    acknowledged: true,
    version: shown.version,
  });
  expect(consent.status()).toBe(201);
  const enabled = await client.post(`children/${childId}/sign-in/`, login);
  expect(enabled.status(), await enabled.text()).toBeLessThan(300);
}

test.describe.serial('Independent child sign-in', () => {
  // Several journeys drive two browsers (child and parent) through many page loads.
  test.describe.configure({ timeout: 240_000 });

  test.beforeAll(async ({ request }) => {
    ({ parent, childId: robinId } = await parentWithChild(request, 'child-sign-in', {
      nickname: 'Robin',
      ageBand: 'PATHFINDER',
    }));
    const created = await api(request, parent).post('children/', {
      nickname: 'Kit',
      ageBand: 'EXPLORER',
      avatarKey: 'OTTER',
      readingMode: 'INDEPENDENT',
    });
    expect(created.status(), await created.text()).toBe(201);
    kitId = ((await created.json()) as { id: string }).id;
  });

  test('the parent gives consent and turns on sign-in from the dashboard', async ({ browser }) => {
    const { context, page } = await parentPage(browser);
    await openManagement(page, robinId);
    await expect(page.getByText('Not set up')).toBeVisible();

    const box = page.getByRole('checkbox', { name: /reviewed the Privacy Policy/ });
    await expect(box).not.toBeChecked();
    await expect(page.getByRole('button', { name: 'Give consent' })).toBeDisabled();
    await box.check();
    await page.getByRole('button', { name: 'Give consent' }).click();
    await expect(page.getByRole('status').getByText('Consent given.')).toBeVisible();

    await page.getByLabel('Username', { exact: true }).fill(ROBIN.username);
    await page.getByLabel('Password', { exact: true }).fill(ROBIN.password);
    await page.getByLabel('Confirm password').fill(ROBIN.password);
    await page.getByRole('button', { name: 'Turn on sign-in' }).click();

    await expect(page.getByText('On: can sign in')).toBeVisible();
    await expect(page.getByText(ROBIN.username, { exact: true })).toBeVisible();
    // The password is never shown again, and the form fields are emptied.
    await expect(page.getByText(ROBIN.password)).toHaveCount(0);
    await context.close();
  });

  test('a child signs in alone and lands on their own island with no profile picker', async ({
    page,
    problems,
  }) => {
    allowSignedOutAnswers(problems);
    await childSignIn(page, ROBIN);
    await expectOnIsland(page, robinId);
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
    expect(await sessionChildId(page)).toBe(robinId);
  });

  test('wrong details get one kind answer that never says which part was wrong', async ({
    page,
    problems,
  }) => {
    allowSignedOutAnswers(problems);
    await childSignIn(page, { username: ROBIN.username, password: 'Not-The-Password-1' });
    await expect(page.getByRole('alert')).toHaveText(ASK_GROWN_UP);
    await childSignIn(page, { username: `nobody.${RUN}`, password: ROBIN.password });
    await expect(page.getByRole('alert')).toHaveText(ASK_GROWN_UP);
    await expect(page).toHaveURL(/\/sign-in$/);
    expect(await sessionChildId(page)).toBeNull();
  });

  test('a child session is not a parent session and is bound to one child', async ({
    page,
    request,
    problems,
  }) => {
    allowSignedOutAnswers(problems);
    await enableByApi(request, kitId, KIT);
    await childSignIn(page, ROBIN);
    await expectOnIsland(page, robinId);

    // Parent routes refuse the child cookie.
    expect((await page.request.get('/api/v1/children/')).status()).toBe(401);
    expect((await page.request.get('/api/v1/me/')).status()).toBe(401);
    expect((await page.request.get(`/api/v1/children/${robinId}/sign-in/`)).status()).toBe(401);

    // A sibling's island in the address bar goes back to the child's own.
    await page.goto(`/island/${kitId}/realms`);
    await expectOnIsland(page, robinId);
    expect(await sessionChildId(page)).toBe(robinId);

    // The parent space needs the parent's own sign-in: /home sends a child to /sign-in, which
    // sends a signed-in child back to their own island. The dashboard is never drawn.
    await page.goto('/home');
    await expectOnIsland(page, robinId);
    await expect(page.getByRole('heading', { name: 'Sign-in and devices' })).toHaveCount(0);
  });

  test('two children share one device by signing out and in', async ({ page, problems }) => {
    allowSignedOutAnswers(problems);
    // A world read already in flight when the child taps "Sign out" lands after the cookie is
    // gone; the server refuses it, as it should.
    problems.allowStatus(/\/api\/v1\/children\/[^/]+\/islands\/$/, 401);
    problems.allowConsole(/Failed to load resource: the server responded with a status of 401/);
    await childSignIn(page, ROBIN);
    await expectOnIsland(page, robinId);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    expect(await sessionChildId(page)).toBeNull();

    await childSignIn(page, KIT);
    await expectOnIsland(page, kitId);
    expect(await sessionChildId(page)).toBe(kitId);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    await expectSentToSignIn(page, kitId);
  });

  test('remember me works only when the parent allows it, and the parent can forget the device', async ({
    page,
    context,
    browser,
    problems,
  }) => {
    allowSignedOutAnswers(problems);
    // Off by default: ticking the box remembers nothing.
    await childSignIn(page, ROBIN, { remember: true });
    await expectOnIsland(page, robinId);
    await context.clearCookies({ name: 'lai_child_session' });
    await expectSentToSignIn(page, robinId);

    const parentSide = await parentPage(browser);
    await openManagement(parentSide.page, robinId);
    // A controlled box: it shows the server's answer, so it ticks once Django has saved it.
    const allow = parentSide.page.getByLabel("Allow 'Remember me' on this child's devices");
    await allow.click();
    await expect(parentSide.page.getByText('Remember me is allowed.')).toBeVisible();
    await expect(allow).toBeChecked();

    await childSignIn(page, ROBIN, { remember: true });
    await expectOnIsland(page, robinId);
    // The session cookie goes (a closed browser); the remembered device opens a new one.
    await context.clearCookies({ name: 'lai_child_session' });
    await page.goto(`/island/${robinId}/realms`);
    await expectOnIsland(page, robinId);
    expect(await sessionChildId(page)).toBe(robinId);

    await openManagement(parentSide.page, robinId);
    await parentSide.page.getByRole('button', { name: 'Forget device 1' }).click();
    await expect(parentSide.page.getByText('That device was forgotten.')).toBeVisible();
    await expect(parentSide.page.getByText('No devices are remembered.')).toBeVisible();
    await parentSide.context.close();

    // Forgetting the device ended its session too, and it cannot open a new one.
    await expectSentToSignIn(page, robinId);
    await context.clearCookies({ name: 'lai_child_session' });
    await expectSentToSignIn(page, robinId);
  });

  test('pausing ends the session at once; resuming lets the child back in', async ({
    page,
    browser,
    problems,
  }) => {
    allowSignedOutAnswers(problems);
    await childSignIn(page, ROBIN);
    await expectOnIsland(page, robinId);

    const parentSide = await parentPage(browser);
    await openManagement(parentSide.page, robinId);
    await parentSide.page.getByRole('button', { name: 'Pause sign-in' }).click();
    await expect(parentSide.page.getByText('Paused: cannot sign in')).toBeVisible();

    await expectSentToSignIn(page, robinId);
    await childSignIn(page, ROBIN);
    await expect(page.getByRole('alert')).toHaveText(ASK_GROWN_UP);

    await parentSide.page.getByRole('button', { name: 'Resume sign-in' }).click();
    await expect(parentSide.page.getByText('On: can sign in')).toBeVisible();
    await parentSide.context.close();

    await childSignIn(page, ROBIN);
    await expectOnIsland(page, robinId);
  });

  test('a password reset signs the child out and only the new password works', async ({
    page,
    browser,
    problems,
  }) => {
    allowSignedOutAnswers(problems);
    await childSignIn(page, ROBIN);
    await expectOnIsland(page, robinId);

    const parentSide = await parentPage(browser);
    await openManagement(parentSide.page, robinId);
    await parentSide.page.getByLabel('New password', { exact: true }).fill(ROBIN.next);
    await parentSide.page.getByLabel('Confirm new password').fill(ROBIN.next);
    await parentSide.page.getByRole('button', { name: 'Reset password' }).click();
    await expect(parentSide.page.getByRole('status')).toBeVisible();
    await expect(parentSide.page.getByRole('alert')).toHaveCount(0);
    await parentSide.context.close();

    await expectSentToSignIn(page, robinId);
    await childSignIn(page, ROBIN);
    await expect(page.getByRole('alert')).toHaveText(ASK_GROWN_UP);
    await childSignIn(page, { username: ROBIN.username, password: ROBIN.next });
    await expectOnIsland(page, robinId);
  });

  test('sign out everywhere ends every session for that child only', async ({
    page,
    browser,
    request,
    problems,
  }) => {
    allowSignedOutAnswers(problems);
    await childSignIn(page, { username: ROBIN.username, password: ROBIN.next });
    await expectOnIsland(page, robinId);
    const kitDevice = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const kitPage = await kitDevice.newPage();
    await childSignIn(kitPage, KIT);
    await expectOnIsland(kitPage, kitId);

    const signedOut = await api(request, freshParent()).post(
      `children/${robinId}/sign-in/sign-out-everywhere/`,
    );
    expect(signedOut.status()).toBe(200);

    await expectSentToSignIn(page, robinId);
    // The sibling on another device is untouched.
    expect(await sessionChildId(kitPage)).toBe(kitId);
    await kitDevice.close();
  });

  test('removing the sign-in keeps the profile and its progress', async ({
    page,
    browser,
    request,
    problems,
  }) => {
    allowSignedOutAnswers(problems);
    const parentSide = await parentPage(browser);
    await openManagement(parentSide.page, robinId);
    await parentSide.page.getByRole('button', { name: 'Remove sign-in' }).click();
    await parentSide.page.getByRole('button', { name: 'Yes, remove sign-in' }).click();
    await expect(parentSide.page.getByText('Sign-in removed.')).toBeVisible();
    await expect(parentSide.page.getByText('Not set up')).toBeVisible();
    await parentSide.context.close();

    await childSignIn(page, { username: ROBIN.username, password: ROBIN.next });
    await expect(page.getByRole('alert')).toHaveText(ASK_GROWN_UP);

    const profile = await api(request, freshParent()).get(`children/${robinId}/`);
    expect(profile.status()).toBe(200);
    expect(((await profile.json()) as { id: string }).id).toBe(robinId);
  });
});
