import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useSensitiveAction } from '../auth/recentSignIn/useSensitiveAction';
import type { SensitivePrompt } from '../auth/recentSignIn/RecentSignInDialog';
import styles from './ChildSignInPanel.module.css';
import {
  createSignInManagement,
  describeManagementError,
  validateNewPassword,
  validateUsername,
  type ChildSessionRow,
  type RememberedDevice,
  type SignInManagement,
  type SignInOverview,
} from './signInManagementApi';

interface Props {
  childId: string;
  nickname: string;
  /** Injected in tests. */
  management?: SignInManagement;
}

const STATUS_WORDS = {
  PROVISIONING: 'Being set up',
  ACTIVE: 'On: can sign in',
  SUSPENDED: 'Paused: cannot sign in',
} as const;

/** Keyed by the API's action codes (`ChildAccountAction` in lai/apps/users/models.py). */
const CHANGE_LABELS: Record<string, string> = {
  CONSENT_GRANTED: 'Consent given',
  CONSENT_WITHDRAWN: 'Consent withdrawn',
  SIGN_IN_ENABLED: 'Sign-in turned on',
  REVOKED: 'Sign-in removed',
  LOGIN_NAME_CHANGED: 'Username changed',
  PASSWORD_SET: 'Password reset',
  SUSPENDED: 'Sign-in paused',
  RESUMED: 'Sign-in resumed',
  SESSIONS_REVOKED: 'Signed out everywhere',
  SESSION_REVOKED: 'One sign-in ended',
  DEVICE_REVOKED: 'Device forgotten',
  REMEMBER_ALLOWED: 'Remember me allowed',
  REMEMBER_DISALLOWED: 'Remember me turned off',
};

