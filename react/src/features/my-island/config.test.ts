import { describe, expect, it } from 'vitest';
import { MY_ISLAND_ENABLED, readMyIslandEnabled } from './config';

describe('readMyIslandEnabled', () => {
  it('is off only for the exact string false', () => {
    expect(readMyIslandEnabled({ VITE_LAI_MY_ISLAND_ENABLED: 'false' })).toBe(false);
  });

  it('is on by default: unset, empty, true, or anything but the exact string false', () => {
    expect(readMyIslandEnabled({})).toBe(true);
    for (const value of ['', 'true', 'TRUE', '1', 'yes', 'FALSE', ' false', '0']) {
      expect(readMyIslandEnabled({ VITE_LAI_MY_ISLAND_ENABLED: value })).toBe(true);
    }
  });

  it('is off, and does not throw, when there is no environment at all (plain Node scripts)', () => {
    expect(readMyIslandEnabled(undefined)).toBe(false);
  });

  // `npm run test:island` runs the island-aware suites with the flag on; this proves it did.
  it.skipIf(process.env.LAI_EXPECT_ISLAND_ON !== '1')(
    'the flag-on run really has the island on',
    () => {
      expect(MY_ISLAND_ENABLED).toBe(true);
    },
  );
});
