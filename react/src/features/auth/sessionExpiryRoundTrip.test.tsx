import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reportSessionExpired, resetSessionExpiryForTests } from '../../api/sessionExpiry';
import { AuthProvider } from './AuthContext';
import { RequireGuest } from './RequireGuest';
import { RequireParent } from './RequireParent';
import { SignInForm } from './SignInForm';

/** CI runs the whole suite on a loaded runner: wait longer than Testing Library's 1 s default. */
const WAIT = { timeout: 10_000 };

/**
 * LAI-NAV-08 (owner decision D-NAV-08-A): Django refuses the session mid-adventure, the parent
 * signs in again and lands back on the same adventure URL, query included. Uses the real
 * AuthProvider, guards and sign-in form; only Cognito is faked.
 */

type EventCallback = (event: string) => void;

const fake = vi.hoisted(() => ({
  signedIn: true,
  events: [] as Array<(event: string) => void>,
  getCurrentUser: vi.fn(),
  getTokens: vi.fn(),
  onEvent: vi.fn(),
  signOut: vi.fn(),
  signIn: vi.fn(),
}));
vi.mock('../../lib/cognito', () => ({ cognitoAuth: () => fake, isCognitoConfigured: true }));

function emit(event: string) {
  for (const callback of fake.events) callback(event);
}

function LocationProbe({ label }: { label: string }) {
  const location = useLocation();
  return <p>{`${label} ${location.pathname}${location.search}`}</p>;
}

const ADVENTURE =
  '/adventures/three-planks?returnTo=%2Fisland%2Fc-1%2Fexplore%2Fpirate-builder-bay';

function renderApp(start: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[start]}>
        <Routes>
          <Route
            path="/sign-in"
            element={
              <RequireGuest>
                <SignInForm />
              </RequireGuest>
            }
          />
          <Route path="/home" element={<LocationProbe label="Parent home" />} />
          <Route
            path="/adventures/:id"
            element={
              <RequireParent>
                <LocationProbe label="Adventure" />
              </RequireParent>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

beforeEach(() => {
  resetSessionExpiryForTests();
  fake.signedIn = true;
  fake.events = [];
  fake.getCurrentUser.mockReset();
  fake.getCurrentUser.mockImplementation(async () => {
    if (!fake.signedIn) throw new Error('not signed in');
    return { userId: 'u1', username: 'u1' };
  });
  fake.getTokens.mockResolvedValue(null);
  fake.onEvent.mockImplementation((callback: EventCallback) => {
    fake.events.push(callback);
    return () => undefined;
  });
  fake.signOut.mockReset();
  fake.signOut.mockImplementation(async () => {
    fake.signedIn = false;
    emit('signedOut');
  });
  fake.signIn.mockReset();
  fake.signIn.mockImplementation(async () => {
    fake.signedIn = true;
    emit('signedIn');
    return { isSignedIn: true, nextStep: { signInStep: 'DONE' } };
  });
});

describe('session expiry round trip (LAI-NAV-08)', () => {
  it(
    'returns the parent to the same adventure URL after signing in again',
    { timeout: 30_000 },
    async () => {
      renderApp(ADVENTURE);
      expect(await screen.findByText(`Adventure ${ADVENTURE}`, {}, WAIT)).toBeInTheDocument();

      // Several requests from the page are refused at once: one sign-out, no loop.
      act(() => {
        reportSessionExpired();
        reportSessionExpired();
        reportSessionExpired();
      });
      expect(await screen.findByRole('heading', { name: /sign in/i }, WAIT)).toBeInTheDocument();
      expect(screen.getByText(/you were signed out/i)).toBeInTheDocument();
      expect(fake.signOut).toHaveBeenCalledTimes(1);

      const user = userEvent.setup();
      await user.type(screen.getByLabelText(/email address/i), 'ada@example.com');
      await user.type(screen.getByLabelText(/^password$/i), 'supersecret');
      await user.click(screen.getByRole('button', { name: /^sign in$/i }));

      expect(await screen.findByText(`Adventure ${ADVENTURE}`, {}, WAIT)).toBeInTheDocument();
      expect(fake.signOut).toHaveBeenCalledTimes(1);
    },
  );

  it('shows no session notice on an ordinary sign-in redirect', { timeout: 30_000 }, async () => {
    fake.signedIn = false;
    renderApp(ADVENTURE);
    expect(await screen.findByRole('heading', { name: /sign in/i }, WAIT)).toBeInTheDocument();
    expect(screen.queryByText(/you were signed out/i)).not.toBeInTheDocument();
  });
});
