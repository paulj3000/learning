import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  CastlePanelNotNow,
  CastleSessionLoading,
  CastleSessionUnavailable,
} from './CastleSessionStatus';

describe('castle story panel states (SC-R12 child-facing states)', () => {
  it('announces opening politely', () => {
    render(<CastleSessionLoading message="Opening your story..." />);
    expect(screen.getByRole('status')).toHaveTextContent('Opening your story...');
  });

  it('never leaves a child at a dead end when a story cannot open, and keeps them in the castle', () => {
    const onBackToCastle = vi.fn();
    render(
      <CastleSessionUnavailable
        message="Something went wrong opening your story."
        onBackToCastle={onBackToCastle}
      />,
    );
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Something went wrong opening your story.');
    expect(alert.textContent).not.toMatch(/—/);
    // LAI-NAV-02: no link out of the castle (it used to go to the Place page as "Back to the map").
    expect(screen.queryByRole('link')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    expect(onBackToCastle).toHaveBeenCalledTimes(1);
  });
});

describe('putting a castle story down (LAI-NAV-02)', () => {
  it('offers "Not now" on every step before the end, which closes the panel in place', () => {
    const onBackToCastle = vi.fn();
    render(
      <CastlePanelNotNow
        step={{ presentation: { kind: 'creative-choice' } }}
        onBackToCastle={onBackToCastle}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(onBackToCastle).toHaveBeenCalledTimes(1);
  });

  it('leaves the finished card to its own "Back to Storykeeper Castle" button', () => {
    render(
      <CastlePanelNotNow step={{ presentation: { kind: 'complete' } }} onBackToCastle={vi.fn()} />,
    );
    expect(screen.queryByRole('button', { name: 'Not now' })).toBeNull();
  });
});