function when(value: string | null): string {
  if (!value) return 'Not yet';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

/**
 * A parent's controls for one child's own sign-in (LAI-AUTH child sign-in): consent, username
 * and password, pause, sign out everywhere, remembered devices and the change history. Changes
 * that need a fresh parent sign-in go through the existing recent sign-in dialog. Passwords are
 * held only in the form while typing and are cleared after every submit.
 */
/** The approved wording, with "Privacy Policy" as a link when the policy address is known. */
function WithPolicyLink({ text, url }: { text: string; url: string }) {
  const phrase = 'Privacy Policy';
  const at = text.indexOf(phrase);
  if (!url || at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <a href={url} target="_blank" rel="noopener noreferrer">
        {phrase}
      </a>
      {text.slice(at + phrase.length)}
    </>
  );
}

export function ChildSignInPanel({ childId, nickname, management }: Props) {
  const api = management ?? createSignInManagement();
  const sensitive = useSensitiveAction();
  const [overview, setOverview] = useState<SignInOverview | null>(null);
  const [devices, setDevices] = useState<RememberedDevice[]>([]);
  const [sessions, setSessions] = useState<ChildSessionRow[] | null>(null);
  const [confirmingSignOutAll, setConfirmingSignOutAll] = useState(false);
  const [endingSession, setEndingSession] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await api.overview(childId);
      setOverview(next);
      setDevices(
        next.signIn && next.signIn.rememberedDevices > 0 ? await api.devices(childId) : [],
      );
      setSessions(next.signIn ? await api.sessions(childId).catch(() => []) : []);
      setLoadError(null);
    } catch (error) {
      setLoadError(describeManagementError(error));
    }
    // `api` is rebuilt each render when not injected; the child id is the real dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [childId]);

  useEffect(() => {
    void load();
  }, [load]);

  function clearSecrets() {
    setPassword('');
    setConfirm('');
    setResetPassword('');
    setResetConfirm('');
  }

  /** Runs one management call, asking for a recent sign-in when Django does. */
  async function act(
    run: () => Promise<SignInOverview>,
    success: string,
    prompt?: SensitivePrompt,
  ): Promise<boolean> {
    setBusy(true);
    setMessage(null);
    setFieldError(null);
    try {
      const result = prompt
        ? await sensitive.run(run, prompt)
        : ({ status: 'done', value: await run() } as const);
      if (result.status === 'cancelled') return false;
      setOverview(result.value);
      setDevices(
        result.value.signIn && result.value.signIn.rememberedDevices > 0
          ? await api.devices(childId).catch(() => [])
          : [],
      );
      setSessions(result.value.signIn ? await api.sessions(childId).catch(() => []) : []);
      const syncNote =
        result.value.providerSynced === false
          ? ' The sign-in service could not be updated yet, so please check again soon.'
          : '';
      setMessage({ kind: 'ok', text: success + syncNote });
      return true;
    } catch (error) {
      setMessage({ kind: 'error', text: describeManagementError(error) });
      return false;
    } finally {
      clearSecrets();
      setBusy(false);
    }
  }

  async function handleEnable(event: FormEvent) {
    event.preventDefault();
    const login = username.trim().toLowerCase();
    const problem =
      validateUsername(login, nickname) ?? validateNewPassword(password, confirm, login);
    if (problem) {
      setFieldError(problem);
      clearSecrets();
      return;
    }
    const pass = password;
    if (
      await act(() => api.enable(childId, login, pass), `${nickname} can now sign in.`, {
        title: `Turn on sign-in for ${nickname}`,
        description: `${nickname} will be able to sign in alone with the username and password you chose.`,
        confirmLabel: 'Turn on sign-in',
      })
    ) {
      setUsername('');
    }
  }

  async function handleReset(event: FormEvent) {
    event.preventDefault();
    const login = overview?.signIn?.username ?? '';
    const problem = validateNewPassword(resetPassword, resetConfirm, login);
    if (problem) {
      setFieldError(problem);
      clearSecrets();
      return;
    }
    const pass = resetPassword;
    await act(() => api.resetPassword(childId, pass), 'The password was changed.', {
      title: `Reset ${nickname}'s password`,
      description: `${nickname} will use the new password the next time they sign in.`,
      confirmLabel: 'Reset password',
    });
  }

  async function handleRename(event: FormEvent) {
    event.preventDefault();
    const login = newUsername.trim().toLowerCase();
    const problem = validateUsername(login, nickname);
    if (problem) {
      setFieldError(problem);
      return;
    }
    if (
      await act(() => api.changeUsername(childId, login), 'The username was changed.', {
        title: `Change ${nickname}'s username`,
        description: `${nickname} will sign in with the new username.`,
        confirmLabel: 'Change username',
      })
    ) {
      setNewUsername('');
    }
  }

  async function handleEndSession(session: ChildSessionRow) {
    setBusy(true);
    setMessage(null);
    try {
      await api.endSession(childId, session.id);
      setEndingSession(null);
      await load();
      setMessage({ kind: 'ok', text: 'That sign-in was ended.' });
    } catch (error) {
      setMessage({ kind: 'error', text: describeManagementError(error) });
    } finally {
      setBusy(false);
    }
  }

  async function handleForget(device: RememberedDevice) {
    setBusy(true);
    setMessage(null);
    try {
      await api.forgetDevice(childId, device.id);
      await load();
      setMessage({ kind: 'ok', text: 'That device was forgotten.' });
    } catch (error) {
      setMessage({ kind: 'error', text: describeManagementError(error) });
    } finally {
      setBusy(false);
    }
  }

  if (loadError) {
    return (
      <p className={styles.error} role="alert">
        {loadError}
      </p>
    );
  }
  if (!overview) return <p role="status">Loading sign-in settings...</p>;

  const { consent, signIn } = overview;

  return (
    <div className={styles.panel}>
      {message ? (
        <p
          className={message.kind === 'error' ? styles.error : styles.notice}
          role={message.kind === 'error' ? 'alert' : 'status'}
        >
          {message.text}
        </p>
      ) : null}
      {fieldError ? (
        <p className={styles.error} role="alert">
          {fieldError}
        </p>
      ) : null}

      <section className={styles.section} aria-labelledby="signin-status">
        <h2 id="signin-status">Independent sign-in</h2>
        <p>
          {nickname}&apos;s own sign-in. Status:{' '}
          <strong>{signIn ? STATUS_WORDS[signIn.status] : 'Not set up'}</strong>
        </p>
        {signIn ? (
          <dl className={styles.facts}>
            <dt>Username</dt>
            <dd>{signIn.username}</dd>
            <dt>Created</dt>
            <dd>{when(signIn.createdAt)}</dd>
            <dt>Password last set</dt>
            <dd>{when(signIn.passwordSetAt)}</dd>
            <dt>Signed in now</dt>
            <dd>{signIn.activeSessions}</dd>
            <dt>Remembered devices</dt>
            <dd>{signIn.rememberedDevices}</dd>
          </dl>
        ) : (
          <p className={styles.muted}>
            {nickname} can sign in on their own with a username and password that you create. Their
            progress and settings stay as they are.
          </p>
        )}
      </section>

      <section className={styles.section} aria-labelledby="signin-consent">
        <h2 id="signin-consent">Consent</h2>
        {!consent.available ? (
          <p className={styles.muted}>
            Independent sign-in is not available yet. The consent text has not been approved, so
            sign-in cannot be set up for {nickname} until it is.
          </p>
        ) : consent.given ? (
          <>
            <p>You have given consent for {nickname} to sign in alone.</p>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.buttonSecondary}
                disabled={busy}
                onClick={() =>
                  void act(() => api.withdrawConsent(childId), 'Consent withdrawn.', {
                    title: 'Withdraw consent',
                    description: `${nickname} will no longer be able to sign in alone, right away.`,
                    confirmLabel: 'Withdraw consent',
                    destructive: true,
                  })
                }
              >
                Withdraw consent
              </button>
            </div>
          </>
        ) : (
          <form
            className={styles.form}
            aria-labelledby="signin-consent-title"
            onSubmit={(event) => {
              event.preventDefault();
              if (!acknowledged || !consent.text) return;
              void act(() => api.giveConsent(childId, consent.version), 'Consent given.', {
                title: 'Give consent',
                description: `Allow ${nickname} to sign in alone with their own username and password.`,
                confirmLabel: 'Give consent',
              }).then((done) => {
                if (done) setAcknowledged(false);
              });
            }}
            noValidate
          >
            {consent.renewalRequired ? (
              <p role="status">
                The consent wording has changed since you last agreed. Please read it and confirm
                again for {nickname} to keep signing in alone.
              </p>
            ) : null}
            <h3 id="signin-consent-title">{consent.text?.title}</h3>
            {consent.text?.paragraphs.map((paragraph) => (
              <p key={paragraph}>
                <WithPolicyLink text={paragraph} url={consent.privacyPolicyUrl} />
              </p>
            ))}
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(event) => setAcknowledged(event.target.checked)}
              />
              <span>{consent.text?.checkboxLabel}</span>
            </label>
            <div className={styles.actions}>
              <button type="submit" className={styles.button} disabled={busy || !acknowledged}>
                Give consent
              </button>
            </div>
          </form>
        )}
      </section>

      {consent.given && !signIn ? (
        <section className={styles.section} aria-labelledby="signin-enable">
          <h2 id="signin-enable">Create {nickname}&apos;s sign-in</h2>
          <form className={styles.form} onSubmit={(event) => void handleEnable(event)} noValidate>
            <div className={styles.field}>
              <label htmlFor="new-child-username">Username</label>
              <input
                id="new-child-username"
                className={styles.input}
                autoComplete="off"
                autoCapitalize="none"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="new-child-password">Password</label>
              <input
                id="new-child-password"
                className={styles.input}
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="new-child-password-confirm">Confirm password</label>
              <input
                id="new-child-password-confirm"
                className={styles.input}
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
              />
            </div>
            <p className={styles.muted}>
              Username: 4 to 20 lowercase letters, numbers, dots, dashes or underscores. Password: 8
              to 64 characters. We never show a password again.
            </p>
            <div className={styles.actions}>
              <button type="submit" className={styles.button} disabled={busy}>
                Turn on sign-in
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {signIn ? (
        <section className={styles.section} aria-labelledby="signin-manage">
          <h2 id="signin-manage">Manage sign-in</h2>
          <form className={styles.form} onSubmit={(event) => void handleReset(event)} noValidate>
            <div className={styles.field}>
              <label htmlFor="reset-child-password">New password</label>
              <input
                id="reset-child-password"
                className={styles.input}
                type="password"
                autoComplete="new-password"
                value={resetPassword}
                onChange={(event) => setResetPassword(event.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="reset-child-password-confirm">Confirm new password</label>
              <input
                id="reset-child-password-confirm"
                className={styles.input}
                type="password"
                autoComplete="new-password"
                value={resetConfirm}
                onChange={(event) => setResetConfirm(event.target.value)}
              />
            </div>
            <div className={styles.actions}>
              <button type="submit" className={styles.button} disabled={busy}>
                Reset password
              </button>
            </div>
          </form>
          <form className={styles.form} onSubmit={(event) => void handleRename(event)} noValidate>
            <div className={styles.field}>
              <label htmlFor="rename-child-username">New username</label>
              <input
                id="rename-child-username"
                className={styles.input}
                autoComplete="off"
                autoCapitalize="none"
                value={newUsername}
                onChange={(event) => setNewUsername(event.target.value)}
              />
            </div>
            <div className={styles.actions}>
              <button type="submit" className={styles.buttonSecondary} disabled={busy}>
                Change username
              </button>
            </div>
          </form>
          <div className={styles.actions}>
            {signIn.status === 'SUSPENDED' ? (
              <button
                type="button"
                className={styles.button}
                disabled={busy}
                onClick={() =>
                  void act(() => api.resume(childId), 'Sign-in resumed.', {
                    title: `Resume ${nickname}'s sign-in`,
                    description: `${nickname} will be able to sign in alone again.`,
                    confirmLabel: 'Resume sign-in',
                  })
                }
              >
                Resume sign-in
              </button>
            ) : (
              <button
                type="button"
                className={styles.buttonSecondary}
                disabled={busy}
                onClick={() => void act(() => api.suspend(childId), 'Sign-in paused.')}
              >
                Pause sign-in
              </button>
            )}
            <button
              type="button"
              className={styles.buttonDanger}
              disabled={busy}
              onClick={() => setConfirmingRemove(true)}
            >
              Remove sign-in
            </button>
          </div>
          {confirmingRemove ? (
            <div role="alertdialog" aria-labelledby="remove-title" className={styles.notice}>
              <p id="remove-title">
                <strong>Remove {nickname}&apos;s sign-in?</strong> {nickname} will not be able to
                sign in alone. Their profile and progress stay.
              </p>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.buttonDanger}
                  disabled={busy}
                  onClick={() => {
                    setConfirmingRemove(false);
                    void act(() => api.remove(childId), 'Sign-in removed.', {
                      title: `Remove ${nickname}'s sign-in`,
                      description: `${nickname}'s profile and progress stay.`,
                      confirmLabel: 'Remove sign-in',
                      destructive: true,
                    });
                  }}
                >
                  Yes, remove sign-in
                </button>
                <button
                  type="button"
                  className={styles.buttonSecondary}
                  onClick={() => setConfirmingRemove(false)}
                >
                  Keep sign-in
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {signIn ? (
        <section className={styles.section} aria-labelledby="signin-sessions">
          <h2 id="signin-sessions">Signed-in devices</h2>
          {sessions === null ? (
            <p role="status">Loading sign-ins...</p>
          ) : sessions.length === 0 ? (
            <p className={styles.muted}>{nickname} has not signed in on their own yet.</p>
          ) : (
            <ul className={styles.list}>
              {sessions.map((session) => (
                <li key={session.id}>
                  <strong>{session.clientLabel || 'A browser'}</strong>
                  {session.remembered ? ' (remembered)' : ''}: signed in {when(session.signedInAt)},
                  last active {when(session.lastActiveAt)}.{' '}
                  {session.status === 'ACTIVE'
                    ? 'Signed in now.'
                    : session.status === 'REVOKED'
                      ? 'Signed out.'
                      : 'Expired.'}{' '}
                  {session.status === 'ACTIVE' ? (
                    endingSession === session.id ? (
                      <span role="alertdialog" aria-label="Confirm sign out">
                        Sign this device out?{' '}
                        {session.remembered
                          ? 'It can sign in again until you forget the remembered device below. '
                          : null}
                        <button
                          type="button"
                          className={styles.buttonDanger}
                          disabled={busy}
                          onClick={() => void handleEndSession(session)}
                        >
                          Yes, sign out
                        </button>{' '}
                        <button
                          type="button"
                          className={styles.buttonSecondary}
                          onClick={() => setEndingSession(null)}
                        >
                          Keep signed in
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className={styles.buttonSecondary}
                        disabled={busy}
                        onClick={() => setEndingSession(session.id)}
                        aria-label={`Sign out ${session.clientLabel || 'this browser'}, signed in ${when(session.signedInAt)}`}
                      >
                        Sign out
                      </button>
                    )
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.buttonDanger}
              disabled={busy}
              onClick={() => setConfirmingSignOutAll(true)}
            >
              Sign out of all devices
            </button>
          </div>
          {confirmingSignOutAll ? (
            <div role="alertdialog" aria-labelledby="signout-all-title" className={styles.notice}>
              <p id="signout-all-title">
                <strong>Sign {nickname} out of every device?</strong> {nickname} will need to sign
                in again. Remembered devices are forgotten. Progress is kept.
              </p>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.buttonDanger}
                  disabled={busy}
                  onClick={() => {
                    setConfirmingSignOutAll(false);
                    void act(() => api.signOutEverywhere(childId), 'Signed out of all devices.');
                  }}
                >
                  Yes, sign out everywhere
                </button>
                <button
                  type="button"
                  className={styles.buttonSecondary}
                  onClick={() => setConfirmingSignOutAll(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {signIn ? (
        <section className={styles.section} aria-labelledby="signin-devices">
          <h2 id="signin-devices">Remembered devices</h2>
          <label>
            <input
              type="checkbox"
              checked={signIn.rememberDeviceAllowed}
              disabled={busy}
              onChange={(event) => {
                const allowed = event.target.checked;
                void act(
                  () => api.setRememberMe(childId, allowed),
                  allowed ? 'Remember me is allowed.' : 'Remember me is turned off.',
                  allowed
                    ? {
                        title: `Allow remember me for ${nickname}`,
                        description: `${nickname} will be able to stay signed in on their own devices.`,
                        confirmLabel: 'Allow remember me',
                      }
                    : undefined,
                );
              }}
            />{' '}
            Allow &apos;Remember me&apos; on this child&apos;s devices
          </label>
          <p className={styles.muted}>Turning it off signs out remembered devices.</p>
          {devices.length === 0 ? (
            <p className={styles.muted}>No devices are remembered.</p>
          ) : (
            <ul className={styles.list}>
              {devices.map((device, index) => (
                <li key={device.id}>
                  Device {index + 1}: remembered {when(device.rememberedAt)}, last used{' '}
                  {when(device.lastUsedAt)}, until {when(device.expiresAt)}{' '}
                  <button
                    type="button"
                    className={styles.buttonSecondary}
                    disabled={busy}
                    onClick={() => void handleForget(device)}
                    aria-label={`Forget device ${index + 1}`}
                  >
                    Forget
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <section className={styles.section} aria-labelledby="signin-changes">
        <h2 id="signin-changes">Recent changes</h2>
        {overview.recentChanges.length === 0 ? (
          <p className={styles.muted}>Nothing has changed yet.</p>
        ) : (
          <ul className={styles.list}>
            {overview.recentChanges.map((change, index) => (
              <li key={`${change.occurredAt}-${index}`}>
                {CHANGE_LABELS[change.action] ?? 'Sign-in changed'}, {when(change.occurredAt)}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.section} aria-labelledby="signin-more">
        <h2 id="signin-more">Other controls for {nickname}</h2>
        <p className={styles.muted}>
          AI, voice, learning settings and deleting {nickname}&apos;s data are not changed by
          signing in alone. They stay under your control.
        </p>
        <ul className={styles.list}>
          <li>
            <Link to={`/home/children/${childId}/edit`}>Profile, voice and AI settings</Link>
          </li>
          <li>
            <Link to={`/home/children/${childId}/dashboard`}>
              Progress, learning settings and deletion
            </Link>
          </li>
        </ul>
      </section>
      {sensitive.dialog}
    </div>
  );
}
