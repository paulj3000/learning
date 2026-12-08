import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, adminAccessFromGroups, useAuth } from './AuthContext';
import { AUTH_CHECK_TIMEOUT_MS } from './authNoticeCopy';
import { endReauthentication, verifyRecentSignIn } from './recentSignIn/recentSignIn';
import { rearmUnsavedWorkWarnings, unsavedWorkBypassed } from '../portal/exit/unsavedWork';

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
});
