import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { listSessions, getOwnedItems } = vi.hoisted(() => ({
  listSessions: vi.fn(),
  getOwnedItems: vi.fn(),
}));

vi.mock('../features/adventures/api', async () => ({
  ...(await vi.importActual<Record<string, unknown>>('../features/adventures/api')),
  listSessions,
}));
vi.mock('../features/rewards/api', async () => ({
  ...(await vi.importActual<Record<string, unknown>>('../features/rewards/api')),
  getOwnedItems,
}));
vi.mock('../features/parent-dashboard/analyticsApi', () => ({
  fetchLearningHistory: vi.fn().mockResolvedValue(undefined),
}));

import { AdventureLog } from './AdventureLog';
import { ISLAND_COLLECTIBLE_SETS, ISLAND_ITEMS } from '../features/rewards/content';

function renderLog() {
  return render(
    <MemoryRouter initialEntries={['/island/child-1/log']}>
      <Routes>
        <Route path="/island/:childId/log" element={<AdventureLog />} />
      </Routes>
    </MemoryRouter>,
  );
}

function entry(itemId: string, category: string, setId: string | null = null) {
  return {
    itemId,
    displayName: `Name of ${itemId}`,
    description: `About ${itemId}`,
    category,
    setId,
    grantedAt: '2026-12-01T10:00:00Z',
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  listSessions.mockResolvedValue([]);
  getOwnedItems.mockResolvedValue({ items: [], truncated: false });
});

describe('the Treasures page: collection on the adventure log (AP-07)', () => {
  it('reads this child’s own items from the server', async () => {
    renderLog();
    expect(await screen.findByText(/No treasures yet/)).toBeInTheDocument();
    expect(getOwnedItems).toHaveBeenCalledWith('child-1');
  });

  it('shows keepsakes, loose treasures and quest items in their own groups', async () => {
    getOwnedItems.mockResolvedValue({
      items: [entry('medal', 'KEEPSAKE'), entry('hat', 'COSMETIC'), entry('map', 'QUEST_ITEM')],
      truncated: false,
    });
    renderLog();
    expect(await screen.findByText('You have found 3 treasures.')).toBeInTheDocument();
    for (const [group, name] of [
      ['Keepsakes', 'Name of medal'],
      ['Treasures', 'Name of hat'],
      ['Quest items', 'Name of map'],
    ] as const) {
      const heading = screen.getByRole('heading', { name: group });
      expect(within(heading.parentElement!).getByText(name)).toBeInTheDocument();
    }
  });

  it('shows an authored set as "N of M found", counting only items a child can see', async () => {
    const set = ISLAND_COLLECTIBLE_SETS[0]!;
    const visible = set.itemIds.filter(
      (id) => !ISLAND_ITEMS.find((item) => item.id === id)?.hidden,
    );
    getOwnedItems.mockResolvedValue({
      items: [entry(visible[0]!, 'COLLECTIBLE', set.id)],
      truncated: false,
    });
    renderLog();
    expect(await screen.findByText(set.displayName)).toBeInTheDocument();
    expect(screen.getByText(`1 of ${visible.length} found`)).toBeInTheDocument();
  });

  it('says when the list is only the newest treasures', async () => {
    getOwnedItems.mockResolvedValue({ items: [entry('hat', 'COSMETIC')], truncated: true });
    renderLog();
    expect(await screen.findByText(/You have even more/)).toBeInTheDocument();
  });

  it('a collection that fails to load leaves the adventure log working', async () => {
    getOwnedItems.mockRejectedValue(new Error('offline'));
    renderLog();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /could not open your treasure chest/,
    );
    expect(await screen.findByText(/No adventures yet/)).toBeInTheDocument();
  });

  it('never shows XP, coins, levels, streaks or "missing" counts', async () => {
    getOwnedItems.mockResolvedValue({
      items: [entry('medal', 'KEEPSAKE'), entry('hat', 'COSMETIC')],
      truncated: false,
    });
    const { container } = renderLog();
    await screen.findByText('You have found 2 treasures.');
    expect(container.textContent).not.toMatch(/\b(xp|coins?|level|streak|missing)\b/i);
  });
});
