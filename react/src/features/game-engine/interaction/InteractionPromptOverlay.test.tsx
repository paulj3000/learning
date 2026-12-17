import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  InteractionPromptOverlay,
  type FocusedState,
} from './InteractionPromptOverlay';

const makeFocused = (overrides?: Partial<FocusedState>): FocusedState => ({
  id: 'chest.a',
  type: 'CHEST',
  verb: 'Open',
  label: 'Chest',
  locked: false,
  lockedReasonKey: undefined,
  ...overrides,
});

describe('InteractionPromptOverlay', () => {
  it('renders nothing when no event has been received', () => {
    const { container } = render(<InteractionPromptOverlay event={null} />);
    expect(container.firstChild).toBeNull();
  });

  it('shows the prompt after an InteractableFocused event', () => {
    const payload = makeFocused();
    const { rerender } = render(<InteractionPromptOverlay event={null} />);
    rerender(
      <InteractionPromptOverlay
        event={{ name: 'InteractableFocused', payload }}
        inputMode="keyboard"
      />,
    );
    expect(screen.getByTestId('interaction-prompt')).toBeInTheDocument();
    expect(screen.getByText('Open')).toBeInTheDocument();
    expect(screen.getByText('Chest')).toBeInTheDocument();
    expect(screen.getByText('[E]')).toBeInTheDocument();
  });

  it('hides the prompt after an InteractableUnfocused event', () => {
    const focused: FocusedState = makeFocused();
    const { rerender } = render(
      <InteractionPromptOverlay event={{ name: 'InteractableFocused', payload: focused }} />,
    );
    expect(screen.getByTestId('interaction-prompt')).toBeInTheDocument();
    rerender(
      <InteractionPromptOverlay
        event={{ name: 'InteractableUnfocused', payload: { id: 'chest.a' } }}
      />,
    );
    expect(screen.queryByTestId('interaction-prompt')).toBeNull();
  });

  it('calls onInteract when the button is clicked', () => {
    const handler = vi.fn();
    render(
      <InteractionPromptOverlay
        event={{ name: 'InteractableFocused', payload: makeFocused() }}
        onInteract={handler}
      />,
    );
    fireEvent.click(screen.getByTestId('interact-button'));
    expect(handler).toHaveBeenCalledWith('chest.a', 'CHEST');
  });

  it('shows a touch hint when inputMode is touch', () => {
    render(
      <InteractionPromptOverlay
        event={{ name: 'InteractableFocused', payload: makeFocused() }}
        inputMode="touch"
      />,
    );
    expect(screen.getByText('Tap')).toBeInTheDocument();
  });

  it('shows the locked state without an interact button', () => {
    const payload = makeFocused({
      locked: true,
      lockedReasonKey: 'prompt.chest.solve_challenge_first',
    });
    render(
      <InteractionPromptOverlay
        event={{ name: 'InteractableFocused', payload }}
        messages={{ 'prompt.chest.solve_challenge_first': 'Solve the puzzle first' }}
      />,
    );
    expect(screen.queryByTestId('interact-button')).toBeNull();
    expect(screen.getByText('Solve the puzzle first')).toBeInTheDocument();
    expect(screen.getByTestId('interaction-prompt')).toHaveAttribute('data-locked', 'true');
  });

  it('does not call onInteract when locked', () => {
    const handler = vi.fn();
    render(
      <InteractionPromptOverlay
        forceFocused={makeFocused({ locked: true })}
        onInteract={handler}
        event={null}
      />,
    );
    // No interact button rendered when locked.
    expect(screen.queryByTestId('interact-button')).toBeNull();
    expect(handler).not.toHaveBeenCalled();
  });

  it('renders the correct data attributes', () => {
    render(
      <InteractionPromptOverlay
        event={{
          name: 'InteractableFocused',
          payload: makeFocused({ id: 'door.b', type: 'DOOR', verb: 'Open', label: 'Door' }),
        }}
      />,
    );
    const el = screen.getByTestId('interaction-prompt');
    expect(el).toHaveAttribute('data-object-id', 'door.b');
    expect(el).toHaveAttribute('data-object-type', 'DOOR');
    expect(el).toHaveAttribute('data-locked', 'false');
  });

  it('forceFocused overrides engine event state', () => {
    const forced = makeFocused({ id: 'gem.1', type: 'COLLECTIBLE', verb: 'Collect', label: 'Gem' });
    render(<InteractionPromptOverlay event={null} forceFocused={forced} />);
    expect(screen.getByText('Collect')).toBeInTheDocument();
    expect(screen.getByText('Gem')).toBeInTheDocument();
  });
});
