import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DjangoAdventureRunner } from './DjangoAdventureRunner';
import type { StepRunnerApi } from '../../api/play/stepRunnerApi';
import { parseStepView } from '../../api/play/stepRunnerApi';
import { read } from '../../api/parse';
import { viewJson } from '../../test/stepRunnerFixtures';
import { IslandExitProvider, StandardExitControls } from '../portal/exit';

/*
  LAI-NAV-16 (D-NAV-16, LAI 01): a child can leave a Pirate Builder Bay adventure halfway through,
  by any standard exit, without answering first. Nothing is sent for the step on screen (the
  server keeps the session where it is, and starting again resumes it: Django's
  test_starting_again_resumes_the_same_session), and coming back shows that same step.
*/

const CHILD = 'child-1';
const BAY_3D = `/island/${CHILD}/explore/pirate-builder-bay`;
const ADVENTURE = `/island/${CHILD}/locations/pirate-builder-bay/adventures/the-tide-gate-calculation`;

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function fakeApi(): StepRunnerApi {
  const halfway = read(viewJson(), parseStepView);
  return {
    start: vi.fn().mockResolvedValue(halfway),
    getStep: vi.fn().mockResolvedValue(halfway),
    submitAnswer: vi.fn(),
    requestHint: vi.fn(),
  };
}

function renderAdventure(api: StepRunnerApi) {
  return render(
    <MemoryRouter initialEntries={[`${ADVENTURE}?returnTo=${encodeURIComponent(BAY_3D)}`]}>
      <IslandExitProvider childId={CHILD}>
        <StandardExitControls />
        <Routes>
          <Route
            path="/island/:childId/locations/:locationSlug/adventures/:templateSlug"
            element={
              <DjangoAdventureRunner
                childId={CHILD}
                adventureSlug="the-tide-gate-calculation"
                backToMapHref={BAY_3D}
                api={api}
              />
            }
          />
          <Route path="*" element={<Where />} />
        </Routes>
      </IslandExitProvider>
    </MemoryRouter>,
  );
}

describe('leaving a bay adventure halfway (D-NAV-16)', () => {
  for (const exit of ['Back to Pirate Builder Bay', 'Back to Welcome Harbor', 'Leave island']) {
    it(`"${exit}" leaves at once, with nothing to answer and no answer sent`, async () => {
      const api = fakeApi();
      const user = userEvent.setup();
      renderAdventure(api);
      await screen.findByText('How many planks?');
      // Halfway through typing an answer, the child decides to go.
      await user.type(screen.getByRole('spinbutton'), '1');
      await user.click(screen.getByRole('button', { name: exit }));
      await waitFor(() => expect(screen.getByTestId('where')).toBeInTheDocument());
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(api.submitAnswer).not.toHaveBeenCalled();
    });
  }

  it('the step back returns to the 3D bay, and coming back shows the same step', async () => {
    const api = fakeApi();
    const user = userEvent.setup();
    const first = renderAdventure(api);
    await screen.findByText('How many planks?');
    await user.click(screen.getByRole('button', { name: 'Back to Pirate Builder Bay' }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe(BAY_3D));
    first.unmount();

    renderAdventure(api);
    expect(await screen.findByText('How many planks?')).toBeInTheDocument();
    expect(api.start).toHaveBeenCalledTimes(2);
    expect(api.submitAnswer).not.toHaveBeenCalled();
  });
});
