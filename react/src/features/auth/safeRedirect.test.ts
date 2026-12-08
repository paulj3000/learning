import { describe, expect, it } from 'vitest';
import { DEFAULT_AFTER_SIGN_IN, afterSignInPath, safeRememberedPath } from './safeRedirect';

describe('safeRememberedPath (LAI-NAV-08)', () => {
  it.each([
    [{ pathname: '/home' }, '/home'],
    [{ pathname: '/island/c-1' }, '/island/c-1'],
    [
      {
        pathname: '/adventures/three-planks',
        search: '?returnTo=%2Fisland%2Fc-1%2Fexplore%2Fcove',
      },
      '/adventures/three-planks?returnTo=%2Fisland%2Fc-1%2Fexplore%2Fcove',
    ],
    [
      { pathname: '/home/children/c-1', search: '', hash: '#progress' },
      '/home/children/c-1#progress',
    ],
  ])('keeps an in-app destination with its query and hash: %j', (from, expected) => {
    expect(safeRememberedPath(from)).toBe(expected);
  });

  it.each([
    ['protocol-relative', { pathname: '//evil.example/home' }],
    ['backslash host', { pathname: '/\\evil.example' }],
    ['absolute URL', { pathname: 'https://evil.example/home' }],
    ['javascript scheme', { pathname: 'javascript:alert(1)' }],
    ['relative path', { pathname: 'home' }],
    ['control character', { pathname: '/home\n//evil.example' }],
    ['tab', { pathname: '/\t/evil.example' }],
    ['sign-in loop', { pathname: '/sign-in' }],
    ['sign-in loop, trailing slash and case', { pathname: '/Sign-In/' }],
    ['sign-up', { pathname: '/sign-up' }],
    ['confirm', { pathname: '/confirm' }],
    ['forgot password', { pathname: '/forgot-password' }],
    ['non-string pathname', { pathname: 42 }],
    ['missing pathname', { search: '?x=1' }],
    ['string instead of location', '/home'],
    ['null', null],
    ['unsafe query', { pathname: '/home', search: '?a=\\b c' }],
    ['double slash inside the path (shared primitive)', { pathname: '/home//evil.example' }],
    [
      'raw double slash in the query (shared primitive)',
      { pathname: '/home', search: '?next=//evil' },
    ],
    ['over-long path (shared primitive)', { pathname: `/${'a'.repeat(2100)}` }],
  ])('rejects %s', (_label, from) => {
    expect(safeRememberedPath(from)).toBeNull();
  });

  it('ignores a search or hash without its leading marker instead of gluing it to the path', () => {
    expect(safeRememberedPath({ pathname: '/home', search: '//evil.example', hash: 'x' })).toBe(
      '/home',
    );
  });
});

describe('afterSignInPath', () => {
  it('falls back to the parent home when nothing safe was remembered', () => {
    expect(afterSignInPath(null)).toBe(DEFAULT_AFTER_SIGN_IN);
    expect(afterSignInPath({})).toBe(DEFAULT_AFTER_SIGN_IN);
    expect(afterSignInPath({ from: { pathname: '//evil.example' } })).toBe(DEFAULT_AFTER_SIGN_IN);
  });

  it('returns the remembered destination', () => {
    expect(afterSignInPath({ from: { pathname: '/island/c-1', search: '?from=%2Fhome' } })).toBe(
      '/island/c-1?from=%2Fhome',
    );
  });
});
