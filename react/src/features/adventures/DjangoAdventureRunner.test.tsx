import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { DjangoAdventureRunner } from './DjangoAdventureRunner';
import type { StepRunnerApi } from '../../api/play/stepRunnerApi';
import { parseStepView, parseVerdict } from '../../api/play/stepRunnerApi';
import { read } from '../../api/parse';
import { SESSION_ID, sessionJson, viewJson } from '../../test/stepRunnerFixtures';
import { AdventureEntryContext, type AdventureEntryGrant } from './lifecycle/AdventureEntryContext';

const verdictJson = (overrides: Record<string, unknown> = {}) => ({
  correctness: 'CORRECT',
  supportLevel: 0,
  action: 'ADVANCE',
  nextStepId: 'done',
  replayed: false,
  session: sessionJson({ status: 'COMPLETED', currentStepId: 'done' }),
  worldChangeKeys: [],
  completion: {
    rewards: [{ ruleId: 'r', message: 'You mended the bridge!', granted: true, newItemIds: [] }],
    questsCompleted: [],
  },
  ...overrides,
});

const doneView = viewJson({
  session: sessionJson({ status: 'COMPLETED', currentStepId: 'done' }),
  step: {
    id: 'done',
    type: 'COMPLETE',
    objectiveIds: [],
    presentation: { kind: 'complete', text: 'Well done, builder!' },
    hasHints: false,
  },
  created: undefined,
});

/**
 * LAI-ADV-LIFECYCLE-01b: the runner never starts a session itself. It opens the attempt the entry
 * gate granted by reading its step (`getStep`), so `opening` is that first read; later reads (after
 * an answer) use `getStep`. `start` must never be called.
 */
function fakeApi(
  overrides: Partial<StepRunnerApi> & { opening?: StepRunnerApi['getStep'] } = {},
): StepRunnerApi {
  const { opening = vi.fn().mockResolvedValue(read(viewJson(), parseStepView)), ...rest } =
    overrides;
  const later = rest.getStep ?? vi.fn().mockResolvedValue(read(doneView, parseStepView));
  let reads = 0;
  return {
    start: vi.fn().mockRejectedValue(new Error('the runner must not start a session')),
    submitAnswer: vi.fn().mockResolvedValue(read(verdictJson(), parseVerdict)),
    requestHint: vi.fn().mockResolvedValue({ hintLevel: 1, hintText: 'Count the planks.' }),
    ...rest,
    getStep: vi.fn((sessionId: string, signal?: AbortSignal) =>
      reads++ === 0 ? opening(sessionId, signal) : later(sessionId, signal),
    ),
  };
}

const GRANT: AdventureEntryGrant = {
  adventureSlug: 'mend-bridge',
  decision: 'continue',
  sessionId: SESSION_ID,
  attempt: 1,
  requestId: 'req-1',
  openSession: null,
};

function renderRunner(api: StepRunnerApi, onComplete?: () => void) {
  return render(
    <MemoryRouter>
      <AdventureEntryContext.Provider value={GRANT}>
        <DjangoAdventureRunner
          childId="c1"
          adventureSlug="mend-bridge"
          backToMapHref="/island/c1"
          api={api}
          onComplete={onComplete}
        />
      </AdventureEntryContext.Provider>
    </MemoryRouter>,
  );
}

