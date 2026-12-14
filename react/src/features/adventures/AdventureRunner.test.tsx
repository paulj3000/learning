import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdventureRunner } from './AdventureRunner';
import { QUILLS_PICTURE_STORY } from './content/quillsPictureStory';

const hookState = vi.hoisted(() => ({
  loadState: 'error' as string,
  session: null as null | { status: string; currentStepId: string },
}));

vi.mock('./useAdventureSession', () => ({
  useAdventureSession: () => ({
    loadState: hookState.loadState,
    session: hookState.session,
    currentStep: undefined,
    hintLevel: 0,
    hintText: undefined,
    submitting: false,
    error: 'This adventure is resting right now. Let us pick a different one.',
    submitAnswer: vi.fn(),
    requestHint: vi.fn(),
    companionTurn: { status: 'idle' },
    representationAid: undefined,
    storyScenes: [],
    coopSharedState: { presence: [] },
  }),
}));

describe('AdventureRunner when the server refuses a start (LAI-NAV-02)', () => {
  beforeEach(() => {
    hookState.loadState = 'error';
    hookState.session = null;
  });

  it('shows the calm line and leaves the way back to the standard exits (D-NAV-16)', () => {
    render(
      <MemoryRouter>
        <AdventureRunner
          childProfileId="child-1"
          definition={QUILLS_PICTURE_STORY}
          ageBand="EXPLORER"
          aiEnabled={false}
          backToMapHref="/island/child-1/explore/storykeeper-castle"
          backToMapLabel="Back to Storykeeper Castle"
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('This adventure is resting right now.');
    // The page's standard exits carry "Back to <place>"; the runner adds no second one.
    expect(screen.queryByRole('link')).toBeNull();
  });
});

describe('AdventureRunner when a finished session has no closing step (BR19)', () => {
  it('shows the completion card and the way back, not an error, and fires onComplete once', () => {
    hookState.loadState = 'ready';
    hookState.session = { status: 'COMPLETED', currentStepId: 'complete' };
    const onComplete = vi.fn();
    const { rerender } = render(
      <MemoryRouter>
        <AdventureRunner
          childProfileId="child-1"
          definition={QUILLS_PICTURE_STORY}
          ageBand="EXPLORER"
          aiEnabled={false}
          backToMapHref="/island/child-1/explore/welcome-harbor"
          backToMapLabel="Back to Welcome Harbor"
          onComplete={onComplete}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: /adventure complete/i })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('link', { name: 'Back to Welcome Harbor' })).toHaveAttribute(
      'href',
      '/island/child-1/explore/welcome-harbor',
    );
    rerender(
      <MemoryRouter>
        <AdventureRunner
          childProfileId="child-1"
          definition={QUILLS_PICTURE_STORY}
          ageBand="EXPLORER"
          aiEnabled={false}
          backToMapHref="/island/child-1/explore/welcome-harbor"
          backToMapLabel="Back to Welcome Harbor"
          onComplete={onComplete}
        />
      </MemoryRouter>,
    );
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});
