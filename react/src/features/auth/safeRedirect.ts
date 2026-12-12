/**
 * Where to go after signing in (LAI-NAV-08).
 *
 * A guard that sends a visitor to sign in remembers the page they asked for in router state
 * (`state.from`). After sign-in the visitor returns there, with its query and hash kept, so a
 * deep link such as `/adventures/x?returnTo=...` survives the detour. The remembered value is
 * accepted only if it is a same-origin path inside this app. Anything else goes to the default.
 * This decides where to go, not who may see it: the destination's own guard and the server
 * still authorize every request, so a remembered path never grants access to anything.
 */

import { isSafeInAppPath } from '../portal/destinations/safePath';

export const DEFAULT_AFTER_SIGN_IN = '/home';

/** The part of a router location a guard stores. */
export interface RememberedLocation {
  pathname?: unknown;
  search?: unknown;
  hash?: unknown;
}

/** Routes a remembered destination must never be: going back to them would loop or confuse. */
const AUTH_PAGES = ['/sign-in', '/sign-up', '/confirm', '/forgot-password'];

function isAuthPage(pathname: string): boolean {
  const lower = pathname.toLowerCase().replace(/\/+$/, '');
  return AUTH_PAGES.some((page) => lower === page);
}

/**
 * The remembered destination as `pathname + search + hash` if it is safe, otherwise null.
 * Deny by default. The whole value must pass the one shared primitive, `isSafeInAppPath`
 * (LAI 04's `features/portal/destinations/safePath.ts`): a same-origin path with one leading
 * `/`, no `//` anywhere, no backslash, whitespace or control character. This policy then adds
 * its own two rules: never an auth page, and a search or hash only with its leading marker.
 */
export function safeRememberedPath(from: unknown): string | null {
  if (!from || typeof from !== 'object') return null;
  const { pathname, search, hash } = from as RememberedLocation;
  if (typeof pathname !== 'string' || isAuthPage(pathname)) return null;
  const query = typeof search === 'string' && search.startsWith('?') ? search : '';
  const fragment = typeof hash === 'string' && hash.startsWith('#') ? hash : '';
  const target = `${pathname}${query}${fragment}`;
  return isSafeInAppPath(pathname) && isSafeInAppPath(target) ? target : null;
}

/** Where to go after sign-in: the safe remembered destination, else the parent home. */
export function afterSignInPath(state: unknown): string {
  const from = state && typeof state === 'object' ? (state as { from?: unknown }).from : undefined;
  return safeRememberedPath(from) ?? DEFAULT_AFTER_SIGN_IN;
}
