/**
 * LAI-NAV-04: the one safe-path primitive and the in-destination return policy (contract R4).
 *
 * `isSafeInAppPath` is shared by two policies (agreed with LAI 08):
 * - `safeReturnPath` (here): where a destination's "back" link may go. Narrow: this child's own
 *   pages of a few allowlisted shapes, no query, no fragment.
 * - the post-sign-in redirect (LAI 08, `features/auth`): wider, built on the same primitive.
 *
 * A path accepted here grants nothing (contract R5): the page it opens still runs its own guard
 * and Django still decides ownership, unlocks and age band. Pure: no React, no router.
 */

import { registeredReturnLabel, WELCOME_HARBOR_TITLE } from './destinations';

const SAFE_ORIGIN = 'https://lai.invalid';

/**
 * True for a same-origin, in-app path: exactly one leading "/", no "//" anywhere, no backslash,
 * no whitespace or control characters, no scheme, and still on the same origin when resolved.
 */
export function isSafeInAppPath(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 2048) return false;
  if (!value.startsWith('/') || value.includes('//') || value.includes('\\')) return false;
  // Whitespace and control characters (including DEL); a URL needs none of them.
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (code <= 0x20 || code === 0x7f) return false;
  }
  try {
    return new URL(value, SAFE_ORIGIN).origin === SAFE_ORIGIN;
  } catch {
    return false;
  }
}

const SLUG = '[a-z0-9][a-z0-9-]*';

/**
 * The shapes a destination may return to, after `/island/:childId`:
 * the Welcome Harbor page itself, the Realm Explorer, a Realm page, a 3D Area, a Place page.
 */
const RETURN_SHAPES: readonly RegExp[] = [
  /^$/,
  /^\/realms$/,
  new RegExp(`^/realms/${SLUG}$`),
  new RegExp(`^/explore/${SLUG}$`),
  new RegExp(`^/locations/${SLUG}$`),
];

const CHILD_PATH = /^\/island\/([^/?#]+)(\/[^?#]*)?$/;

/**
 * The `returnTo` of a destination, if it is one of this child's own allowlisted pages; otherwise
 * null. Never an external URL, another child, or anything with a query or fragment.
 */
export function safeReturnPath(childId: string, value: string | null | undefined): string | null {
  if (!value || !isSafeInAppPath(value)) return null;
  const match = CHILD_PATH.exec(value);
  if (!match) return null;
  let owner: string;
  try {
    owner = decodeURIComponent(match[1]);
  } catch {
    return null;
  }
  if (owner !== childId) return null;
  const rest = match[2] ?? '';
  return RETURN_SHAPES.some((shape) => shape.test(rest)) ? value : null;
}

/**
 * Child-facing label for a "back" link to an accepted return path, or null for the page's default.
 * A registered return target names its place (D1-R); otherwise only the harbor page says "harbor".
 */
export function returnLabel(childId: string, path: string | null): string | null {
  if (!path || safeReturnPath(childId, path) === null) return null;
  const registered = registeredReturnLabel(childId, path);
  if (registered) return registered;
  const rest = CHILD_PATH.exec(path)?.[2] ?? '';
  if (rest === '') return `Back to ${WELCOME_HARBOR_TITLE}`;
  if (rest.startsWith('/realms')) return 'Back to Realms';
  if (rest.startsWith('/explore/')) return 'Back to exploring';
  return null;
}
