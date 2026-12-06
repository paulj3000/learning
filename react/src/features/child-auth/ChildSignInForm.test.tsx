import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChildSession, ChildSessionApi } from './childSessionApi';
import { ChildSignInForm } from './ChildSignInForm';

const adopt = vi.fn();
vi.mock('./ChildSessionContext', () => ({
  useChildSession: () => ({ status: 'signedOut', child: null, csrfToken: null, adopt }),
}));

const SESSION: ChildSession = {
  child: { id: 'child-9', nickname: 'Bramble', ageBand: 'PATHFINDERS', avatarKey: 'fox' },
  csrfToken: 'csrf',
  expiresAt: '2026-12-01T00:00:00Z',
  remembered: false,
};

function api(overrides: Partial<ChildSessionApi> = {}): ChildSessionApi {
  return {
    read: vi.fn(),
    restore: vi.fn(),
    end: vi.fn(),
    create: vi.fn(async () => ({ ok: true as const, session: SESSION })),
    ...overrides,
  };
}

function renderForm(sessionApi: ChildSessionApi) {
  return render(
    <MemoryRouter initialEntries={['/sign-in']}>
      <Routes>
        <Route path="/sign-in" element={<ChildSignInForm headingId="h" api={sessionApi} />} />
        <Route path="/island/:childId/realms" element={<p>Realm Explorer</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function fill(user: ReturnType<typeof userEvent.setup>, name = 'Bramble.fox') {
  await user.type(screen.getByLabelText('Username'), name);
  await user.type(screen.getByLabelText('Password'), 'correct horse');
}

describe('ChildSignInForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('signs in, opens the server session, and routes to the session child', async () => {
    const sessionApi = api();
    const user = userEvent.setup();
    renderForm(sessionApi);
    await fill(user);
    await user.click(screen.getByLabelText('Remember me on this device'));
    await user.click(screen.getByRole('button', { name: 'Start my adventure' }));

    expect(await screen.findByText('Realm Explorer')).toBeInTheDocument();
    expect(sessionApi.create).toHaveBeenCalledWith('bramble.fox', 'correct horse', true);
    expect(adopt).toHaveBeenCalledWith(SESSION);
    expect(screen.queryByDisplayValue('correct horse')).not.toBeInTheDocument();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('says to ask a grown-up when the server refuses the sign-in', async () => {
    const user = userEvent.setup();
    renderForm(
      api({ create: vi.fn(async () => ({ ok: false as const, failure: 'unavailable' as const })) }),
    );
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Start my adventure' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/ask your grown-up/i);
    await waitFor(() => expect(screen.getByLabelText('Password')).toHaveValue(''));
  });

  it('does not call the server without a username and password', async () => {
    const sessionApi = api();
    const user = userEvent.setup();
    renderForm(sessionApi);
    await user.click(screen.getByRole('button', { name: 'Start my adventure' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/username and your password/i);
    expect(sessionApi.create).not.toHaveBeenCalled();
  });

  it('shows the short-break copy when the server pauses sign-in', async () => {
    const user = userEvent.setup();
    renderForm(
      api({ create: vi.fn(async () => ({ ok: false as const, failure: 'throttled' as const })) }),
    );
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Start my adventure' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Let's take a short break. Please ask your grown-up for help.",
    );
  });

  it('shows the calm not-available copy when the service is down', async () => {
    const user = userEvent.setup();
    renderForm(
      api({
        create: vi.fn(async () => ({
          ok: false as const,
          failure: 'service_unavailable' as const,
        })),
      }),
    );
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Start my adventure' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/not available right now/i);
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });

  it('keeps password manager hints, remember me off by default, and the grown-up hint', () => {
    renderForm(api());
    expect(screen.getByLabelText('Username')).toHaveAttribute('autocomplete', 'username');
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'current-password');
    expect(screen.getByLabelText('Remember me on this device')).not.toBeChecked();
    expect(screen.getByText('Your grown-up decides whether this works.')).toBeInTheDocument();
  });

  it('tells a child to ask their grown-up if they forgot their password', () => {
    renderForm(api());
    expect(screen.getByText(/forgot your password\? ask your grown-up/i)).toBeInTheDocument();
  });
});
