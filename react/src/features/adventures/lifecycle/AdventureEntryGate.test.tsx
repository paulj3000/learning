import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../api/errors';
import { entryFor } from '../../../test/adventureEntryFake';
import { useAdventureEntry } from './AdventureEntryContext';
import { AdventureEntryGate } from './AdventureEntryGate';
import type { AdventureEntry, AdventureEntryApi, EntryDecisionResult } from './entryApi';

/**
 * LAI-ADV-LIFECYCLE-01b: the one entry gate. Django answers the entry state; the child chooses;
 * only then does the adventure mount, with the decision in context.
 */

const SLUG = 'repair-the-moonlight-bridge';
const BACK = '/island/child-1/locations/pirate-builder-bay';
const OPEN = 'session-open';

function Played() {
  const grant = useAdventureEntry();
  return (
    <p data-testid="played">
      {grant ? `${grant.decision}:${grant.sessionId}:${grant.attempt}:${grant.requestId}` : 'none'}
    </p>
  );
}

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function decided(entry: AdventureEntry, sessionId: string): EntryDecisionResult {
  return { entry, sessionId, created: true, replayed: false };
}

/** After the child's choice: a new open attempt, numbered 2 by Django. */
function secondAttempt(): AdventureEntry {
  const entry = entryFor(SLUG, 'IN_PROGRESS', 'session-new');
  return { ...entry, attemptCount: 2, openSession: { ...entry.openSession!, attempt: 2 } };
}

function fakeApi(entry: AdventureEntry, overrides: Partial<AdventureEntryApi> = {}) {
  const api: AdventureEntryApi = {
    get: vi.fn(async () => entry),
    decide: vi.fn(async (_slug, choice) =>
      decided(secondAttempt(), choice === 'continue' ? OPEN : 'session-new'),
    ),
    ...overrides,
  };
  return api;
}

