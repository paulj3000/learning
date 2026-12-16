import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, adminAccessFromGroups, useAuth } from './AuthContext';
import { AUTH_CHECK_TIMEOUT_MS } from './authNoticeCopy';
import { endReauthentication, verifyRecentSignIn } from './recentSignIn/recentSignIn';
import { rearmUnsavedWorkWarnings, unsavedWorkBypassed } from '../portal/exit/unsavedWork';
import { reportSessionExpired, resetSessionExpiryForTests } from '../../api/sessionExpiry';
import { registerPrincipalCache, resetPrincipalsForTests } from '../../api/principalCaches';

const fake = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getTokens: vi.fn(),
  onEvent: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock('../../lib/cognito', () => ({ cognitoAuth: () => fake, isCognitoConfigured: true }));
const getCurrentUser = fake.getCurrentUser;

type EventCallback = (event: string) => void;
let eventCallback: EventCallback = () => undefined;
const hubCallback = ({ payload }: { payload: { event: string } }) => eventCallback(payload.event);

function Probe() {
  const { status } = useAuth();
  return <p>status:{status}</p>;
}

beforeEach(() => {
  endReauthentication();
  resetSessionExpiryForTests();
  fake.signOut.mockReset();
  fake.signOut.mockImplementation(async () => {
    getCurrentUser.mockRejectedValue(new Error('signed out'));
  });
  fake.onEvent.mockImplementation((callback: EventCallback) => {
    eventCallback = callback;
    return () => undefined;
  });
  getCurrentUser.mockReset();
  getCurrentUser.mockResolvedValue({ userId: 'u1', username: 'u1' });
  fake.getTokens.mockResolvedValue(null);
});

describe('AuthContext during a recent sign-in verification (LAI-0209)', () => {
  it('ignores the deliberate sign-out and re-reads the session quietly when it ends', async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText('status:authenticated')).toBeInTheDocument();
    const deps = {
      getCurrentUser: vi.fn(async () => ({ userId: 'u1', username: 'u1' })),
      signOut: vi.fn(async () => undefined),
      signIn: vi.fn(async () => ({ isSignedIn: true, nextStep: { signInStep: 'DONE' } })),
    };
    await verifyRecentSignIn({ userId: 'u1', loginId: 'p@example.com' }, 'pw', deps);

    getCurrentUser.mockClear();
    act(() => hubCallback({ payload: { event: 'signedOut' } }));
    act(() => hubCallback({ payload: { event: 'signedIn' } }));
    expect(getCurrentUser).not.toHaveBeenCalled();
    expect(screen.getByText('status:authenticated')).toBeInTheDocument();

    act(() => endReauthentication());
    await waitFor(() => expect(getCurrentUser).toHaveBeenCalledTimes(1));
    expect(screen.getByText('status:authenticated')).toBeInTheDocument();
    expect(screen.queryByText('status:loading')).not.toBeInTheDocument();
  });

  it('signs the page out when the verification ends without a session', async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText('status:authenticated')).toBeInTheDocument();
    await verifyRecentSignIn({ userId: 'u1', loginId: 'p' }, 'pw', {
      getCurrentUser: vi.fn(async () => ({ userId: 'u1', username: 'u1' })),
      signOut: vi.fn(async () => undefined),
      signIn: vi.fn(async () => {
        throw Object.assign(new Error('no'), { name: 'NotAuthorizedException' });
      }),
    });
    getCurrentUser.mockRejectedValue(new Error('signed out'));
    act(() => endReauthentication());
    expect(await screen.findByText('status:unauthenticated')).toBeInTheDocument();
  });

  it('still follows ordinary sign-in and sign-out events', async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText('status:authenticated')).toBeInTheDocument();
    getCurrentUser.mockRejectedValue(new Error('signed out'));
    act(() => hubCallback({ payload: { event: 'signedOut' } }));
    expect(await screen.findByText('status:unauthenticated')).toBeInTheDocument();
  });
});

describe('AuthContext admin flags', () => {
  it('reads the groups from the ID token claims', async () => {
    fake.getTokens.mockResolvedValue({ idClaims: { 'cognito:groups': ['Admins', 'Superusers'] } });
    function Flags() {
      const { isAdmin, isSuperuser } = useAuth();
      return <p>{`admin:${isAdmin} super:${isSuperuser}`}</p>;
    }
    render(
      <AuthProvider>
        <Flags />
      </AuthProvider>,
    );
    expect(await screen.findByText('admin:true super:true')).toBeInTheDocument();
  });

  it('a Superuser outside Admins gets neither flag', () => {
    expect(adminAccessFromGroups(['Superusers'])).toEqual({ isAdmin: false, isSuperuser: false });
    expect(adminAccessFromGroups(undefined)).toEqual({ isAdmin: false, isSuperuser: false });
  });
});

