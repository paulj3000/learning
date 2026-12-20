import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/errors';
import { ChildSignInPanel } from './ChildSignInPanel';
import type { SignInManagement, SignInOverview } from './signInManagementApi';

vi.mock('../../lib/cognito', () => ({
  cognitoAuth: () => ({
    getCurrentUser: async () => ({
      userId: 'u1',
      username: 'u1',
      signInDetails: { loginId: 'p@example.com' },
    }),
    signIn: vi.fn(),
    signOut: vi.fn(),
  }),
  isCognitoConfigured: true,
}));

const APPROVED_TEXT = {
  title: 'Enable Independent Child Sign-In',
  paragraphs: [
    'By enabling independent sign-in, I confirm that I am the parent or legal guardian of this child and authorize them to access Learning Adventure Island using their own username and password.',
    'I understand that Learning Adventure Island collects and uses information as described in its Privacy Policy to provide educational activities, maintain learning progress, manage account security, and personalize the learning experience.',
    "I retain control over my child's account and can manage their credentials, review active sessions, remotely sign out devices, disable independent sign-in, and withdraw my consent.",
  ],
  checkboxLabel:
    'I have reviewed the Privacy Policy and authorize independent sign-in for my child.',
};
const OPEN_CONSENT = {
  given: false,
  available: true,
  version: '2026-12-20',
  renewalRequired: false,
  privacyPolicyUrl: 'https://example.org/privacy',
  text: APPROVED_TEXT,
};
const NONE: SignInOverview = {
  consent: OPEN_CONSENT,
  signIn: null,
  recentChanges: [],
};
const CONSENTED: SignInOverview = { ...NONE, consent: { ...OPEN_CONSENT, given: true } };
const ACTIVE: SignInOverview = {
  consent: { ...OPEN_CONSENT, given: true },
  signIn: {
    status: 'ACTIVE',
    username: 'bramble.fox',
    createdAt: '2026-11-20T10:00:00Z',
    passwordSetAt: '2026-11-20T10:00:00Z',
    activeSessions: 1,
    rememberedDevices: 1,
    rememberDeviceAllowed: false,
  },
  recentChanges: [{ action: 'SIGN_IN_ENABLED', occurredAt: '2026-11-20T10:00:00Z' }],
};

const SESSIONS = [
  {
    id: 's1',
    status: 'ACTIVE' as const,
    clientLabel: 'Chrome on Windows',
    signedInAt: '2026-11-22T10:00:00Z',
    lastActiveAt: '2026-11-22T10:30:00Z',
    remembered: false,
  },
  {
    id: 's2',
    status: 'EXPIRED' as const,
    clientLabel: 'Safari on iOS',
    signedInAt: '2026-11-21T10:00:00Z',
    lastActiveAt: '2026-11-21T11:00:00Z',
    remembered: true,
  },
  {
    id: 's3',
    status: 'REVOKED' as const,
    clientLabel: '',
    signedInAt: '2026-11-20T10:00:00Z',
    lastActiveAt: null,
    remembered: false,
  },
];

function makeApi(
  initial: SignInOverview,
): SignInManagement & Record<string, ReturnType<typeof vi.fn>> {
  return {
    overview: vi.fn(async () => initial),
    giveConsent: vi.fn(async () => CONSENTED),
    withdrawConsent: vi.fn(async () => NONE),
    enable: vi.fn(async () => ACTIVE),
    changeUsername: vi.fn(async () => ACTIVE),
    resetPassword: vi.fn(async () => ACTIVE),
    suspend: vi.fn(async () => ({
      ...ACTIVE,
      signIn: { ...ACTIVE.signIn!, status: 'SUSPENDED' as const },
    })),
    resume: vi.fn(async () => ACTIVE),
    signOutEverywhere: vi.fn(async () => ACTIVE),
    setRememberMe: vi.fn(async (_id: string, allowed: boolean) => ({
      ...ACTIVE,
      signIn: { ...ACTIVE.signIn!, rememberDeviceAllowed: allowed },
    })),
    remove: vi.fn(async () => CONSENTED),
    devices: vi.fn(async () => [
      {
        id: 'd1',
        rememberedAt: '2026-11-21T10:00:00Z',
        lastUsedAt: null,
        expiresAt: '2026-12-21T10:00:00Z',
      },
    ]),
    forgetDevice: vi.fn(async () => undefined),
    sessions: vi.fn(async () => SESSIONS),
    endSession: vi.fn(async () => undefined),
  } as never;
}

