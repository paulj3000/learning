import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../client';
import {
  createGameplaySettingsApi,
  gameplaySettingsPath,
  isWithin,
  parseGameplaySettings,
} from './gameplaySettingsApi';

describe('gameplaySettingsApi (#187)', () => {
  it('addresses only the given child', () => {
    expect(gameplaySettingsPath('a/b')).toBe('children/a%2Fb/gameplay-settings/');
  });

  it('accepts only a complete, ordered answer', () => {
    const good = { platforming: 'STANDARD', easiestAllowed: 'RELAXED', saved: true };
    expect(parseGameplaySettings(good)).toEqual(good);
    expect(parseGameplaySettings({ ...good, platforming: 'EXTREME' })).toBeNull();
    expect(parseGameplaySettings({ ...good, saved: 'yes' })).toBeNull();
    expect(parseGameplaySettings({ ...good, easiestAllowed: 'CHALLENGE' })).toBeNull();
    expect(parseGameplaySettings(null)).toBeNull();
  });

  it('orders the levels easiest first', () => {
    expect(isWithin('RELAXED', 'CHALLENGE')).toBe(true);
    expect(isWithin('STANDARD', 'STANDARD')).toBe(true);
    expect(isWithin('CHALLENGE', 'RELAXED')).toBe(false);
  });

  it('reads with GET and saves only the two settings with PATCH', async () => {
    const answer = { platforming: 'CHALLENGE', easiestAllowed: 'STANDARD', saved: true };
    const request = vi.fn(async () => ({ status: 200, data: answer }));
    const api = createGameplaySettingsApi({ request } as unknown as ApiClient, 'kid-1');
    await api.get();
    expect(request).toHaveBeenLastCalledWith('GET', 'children/kid-1/gameplay-settings/', {});
    await api.save({ platforming: 'CHALLENGE', easiestAllowed: 'STANDARD' });
    expect(request).toHaveBeenLastCalledWith('PATCH', 'children/kid-1/gameplay-settings/', {
      body: { platforming: 'CHALLENGE', easiestAllowed: 'STANDARD' },
    });
  });

  it('refuses an answer that is not valid', async () => {
    const request = vi.fn(async () => ({ status: 200, data: { platforming: 'STANDARD' } }));
    const api = createGameplaySettingsApi({ request } as unknown as ApiClient, 'k');
    await expect(api.get()).rejects.toThrow(/not valid/);
  });
});
