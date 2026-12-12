import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AdventureRunner } from './AdventureRunner';
import { QUILLS_PICTURE_STORY } from './content/quillsPictureStory';

vi.mock('./useAdventureSession', () => ({
  useAdventureSession: () => ({
    loadState: 'error',
    session: null,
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
  it('shows the calm line with a way back, never a dead end', () => {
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
    expect(screen.getByRole('link', { name: 'Back to Storykeeper Castle' })).toHaveAttribute(
      'href',
      '/island/child-1/explore/storykeeper-castle',
    );
  });
});