let ids = 0;
function renderGate(api: AdventureEntryApi) {
  ids = 0;
  return render(
    <MemoryRouter initialEntries={['/adventure']}>
      <button type="button">Opener</button>
      <Routes>
        <Route
          path="/adventure"
          element={
            <AdventureEntryGate
              childId="child-1"
              adventureSlug={SLUG}
              adventureTitle="The Moonlight Bridge"
              backHref={BACK}
              api={api}
              speechSource={null}
            >
              <Played />
            </AdventureEntryGate>
          }
        />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

// Deterministic request ids: the gate uses crypto.randomUUID.
vi.spyOn(globalThis.crypto, 'randomUUID').mockImplementation(
  () =>
    `00000000-0000-4000-8000-00000000000${++ids}` as `${string}-${string}-${string}-${string}-${string}`,
);

describe('AdventureEntryGate (LAI-ADV-LIFECYCLE-01b)', () => {
  it('never started: starts at once, with no dialog, and plays the new attempt', async () => {
    const api = fakeApi(entryFor(SLUG, 'NEW'));
    renderGate(api);
    expect(await screen.findByTestId('played')).toHaveTextContent(/^start:session-new:2:/);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.decide).toHaveBeenCalledTimes(1);
    expect(api.decide).toHaveBeenCalledWith(
      SLUG,
      'start',
      expect.objectContaining({ requestId: expect.any(String) }),
      undefined,
    );
  });

  it('in progress: asks Continue Adventure / Start Over / Go Back, and mounts nothing yet', async () => {
    const api = fakeApi(entryFor(SLUG, 'IN_PROGRESS', OPEN));
    renderGate(api);
    const dialog = await screen.findByRole('dialog', {
      name: 'Welcome back to The Moonlight Bridge!',
    });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    for (const name of ['Continue Adventure', 'Start Over', 'Go Back']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: 'Play Again' })).toBeNull();
    expect(screen.queryByTestId('played')).toBeNull();
    expect(api.decide).not.toHaveBeenCalled();
    // The safe first choice has focus (moved in an effect, so it may land a tick later).
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Continue Adventure' })).toHaveFocus(),
    );
  });

  it('Continue resumes the open attempt', async () => {
    const api = fakeApi(entryFor(SLUG, 'IN_PROGRESS', OPEN));
    renderGate(api);
    await userEvent.click(await screen.findByRole('button', { name: 'Continue Adventure' }));
    expect(await screen.findByTestId('played')).toHaveTextContent(`continue:${OPEN}`);
    expect(api.decide).toHaveBeenCalledWith(
      SLUG,
      'continue',
      expect.objectContaining({ sessionId: OPEN }),
      undefined,
    );
  });

  it('Start Over asks first in child-friendly words; "No, keep my place" changes nothing', async () => {
    const api = fakeApi(entryFor(SLUG, 'IN_PROGRESS', OPEN));
    const user = userEvent.setup();
    renderGate(api);
    await user.click(await screen.findByRole('button', { name: 'Start Over' }));
    expect(
      screen.getByRole('dialog', { name: 'Start this adventure from the beginning?' }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'No, keep my place' })).toHaveFocus(),
    );
    await user.click(screen.getByRole('button', { name: 'No, keep my place' }));
    expect(
      screen.getByRole('dialog', { name: 'Welcome back to The Moonlight Bridge!' }),
    ).toBeInTheDocument();
    expect(api.decide).not.toHaveBeenCalled();
  });

  it('"Yes, start over" starts a fresh attempt for the confirmed session', async () => {
    const api = fakeApi(entryFor(SLUG, 'IN_PROGRESS', OPEN));
    const user = userEvent.setup();
    renderGate(api);
    await user.click(await screen.findByRole('button', { name: 'Start Over' }));
    await user.click(screen.getByRole('button', { name: 'Yes, start over' }));
    expect(await screen.findByTestId('played')).toHaveTextContent(/^start-over:session-new:2:/);
    expect(api.decide).toHaveBeenCalledTimes(1);
    expect(api.decide).toHaveBeenCalledWith(
      SLUG,
      'start-over',
      expect.objectContaining({ sessionId: OPEN }),
      undefined,
    );
  });

  it('completed: offers Play Again / Go Back only, and Play Again starts a new attempt', async () => {
    const api = fakeApi(entryFor(SLUG, 'COMPLETED'));
    renderGate(api);
    await screen.findByRole('dialog', { name: 'You finished The Moonlight Bridge!' });
    expect(screen.queryByRole('button', { name: 'Continue Adventure' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Start Over' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Play Again' }));
    expect(await screen.findByTestId('played')).toHaveTextContent(/^play-again:session-new:2:/);
  });

  it('completed with an unfinished replay: Continue / Start Over for that replay', async () => {
    const api = fakeApi(entryFor(SLUG, 'COMPLETED_WITH_ACTIVE_REPLAY', OPEN));
    renderGate(api);
    await screen.findByRole('dialog', { name: 'Welcome back to The Moonlight Bridge!' });
    expect(screen.getByText(/playing this adventure again/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue Adventure' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Play Again' })).toBeNull();
  });

  it.each([
    ['Go Back', async () => userEvent.click(screen.getByRole('button', { name: 'Go Back' }))],
    ['Escape', async () => userEvent.keyboard('{Escape}')],
  ])('%s leaves for the way back and sends nothing', async (_name, act_) => {
    const api = fakeApi(entryFor(SLUG, 'IN_PROGRESS', OPEN));
    renderGate(api);
    await screen.findByRole('dialog');
    await act_();
    expect(await screen.findByTestId('where')).toHaveTextContent(BACK);
    expect(api.decide).not.toHaveBeenCalled();
  });

  it('Escape in the Start Over question keeps the child in the first question', async () => {
    const api = fakeApi(entryFor(SLUG, 'IN_PROGRESS', OPEN));
    const user = userEvent.setup();
    renderGate(api);
    await user.click(await screen.findByRole('button', { name: 'Start Over' }));
    await user.keyboard('{Escape}');
    expect(
      screen.getByRole('dialog', { name: 'Welcome back to The Moonlight Bridge!' }),
    ).toBeInTheDocument();
    expect(api.decide).not.toHaveBeenCalled();
  });

  it('keeps focus inside the dialog (Tab and Shift+Tab wrap)', async () => {
    const api = fakeApi(entryFor(SLUG, 'COMPLETED'));
    const user = userEvent.setup();
    renderGate(api);
    await screen.findByRole('dialog');
    const playAgain = screen.getByRole('button', { name: 'Play Again' });
    const goBack = screen.getByRole('button', { name: 'Go Back' });
    const hear = screen.queryByRole('button', { name: 'Hear it again' });
    await waitFor(() => expect(playAgain).toHaveFocus());
    await user.tab();
    expect(goBack).toHaveFocus();
    await user.tab();
    expect(hear ?? playAgain).toHaveFocus();
    await user.tab({ shift: true });
    expect(goBack).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Opener' })).not.toHaveFocus();
  });

  it('a double tap sends one request', async () => {
    let release: (value: EntryDecisionResult) => void = () => undefined;
    const api = fakeApi(entryFor(SLUG, 'COMPLETED'), {
      decide: vi.fn(
        () =>
          new Promise<EntryDecisionResult>((resolve) => {
            release = resolve;
          }),
      ),
    });
    renderGate(api);
    const button = await screen.findByRole('button', { name: 'Play Again' });
    act(() => {
      button.click();
      button.click();
    });
    expect(api.decide).toHaveBeenCalledTimes(1);
    // While it is in flight every choice is disabled.
    expect(screen.getByRole('button', { name: 'Go Back' })).toBeDisabled();
    await act(async () =>
      release(decided(entryFor(SLUG, 'IN_PROGRESS', 'session-new'), 'session-new')),
    );
    expect(await screen.findByTestId('played')).toHaveTextContent('play-again:session-new');
  });

  it('a retry after a failure reuses the same request id, so the server can answer it as a replay', async () => {
    const decide = vi
      .fn<AdventureEntryApi['decide']>()
      .mockRejectedValueOnce(new ApiError('network'))
      .mockResolvedValueOnce(decided(entryFor(SLUG, 'IN_PROGRESS', 'session-new'), 'session-new'));
    const api = fakeApi(entryFor(SLUG, 'COMPLETED'), { decide });
    const user = userEvent.setup();
    renderGate(api);
    await user.click(await screen.findByRole('button', { name: 'Play Again' }));
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    await user.click(await screen.findByRole('button', { name: 'Play Again' }));
    await screen.findByTestId('played');
    expect(decide).toHaveBeenCalledTimes(2);
    expect(decide.mock.calls[0]![2].requestId).toBe(decide.mock.calls[1]![2].requestId);
  });

  it('a conflict (changed in another tab) reads the state again and asks again', async () => {
    const get = vi
      .fn<AdventureEntryApi['get']>()
      .mockResolvedValueOnce(entryFor(SLUG, 'IN_PROGRESS', OPEN))
      .mockResolvedValueOnce(entryFor(SLUG, 'COMPLETED'));
    const decide = vi
      .fn<AdventureEntryApi['decide']>()
      .mockRejectedValue(new ApiError('conflict', { status: 409, code: 'stale_session' }));
    renderGate(fakeApi(entryFor(SLUG, 'NEW'), { get, decide }));
    await userEvent.click(await screen.findByRole('button', { name: 'Continue Adventure' }));
    await screen.findByRole('dialog', { name: 'You finished The Moonlight Bridge!' });
    expect(screen.getByText(/changed in another place/i)).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId('played')).toBeNull();
  });

  it.each([
    [new ApiError('not_found', { status: 404 }), /could not find that adventure/i, false],
    [
      new ApiError('conflict', { status: 409, code: 'content_unavailable' }),
      /resting right now/i,
      false,
    ],
    [new ApiError('network'), /could not open this adventure just now/i, true],
    // QA-STAB-01: a 403 that will answer the same again offers no "Try again" loop.
    [new ApiError('forbidden', { status: 403 }), /not open for you right now/i, false],
    // Account setup still finishing can clear, so trying again stays.
    [
      new ApiError('forbidden', { status: 403, code: 'account_setup_failed' }),
      /could not open this adventure just now/i,
      true,
    ],
    [
      new ApiError('unauthenticated', { status: 401 }),
      /could not open this adventure just now/i,
      true,
    ],
  ])('a failed read is calm and plays nothing (%s)', async (error, message, retry) => {
    renderGate(fakeApi(entryFor(SLUG, 'NEW'), { get: vi.fn().mockRejectedValue(error) }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go Back' })).toBeInTheDocument();
    expect(!!screen.queryByRole('button', { name: 'Try again' })).toBe(retry);
    expect(screen.queryByTestId('played')).toBeNull();
  });

  it('a refresh reads the state again (nothing is kept in the page)', async () => {
    const api = fakeApi(entryFor(SLUG, 'IN_PROGRESS', OPEN));
    const first = renderGate(api);
    await screen.findByRole('dialog');
    first.unmount();
    renderGate(api);
    await screen.findByRole('dialog');
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(api.decide).not.toHaveBeenCalled();
  });

  it('gives focus back to what had it when the dialog closes', async () => {
    const api = fakeApi(entryFor(SLUG, 'IN_PROGRESS', OPEN));
    renderGate(api);
    const opener = screen.getByRole('button', { name: 'Opener' });
    opener.focus();
    const dialog = await screen.findByRole('dialog');
    // The dialog takes focus in an effect, which can land a tick after it appears.
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
    expect(opener).not.toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Continue Adventure' }));
    await screen.findByTestId('played');
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('uses large touch targets and an icon on every choice, with no em dashes', async () => {
    renderGate(fakeApi(entryFor(SLUG, 'IN_PROGRESS', OPEN)));
    const dialog = await screen.findByRole('dialog');
    for (const name of ['Continue Adventure', 'Start Over', 'Go Back']) {
      const button = screen.getByRole('button', { name });
      expect(button.className).toMatch(/min-h-16/);
      expect(button.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    }
    expect(dialog.textContent).not.toMatch(/—/);
  });

  it('starts a new adventure once under StrictMode (effects run twice in development)', async () => {
    const api = fakeApi(entryFor(SLUG, 'NEW'));
    render(
      <StrictMode>
        <MemoryRouter>
          <AdventureEntryGate
            childId="child-1"
            adventureSlug={SLUG}
            adventureTitle="The Moonlight Bridge"
            backHref={BACK}
            api={api}
            speechSource={null}
          >
            <Played />
          </AdventureEntryGate>
        </MemoryRouter>
      </StrictMode>,
    );
    expect(await screen.findByTestId('played')).toHaveTextContent(/^start:/);
    expect(api.decide).toHaveBeenCalledTimes(1);
  });

  it('a failed automatic start on a new adventure offers Try again, which starts it (no dead end)', async () => {
    const decide = vi
      .fn<AdventureEntryApi['decide']>()
      .mockRejectedValueOnce(new ApiError('network'))
      .mockResolvedValueOnce(decided(entryFor(SLUG, 'IN_PROGRESS', 'session-new'), 'session-new'));
    const api = fakeApi(entryFor(SLUG, 'NEW'), { decide });
    renderGate(api);
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('played')).toHaveTextContent(/^start:session-new/);
    expect(decide).toHaveBeenCalledTimes(2);
    // The same start, so the server can answer a lost first response as a replay.
    expect(decide.mock.calls[0]![2].requestId).toBe(decide.mock.calls[1]![2].requestId);
  });

  it("takes the grant's attempt number from Django's open attempt", async () => {
    const replay = entryFor(SLUG, 'COMPLETED_WITH_ACTIVE_REPLAY', OPEN);
    const api = fakeApi(replay, {
      decide: vi.fn(async () => decided({ ...replay, attemptCount: 5 }, OPEN)),
    });
    renderGate(api);
    await userEvent.click(await screen.findByRole('button', { name: 'Continue Adventure' }));
    expect(await screen.findByTestId('played')).toHaveTextContent(`continue:${OPEN}:2:`);
  });

  it('a finished adventure the child may not start again offers Go Back only', async () => {
    renderGate(
      fakeApi({ ...entryFor(SLUG, 'COMPLETED'), actions: ['GO_BACK'], mayStartNew: false }),
    );
    await screen.findByRole('dialog', { name: 'You finished The Moonlight Bridge!' });
    expect(screen.queryByRole('button', { name: 'Play Again' })).toBeNull();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Go Back' })).toHaveFocus());
  });

  it('G19: an adventure in progress the child may not start again hides Start Over', async () => {
    const api = fakeApi({
      ...entryFor(SLUG, 'IN_PROGRESS', OPEN),
      actions: ['CONTINUE', 'GO_BACK'],
      mayStartNew: false,
    });
    renderGate(api);
    await screen.findByRole('dialog', { name: 'Welcome back to The Moonlight Bridge!' });
    expect(screen.queryByRole('button', { name: 'Start Over' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Continue Adventure' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go Back' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Continue Adventure' }));
    expect(await screen.findByTestId('played')).toHaveTextContent(`continue:${OPEN}`);
    expect(api.decide).toHaveBeenCalledTimes(1);
    expect(api.decide).not.toHaveBeenCalledWith(SLUG, 'start-over', expect.anything(), undefined);
  });

  it('G19: an unfinished replay the child may not start again hides Start Over', async () => {
    renderGate(
      fakeApi({
        ...entryFor(SLUG, 'COMPLETED_WITH_ACTIVE_REPLAY', OPEN),
        actions: ['CONTINUE', 'GO_BACK'],
        mayStartNew: false,
      }),
    );
    await screen.findByRole('dialog');
    expect(screen.queryByRole('button', { name: 'Start Over' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Continue Adventure' })).toBeInTheDocument();
  });

  it('G19: a server refusal of Start Over asks again, now without Start Over', async () => {
    // Offered when read, then the server says no (a band change in between): nothing is played,
    // the state is read again, and the new question no longer offers Start Over.
    const get = vi
      .fn<AdventureEntryApi['get']>()
      .mockResolvedValueOnce(entryFor(SLUG, 'IN_PROGRESS', OPEN))
      .mockResolvedValueOnce({
        ...entryFor(SLUG, 'IN_PROGRESS', OPEN),
        actions: ['CONTINUE', 'GO_BACK'],
        mayStartNew: false,
      });
    const decide = vi
      .fn<AdventureEntryApi['decide']>()
      .mockRejectedValue(new ApiError('conflict', { status: 409, code: 'start_over_not_allowed' }));
    renderGate(fakeApi(entryFor(SLUG, 'NEW'), { get, decide }));
    await userEvent.click(await screen.findByRole('button', { name: 'Start Over' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Yes, start over' }));
    expect(await screen.findByText(/changed in another place/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start Over' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Continue Adventure' })).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
    expect(decide).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('played')).toBeNull();
  });

  it('a new adventure the child may not start now is calm, with no dead end', async () => {
    const api = fakeApi({ ...entryFor(SLUG, 'NEW'), actions: [], mayStartNew: false });
    renderGate(api);
    expect(await screen.findByText(/resting right now/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go Back' })).toBeInTheDocument();
    expect(api.decide).not.toHaveBeenCalled();
  });

  it("a server refusal that the adventure is not startable now is calm, not 'not found'", async () => {
    const decide = vi
      .fn<AdventureEntryApi['decide']>()
      .mockRejectedValue(new ApiError('not_found', { status: 404, code: 'adventure_unavailable' }));
    renderGate(fakeApi(entryFor(SLUG, 'COMPLETED'), { decide }));
    await userEvent.click(await screen.findByRole('button', { name: 'Play Again' }));
    expect(await screen.findByText(/resting right now/i)).toBeInTheDocument();
  });
});
