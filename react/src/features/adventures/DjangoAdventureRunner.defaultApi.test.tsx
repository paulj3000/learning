import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { parseStepView, type StepRunnerApi } from '../../api/play/stepRunnerApi';
import { read } from '../../api/parse';
import { SESSION_ID, viewJson } from '../../test/stepRunnerFixtures';
import { AdventureEntryContext } from './lifecycle/AdventureEntryContext';

const GRANT = {
  adventureSlug: 'mend-bridge',
  decision: 'continue' as const,
  sessionId: SESSION_ID,
  attempt: 1,
  requestId: 'req-1',
  openSession: null,
};

/**
 * Owner QA 2026-11-15 (critical): choosing "Help Pip carry planks to the bridge" on the signpost
 * opened the Adventure page, which looped forever. The session hook built its default API client
 * as a default parameter, a new object every render, so its start effect re-ran on every render
 * it caused. The page renders the runner without an `api`, exactly as here.
 */

// LAI-ADV-LIFECYCLE-01b: the runner opens the gate's attempt with `getStep`; it never starts one.
const getStep = vi.fn();
const stepRunnerApiFor = vi.fn((_childId: string): StepRunnerApi => ({
  start: vi.fn(),
  getStep,
  submitAnswer: vi.fn(),
  requestHint: vi.fn(),
}));

vi.mock('../../api/play/stepRunnerApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/play/stepRunnerApi')>()),
  stepRunnerApiFor: (childId: string) => stepRunnerApiFor(childId),
}));

const { DjangoAdventureRunner } = await import('./DjangoAdventureRunner');

afterEach(() => {
  getStep.mockReset();
  stepRunnerApiFor.mockClear();
});

describe('DjangoAdventureRunner with the build’s own API', () => {
  it('opens the adventure once, not on every render', async () => {
    getStep.mockResolvedValue(read(viewJson(), parseStepView));
    const { rerender } = render(
      <MemoryRouter>
        <AdventureEntryContext.Provider value={GRANT}>
          <DjangoAdventureRunner
            childId="c1"
            adventureSlug="mend-bridge"
            backToMapHref="/island/c1"
          />
        </AdventureEntryContext.Provider>
      </MemoryRouter>,
    );
    expect(await screen.findByText('How many planks?')).not.toBeNull();
    // A parent re-render (the layout, the router) must not restart it either.
    rerender(
      <MemoryRouter>
        <AdventureEntryContext.Provider value={GRANT}>
          <DjangoAdventureRunner
            childId="c1"
            adventureSlug="mend-bridge"
            backToMapHref="/island/c1"
          />
        </AdventureEntryContext.Provider>
      </MemoryRouter>,
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(getStep).toHaveBeenCalledTimes(1);
    expect(stepRunnerApiFor).toHaveBeenCalledTimes(1);
  });
});