describe('AuthContext bounds the session read (P0)', () => {
  it('reports Cognito as unavailable, not signed out, when the session read never finishes', async () => {
    vi.useFakeTimers();
    try {
      fake.getTokens.mockReturnValue(new Promise(() => undefined));
      render(
        <AuthProvider>
          <Probe />
        </AuthProvider>,
      );
      expect(screen.getByText('status:loading')).toBeInTheDocument();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(AUTH_CHECK_TIMEOUT_MS);
      });
      expect(screen.getByText('status:unavailable')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('AuthContext and the unsaved-work guards (LAI-NAV-16g, LAI 12 B3)', () => {
  it('sign-out turns the guards off before leaving; signing in turns them back on', async () => {
    let signOutNow: () => Promise<void> = async () => undefined;
    function SignOutProbe() {
      const { status, signOut } = useAuth();
      signOutNow = signOut;
      return <p>status:{status}</p>;
    }
    fake.signOut.mockImplementation(async () => {
      // The guards are already off when the session is cleared.
      expect(unsavedWorkBypassed()).toBe(true);
    });
    render(
      <AuthProvider>
        <SignOutProbe />
      </AuthProvider>,
    );
    expect(await screen.findByText('status:authenticated')).toBeInTheDocument();
    expect(unsavedWorkBypassed()).toBe(false);
    getCurrentUser.mockRejectedValue(new Error('signed out'));
    await act(() => signOutNow());
    expect(await screen.findByText('status:unauthenticated')).toBeInTheDocument();
    expect(unsavedWorkBypassed()).toBe(true);
    expect(fake.signOut).toHaveBeenCalledOnce();
  });

  it('a Cognito sign-out that fails still re-reads the session and re-arms the guards (LAI 12 B3 b)', async () => {
    let signOutNow: () => Promise<void> = async () => undefined;
    function SignOutProbe() {
      const { status, signOut } = useAuth();
      signOutNow = signOut;
      return <p>status:{status}</p>;
    }
    fake.signOut.mockRejectedValue(new Error('network'));
    render(
      <AuthProvider>
        <SignOutProbe />
      </AuthProvider>,
    );
    expect(await screen.findByText('status:authenticated')).toBeInTheDocument();
    await act(async () => {
      await expect(signOutNow()).rejects.toThrow('network');
    });
    // Still signed in, so the unsaved-work guards are on again.
    expect(await screen.findByText('status:authenticated')).toBeInTheDocument();
    expect(getCurrentUser).toHaveBeenCalledTimes(2);
    expect(unsavedWorkBypassed()).toBe(false);
  });

  it('an expired session (the read fails) turns the guards off too', async () => {
    rearmUnsavedWorkWarnings();
    getCurrentUser.mockRejectedValue(new Error('expired'));
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText('status:unauthenticated')).toBeInTheDocument();
    expect(unsavedWorkBypassed()).toBe(true);
  });

  it('a session Django refused (LAI-NAV-08) turns the guards off before the redirect', async () => {
    resetSessionExpiryForTests();
    rearmUnsavedWorkWarnings();
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText('status:authenticated')).toBeInTheDocument();
    expect(unsavedWorkBypassed()).toBe(false);
    fake.signOut.mockImplementation(async () => {
      expect(unsavedWorkBypassed()).toBe(true);
    });
    getCurrentUser.mockRejectedValue(new Error('expired'));
    act(() => reportSessionExpired());
    expect(unsavedWorkBypassed()).toBe(true);
    expect(await screen.findByText('status:unauthenticated')).toBeInTheDocument();
  });
});

describe('AuthContext ends a session Django refused (LAI-NAV-08, D-NAV-08-A)', () => {
  function Expired() {
    const { status, sessionExpired } = useAuth();
    return <p>{`status:${status} expired:${String(sessionExpired)}`}</p>;
  }

  it('signs out once, however many requests report it', async () => {
    render(
      <AuthProvider>
        <Expired />
      </AuthProvider>,
    );
    expect(await screen.findByText('status:authenticated expired:false')).toBeInTheDocument();
    act(() => {
      for (let i = 0; i < 5; i += 1) reportSessionExpired();
    });
    expect(await screen.findByText('status:unauthenticated expired:true')).toBeInTheDocument();
    expect(fake.signOut).toHaveBeenCalledTimes(1);
  });

  it('clears the flag and re-arms on the next sign-in', async () => {
    render(
      <AuthProvider>
        <Expired />
      </AuthProvider>,
    );
    expect(await screen.findByText('status:authenticated expired:false')).toBeInTheDocument();
    act(() => reportSessionExpired());
    expect(await screen.findByText('status:unauthenticated expired:true')).toBeInTheDocument();

    getCurrentUser.mockResolvedValue({ userId: 'u1', username: 'u1' });
    act(() => hubCallback({ payload: { event: 'signedIn' } }));
    expect(await screen.findByText('status:authenticated expired:false')).toBeInTheDocument();

    act(() => reportSessionExpired());
    expect(await screen.findByText('status:unauthenticated expired:true')).toBeInTheDocument();
    expect(fake.signOut).toHaveBeenCalledTimes(2);
  });

  it('handles an expiry right after sign-in, before React has re-rendered (CI race)', async () => {
    let finishSessionRead: () => void = () => undefined;
    getCurrentUser.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishSessionRead = () => resolve({ userId: 'u1', username: 'u1' });
        }),
    );
    render(
      <AuthProvider>
        <Expired />
      </AuthProvider>,
    );
    expect(screen.getByText('status:loading expired:false')).toBeInTheDocument();
    // A report while the session is still being read is ignored and does not use up the signal.
    act(() => reportSessionExpired());
    expect(fake.signOut).not.toHaveBeenCalled();

    // The session read finishes and the report arrives in the same tick, before any re-render.
    // Inside one act() React does not re-render until the callback ends, so the report below sees
    // the status the session read just set, before any render or effect has run.
    await act(async () => {
      finishSessionRead();
      await new Promise((resolve) => setTimeout(resolve, 0));
      reportSessionExpired();
    });
    expect(await screen.findByText('status:unauthenticated expired:true')).toBeInTheDocument();
    expect(fake.signOut).toHaveBeenCalledTimes(1);
  });

  it('ignores a report while nobody is signed in', async () => {
    getCurrentUser.mockRejectedValue(new Error('signed out'));
    render(
      <AuthProvider>
        <Expired />
      </AuthProvider>,
    );
    expect(await screen.findByText('status:unauthenticated expired:false')).toBeInTheDocument();
    act(() => reportSessionExpired());
    expect(fake.signOut).not.toHaveBeenCalled();
    expect(screen.getByText('status:unauthenticated expired:false')).toBeInTheDocument();
  });

  it('ignores a report during a recent sign-in verification (LAI-0209)', async () => {
    render(
      <AuthProvider>
        <Expired />
      </AuthProvider>,
    );
    expect(await screen.findByText('status:authenticated expired:false')).toBeInTheDocument();
    let resolveSignIn: () => void = () => undefined;
    const signIn = vi.fn(
      () =>
        new Promise<{ isSignedIn: boolean; nextStep: { signInStep: string } }>((resolve) => {
          resolveSignIn = () => resolve({ isSignedIn: true, nextStep: { signInStep: 'DONE' } });
        }),
    );
    const verification = verifyRecentSignIn({ userId: 'u1', loginId: 'p' }, 'pw', {
      getCurrentUser: vi.fn(async () => ({ userId: 'u1', username: 'u1' })),
      signOut: vi.fn(async () => undefined),
      signIn,
    });
    await waitFor(() => expect(signIn).toHaveBeenCalled());
    act(() => reportSessionExpired());
    expect(fake.signOut).not.toHaveBeenCalled();
    resolveSignIn();
    await verification;
    act(() => endReauthentication());
  });
});

