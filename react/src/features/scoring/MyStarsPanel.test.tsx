import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { enabledSummary } from './fixtures';
import type { ScoringSummary } from './types';

const getScoringSummary = vi.fn<(childId: string) => Promise<ScoringSummary>>();
vi.mock('./api', () => ({ getScoringSummary: (id: string) => getScoringSummary(id) }));

const { MyStarsPanel } = await import('./MyStarsPanel');

const NOT_FOR_CHILDREN =
  /\bXP\b|\blevel\b|\bcoins?\b|Learning Point|best visit|\btotal\b|\bnext\b|\brank\b|treasure found/i;

function withShelves(): ScoringSummary {
  return enabledSummary({
    achievements: [
      { itemId: 'i', displayName: 'Lava Jumper', description: 'Bold.', acquiredAt: 'x' },
    ],
    trophies: [{ setId: 's', displayName: 'Crystal Collector', itemId: 'i2', acquiredAt: 'x' }],
  });
}

beforeEach(() => {
  getScoringSummary.mockReset();
  getScoringSummary.mockResolvedValue(withShelves());
});

const props = { childId: 'c1', scopeKey: 'treasure-rush-cove', enabled: true } as const;

describe('MyStarsPanel', () => {
  it('renders nothing and reads nothing while scoring is off', () => {
    const { container } = render(<MyStarsPanel {...props} enabled={false} ageBand="EXPLORER" />);
    expect(container).toBeEmptyDOMElement();
    expect(getScoringSummary).not.toHaveBeenCalled();
  });

  it('is closed by default: a button only, no request, nothing pops up', () => {
    render(<MyStarsPanel {...props} ageBand="SPROUT" />);
    const button = screen.getByRole('button', { name: 'My stars' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('region', { name: 'My stars' })).toBeNull();
    expect(getScoringSummary).not.toHaveBeenCalled();
  });

  it('opens on the child choice, reads fresh each time, and closes with the button or Escape', async () => {
    const user = userEvent.setup();
    render(<MyStarsPanel {...props} ageBand="PATHFINDER" />);
    await user.click(screen.getByRole('button', { name: 'My stars' }));
    expect(await screen.findByText('2 of 3')).toBeInTheDocument();
    expect(getScoringSummary).toHaveBeenCalledTimes(1);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('region')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'My stars' }));
    await screen.findByText('2 of 3');
    expect(getScoringSummary).toHaveBeenCalledTimes(2);
    await user.click(screen.getByRole('button', { name: 'Close my stars' }));
    expect(screen.queryByRole('region', { name: 'My stars' })).toBeNull();
  });

  it('shows a Sprout pictures only: no digit anywhere in the panel', async () => {
    const user = userEvent.setup();
    render(<MyStarsPanel {...props} ageBand="SPROUT" />);
    await user.click(screen.getByRole('button', { name: 'My stars' }));
    const panel = await screen.findByRole('region', { name: 'My stars' });
    await screen.findByRole('img');
    expect(panel.textContent).not.toMatch(/\d/);
    expect(screen.getByRole('img').getAttribute('aria-label')).not.toMatch(/\d/);
    expect(panel.textContent).not.toMatch(NOT_FOR_CHILDREN);
    expect(screen.queryByText('Lava Jumper')).toBeNull();
  });

  it('defaults to the Sprout view when no age band is given: no digit anywhere', async () => {
    const user = userEvent.setup();
    render(<MyStarsPanel {...props} />);
    await user.click(screen.getByRole('button', { name: 'My stars' }));
    const panel = await screen.findByRole('region', { name: 'My stars' });
    await screen.findByRole('img');
    expect(panel.textContent).not.toMatch(/\d/);
    expect(screen.getByRole('img').getAttribute('aria-label')).not.toMatch(/\d/);
    expect(screen.queryByText('Lava Jumper')).toBeNull();
  });

  it('shows a Pathfinder "2 of 3" read aloud and no shelves', async () => {
    const user = userEvent.setup();
    render(<MyStarsPanel {...props} ageBand="PATHFINDER" />);
    await user.click(screen.getByRole('button', { name: 'My stars' }));
    expect(await screen.findByRole('img', { name: 'You found 2 of 3 stars' })).toBeInTheDocument();
    expect(screen.queryByText('Lava Jumper')).toBeNull();
    expect(screen.getByRole('region', { name: 'My stars' }).textContent).not.toMatch(
      NOT_FOR_CHILDREN,
    );
  });

  it('shows an Explorer stars plus keepsakes and trophies, still no points or levels', async () => {
    const user = userEvent.setup();
    render(<MyStarsPanel {...props} ageBand="EXPLORER" />);
    await user.click(screen.getByRole('button', { name: 'My stars' }));
    expect(await screen.findByText('2 of 3')).toBeInTheDocument();
    expect(screen.getByText('Lava Jumper')).toBeInTheDocument();
    expect(screen.getByText('Crystal Collector')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'My stars' }).textContent).not.toMatch(
      NOT_FOR_CHILDREN,
    );
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('shows only the current area, never another area or a personal best', async () => {
    getScoringSummary.mockResolvedValue(
      enabledSummary({
        adventures: [
          ...enabledSummary().adventures,
          {
            scopeKey: 'firepeak',
            xp: 9,
            learningPoints: 9,
            coins: 9,
            stars: 1,
            maxStars: 3,
            personalBest: { xpInOneVisit: 9 },
          },
        ],
      }),
    );
    const user = userEvent.setup();
    render(<MyStarsPanel {...props} ageBand="EXPLORER" />);
    await user.click(screen.getByRole('button', { name: 'My stars' }));
    await screen.findByText('2 of 3');
    expect(screen.queryByText(/Firepeak/i)).toBeNull();
    expect(screen.getByRole('region', { name: 'My stars' }).textContent).not.toMatch(/best/i);
  });

  it('shows a kind empty state for an area with no stars yet, with no number for a Sprout', async () => {
    const user = userEvent.setup();
    render(<MyStarsPanel {...props} scopeKey="elsewhere" ageBand="SPROUT" />);
    await user.click(screen.getByRole('button', { name: 'My stars' }));
    expect(await screen.findByText(/find your first star/)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'My stars' }).textContent).not.toMatch(/\d/);
  });

  it('shows a calm message when the read fails, and never an error code', async () => {
    getScoringSummary.mockRejectedValue(new TypeError('secret internals'));
    const user = userEvent.setup();
    render(<MyStarsPanel {...props} ageBand="SPROUT" />);
    await user.click(screen.getByRole('button', { name: 'My stars' }));
    expect(await screen.findByText(/resting/)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'My stars' }).textContent).not.toMatch(
      /secret|error|fail/i,
    );
  });

  it('closes quietly if scoring turns out to be off for the child', async () => {
    getScoringSummary.mockResolvedValue({ enabled: false, contractVersion: 1 });
    const user = userEvent.setup();
    render(<MyStarsPanel {...props} ageBand="SPROUT" />);
    await user.click(screen.getByRole('button', { name: 'My stars' }));
    await waitFor(() => expect(getScoringSummary).toHaveBeenCalled());
    expect(screen.getByRole('region', { name: 'My stars' }).textContent).toBe('');
  });
});
