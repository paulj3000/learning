import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getChildProfile, recordArrival } = vi.hoisted(() => ({
  getChildProfile: vi.fn(),
  recordArrival: vi.fn(),
}));

vi.mock('../features/child-profile/api', () => ({ getChildProfile }));
vi.mock('../features/worlds/api', () => ({ recordArrival }));
vi.mock('../features/adventures/api', () => ({ listAllWorldChanges: vi.fn(async () => []) }));
vi.mock('../features/catalog/availabilityApi', () => ({
  loadCatalogSnapshot: vi.fn(async () => null),
}));

import { WorldHubPage } from './WorldHubPage';

function renderHub(worldSlug: string) {
  return render(
    <MemoryRouter initialEntries={[`/island/child-1/worlds/${worldSlug}`]}>
      <Routes>
        <Route path="/island/:childId/worlds/:worldSlug" element={<WorldHubPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

/**
 * LAI-15 (D-NAV-16): the Realm hub's ways out are the shared standard exits only. The page's own
 * "Back to Realms" link led to the same page as "Leave island", so it was removed.
 */
async function expectOnlyStandardExits() {
  const row = await screen.findByRole('list', { name: 'Ways back' });
  const labels = within(row)
    .getAllByRole('button')
    .map((button) => button.textContent);
  expect(labels).toEqual(['Back to Welcome Harbor', 'Leave island']);
  expect(screen.queryByRole('link', { name: /Back to Realms/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Back to the map/ })).not.toBeInTheDocument();
}

beforeEach(() => {
  vi.clearAllMocks();
  getChildProfile.mockResolvedValue({ id: 'child-1', ageBand: 'PATHFINDER' });
});

describe('WorldHubPage ways out', () => {
  it('an unknown Realm says so and offers only the standard exits', async () => {
    renderHub('no-such-realm');
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not find that Realm.');
    await expectOnlyStandardExits();
  });

  it('a Realm the child has not reached offers only the standard exits', async () => {
    recordArrival.mockResolvedValue({ arrived: false });
    renderHub('creature-care-cove');
    await screen.findByText(/The little boat at the end of the dock is not ready yet/);
    await expectOnlyStandardExits();
  });

  it('a failed load is calm and offers only the standard exits', async () => {
    getChildProfile.mockRejectedValue(new Error('network'));
    renderHub('creature-care-cove');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong on the way there.',
    );
    await expectOnlyStandardExits();
  });
});
