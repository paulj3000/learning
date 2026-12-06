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

export const DEFAULT_AFTER_SIGN_IN = '/home';

/** The part of a router location a guard stores. */
export interface RememberedLocation {
  pathname?: unknown;
  search?: unknown;
  hash?: unknown;
}

/** Routes a remembered destination must never be: going back to them would loop or confuse. */
const AUTH_PAGES = ['/sign-in', '/sign-up', '/confirm', '/forgot-password'];

// Characters that let a browser or router read a path as another origin or scheme:
// backslash (some browsers treat `/\host` as `//host`), and control or whitespace characters.
// eslint-disable-next-line no-control-regex
const UNSAFE_CHARS = /[\\\u0000-\u001f\u007f\s]/;

function isAuthPage(pathname: string): boolean {
  const lower = pathname.toLowerCase().replace(/\/+$/, '');
  return AUTH_PAGES.some((page) => lower === page);
}

/**
 * The remembered destination as `pathname + search + hash` if it is safe, otherwise null.
 * Deny by default: a value must be a string path that starts with exactly one `/`.
 */
export function safeRememberedPath(from: unknown): string | null {
  if (!from || typeof from !== 'object') return null;
  const { pathname, search, hash } = from as RememberedLocation;
  if (typeof pathname !== 'string') return null;
  if (!pathname.startsWith('/') || pathname.startsWith('//')) return null;
  if (UNSAFE_CHARS.test(pathname)) return null;
  if (isAuthPage(pathname)) return null;

  const query = typeof search === 'string' && search.startsWith('?') ? search : '';
  const fragment = typeof hash === 'string' && hash.startsWith('#') ? hash : '';
  if (UNSAFE_CHARS.test(query) || UNSAFE_CHARS.test(fragment)) return null;

  const target = `${pathname}${query}${fragment}`;
  // Final check with the URL parser: the result must stay on this origin.
  try {
    const base = 'https://lai.invalid';
    if (new URL(target, base).origin !== base) return null;
  } catch {
    return null;
  }
  return target;
}

/** Where to go after sign-in: the safe remembered destination, else the parent home. */
export function afterSignInPath(state: unknown): string {
  const from = state && typeof state === 'object' ? (state as { from?: unknown }).from : undefined;
  return safeRememberedPath(from) ?? DEFAULT_AFTER_SIGN_IN;
}