describe('DjangoAdventureRunner (LAI-0816)', () => {
  it('opens the attempt the entry gate granted and shows its step, starting nothing', async () => {
    const api = fakeApi();
    renderRunner(api);
    expect(screen.getByText(/loading your adventure/i)).not.toBeNull();
    expect(await screen.findByText('How many planks?')).not.toBeNull();
    expect(api.getStep).toHaveBeenCalledWith(SESSION_ID, expect.anything());
    expect(api.start).not.toHaveBeenCalled();
  });

  it('plays nothing and requests nothing without an entry decision (LAI-ADV-LIFECYCLE-01b)', async () => {
    const api = fakeApi();
    render(
      <MemoryRouter>
        <DjangoAdventureRunner
          childId="c1"
          adventureSlug="mend-bridge"
          backToMapHref="/island/c1"
          api={api}
        />
      </MemoryRouter>,
    );
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /could not open this adventure/i,
    );
    expect(api.start).not.toHaveBeenCalled();
    expect(api.getStep).not.toHaveBeenCalled();
  });

  it('plays nothing under a decision for another adventure', async () => {
    const api = fakeApi();
    render(
      <MemoryRouter>
        <AdventureEntryContext.Provider value={{ ...GRANT, adventureSlug: 'another-one' }}>
          <DjangoAdventureRunner
            childId="c1"
            adventureSlug="mend-bridge"
            backToMapHref="/island/c1"
            api={api}
          />
        </AdventureEntryContext.Provider>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('alert')).not.toBeNull();
    expect(api.getStep).not.toHaveBeenCalled();
  });

  it('sends the answer, shows only what the server decides, and fires onComplete once', async () => {
    const api = fakeApi();
    const onComplete = vi.fn();
    const user = userEvent.setup();
    renderRunner(api, onComplete);

    await screen.findByText('How many planks?');
    await user.type(screen.getByRole('spinbutton'), '3');
    await user.click(screen.getByRole('button', { name: /check|submit|answer|done/i }));

    expect(await screen.findByText('Well done, builder!')).not.toBeNull();
    expect(api.submitAnswer).toHaveBeenCalledWith(
      expect.any(String),
      'count',
      { kind: 'number-input', value: 3 },
      expect.stringMatching(/[0-9a-f-]{36}/),
    );
    expect(api.getStep).toHaveBeenCalled();
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
  });

  it('asks the server for a hint and shows the text it returns', async () => {
    const api = fakeApi();
    const user = userEvent.setup();
    renderRunner(api);
    await screen.findByText('How many planks?');
    await user.click(screen.getByRole('button', { name: /need a hint/i }));
    expect(await screen.findByText('Count the planks.')).not.toBeNull();
    expect(api.requestHint).toHaveBeenCalledWith(expect.any(String), 'count', 0);
  });

  it('shows a calm message, not a stack trace, when the server cannot be reached', async () => {
    renderRunner(fakeApi({ opening: vi.fn().mockRejectedValue(new Error('boom')) }));
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /could not open this adventure/i,
    );
    expect(screen.queryByText(/boom/)).toBeNull();
  });

  it('keeps the step and says so calmly when an answer fails to send', async () => {
    const api = fakeApi({ submitAnswer: vi.fn().mockRejectedValue(new Error('offline')) });
    const user = userEvent.setup();
    renderRunner(api);
    await screen.findByText('How many planks?');
    await user.type(screen.getByRole('spinbutton'), '3');
    await user.click(screen.getByRole('button', { name: /check|submit|answer|done/i }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/try that again/i);
    expect(screen.getByText('How many planks?')).not.toBeNull();
  });

  // LAI-NAV-01 (owner QA finding 6): the bridge step shows the bridge, and a wrong answer says so.
  it('draws the bridge a step asks about, with its missing planks marked', async () => {
    const api = fakeApi({
      opening: vi.fn().mockResolvedValue(
        read(
          viewJson({
            step: {
              id: 'count',
              type: 'NUMBER_INPUT',
              objectiveIds: ['count-10'],
              presentation: {
                kind: 'number-input',
                prompt: 'How many planks?',
                scene: { kind: 'bridge', planks: 9, missing: [0, 4, 7, 8] },
              },
              hasHints: true,
            },
          }),
          parseStepView,
        ),
      ),
    });
    const { container } = renderRunner(api);
    await screen.findByText('How many planks?');
    const picture = screen.getByRole('img', { name: /bridge over the water.*missing/i });
    expect(picture.textContent).not.toMatch(/\d/);
    expect(container.querySelectorAll('[data-slot="missing"]')).toHaveLength(4);
    expect(container.querySelectorAll('[data-slot="plank"]')).toHaveLength(5);
  });

  it('says "not quite yet" after a wrong answer, keeps the step, and clears on the next try', async () => {
    const api = fakeApi({
      submitAnswer: vi.fn().mockResolvedValue(
        read(
          verdictJson({
            correctness: 'INCORRECT',
            supportLevel: 1,
            action: 'RETRY',
            nextStepId: null,
            session: sessionJson(),
            completion: null,
          }),
          parseVerdict,
        ),
      ),
    });
    const user = userEvent.setup();
    renderRunner(api);
    await screen.findByText('How many planks?');
    await user.type(screen.getByRole('spinbutton'), '3');
    await user.click(screen.getByRole('button', { name: /check|submit|answer|done/i }));
    expect((await screen.findByRole('status')).textContent).toMatch(/not quite yet/i);
    expect(screen.getByText('How many planks?')).not.toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('continues past a world-change step once, so the adventure can finish (LAI-NAV-01)', async () => {
    const changeView = viewJson({
      step: {
        id: 'bridge-mended',
        type: 'WORLD_CHANGE',
        objectiveIds: [],
        presentation: { kind: 'world-change', text: 'The bridge is whole. The lanterns glow!' },
        hasHints: false,
      },
    });
    const api = fakeApi({ opening: vi.fn().mockResolvedValue(read(changeView, parseStepView)) });
    const onComplete = vi.fn();
    renderRunner(api, onComplete);
    expect(await screen.findByText('Well done, builder!')).not.toBeNull();
    expect(api.submitAnswer).toHaveBeenCalledTimes(1);
    expect(api.submitAnswer).toHaveBeenCalledWith(
      expect.any(String),
      'bridge-mended',
      { kind: 'world-change' },
      expect.any(String),
    );
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
  });

  it('offers "Try again" when continuing past a world-change step fails, and then finishes', async () => {
    const changeView = viewJson({
      step: {
        id: 'bridge-mended',
        type: 'WORLD_CHANGE',
        objectiveIds: [],
        presentation: { kind: 'world-change', text: 'The bridge is whole. The lanterns glow!' },
        hasHints: false,
      },
    });
    const submitAnswer = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(read(verdictJson(), parseVerdict));
    const api = fakeApi({
      opening: vi.fn().mockResolvedValue(read(changeView, parseStepView)),
      submitAnswer,
    });
    renderRunner(api);
    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(submitAnswer).toHaveBeenCalledTimes(1);
    await userEvent.click(retry);
    expect(await screen.findByText('Well done, builder!')).not.toBeNull();
    expect(submitAnswer).toHaveBeenCalledTimes(2);
  });

  /*
    BR19 (owner QA 2026-12-14, Explorer bridge): an adventure that ends without an authored
    COMPLETE step (the tide gate ends on its world change) finishes on the server, and the server
    then serves the COMPLETED session with `step: null`. That is a success, not an error.
  */
  describe('a finished session with no closing step (BR19)', () => {
    const finishedView = viewJson({
      session: sessionJson({ status: 'COMPLETED', currentStepId: 'complete' }),
      step: null,
      stepRevision: null,
      created: false,
    });
    const worldChangeStart = viewJson({
      step: {
        id: 'bridge-mended',
        type: 'WORLD_CHANGE',
        objectiveIds: [],
        presentation: { kind: 'world-change', text: 'The bridge is whole. The lanterns glow!' },
        hasHints: false,
      },
    });

    function renderAt(api: StepRunnerApi, onComplete?: () => void) {
      return render(
        <MemoryRouter>
          <AdventureEntryContext.Provider
            value={{ ...GRANT, adventureSlug: 'the-tide-gate-calculation' }}
          >
            <DjangoAdventureRunner
              childId="c1"
              adventureSlug="the-tide-gate-calculation"
              backToMapHref="/play/c1/place/welcome-harbor"
              backToMapLabel="Back to Welcome Harbor"
              api={api}
              onComplete={onComplete}
            />
          </AdventureEntryContext.Provider>
        </MemoryRouter>,
      );
    }

    async function expectCompletionCard() {
      expect(await screen.findByRole('heading', { name: /adventure complete/i })).not.toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByText(/could not open this adventure/i)).toBeNull();
      const back = screen.getByRole('link', { name: 'Back to Welcome Harbor' });
      expect(back.getAttribute('href')).toBe('/play/c1/place/welcome-harbor');
    }

    it('shows a completion card, not an error, after the last answer', async () => {
      const api = fakeApi({
        opening: vi.fn().mockResolvedValue(read(worldChangeStart, parseStepView)),
        getStep: vi.fn().mockResolvedValue(read(finishedView, parseStepView)),
        submitAnswer: vi.fn().mockResolvedValue(
          read(
            verdictJson({
              nextStepId: 'complete',
              session: sessionJson({ status: 'COMPLETED', currentStepId: 'complete' }),
              worldChangeKeys: ['BRIDGE_REPAIRED'],
            }),
            parseVerdict,
          ),
        ),
      });
      const onComplete = vi.fn();
      renderAt(api, onComplete);
      await expectCompletionCard();
      // The server's own completion: its authored reward message.
      expect(screen.getByText('You mended the bridge!')).not.toBeNull();
      await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    });

    it('shows a completion card when the session was already finished', async () => {
      const onComplete = vi.fn();
      renderAt(
        fakeApi({ opening: vi.fn().mockResolvedValue(read(finishedView, parseStepView)) }),
        onComplete,
      );
      await expectCompletionCard();
      await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    });

    it('keeps the success when reading the step after the finishing answer fails', async () => {
      const api = fakeApi({
        opening: vi.fn().mockResolvedValue(read(worldChangeStart, parseStepView)),
        getStep: vi.fn().mockRejectedValue(new Error('offline')),
        submitAnswer: vi.fn().mockResolvedValue(
          read(
            verdictJson({
              nextStepId: 'complete',
              session: sessionJson({ status: 'COMPLETED', currentStepId: 'complete' }),
            }),
            parseVerdict,
          ),
        ),
      });
      const onComplete = vi.fn();
      renderAt(api, onComplete);
      await expectCompletionCard();
      expect(screen.getByText('You mended the bridge!')).not.toBeNull();
      await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
      expect(api.submitAnswer).toHaveBeenCalledTimes(1);
    });

    it('still shows the error when an active session has no step to show', async () => {
      renderAt(
        fakeApi({
          opening: vi.fn().mockResolvedValue(read(viewJson({ step: null }), parseStepView)),
        }),
      );
      expect((await screen.findByRole('alert')).textContent).toMatch(
        /could not open this adventure/i,
      );
    });
  });
});
