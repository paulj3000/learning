import { describe, expect, it } from 'vitest';
import { readCaeEnabled } from './caeFlag';

describe('readCaeEnabled', () => {
  it('is on only for exactly "true"', () => {
    expect(readCaeEnabled({})).toBe(false);
    expect(readCaeEnabled({ VITE_LAI_CAE_ENABLED: '1' })).toBe(false);
    expect(readCaeEnabled({ VITE_LAI_CAE_ENABLED: 'false' })).toBe(false);
    expect(readCaeEnabled({ VITE_LAI_CAE_ENABLED: 'true' })).toBe(true);
  });
});
