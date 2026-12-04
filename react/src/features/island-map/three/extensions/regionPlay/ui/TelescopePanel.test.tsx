import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ObserveParams } from '../../../../../region-play/areaPuzzles';
import { TelescopePanel } from './AreaPuzzlePanels';

/** The Heart of Firepeak's explorer's map, as Django serves it (Firepeak P0 #100). */
function heartMap(band: 'PATHFINDER' | 'EXPLORER'): ObserveParams {
  const all = [
    { id: 'forest', label: 'Emberwood Forest', explanation: 'A warm forest of tall trees.' },
    { id: 'lava', label: 'Lava Crossing', explanation: 'A river of glowing lava.' },
    { id: 'caverns', label: 'Crystal Caverns', explanation: 'Caves where crystals glow.' },
    { id: 'forge', label: 'Ancient Forge', explanation: 'Old machines.' },
    { id: 'summit', label: 'Firepeak Summit', explanation: 'The high top of the mountain.' },
  ];
  return {
    kind: 'OBSERVE_FEATURES',
    intro: 'This is my map of Firepeak.',
    hints: ['Touch each place on the map. Look for all of them.'],
    hintAfterAttempts: 2,
    completeMessage: null,
    scienceNote: null,
    guideName: 'Flint',
    features: band === 'EXPLORER' ? all : [all[0]!, all[1]!, all[4]!],
  };
}

function Harness({ params, onSubmit }: { params: ObserveParams; onSubmit(): void }) {
  const [observed, setObserved] = useState<string[]>([]);
  return (
    <TelescopePanel
      title="Read the explorer's map"
      params={params}
      observed={observed}
      failedAttempts={0}
      wrong={false}
      busy={false}
      onObserve={(id) => setObserved((seen) => (seen.includes(id) ? seen : [...seen, id]))}
      onSubmit={onSubmit}
      onClose={() => {}}
    />
  );
}

describe("the Heart of Firepeak's explorer's map", () => {
  for (const band of ['PATHFINDER', 'EXPLORER'] as const) {
    it(`answers every touch and asks the child to tell Flint (${band})`, async () => {
      const onSubmit = vi.fn();
      const params = heartMap(band);
      render(<Harness params={params} onSubmit={onSubmit} />);
      const map = screen.getByRole('group', { name: "Read the explorer's map" });
      expect(map).toHaveAttribute('data-art', 'map');
      expect(screen.queryByText(/Professor Ember/)).toBeNull();
      expect(screen.queryByRole('button', { name: 'Tell Flint' })).toBeNull();

      const total = params.features.length;
      for (const [index, feature] of params.features.entries()) {
        const place = within(map).getByRole('button', { name: feature.label });
        await userEvent.click(place);
        expect(place).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByText(`${feature.label}. ${feature.explanation}`)).toBeInTheDocument();
        if (index + 1 < total)
          expect(screen.getByText(`Found ${index + 1} of ${total}. Keep looking!`)).toBeVisible();
      }
      expect(screen.getByText(`You found all ${total}!`)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Tell Flint' }));
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
  }

  it('can be finished with the keyboard alone', async () => {
    const onSubmit = vi.fn();
    render(<Harness params={heartMap('PATHFINDER')} onSubmit={onSubmit} />);
    const map = screen.getByRole('group', { name: "Read the explorer's map" });
    for (const place of within(map).getAllByRole('button')) {
      place.focus();
      await userEvent.keyboard('{Enter}');
    }
    screen.getByRole('button', { name: 'Tell Flint' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
