import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { RequireGuest } from './RequireGuest';
import { useAuth } from './AuthContext';
import type { AuthStatus } from './AuthContext';

function LocationProbe() {
  const location = useLocation();
  return <p>At {`${location.pathname}${location.search}`}</p>;
}

vi.mock('./AuthContext', () => ({
  useAuth: vi.fn(),
}));

const useAuthMock = vi.mocked(useAuth);

function renderAtSignIn(status: AuthStatus, from?: unknown) {
  useAuthMock.mockReturnValue({
    status,
    userId: status === 'authenticated' ? 'parent-1' : null,
    isAdmin: false,
    isSuperuser: false,
    refresh: vi.fn(),
    signOut: vi.fn(),
  });

  return render(
    <MemoryRouter initialEntries={[{ pathname: '/sign-in', state: from ? { from } : null }]}>
      <Routes>
        <Route
          path="/sign-in"
          element={
            <RequireGuest>
              <p>Sign-in form</p>
            </RequireGuest>
          }
        />
        <Route path="/home" element={<p>Parent dashboard</p>} />
        <Route path="/adventures/:id" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('RequireGuest', () => {
  it('renders the guarded content when unauthenticated', () => {
    renderAtSignIn('unauthenticated');
    expect(screen.getByText('Sign-in form')).toBeInTheDocument();
  });

  it('renders the guarded content when the backend is unconfigured', () => {
    renderAtSignIn('unconfigured');
    expect(screen.getByText('Sign-in form')).toBeInTheDocument();
  });

  it('shows a loading state instead of the form while auth status is loading', () => {
    renderAtSignIn('loading');
    expect(screen.getByText(/loading your account/i)).toBeInTheDocument();
    expect(screen.queryByText('Sign-in form')).not.toBeInTheDocument();
  });

  it('redirects an already-authenticated parent away from the sign-in form', () => {
    renderAtSignIn('authenticated');
    expect(screen.getByText('Parent dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Sign-in form')).not.toBeInTheDocument();
  });

  it('returns an authenticated parent to the remembered deep link, query kept (LAI-NAV-08)', () => {
    renderAtSignIn('authenticated', {
      pathname: '/adventures/three-planks',
      search: '?returnTo=%2Fisland%2Fc-1',
    });
    expect(
      screen.getByText('At /adventures/three-planks?returnTo=%2Fisland%2Fc-1'),
    ).toBeInTheDocument();
  });

  it('never follows a remembered destination off this app (LAI-NAV-08)', () => {
    renderAtSignIn('authenticated', { pathname: '//evil.example/adventures/x' });
    expect(screen.getByText('Parent dashboard')).toBeInTheDocument();
  });
});