describe('AuthContext and per-person client caches on a shared device (LAI-AUTH-06)', () => {
  beforeEach(() => resetPrincipalsForTests());

  it('clears every cached answer on sign-out and again when another parent signs in', async () => {
    const clear = vi.fn();
    const stop = registerPrincipalCache(clear);
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText('status:authenticated')).toBeInTheDocument();
    const afterFirstSignIn = clear.mock.calls.length;
    expect(afterFirstSignIn).toBeGreaterThanOrEqual(1);

    // Reading the session again for the same parent keeps the caches.
    act(() => hubCallback({ payload: { event: 'signedIn' } }));
    await waitFor(() => expect(getCurrentUser).toHaveBeenCalledTimes(2));
    expect(clear).toHaveBeenCalledTimes(afterFirstSignIn);

    getCurrentUser.mockRejectedValue(new Error('signed out'));
    act(() => hubCallback({ payload: { event: 'signedOut' } }));
    expect(await screen.findByText('status:unauthenticated')).toBeInTheDocument();
    expect(clear).toHaveBeenCalledTimes(afterFirstSignIn + 1);

    getCurrentUser.mockResolvedValue({ userId: 'u2', username: 'u2' });
    act(() => hubCallback({ payload: { event: 'signedIn' } }));
    expect(await screen.findByText('status:authenticated')).toBeInTheDocument();
    expect(clear).toHaveBeenCalledTimes(afterFirstSignIn + 2);
    stop();
  });
});
