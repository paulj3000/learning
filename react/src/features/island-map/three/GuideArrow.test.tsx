import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GuideArrow } from './GuideArrow';
import type { GuideBearing } from './runtime/visual/guideMarker';

afterEach(() => vi.useRealTimers());

describe('GuideArrow (GitHub #221)', () => {
  it('shows a compact, untappable arrow on the edge toward an off-screen activity', () => {
    const { container } = render(
      <GuideArrow bearing={() => ({ onScreen: false, angle: Math.PI / 2 })} />,
    );
    const arrow = container.querySelector('[data-hud="guide-arrow"]') as HTMLElement;
    expect(arrow).not.toBeNull();
    expect(arrow.getAttribute('aria-hidden')).toBe('true');
    expect(parseFloat(arrow.style.left)).toBeGreaterThan(90); // the right edge
    expect(parseFloat(arrow.style.top)).toBeCloseTo(50);
  });

  it('shows nothing while the activity is on screen or there is none, and follows changes', () => {
    vi.useFakeTimers();
    let current: GuideBearing | null = { onScreen: true, angle: 0 };
    const { container } = render(<GuideArrow bearing={() => current} intervalMs={100} />);
    expect(container.querySelector('[data-hud="guide-arrow"]')).toBeNull();
    current = { onScreen: false, angle: 0 };
    act(() => vi.advanceTimersByTime(100));
    expect(container.querySelector('[data-hud="guide-arrow"]')).not.toBeNull();
    current = null;
    act(() => vi.advanceTimersByTime(100));
    expect(container.querySelector('[data-hud="guide-arrow"]')).toBeNull();
  });
});
