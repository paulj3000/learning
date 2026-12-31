import { describe, expect, it } from 'vitest';
import { readMyIslandEnabled } from './config';

describe('readMyIslandEnabled', () => {
  it('is off by default and for anything but the exact string true', () => {
    expect(readMyIslandEnabled({})).toBe(false);
    for (const value of ['', 'TRUE', '1', 'yes', 'false', ' true']) {
      expect(readMyIslandEnabled({ VITE_LAI_MY_ISLAND_ENABLED: value })).toBe(false);
    }
  });

  it('is on only for the exact string true', () => {
    expect(readMyIslandEnabled({ VITE_LAI_MY_ISLAND_ENABLED: 'true' })).toBe(true);
  });
});
