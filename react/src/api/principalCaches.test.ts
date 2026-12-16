import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearPrincipalCaches,
  notePrincipal,
  registerPrincipalCache,
  resetPrincipalsForTests,
} from './principalCaches';

describe('principalCaches (AUTH-06)', () => {
  beforeEach(() => resetPrincipalsForTests());

  it('clears every registered cache when the child changes', () => {
    const clear = vi.fn();
    const stop = registerPrincipalCache(clear);
    notePrincipal('child', 'child-a');
    expect(clear).toHaveBeenCalledTimes(1);
    notePrincipal('child', 'child-a');
    expect(clear).toHaveBeenCalledTimes(1);
    notePrincipal('child', 'child-b');
    expect(clear).toHaveBeenCalledTimes(2);
    notePrincipal('child', null);
    expect(clear).toHaveBeenCalledTimes(3);
    stop();
  });

  it('clears when a parent signs in or out, independently of the child', () => {
    const clear = vi.fn();
    const stop = registerPrincipalCache(clear);
    notePrincipal('child', 'child-a');
    notePrincipal('parent', 'parent-1');
    notePrincipal('parent', 'parent-1');
    notePrincipal('parent', null);
    expect(clear).toHaveBeenCalledTimes(3);
    stop();
  });

  it('stops calling a cache once it unregisters', () => {
    const clear = vi.fn();
    registerPrincipalCache(clear)();
    clearPrincipalCaches();
    notePrincipal('child', 'child-z');
    expect(clear).not.toHaveBeenCalled();
  });
});
