import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../adventures/api', () => ({ listAllWorldChanges: vi.fn() }));
vi.mock('../../../../mastery/api', () => ({ readSkillProgress: vi.fn() }));

import { listAllWorldChanges } from '../../../../adventures/api';
import { readSkillProgress, type SkillProgress } from '../../../../mastery/api';
import type { AgeBandValue } from '../../../../child-profile/constants';
import { AdaptiveAdventureEntranceOverlay } from './AdaptiveAdventureEntranceOverlay';

const CONFIG = {
  interactionId: 'machine:interact',
  title: 'The lighthouse machine',
  locationSlug: 'clockwork-harbor',
  variantSlugs: [
    'the-dark-lighthouse-counting',
    'the-dark-lighthouse-groups',
    'the-dark-lighthouse-two-step',
  ],
  domain: 'math',
  completedChangeKey: 'done',
  completedMessage: 'Done.',
  unavailableMessage: 'Quiet.',
};

/** A strong, settled maths record: enough to stretch a Pathfinder to the harder variant. */
function strongMath(childProfileId: string): SkillProgress[] {
  return ['addition-within-ten', 'counting-sets', 'patterns'].map((code) => ({
    childProfileId,
    learningObjectiveCode: code,
    exposureCount: 20,
    independentSuccessCount: 20,
    supportedSuccessCount: 0,
    consecutiveIndependentCorrect: 20,
    recentLevel: 'MASTERED',
    errorPattern: 'NONE',
    lastPracticedAt: new Date().toISOString(),
  }));
}

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search}</p>;
}

async function chosen(ageBand: AgeBandValue): Promise<string> {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={['/here']}>
      <Routes>
        <Route
          path="/here"
          element={
            <AdaptiveAdventureEntranceOverlay
              childId="child-1"
              ageBand={ageBand}
              config={CONFIG}
              sceneApi={null}
              onClose={() => undefined}
              refreshWorld={async () => undefined}
            />
          }
        />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
  await user.click(await screen.findByRole('button', { name: /start the adventure/i }));
  return (await screen.findByTestId('where')).textContent ?? '';
}

describe('AdaptiveAdventureEntranceOverlay and the parent adaptive setting (N3)', () => {
  beforeEach(() => {
    vi.mocked(listAllWorldChanges).mockResolvedValue([]);
  });

  it('levels the variant by demonstrated skill when adaptive play is on', async () => {
    vi.mocked(readSkillProgress).mockResolvedValue({
      skills: strongMath('child-1'),
      adaptiveEnabled: true,
    });
    expect(await chosen('PATHFINDER')).toContain('the-dark-lighthouse-groups');
  });

  it('serves the fixed gentlest variant for the band when adaptive play is off', async () => {
    vi.mocked(readSkillProgress).mockResolvedValue({
      skills: strongMath('child-1'),
      adaptiveEnabled: false,
    });
    expect(await chosen('PATHFINDER')).toContain('the-dark-lighthouse-counting');
  });

  it('off gives the same variant as a child with no evidence, whatever the record', async () => {
    vi.mocked(readSkillProgress).mockResolvedValue({ skills: [], adaptiveEnabled: true });
    const fresh = await chosen('EXPLORER');
    document.body.innerHTML = '';
    vi.mocked(readSkillProgress).mockResolvedValue({
      skills: strongMath('child-1'),
      adaptiveEnabled: false,
    });
    expect(await chosen('EXPLORER')).toBe(fresh);
  });
});
