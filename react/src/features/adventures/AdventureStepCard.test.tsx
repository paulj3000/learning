import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AdventureStepCard } from './AdventureStepCard';
import { QUILLS_PICTURE_STORY } from './content/quillsPictureStory';

const COMPLETE_STEP = QUILLS_PICTURE_STORY.steps.find(
  (step) => step.presentation.kind === 'complete',
)!;

function renderCard(extra: { onBackToMap?: () => void; backToMapLabel?: string } = {}) {
  render(
    <MemoryRouter>
      <AdventureStepCard
        currentStep={COMPLETE_STEP}
        submitting={false}
        error={null}
        submitAnswer={vi.fn()}
        hintLevel={0}
        hintText={undefined}
        requestHint={vi.fn()}
        companionTurn={{ status: 'idle' }}
        representationAid={undefined}
        storyScenes={[]}
        backToMapHref="/island/child-1/locations/storykeeper-castle"
        {...extra}
      />
    </MemoryRouter>,
  );
}

describe('AdventureStepCard finish (LAI-NAV-02)', () => {
  it('links back by default, as the card route always has', () => {
    renderCard();
    expect(screen.getByRole('link', { name: 'Back to the map' })).toHaveAttribute(
      'href',
      '/island/child-1/locations/storykeeper-castle',
    );
  });

  it('closes in place when hosted inside a 3D place, without navigating anywhere', () => {
    const onBackToMap = vi.fn();
    renderCard({ onBackToMap, backToMapLabel: 'Back to Storykeeper Castle' });
    expect(screen.queryByRole('link')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back to Storykeeper Castle' }));
    expect(onBackToMap).toHaveBeenCalledTimes(1);
  });
});