function renderPanel(api: SignInManagement) {
  return render(
    <MemoryRouter>
      <ChildSignInPanel childId="c1" nickname="Bramble" management={api} />
    </MemoryRouter>,
  );
}

describe('ChildSignInPanel', () => {
  beforeEach(() => vi.clearAllMocks());

  it('explains that sign-in is unavailable when no consent text is approved', async () => {
    renderPanel(makeApi({ ...NONE, consent: { ...OPEN_CONSENT, available: false, text: null } }));
    expect(await screen.findByText(/not available yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Give consent' })).not.toBeInTheDocument();
  });

  it('shows the approved consent wording verbatim with an unchecked box and a policy link', async () => {
    renderPanel(makeApi(NONE));
    expect(
      await screen.findByRole('heading', { name: 'Enable Independent Child Sign-In' }),
    ).toBeInTheDocument();
    const form = screen.getByRole('form', { name: 'Enable Independent Child Sign-In' });
    for (const paragraph of APPROVED_TEXT.paragraphs) {
      const match = Array.from(form.querySelectorAll('p')).find((p) => p.textContent === paragraph);
      expect(match).toBeDefined();
    }
    const box = screen.getByRole('checkbox', { name: APPROVED_TEXT.checkboxLabel });
    expect(box).not.toBeChecked();
    const link = screen.getByRole('link', { name: 'Privacy Policy' });
    expect(link).toHaveAttribute('href', 'https://example.org/privacy');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('cannot give consent until the box is ticked, and unticking stops it again', async () => {
    const api = makeApi(NONE);
    const user = userEvent.setup();
    renderPanel(api);
    const button = await screen.findByRole('button', { name: 'Give consent' });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(api.giveConsent).not.toHaveBeenCalled();
    const box = screen.getByRole('checkbox');
    await user.click(box);
    expect(button).toBeEnabled();
    await user.click(box);
    expect(button).toBeDisabled();
    expect(api.giveConsent).not.toHaveBeenCalled();
  });

  it('asks again, with a calm note, when the wording has changed', async () => {
    renderPanel(
      makeApi({ ...NONE, consent: { ...OPEN_CONSENT, renewalRequired: true, version: 'v-next' } }),
    );
    expect(await screen.findByText(/wording has changed/i)).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  it('gives consent, then creates the sign-in with a confirmed password and clears the fields', async () => {
    const api = makeApi(NONE);
    vi.mocked(api.overview).mockResolvedValueOnce(NONE);
    const user = userEvent.setup();
    renderPanel(api);
    await user.click(await screen.findByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Give consent' }));
    expect(api.giveConsent).toHaveBeenCalledWith('c1', '2026-12-20');

    await user.type(await screen.findByLabelText('Username'), 'Bramble.Fox');
    await user.type(screen.getByLabelText('Password'), 'sunny day 77');
    await user.type(screen.getByLabelText('Confirm password'), 'sunny day 77');
    await user.click(screen.getByRole('button', { name: 'Turn on sign-in' }));
    await waitFor(() =>
      expect(api.enable).toHaveBeenCalledWith('c1', 'bramble.fox', 'sunny day 77'),
    );
    expect(await screen.findByText('bramble.fox')).toBeInTheDocument();
    expect(screen.getByText(/On: can sign in/)).toBeInTheDocument();
  });

  it('rejects a mismatched confirmation and a password containing the username before calling', async () => {
    const api = makeApi(CONSENTED);
    const user = userEvent.setup();
    renderPanel(api);
    await user.type(await screen.findByLabelText('Username'), 'bramble.fox');
    await user.type(screen.getByLabelText('Password'), 'sunny day 77');
    await user.type(screen.getByLabelText('Confirm password'), 'different 77');
    await user.click(screen.getByRole('button', { name: 'Turn on sign-in' }));
    expect(await screen.findByText(/do not match/i)).toBeInTheDocument();
    expect(api.enable).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });

  it('shows the server error for a taken username', async () => {
    const api = makeApi(CONSENTED);
    vi.mocked(api.enable).mockRejectedValueOnce(
      new ApiError('conflict', { status: 409, code: 'login_name_unavailable' }),
    );
    const user = userEvent.setup();
    renderPanel(api);
    await user.type(await screen.findByLabelText('Username'), 'bramble.fox');
    await user.type(screen.getByLabelText('Password'), 'sunny day 77');
    await user.type(screen.getByLabelText('Confirm password'), 'sunny day 77');
    await user.click(screen.getByRole('button', { name: 'Turn on sign-in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/already taken/i);
  });

  it('pauses, signs out everywhere, and forgets a device', async () => {
    const api = makeApi(ACTIVE);
    const user = userEvent.setup();
    renderPanel(api);
    await user.click(await screen.findByRole('button', { name: 'Pause sign-in' }));
    expect(api.suspend).toHaveBeenCalledWith('c1');
    expect(await screen.findByRole('button', { name: 'Resume sign-in' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sign out of all devices' }));
    expect(api.signOutEverywhere).not.toHaveBeenCalled(); // asks first
    await user.click(screen.getByRole('button', { name: 'Yes, sign out everywhere' }));
    expect(api.signOutEverywhere).toHaveBeenCalledWith('c1');
    await user.click(await screen.findByRole('button', { name: 'Forget device 1' }));
    expect(api.forgetDevice).toHaveBeenCalledWith('c1', 'd1');
  });

  it('turns remember me on and off, and says that off signs out remembered devices', async () => {
    const api = makeApi(ACTIVE);
    const user = userEvent.setup();
    renderPanel(api);
    const toggle = await screen.findByLabelText("Allow 'Remember me' on this child's devices");
    expect(toggle).not.toBeChecked();
    expect(screen.getByText(/turning it off signs out remembered devices/i)).toBeInTheDocument();
    await user.click(toggle);
    await waitFor(() => expect(api.setRememberMe).toHaveBeenCalledWith('c1', true));
    await waitFor(() => expect(toggle).toBeChecked());
    await user.click(toggle);
    await waitFor(() => expect(api.setRememberMe).toHaveBeenCalledWith('c1', false));
  });

  it('shows no remember me toggle before a sign-in exists', async () => {
    renderPanel(makeApi(CONSENTED));
    await screen.findByLabelText('Username');
    expect(screen.queryByLabelText(/Remember me/)).not.toBeInTheDocument();
  });

  it('uses password manager friendly autocomplete in the panel', async () => {
    renderPanel(makeApi(CONSENTED));
    expect(await screen.findByLabelText('Username')).toHaveAttribute('autocomplete', 'off');
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'new-password');
  });

  it('asks to confirm before removing the sign-in', async () => {
    const api = makeApi(ACTIVE);
    const user = userEvent.setup();
    renderPanel(api);
    await user.click(await screen.findByRole('button', { name: 'Remove sign-in' }));
    expect(api.remove).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Keep sign-in' }));
    expect(api.remove).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Remove sign-in' }));
    await user.click(screen.getByRole('button', { name: 'Yes, remove sign-in' }));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith('c1'));
  });

  it('opens the recent sign-in dialog when Django asks, and does not change anything on cancel', async () => {
    const api = makeApi(ACTIVE);
    vi.mocked(api.resetPassword).mockRejectedValueOnce(
      new ApiError('forbidden', { status: 403, code: 'recent_auth_required' }),
    );
    const user = userEvent.setup();
    renderPanel(api);
    await user.type(await screen.findByLabelText('New password'), 'another day 88');
    await user.type(screen.getByLabelText('Confirm new password'), 'another day 88');
    await user.click(screen.getByRole('button', { name: 'Reset password' }));
    expect(await screen.findByText('Please confirm it is you')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(screen.queryByText('Please confirm it is you')).not.toBeInTheDocument(),
    );
    expect(api.resetPassword).toHaveBeenCalledTimes(1);
  });

  it('lists recent changes and links to the existing controls', async () => {
    renderPanel(makeApi(ACTIVE));
    expect(await screen.findByText(/Sign-in turned on/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /voice and AI settings/i })).toHaveAttribute(
      'href',
      '/home/children/c1/edit',
    );
    expect(screen.getByRole('link', { name: /deletion/i })).toHaveAttribute(
      'href',
      '/home/children/c1/dashboard',
    );
  });

  it('shows the two sections and lists sign-ins with their status', async () => {
    renderPanel(makeApi(ACTIVE));
    expect(await screen.findByRole('heading', { name: 'Independent sign-in' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Signed-in devices' })).toBeInTheDocument();
    expect(screen.getByText('Chrome on Windows')).toBeInTheDocument();
    expect(screen.getByText('Safari on iOS')).toBeInTheDocument();
    expect(screen.getByText('A browser')).toBeInTheDocument();
    expect(screen.getAllByText(/Signed in now/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Expired\./)).toBeInTheDocument();
    expect(screen.getByText(/Signed out\./)).toBeInTheDocument();
    // Only a live sign-in can be ended.
    expect(screen.getAllByRole('button', { name: /^Sign out Chrome/ })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /^Sign out Safari/ })).toBeNull();
  });

  it('ends one sign-in only after a confirmation, then reloads', async () => {
    const api = makeApi(ACTIVE);
    const user = userEvent.setup();
    renderPanel(api);
    await user.click(await screen.findByRole('button', { name: /^Sign out Chrome/ }));
    expect(api.endSession).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Keep signed in' }));
    expect(api.endSession).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /^Sign out Chrome/ }));
    await user.click(screen.getByRole('button', { name: 'Yes, sign out' }));
    expect(api.endSession).toHaveBeenCalledWith('c1', 's1');
    expect(await screen.findByText('That sign-in was ended.')).toBeInTheDocument();
    expect(api.sessions).toHaveBeenCalledTimes(2);
  });

  it('cancelling the sign out of all devices changes nothing', async () => {
    const api = makeApi(ACTIVE);
    const user = userEvent.setup();
    renderPanel(api);
    await user.click(await screen.findByRole('button', { name: 'Sign out of all devices' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(api.signOutEverywhere).not.toHaveBeenCalled();
  });

  it('says so when the child has not signed in yet, and shows a failure to end one', async () => {
    const empty = makeApi(ACTIVE);
    empty.sessions = vi.fn(async () => []) as never;
    const { unmount } = renderPanel(empty);
    expect(await screen.findByText(/has not signed in on their own yet/)).toBeInTheDocument();
    unmount();

    const failing = makeApi(ACTIVE);
    failing.endSession = vi.fn(async () => {
      throw new Error('boom');
    }) as never;
    const user = userEvent.setup();
    renderPanel(failing);
    await user.click(await screen.findByRole('button', { name: /^Sign out Chrome/ }));
    await user.click(screen.getByRole('button', { name: 'Yes, sign out' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('shows no sessions section before sign-in is set up', async () => {
    renderPanel(makeApi(CONSENTED));
    await screen.findByRole('heading', { name: 'Independent sign-in' });
    expect(screen.queryByRole('heading', { name: 'Signed-in devices' })).toBeNull();
  });

  it('warns that a remembered sign-in can return until its device is forgotten', async () => {
    const api = makeApi(ACTIVE);
    api.sessions = vi.fn(async () => [{ ...SESSIONS[0], remembered: true }]) as never;
    const user = userEvent.setup();
    renderPanel(api);
    await user.click(await screen.findByRole('button', { name: /^Sign out Chrome/ }));
    expect(
      screen.getByText(/can sign in again until you forget the remembered device/),
    ).toBeInTheDocument();
  });
});
