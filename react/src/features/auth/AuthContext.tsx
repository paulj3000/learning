import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { notePrincipal } from '../../api/principalCaches';
import { cognitoAuth, isCognitoConfigured } from '../../lib/cognito';
import { TimeoutError, withTimeout } from '../../lib/withTimeout';
import { AUTH_CHECK_TIMEOUT_MS } from './authNoticeCopy';
import { isReauthenticating, onReauthenticationEnd } from './recentSignIn/recentSignIn';
import { bypassUnsavedWorkWarnings, rearmUnsavedWorkWarnings } from '../portal/exit/unsavedWork';
import { onSessionExpired, rearmSessionExpiry } from '../../api/sessionExpiry';

/**
 * - `unconfigured`: this build has no Cognito pool and client (`VITE_COGNITO_*`).
 * - `unavailable`: Cognito did not answer in time; the parent can try again. Never treated
 *   as signed out, so a slow network does not bounce a parent to the sign-in page.
 */
export type AuthStatus =
  'unconfigured' | 'loading' | 'authenticated' | 'unauthenticated' | 'unavailable';

interface AuthContextValue {
  status: AuthStatus;
  userId: string | null;
  /**
   * Whether the signed-in user belongs to the Cognito `Admins` group
   * (created with the user pool; granted out of band, `scripts/grant-admin.ts`). Read from the ID token's `cognito:groups`
   * claim rather than a separate call, since the session is already read
   * once per sign-in to get a fresh token. Always `false` while
   * unauthenticated/unconfigured — `RequireAdmin` (src/features/auth/RequireAdmin.tsx)
   * is what actually gates the admin section, this is just the signal it reads.
   */
  isAdmin: boolean;
  /**
   * Whether the signed-in admin is also in `Superusers` (ADR-031), which is
   * what unlocks destructive admin actions such as deleting an adventure.
   * Only ever `true` alongside `isAdmin`; the backend enforces the same rule
   * on its own (Django checks the same group claim).
   */
  isSuperuser: boolean;
  /**
   * True when the last session ended because Django refused it mid-use (LAI-NAV-08), so the
   * sign-in page can say why. Cleared by the next sign-in.
   */
  sessionExpired?: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

/**
 * Admin flags from an ID token's `cognito:groups` claim. A `Superusers`
 * member who is not also in `Admins` gets neither flag: every admin page and
 * read is `Admins`-gated, so that account could not use the admin section.
 */
export function adminAccessFromGroups(groups: unknown): { isAdmin: boolean; isSuperuser: boolean } {
  const list = Array.isArray(groups) ? groups : [];
  const isAdmin = list.includes('Admins');
  return { isAdmin, isSuperuser: isAdmin && list.includes('Superusers') };
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatusState] = useState<AuthStatus>(
    isCognitoConfigured ? 'loading' : 'unconfigured',
  );
  // Only the newest session read may set state, so a late answer cannot overwrite a newer one.
  const generation = useRef(0);
  const [userId, setUserId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperuser, setIsSuperuser] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  // The session-expiry listener below is registered once, so it reads the status through a ref.
  // The ref changes together with the state (not in an effect after the render), so a report that
  // arrives right after sign-in is never judged against a stale status (LAI-NAV-08).
  const statusRef = useRef<AuthStatus>(status);
  function setStatus(next: AuthStatus) {
    statusRef.current = next;
    setStatusState(next);
  }

  async function refresh(options: { quiet?: boolean } = {}): Promise<void> {
    if (!isCognitoConfigured) {
      setStatus('unconfigured');
      return;
    }
    const current = ++generation.current;
    // Quiet keeps the current screen mounted while the session is re-read.
    if (!options.quiet) setStatus('loading');
    try {
      const auth = cognitoAuth();
      // Bounded: reading the session can refresh tokens over the network.
      const { user, tokens } = await withTimeout(
        (async () => {
          const signedIn = await auth.getCurrentUser();
          return { user: signedIn, tokens: await auth.getTokens() };
        })(),
        AUTH_CHECK_TIMEOUT_MS,
        'Reading the Cognito session',
      );
      if (current !== generation.current) return;
      // Another parent on this device: drop every cached answer before any screen reads it
      // (LAI-AUTH-06, defence in depth; the server already scopes every answer).
      notePrincipal('parent', user.userId);
      setUserId(user.userId);
      const groups = tokens?.idClaims?.['cognito:groups'];
      const access = adminAccessFromGroups(groups);
      setIsAdmin(access.isAdmin);
      setIsSuperuser(access.isSuperuser);
      // LAI-NAV-16g: signed in, so the unsaved-work guards are on again (LAI 12 B3).
      rearmUnsavedWorkWarnings();
      setSessionExpired(false);
      rearmSessionExpiry();
      setStatus('authenticated');
    } catch (error) {
      if (current !== generation.current) return;
      if (error instanceof TimeoutError) {
        setStatus('unavailable');
        return;
      }
      // LAI-NAV-16g: signed out or expired: no unsaved-work warning may hold the redirect.
      bypassUnsavedWorkWarnings();
      notePrincipal('parent', null);
      setUserId(null);
      setIsAdmin(false);
      setIsSuperuser(false);
      setStatus('unauthenticated');
    }
  }

  useEffect(() => {
    void refresh();
    if (!isCognitoConfigured) return;
    const stopListening = cognitoAuth().onEvent((event) => {
      // A recent sign-in verification (LAI-0209) signs out and in again on
      // purpose; the page stays as it is and the session is read once it ends.
      if (isReauthenticating()) return;
      if (event === 'signedIn' || event === 'signedOut') {
        void refresh();
      }
    });
    const stopReauth = onReauthenticationEnd(() => void refresh({ quiet: true }));
    // Django refused the session mid-use (LAI-NAV-08, D-NAV-08-A). The Cognito session may still
    // look valid locally (Django refused a freshly refreshed token), so it is ended here; the
    // page's guard then sends the parent to sign in with the page remembered, and signing in
    // brings them back to it. Fires at most once per session (`sessionExpiry`), so nothing loops.
    // Returns whether it acted: a report it ignores (no session yet, or a verification running)
    // does not use up the once-per-session signal, so a later real expiry is still handled.
    const stopExpiry = onSessionExpired(() => {
      if (isReauthenticating() || statusRef.current !== 'authenticated') return false;
      // LAI-NAV-16g: first, so no unsaved-work warning or held Back can delay the expiry redirect.
      bypassUnsavedWorkWarnings();
      setSessionExpired(true);
      void signOut();
      return true;
    });
    return () => {
      stopListening();
      stopReauth();
      stopExpiry();
    };
  }, []);

  async function signOut(): Promise<void> {
    // Before anything else, so no unsaved-work warning can hold or delay leaving (LAI 08, B3).
    bypassUnsavedWorkWarnings();
    try {
      if (isCognitoConfigured) await cognitoAuth().signOut();
    } finally {
      // LAI 12 B3 (b): always re-read the session. If Cognito's sign-out failed and the parent is
      // still signed in, the read re-arms the guards, so unsaved work is never left unprotected.
      await refresh();
    }
  }

  return (
    <AuthContext.Provider
      value={{
        status,
        userId,
        isAdmin,
        isSuperuser,
        sessionExpired,
        refresh: () => refresh(),
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
