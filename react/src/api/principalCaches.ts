/**
 * Client caches that hold one person's answers, cleared whenever the person using the page
 * changes (LAI-AUTH-06 and AUTH-09, ADR-075).
 *
 * On a shared device one child can sign out and a sibling sign in, or a parent can sign in over a
 * child, without a page load. The server already scopes every answer to whoever is signed in. This
 * module stops the client reusing an earlier person's cached answer for as long as it stays
 * "fresh". A module that caches per-child or per-parent data registers its clear function here,
 * once, when it loads.
 *
 * The parent principal and the child principal are tracked separately. On main the parent is
 * reported by `AuthProvider`; the child principal is reported by `ChildSessionProvider` once
 * independent child sign-in (PR #119, ADR-075) lands. Either one changing clears everything.
 */

export type PrincipalKind = 'parent' | 'child';

const clears = new Set<() => void>();
const current: Record<PrincipalKind, string | null> = { parent: null, child: null };

/** Registers a cache's clear function; returns a function that unregisters it. */
export function registerPrincipalCache(clear: () => void): () => void {
  clears.add(clear);
  return () => clears.delete(clear);
}

/** Clears every registered cache now. */
export function clearPrincipalCaches(): void {
  for (const clear of clears) clear();
}

/**
 * Records who is signed in for one kind of principal (`null` when nobody is). Clears every cache
 * when that is a different person from before. Call it synchronously, at the moment the provider
 * learns the new identity, so no screen can read a cache in between.
 */
export function notePrincipal(kind: PrincipalKind, id: string | null): void {
  if (current[kind] === id) return;
  current[kind] = id;
  clearPrincipalCaches();
}

/** Tests only: forget the recorded principals (registered caches stay registered). */
export function resetPrincipalsForTests(): void {
  current.parent = null;
  current.child = null;
}
