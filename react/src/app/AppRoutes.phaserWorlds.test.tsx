import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from './AppRoutes';

/**
 * Owner decision D2 (2026-12-08): the Phaser "from above" views come off child navigation, but
 * their URLs still resolve (bookmarks, tests, the ADR-020 parity gates). The pages are stubbed:
 * this pins the route table, not Phaser.
 */
vi.mock('../features/auth/RequireParent', () => ({
  RequireParent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
const stub = (name: string) => () => <p data-testid="world-page">{name}</p>;
vi.mock('../routes/PirateBuilderBayWorldPage', () => ({
  PirateBuilderBayWorldPage: stub('pirate-builder-bay'),
}));
vi.mock('../routes/WonderwildForestWorldPage', () => ({
  WonderwildForestWorldPage: stub('wonderwild-forest'),
}));
vi.mock('../routes/StorykeeperCastleWorldPage', () => ({
  StorykeeperCastleWorldPage: stub('storykeeper-castle'),
}));
vi.mock('../routes/FossilRidgeCampWorldPage', () => ({
  FossilRidgeCampWorldPage: stub('fossil-ridge-camp'),
}));
vi.mock('../routes/CastleWritingRoomWorldPage', () => ({
  CastleWritingRoomWorldPage: stub('castle-writing-room'),
}));
vi.mock('../routes/BoltsWorkshopWorldPage', () => ({
  BoltsWorkshopWorldPage: stub('bolts-workshop'),
}));
vi.mock('../routes/ThreeSandboxWorldPage', () => ({
  ThreeSandboxWorldPage: stub('three-sandbox'),
}));

describe('D2: the Phaser world URLs still resolve', () => {
  it.each([
    'pirate-builder-bay',
    'wonderwild-forest',
    'storykeeper-castle',
    'fossil-ridge-camp',
    'castle-writing-room',
    'bolts-workshop',
    'three-sandbox',
  ])('/island/:childId/world/%s', async (slug) => {
    render(
      <MemoryRouter initialEntries={[`/island/child-1/world/${slug}`]}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByTestId('world-page')).toHaveTextContent(slug);
  });
});
