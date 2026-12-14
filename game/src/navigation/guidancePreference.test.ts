import { describe, expect, it } from 'vitest';
import {
  guidancePreferenceKey,
  loadGuidancePreference,
  saveGuidancePreference,
  type GuidancePreferenceStorage,
} from './guidancePreference';

function memory(): GuidancePreferenceStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const refusing: GuidancePreferenceStorage = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('full');
  },
  removeItem: () => {
    throw new Error('blocked');
  },
};

describe('guidance preference (NAV-ENGINE-03c)', () => {
  it('is per child, under a key holding only the profile id', () => {
    const storage = memory();
    saveGuidancePreference('child-a', 'off', storage);
    expect(storage.data.get(guidancePreferenceKey('child-a'))).toBe('off');
    expect(loadGuidancePreference('child-a', storage)).toBe('off');
    expect(loadGuidancePreference('child-b', storage)).toBe('default');
    expect(guidancePreferenceKey('child-a')).toBe('lai:guidance:child-a');
  });

  it('stores nothing for "default", so a later band profile change reaches the child', () => {
    const storage = memory();
    saveGuidancePreference('child-a', 'on', storage);
    saveGuidancePreference('child-a', 'default', storage);
    expect(storage.data.size).toBe(0);
    expect(loadGuidancePreference('child-a', storage)).toBe('default');
  });

  it('reads anything unknown as "default", and never throws', () => {
    const storage = memory();
    storage.data.set(guidancePreferenceKey('child-a'), 'sometimes');
    expect(loadGuidancePreference('child-a', storage)).toBe('default');
    expect(loadGuidancePreference('child-a', refusing)).toBe('default');
    expect(loadGuidancePreference('child-a', null)).toBe('default');
    expect(() => saveGuidancePreference('child-a', 'off', refusing)).not.toThrow();
  });
});
