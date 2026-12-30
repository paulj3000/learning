import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { awardEntry, enabledSummary } from './fixtures';
import { AdventureResults } from './AdventureResults';
import { ProgressionSummary } from './ProgressionSummary';
import { ScoreNotification } from './ScoreNotification';
import { childAwardLine, starsText } from './presentation';
import type { ScoringSummary } from './types';

const NOT_FOR_CHILDREN =
  /\bXP\b|\blevel\b|\bcoins?\b|Learning Point|best visit|\btotal\b|\bnext\b|\brank\b|treasure found/i;

function withAchievements(): ScoringSummary {
  return enabledSummary({
    achievements: [
      { itemId: 'i', displayName: 'Lava Jumper', description: 'Bold.', acquiredAt: 'x' },
    ],
    trophies: [{ setId: 's', displayName: 'Crystal Collector', itemId: 'i2', acquiredAt: 'x' }],
  });
}

describe('starsText by age band', () => {
  it('gives a Sprout pictures only: nothing visible, no digit spoken', () => {
    for (const [stars, max] of [
      [0, 3],
      [2, 3],
      [3, 3],
    ] as const) {
      const t = starsText(stars, max, 'SPROUT');
      expect(t.visible).toBeNull();
      expect(t.spoken).not.toMatch(/\d/);
    }
    expect(starsText(0, 3, 'SPROUT').spoken).toMatch(/Keep exploring/);
    expect(starsText(3, 3, 'SPROUT').spoken).toMatch(/all the stars/);
  });

  it('gives a Pathfinder and an Explorer "2 of 3", visible and spoken', () => {
    for (const band of ['PATHFINDER', 'EXPLORER'] as const) {
      expect(starsText(2, 3, band)).toEqual({
        visible: '2 of 3',
        spoken: 'You found 2 of 3 stars',
      });
    }
  });

  it('clamps stars so a number is never above the maximum or below zero', () => {
    expect(starsText(9, 3, 'PATHFINDER').visible).toBe('3 of 3');
    expect(starsText(-4, 3, 'PATHFINDER').visible).toBe('0 of 3');
  });
});

describe('childAwardLine', () => {
  it('announces stars only, never XP, coins or Learning Points', () => {
    for (const currency of ['XP', 'COINS', 'LEARNING_POINTS'] as const) {
      expect(childAwardLine(awardEntry({ currency }), 'EXPLORER')).toBeNull();
    }
    expect(childAwardLine(awardEntry({ currency: 'STAR', amount: 1 }), 'SPROUT')).toBe(
      'You found a new star!',
    );
    expect(childAwardLine(awardEntry({ currency: 'STAR', amount: 1 }), 'EXPLORER')).toBe('+1 star');
  });

  it('never celebrates a correction or a non-positive amount', () => {
    expect(
      childAwardLine(
        awardEntry({ currency: 'STAR', entryKind: 'CORRECTION', amount: -1 }),
        'EXPLORER',
      ),
    ).toBeNull();
    expect(childAwardLine(awardEntry({ currency: 'STAR', amount: 0 }), 'EXPLORER')).toBeNull();
  });

  it('shows a Sprout no number in a star toast', () => {
    render(
      <ScoreNotification
        pending={[]}
        confirmed={[{ award: awardEntry({ currency: 'STAR', amount: 2 }), pendingId: null }]}
        ageBand="SPROUT"
      />,
    );
    expect(screen.getByRole('status').textContent).not.toMatch(/\d/);
  });

  it('treats a missing band as a Sprout', () => {
    render(
      <ScoreNotification
        pending={[]}
        confirmed={[{ award: awardEntry({ currency: 'STAR', amount: 2 }), pendingId: null }]}
      />,
    );
    expect(screen.getByRole('status').textContent).toBe('You found a new star!');
  });

  it('shows nothing for an XP or coin award to any band', () => {
    for (const band of ['SPROUT', 'PATHFINDER', 'EXPLORER'] as const) {
      const { container, unmount } = render(
        <ScoreNotification
          pending={[]}
          confirmed={[
            { award: awardEntry({ id: 'x', currency: 'XP' }), pendingId: null },
            { award: awardEntry({ id: 'c', currency: 'COINS', amount: 10 }), pendingId: null },
          ]}
          ageBand={band}
        />,
      );
      expect(container.textContent).toBe('');
      unmount();
    }
  });
});

describe('child surfaces by age band', () => {
  it('a Sprout sees stars as pictures: no digits in text or accessible names', () => {
    const { container } = render(
      <ProgressionSummary summary={withAchievements()} ageBand="SPROUT" />,
    );
    const stars = screen.getByRole('img');
    expect(stars.getAttribute('aria-label')).not.toMatch(/\d/);
    expect(container.textContent).not.toMatch(/\d/);
    expect(container.textContent).not.toMatch(NOT_FOR_CHILDREN);
    expect(screen.queryByText('Lava Jumper')).toBeNull();
  });

  it('a Pathfinder sees "2 of 3" and no achievements shelf', () => {
    const { container } = render(
      <ProgressionSummary summary={withAchievements()} ageBand="PATHFINDER" />,
    );
    expect(screen.getByText('2 of 3')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'You found 2 of 3 stars' })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(NOT_FOR_CHILDREN);
    expect(screen.queryByText('Lava Jumper')).toBeNull();
  });

  it('an Explorer sees stars and achievements, still no points, level or coins', () => {
    const { container } = render(
      <ProgressionSummary summary={withAchievements()} ageBand="EXPLORER" />,
    );
    expect(screen.getByText('2 of 3')).toBeInTheDocument();
    expect(screen.getByText('Lava Jumper')).toBeInTheDocument();
    expect(screen.getByText('Crystal Collector')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(NOT_FOR_CHILDREN);
  });

  it('defaults to the Sprout view when no band is given', () => {
    const { container } = render(<ProgressionSummary summary={withAchievements()} />);
    expect(container.textContent).not.toMatch(/\d/);
  });

  it('never shows a personal best, even when the server sends one', () => {
    const s = enabledSummary();
    expect(s.adventures[0]?.personalBest).not.toBeNull();
    for (const band of ['SPROUT', 'PATHFINDER', 'EXPLORER'] as const) {
      const { container, unmount } = render(
        <AdventureResults adventure={s.adventures[0]} ageBand={band} />,
      );
      expect(container.textContent).not.toMatch(/\bbest\b|\bXP\b|300/i);
      unmount();
    }
  });

  it('shows no progress bar, level or countdown on any child surface', () => {
    for (const band of ['SPROUT', 'PATHFINDER', 'EXPLORER'] as const) {
      const { unmount } = render(<ProgressionSummary summary={enabledSummary()} ageBand={band} />);
      expect(screen.queryByRole('progressbar')).toBeNull();
      expect(screen.queryByRole('timer')).toBeNull();
      unmount();
    }
  });
});
