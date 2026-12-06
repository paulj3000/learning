/**
 * "Django refused the parent's session" as one app-wide signal (LAI-NAV-08, owner decision
 * D-NAV-08-A).
 *
 * Every API client reports here when Django still answers 401 after a forced token refresh, or
 * when the token is gone mid-session. The auth layer listens and sends the parent to sign in, with
 * the page they were on remembered, so they come back to it afterwards.
 *
 * The signal fires at most once per signed-in session: a page that makes ten requests at once
 * produces one sign-out, not ten, and nothing can loop. `rearmSessionExpiry` is called when a
 * session starts (the auth layer does it on sign-in).
 *
 * This module knows nothing about React or Cognito, so the transport stays independent of the UI.
 */

type Listener = () => void;

const listeners = new Set<Listener>();
let fired = false;

/** Reports that the session ended. Only the first report per session reaches the listeners. */
export function reportSessionExpired(): void {
  if (fired) return;
  fired = true;
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch {
      // A failing listener must not stop the others or break the request that reported it.
    }
  }
}

/** Listens for the end of the session. Returns the unsubscribe function. */
export function onSessionExpired(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** A new session started: the next expiry may be reported again. */
export function rearmSessionExpiry(): void {
  fired = false;
}

/** Test helper: forget every listener and re-arm. */
export function resetSessionExpiryForTests(): void {
  listeners.clear();
  fired = false;
}
