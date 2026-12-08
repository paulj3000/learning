import { describe, expect, it } from 'vitest';
import { SIGN_COPY, isSignTextKey, signText } from './signCopy';
import { createSignFace } from './signFace';

describe('sign copy (D24)', () => {
  it('is child-facing copy with no em dashes, all caps or blanks', () => {
    for (const text of Object.values(SIGN_COPY)) {
      expect(text.trim()).toBe(text);
      expect(text).not.toBe('');
      expect(text).not.toMatch(/[—–]/);
      expect(text).not.toBe(text.toUpperCase());
    }
  });

  it('accepts only known keys', () => {
    expect(isSignTextKey('harbor.sign.bridge')).toBe(true);
    expect(signText({ textKey: 'harbor.sign.welcome' })).toBe('Welcome Harbor');
    for (const value of ['nope', 'constructor', '__proto__', 42, null]) {
      expect(isSignTextKey(value)).toBe(false);
    }
  });

  it('draws nothing without a 2D canvas, so the view text list is the fallback', () => {
    const doc = { createElement: () => ({ getContext: () => null }) } as unknown as Document;
    expect(createSignFace('Welcome Harbor', doc)).toBeNull();
  });
});
