import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PlatformingChoiceControl } from './PlatformingChoiceControl';

describe('PlatformingChoiceControl (ADR-077 decision 5, GitHub #187)', () => {
  it('offers one named button per allowed setting, the one being played pressed', () => {
    render(
      <PlatformingChoiceControl
        choices={['RELAXED', 'STANDARD', 'CHALLENGE']}
        current="CHALLENGE"
        onChoose={vi.fn()}
      />,
    );
    const group = screen.getByRole('group', { name: 'How tricky?' });
    expect(group).toHaveAttribute('data-hud', 'platforming-choice');
    expect(screen.getByRole('button', { name: 'Gentle' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Usual' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Tricky' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('reports a different pick and ignores the one already played', async () => {
    const onChoose = vi.fn();
    render(
      <PlatformingChoiceControl
        choices={['RELAXED', 'STANDARD']}
        current="STANDARD"
        onChoose={onChoose}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Usual' }));
    expect(onChoose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Gentle' }));
    expect(onChoose).toHaveBeenCalledExactlyOnceWith('RELAXED');
  });

  it('renders nothing when there is no real choice', () => {
    const { container } = render(
      <PlatformingChoiceControl choices={['STANDARD']} current="STANDARD" onChoose={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
