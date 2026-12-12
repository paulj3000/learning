import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SignInForm } from './SignInForm';

const signInMock = vi.hoisted(() => vi.fn());
vi.mock('../../lib/cognito', () => ({
  cognitoAuth: () => ({ signIn: signInMock }),
  isCognitoConfigured: true,
}));

function LocationProbe() {
  const location = useLocation();
  return <p>At {`${location.pathname}${location.search}${location.hash}`}</p>;
}

async function signInFrom(from: unknown) {
  signInMock.mockResolvedValueOnce({ isSignedIn: true, nextStep: { signInStep: 'DONE' } });
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={[{ pathname: '/sign-in', state: { from } }]}>
      <Routes>
        <Route path="/sign-in" element={<SignInForm />} />
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
  await user.type(screen.getByLabelText(/email address/i), 'ada@example.com');
  await user.type(screen.getByLabelText(/^password$/i), 'supersecret');
  await user.click(screen.getByRole('button', { name: /^sign in$/i }));
}

describe('SignInForm', () => {
  beforeEach(() => {
    signInMock.mockReset();
  });

  it('shows a friendly message when credentials are rejected', async () => {
    signInMock.mockRejectedValueOnce(
      Object.assign(new Error('bad creds'), { name: 'NotAuthorizedException' }),
    );
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SignInForm />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email address/i), 'ada@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'supersecret');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => expect(signInMock).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('alert')).toHaveTextContent(/do not match/i);
  });

  it('explains a step the app cannot finish instead of signing in', async () => {
    signInMock.mockResolvedValueOnce({
      isSignedIn: false,
      nextStep: { signInStep: 'CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED' },
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SignInForm />
      </MemoryRouter>,
    );
    await user.type(screen.getByLabelText(/email address/i), 'ada@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'supersecret');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/reset your password/i);
  });

  it('requires an email and password before submitting', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SignInForm />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    expect(await screen.findByText(/enter an email/i)).toBeInTheDocument();
    expect(signInMock).not.toHaveBeenCalled();
  });

  it('returns to the remembered deep link with its query and hash (LAI-NAV-08)', async () => {
    await signInFrom({
      pathname: '/adventures/three-planks',
      search: '?returnTo=%2Fisland%2Fc-1',
      hash: '#start',
    });
    expect(
      await screen.findByText('At /adventures/three-planks?returnTo=%2Fisland%2Fc-1#start'),
    ).toBeInTheDocument();
  });

  it('goes to the parent home instead of an unsafe remembered destination (LAI-NAV-08)', async () => {
    await signInFrom({ pathname: '//evil.example/home' });
    expect(await screen.findByText('At /home')).toBeInTheDocument();
  });
});
