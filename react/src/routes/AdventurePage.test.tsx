import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getChildProfile } = vi.hoisted(() => ({ getChildProfile: vi.fn() }));

vi.mock('../features/child-profile/api', () => ({ getChildProfile }));
// The runner owns the session; here only where its finish link points matters.
vi.mock('../features/adventures/DjangoAdventureRunner', () => ({
  DjangoAdventureRunner: ({
    backToMapHref,
    backToMapLabel,
  }: Record<string, string | undefined>) => (
    <a href={backToMapHref} data-runner="django">
      {backToMapLabel ?? 'Back to the map'}
    </a>
  ),
}));
vi.mock('../features/adventures/AdventureRunner', () => ({
  AdventureRunner: ({ backToMapHref, coopSessionId }: Record<string, string | undefined>) => (
    <a href={backToMapHref} data-runner="classic" data-coop={coopSessionId}>
      Back to the map
    </a>
  ),
}));

// LAI-ADV-LIFECYCLE-01b: the page opens every solo adventure through the entry gate.
vi.mock('../features/adventures/lifecycle/entryApi', async (importOriginal) => {
  const { entryApiFake } = await import('../test/adventureEntryFake');
  return {
    ...(await importOriginal<typeof import('../features/adventures/lifecycle/entryApi')>()),
    createAdventureEntryApi: () => entryApiFake.api,
  };
});

import { AdventurePage } from './AdventurePage';
import { entryApiFake, entryFor } from '../test/adventureEntryFake';

/** ADR-041's return flow: an Adventure begun from a 3D Area ends back in it. */

const CHILD = 'child-1';
const ADVENTURE =
  '/island/child-1/locations/pirate-builder-bay/adventures/repair-the-moonlight-bridge';

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route
          path="/island/:childId/locations/:locationSlug/adventures/:templateSlug"
          element={<AdventurePage />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  getChildProfile.mockResolvedValue({ id: CHILD, ageBand: 'PATHFINDER', aiEnabled: false });
});

describe('the finish link', () => {
  it('goes back to the 3D Area the Adventure was begun in', async () => {
    const back = `/island/${CHILD}/explore/treasure-rush-cove`;
    renderAt(`${ADVENTURE}?returnTo=${encodeURIComponent(back)}`);
    // LAI-NAV-04 (D1-R): a registered 3D Area is named.
    const link = await screen.findByRole('link', { name: 'Back to Treasure Cove' });
    expect(link).toHaveAttribute('href', back);
  });

  it('goes back to the Place without one', async () => {
    renderAt(ADVENTURE);
    const link = await screen.findByRole('link', { name: 'Back to Pirate Builder Bay' });
    expect(link).toHaveAttribute('href', `/island/${CHILD}/locations/pirate-builder-bay`);
  });

  it.each([
    'https://example.com/',
    '/island/someone-else/explore/treasure-rush-cove',
    `/island/${CHILD}/log`,
  ])('ignores an unsafe return path (%s)', async (value) => {
    renderAt(`${ADVENTURE}?returnTo=${encodeURIComponent(value)}`);
    const link = await screen.findByRole('link', { name: 'Back to Pirate Builder Bay' });
    expect(link).toHaveAttribute('href', `/island/${CHILD}/locations/pirate-builder-bay`);
  });
});

describe('which runner plays it (Django is the only backend)', () => {
  it('plays a solo adventure through the Django step runner', async () => {
    renderAt(ADVENTURE);
    const link = await screen.findByRole('link', { name: 'Back to Pirate Builder Bay' });
    expect(link).toHaveAttribute('data-runner', 'django');
  });

  it('keeps a co-op launch on the classic runner, which owns co-op play', async () => {
    renderAt(`${ADVENTURE}?coop=coop-1`);
    const link = await screen.findByRole('link', { name: 'Back to the map' });
    expect(link).toHaveAttribute('data-runner', 'classic');
    expect(link).toHaveAttribute('data-coop', 'coop-1');
  });
});

/**
 * PB08 (owner QA 2026-12-16): the place page's "Play ... again" link goes straight to the
 * adventure route, so the replay must meet the shared Play Again / Go Back gate there. It never
 * starts, and never mounts the runner, before the child chooses.
 */
describe('replaying a finished adventure from the place page link (PB08)', () => {
  it('asks Play again or Go back first and starts nothing', async () => {
    const slug = 'repair-the-moonlight-bridge';
    vi.mocked(entryApiFake.api.decide).mockClear();
    vi.mocked(entryApiFake.api.get).mockResolvedValueOnce(entryFor(slug, 'COMPLETED'));
    renderAt(ADVENTURE);
    expect(await screen.findByRole('button', { name: /play again/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /go back/i })).toBeInTheDocument();
    expect(document.querySelector('[data-runner]')).toBeNull();
    expect(entryApiFake.api.decide).not.toHaveBeenCalled();
  });
});
