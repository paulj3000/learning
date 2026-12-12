import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { GameplaySettings, GameplaySettingsApi } from '../../api/play/gameplaySettingsApi';
import { PLATFORMING_COPY, ParentPlatformingSettings } from './ParentPlatformingSettings';

const apiWith = (
  settings: GameplaySettings = { platforming: 'STANDARD', easiestAllowed: 'RELAXED', saved: false },
): GameplaySettingsApi => ({
  get: vi.fn(async () => settings),
  save: vi.fn(async (change) => ({ ...change, saved: true })),
});

/** The radios of the parent's setting (the easiest-choice group repeats the same labels). */
const setting = () => within(screen.getByRole('group', { name: 'How tricky are the jumps?' }));
const easiestGroup = () =>
  screen.getByRole('group', { name: 'Easiest your child can choose for a visit' });

describe('ParentPlatformingSettings (#187)', () => {
  it('loads this child’s setting and saves only after a change, to this child only', async () => {
    const apis = new Map([
      ['kid-1', apiWith()],
      ['kid-2', apiWith()],
    ]);
    render(<ParentPlatformingSettings childId="kid-1" apiFor={(id) => apis.get(id) ?? null} />);
    const save = await screen.findByRole('button', { name: 'Save jumping settings' });
    expect(save).toBeDisabled();
    expect(setting().getByRole('radio', { name: 'Standard' })).toBeChecked();
    expect(within(easiestGroup()).getByRole('radio', { name: 'Relaxed' })).toBeChecked();
    await userEvent.click(setting().getByRole('radio', { name: 'Challenge' }));
    expect(save).toBeEnabled();
    await userEvent.click(save);
    expect(await screen.findByText('Jumping settings saved.')).toBeInTheDocument();
    expect(apis.get('kid-1')!.save).toHaveBeenCalledWith({
      platforming: 'CHALLENGE',
      easiestAllowed: 'RELAXED',
      saved: false,
    });
    expect(apis.get('kid-2')!.save).not.toHaveBeenCalled();
    expect(save).toBeDisabled();
  });

  it('never offers an easiest choice harder than the setting, and keeps the pair valid', async () => {
    const api = apiWith({ platforming: 'CHALLENGE', easiestAllowed: 'CHALLENGE', saved: true });
    render(<ParentPlatformingSettings childId="k" apiFor={() => api} />);
    await screen.findByRole('button', { name: 'Save jumping settings' });
    expect(within(easiestGroup()).getAllByRole('radio')).toHaveLength(3);
    // Lowering the setting to Relaxed pulls the easiest choice down with it.
    await userEvent.click(setting().getByRole('radio', { name: 'Relaxed' }));
    expect(within(easiestGroup()).getAllByRole('radio')).toHaveLength(1);
    expect(within(easiestGroup()).getByRole('radio', { name: 'Relaxed' })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Save jumping settings' }));
    expect(api.save).toHaveBeenCalledWith(
      expect.objectContaining({ platforming: 'RELAXED', easiestAllowed: 'RELAXED' }),
    );
  });

  it('describes every level in plain words with no em dashes', async () => {
    render(<ParentPlatformingSettings childId="k" apiFor={() => apiWith()} />);
    await screen.findByRole('button', { name: 'Save jumping settings' });
    for (const { label, hint } of Object.values(PLATFORMING_COPY)) {
      expect(`${label} ${hint}`).not.toMatch(/—/);
    }
    expect(document.body.textContent).not.toMatch(/—/);
    expect(screen.getByText(/does not change what your child learns/)).toBeInTheDocument();
  });

  it('says so calmly when the settings cannot be reached', async () => {
    const api: GameplaySettingsApi = {
      get: vi.fn(async () => {
        throw new Error('offline');
      }),
      save: vi.fn(),
    };
    render(<ParentPlatformingSettings childId="k" apiFor={() => api} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not reach/i);
  });

  it('says it is unavailable in a build without the Django API', async () => {
    render(<ParentPlatformingSettings childId="k" apiFor={() => null} />);
    expect(await screen.findByText(/not available here/i)).toBeInTheDocument();
  });

  it('reports a failed save and keeps the change on screen', async () => {
    const api = apiWith();
    vi.mocked(api.save).mockRejectedValueOnce(new Error('400'));
    render(<ParentPlatformingSettings childId="k" apiFor={() => api} />);
    await screen.findByRole('button', { name: 'Save jumping settings' });
    await userEvent.click(setting().getByRole('radio', { name: 'Challenge' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save jumping settings' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(setting().getByRole('radio', { name: 'Challenge' })).toBeChecked();
  });

  it('ignores a late answer for a child the parent already left', async () => {
    let finish: (value: GameplaySettings) => void = () => undefined;
    const slow: GameplaySettingsApi = {
      get: vi.fn(() => new Promise<GameplaySettings>((resolve) => (finish = resolve))),
      save: vi.fn(),
    };
    const fast = apiWith({ platforming: 'RELAXED', easiestAllowed: 'RELAXED', saved: true });
    const apiFor = (id: string) => (id === 'slow' ? slow : fast);
    const { rerender } = render(<ParentPlatformingSettings childId="slow" apiFor={apiFor} />);
    rerender(<ParentPlatformingSettings childId="fast" apiFor={apiFor} />);
    await screen.findByRole('button', { name: 'Save jumping settings' });
    finish({ platforming: 'CHALLENGE', easiestAllowed: 'CHALLENGE', saved: true });
    await Promise.resolve();
    expect(setting().getByRole('radio', { name: 'Relaxed' })).toBeChecked();
    expect(setting().getByRole('radio', { name: 'Challenge' })).not.toBeChecked();
  });
});
