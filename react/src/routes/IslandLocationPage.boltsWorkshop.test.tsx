import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { listAllWorldChanges, getChildProfile, placeArea } = vi.hoisted(() => ({
  listAllWorldChanges: vi.fn(),
  getChildProfile: vi.fn(),
  placeArea: vi.fn(() => null as null | { regionId: string; title: string; available: boolean }),
}));

vi.mock('../features/adventures/api', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('../features/adventures/api');
  return { ...actual, listAllWorldChanges };
});
vi.mock('../features/child-profile/api', () => ({ getChildProfile }));
// The server's answer: Django lists the Place's 3D Area only for a child it lets in (#318).
vi.mock('../features/region-play/usePlaceArea', () => ({ usePlaceArea: placeArea }));

import { IslandLocationPage } from './IslandLocationPage';
import type { AgeBandValue } from '../features/child-profile/constants';

/**
 * LAI-NAV-04B, Bolt's Workshop's routes by age band (owner decisions D1 option B and (b),
 * 2026-12-08):
 * - the 3D workshop is offered only when Django lists its Area for this child, which it does for
 *   an unlocked Pathfinder or Explorer and never for a Sprout or a locked child;
 * - the Phaser walk-in stays for every band until the 3D workshop passes its tests (a temporary,
 *   Bolt's-only exception, removed for Pathfinders and Explorers in a separate change);
 * - Sprouts keep today's route, with no 3D entry and no locked tease (ADR-008).
 */

const ROBOT_RESCUE = [{ changeKey: 'ROBOT_RESCUE_COMPLETE' }];
const OPEN = { regionId: 'bolts-workshop', title: "Bolt's Workshop", available: true };

function renderWorkshop(ageBand: AgeBandValue, serverArea: typeof OPEN | null) {
  placeArea.mockReturnValue(serverArea);
  getChildProfile.mockResolvedValue({
    id: 'child-1',
    nickname: 'Robin',
    ageBand,
    interests: [],
    avatarKey: 'fox',
  });
  listAllWorldChanges.mockResolvedValue(ROBOT_RESCUE);
  return render(
    <MemoryRouter initialEntries={['/island/child-1/locations/bolts-workshop']}>
      <Routes>
        <Route path="/island/:childId/locations/:locationSlug" element={<IslandLocationPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const phaserWalkIn = () => screen.findByRole('link', { name: 'Try exploring the workshop (new!)' });
const threeD = () => screen.queryByRole('link', { name: "Explore Bolt's Workshop" });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Bolt's Workshop routes, by age band (D1 option B)", () => {
  it.each(['PATHFINDER', 'EXPLORER'] as const)(
    'an unlocked %s gets the 3D workshop the server lists, and keeps the Phaser walk-in',
    async (band) => {
      renderWorkshop(band, OPEN);
      expect(await phaserWalkIn()).toHaveAttribute('href', '/island/child-1/world/bolts-workshop');
      expect(threeD()).toHaveAttribute('href', '/island/child-1/explore/bolts-workshop');
      expect(placeArea).toHaveBeenCalledWith('child-1', 'bolts-workshop');
    },
  );

  it.each(['PATHFINDER', 'EXPLORER'] as const)(
    'a %s the server keeps out sees no 3D entry and no locked tease',
    async (band) => {
      renderWorkshop(band, null);
      expect(await phaserWalkIn()).toBeInTheDocument();
      expect(threeD()).toBeNull();
      expect(screen.queryByText(/locked|not open yet|coming soon/i)).toBeNull();
    },
  );

  it("a Sprout keeps today's route: the Phaser walk-in, no 3D entry, no locked tease", async () => {
    // The Area is for Pathfinders and Explorers, so Django never lists it for a Sprout.
    renderWorkshop('SPROUT', null);
    expect(await phaserWalkIn()).toHaveAttribute('href', '/island/child-1/world/bolts-workshop');
    expect(threeD()).toBeNull();
    expect(screen.queryByText(/locked|not open yet|coming soon/i)).toBeNull();
  });

  it('the page adds no age band rule of its own: the 3D entry follows the server alone', async () => {
    // If Django ever lists it for a band (an owner decision there), the page follows.
    renderWorkshop('SPROUT', OPEN);
    expect(await phaserWalkIn()).toBeInTheDocument();
    expect(threeD()).toHaveAttribute('href', '/island/child-1/explore/bolts-workshop');
  });
});
