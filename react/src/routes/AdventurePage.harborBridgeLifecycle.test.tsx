import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StepRunnerApi } from '../api/play/stepRunnerApi';
import { parseStepView, parseVerdict } from '../api/play/stepRunnerApi';
import { read } from '../api/parse';
import { SESSION_ID, sessionJson, viewJson } from '../test/stepRunnerFixtures';
import { entryFor } from '../test/adventureEntryFake';

/*
  QA-STAB-01 (LAI-12, KEcFgIgI BR19/BR20): the harbor bridge adventures, played through the real
  Adventure page, the real entry gate (LAI-ADV-LIFECYCLE-01b, #489) and the real Django runner
  (#480). Only the two network modules are faked: Django's entry API and its step runner API.

  Before this file the gate and the runner were tested apart, and the browser spec that joins them
  (react/e2e/acceptance/br-fix-harbor-bridge.spec.ts) is not run by CI.

  The URL is the one the harbor's broken-bridge spot builds (WorldActionPanel, `adventureEntryHref`
  with the 3D harbor as `returnTo`).
*/

const { getChildProfile, stepApi } = vi.hoisted(() => ({
  getChildProfile: vi.fn(),
  stepApi: { current: null as StepRunnerApi | null },
}));

vi.mock('../features/child-profile/api', () => ({ getChildProfile }));
vi.mock('../api/play/stepRunnerApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/play/stepRunnerApi')>()),
  stepRunnerApiFor: () => {
    if (!stepApi.current) throw new Error('no step runner fake for this test');
    return stepApi.current;
  },
}));
vi.mock('../features/adventures/lifecycle/entryApi', async (importOriginal) => {
  const { entryApiFake } = await import('../test/adventureEntryFake');
  return {
    ...(await importOriginal<typeof import('../features/adventures/lifecycle/entryApi')>()),
    createAdventureEntryApi: () => entryApiFake.api,
  };
});

import { entryApiFake } from '../test/adventureEntryFake';
import { AdventurePage } from './AdventurePage';

const CHILD = 'child-1';
const HARBOR = `/island/${CHILD}/explore/welcome-harbor`;

/** The adventure each band is given at the broken bridge (`resolveAdventureForAgeBand`). */
const BANDS = [
  { band: 'SPROUT', slug: 'three-planks-for-the-bridge' },
  { band: 'PATHFINDER', slug: 'repair-the-moonlight-bridge' },
  { band: 'EXPLORER', slug: 'the-tide-gate-calculation' },
] as const;

function harborLaunch(slug: string) {
  return `/island/${CHILD}/locations/pirate-builder-bay/adventures/${slug}?returnTo=${encodeURIComponent(HARBOR)}`;
}

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname}</output>;
}

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route
          path="/island/:childId/locations/:locationSlug/adventures/:templateSlug"
          element={<AdventurePage />}
        />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

/** The last step records BRIDGE_REPAIRED; the server then serves the session with `step: null`. */
function finishingApi(slug: string): StepRunnerApi {
  const session = (overrides: Record<string, unknown> = {}) =>
    sessionJson({ adventureSlug: slug, ...overrides });
  const lastStep = viewJson({
    session: session({ currentStepId: 'bridge-mended' }),
    step: {
      id: 'bridge-mended',
      type: 'WORLD_CHANGE',
      objectiveIds: [],
      presentation: { kind: 'world-change', text: 'The bridge is whole. The lanterns glow!' },
      hasHints: false,
    },
  });
  const finished = viewJson({
    session: session({ status: 'COMPLETED', currentStepId: 'complete' }),
    step: null,
    stepRevision: null,
    created: false,
  });
  let reads = 0;
  return {
    start: vi.fn().mockRejectedValue(new Error('the runner must not start a session')),
    getStep: vi.fn(async () => read(reads++ === 0 ? lastStep : finished, parseStepView)),
    submitAnswer: vi.fn().mockResolvedValue(
      read(
        {
          correctness: 'CORRECT',
          supportLevel: 0,
          action: 'ADVANCE',
          nextStepId: 'complete',
          replayed: false,
          session: session({ status: 'COMPLETED', currentStepId: 'complete' }),
          worldChangeKeys: ['BRIDGE_REPAIRED'],
          completion: {
            rewards: [
              { ruleId: 'r', message: 'You mended the bridge!', granted: true, newItemIds: [] },
            ],
            questsCompleted: [],
          },
        },
        parseVerdict,
      ),
    ),
    requestHint: vi.fn(),
  } as unknown as StepRunnerApi;
}

beforeEach(() => {
  vi.mocked(entryApiFake.api.get).mockClear();
  vi.mocked(entryApiFake.api.decide).mockClear();
  entryApiFake.sessionIdFor = () => SESSION_ID;
  stepApi.current = null;
});

describe.each(BANDS)('the harbor bridge through the entry gate ($band)', ({ band, slug }) => {
  beforeEach(() => {
    getChildProfile.mockResolvedValue({ id: CHILD, ageBand: band, aiEnabled: false });
  });

  it('a first play starts with no dialog and ends on the completion card, never the error', async () => {
    const api = finishingApi(slug);
    stepApi.current = api;
    renderAt(harborLaunch(slug));

    expect(await screen.findByRole('heading', { name: /adventure complete/i })).not.toBeNull();
    expect(screen.queryByText(/could not open this adventure/i)).toBeNull();
    expect(screen.getByText('You mended the bridge!')).not.toBeNull();
    // NEW: the gate asked nothing and started exactly one attempt, then the runner opened it.
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(entryApiFake.api.decide).toHaveBeenCalledTimes(1);
    expect(vi.mocked(entryApiFake.api.decide).mock.calls[0]?.[0]).toBe(slug);
    expect(vi.mocked(entryApiFake.api.decide).mock.calls[0]?.[1]).toBe('start');
    expect(api.start).not.toHaveBeenCalled();
    expect(api.submitAnswer).toHaveBeenCalledTimes(1);
  });

  it('the way back after finishing is the 3D harbor, named as such', async () => {
    stepApi.current = finishingApi(slug);
    renderAt(harborLaunch(slug));
    await screen.findByRole('heading', { name: /adventure complete/i });
    const links = screen.getAllByRole('link', { name: 'Back to Welcome Harbor' });
    for (const link of links) expect(link).toHaveAttribute('href', HARBOR);
    await userEvent.click(links[links.length - 1]!);
    expect(screen.getByTestId('where').textContent).toBe(HARBOR);
  });

  it('reopening a finished bridge offers Play Again or Go Back, not the error', async () => {
    vi.mocked(entryApiFake.api.get).mockResolvedValueOnce(entryFor(slug, 'COMPLETED'));
    renderAt(harborLaunch(slug));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Play Again' })).not.toBeNull();
    const goBack = within(dialog).getByRole('button', { name: 'Go Back' });
    expect(screen.queryByText(/could not open this adventure/i)).toBeNull();

    // Go Back changes nothing on the server and returns to the harbor.
    await userEvent.click(goBack);
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe(HARBOR));
    expect(entryApiFake.api.decide).not.toHaveBeenCalled();
  });
});
