import { describe, expect, it } from 'vitest';
import { createAnimationLibrary } from '../engine/animationLibrary';
import { CAE_CHARACTER_OPTIONS, characterOptionsFor, readCaeEnabled } from './caeConfig';

describe('CAE flag', () => {
  it('is off unless explicitly "true"', () => {
    expect(readCaeEnabled({})).toBe(false);
    expect(readCaeEnabled({ VITE_LAI_CAE_ENABLED: '1' })).toBe(false);
    expect(readCaeEnabled({ VITE_LAI_CAE_ENABLED: 'false' })).toBe(false);
    expect(readCaeEnabled({ VITE_LAI_CAE_ENABLED: 'true' })).toBe(true);
  });

  it('hands realms no options when off, and the shared library when on', () => {
    expect(characterOptionsFor(false)).toBeUndefined();
    const lib = createAnimationLibrary();
    expect(characterOptionsFor(true, lib)).toEqual({ library: lib });
  });

  it('the default build (flag unset) renders as before', () => {
    expect(CAE_CHARACTER_OPTIONS).toBeUndefined();
  });
});
