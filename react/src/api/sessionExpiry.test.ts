import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  onSessionExpired,
  rearmSessionExpiry,
  reportSessionExpired,
  resetSessionExpiryForTests,
} from './sessionExpiry';

afterEach(() => resetSessionExpiryForTests());

describe('sessionExpiry (LAI-NAV-08)', () => {
  it('fires once however many requests report it, so nothing loops', () => {
    const listener = vi.fn();
    onSessionExpired(listener);
    for (let i = 0; i < 10; i += 1) reportSessionExpired();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('fires again only after a new session re-arms it', () => {
    const listener = vi.fn();
    onSessionExpired(listener);
    reportSessionExpired();
    rearmSessionExpiry();
    reportSessionExpired();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('stops calling a listener that unsubscribed', () => {
    const listener = vi.fn();
    onSessionExpired(listener)();
    reportSessionExpired();
    expect(listener).not.toHaveBeenCalled();
  });

  it('keeps notifying the other listeners when one throws', () => {
    const second = vi.fn();
    onSessionExpired(() => {
      throw new Error('boom');
    });
    onSessionExpired(second);
    expect(() => reportSessionExpired()).not.toThrow();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
