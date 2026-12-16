import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cognitoAuth } from '../../lib/cognito';
import styles from './AuthForm.module.css';
import { describeAuthError } from './errors';
import { afterSignInPath } from './safeRedirect';
import { validateEmail, validatePassword } from './validators';

const UNSUPPORTED_STEP =
  'This account needs a step this app cannot finish yet. Please reset your password and try again.';

interface LocationState {
  /** The page a guard sent the visitor away from; validated by afterSignInPath. */
  from?: unknown;
  /** Set by the confirmation page when it could not sign in by itself. */
  confirmed?: boolean;
  /** Set by RequireParent when Django ended the session mid-use (LAI-NAV-08). */
  sessionExpired?: boolean;
}

interface SignInFormProps {
  /** `panel` draws just the card, for the landing page that shows two sign-ins side by side. */
  variant?: 'page' | 'panel';
  heading?: string;
  lead?: string;
  submitLabel?: string;
  submittingLabel?: string;
  /** Id of the heading, so a landing region can be labelled by it. */
  headingId?: string;
}

export function SignInForm({
  variant = 'page',
  heading = 'Sign in',
  lead = 'Welcome back. Sign in to reach your parent dashboard.',
  submitLabel = 'Sign in',
  submittingLabel = 'Signing in...',
  headingId,
}: SignInFormProps = {}) {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState | null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const errors = {
      email: validateEmail(email) ?? undefined,
      password: validatePassword(password) ?? undefined,
    };
    setFieldErrors(errors);
    if (errors.email || errors.password) return;

    setIsSubmitting(true);
    try {
      const { nextStep } = await cognitoAuth().signIn({ username: email.trim(), password });
      if (nextStep.signInStep === 'CONFIRM_SIGN_UP') {
        navigate('/confirm', { state: { email: email.trim() } });
        return;
      }
      if (nextStep.signInStep !== 'DONE') {
        setFormError(UNSUPPORTED_STEP);
        return;
      }
      navigate(afterSignInPath(state), { replace: true });
    } catch (error) {
      setFormError(describeAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  const form = (
    <form className={styles.card} onSubmit={handleSubmit} noValidate aria-labelledby={headingId}>
      {variant === 'page' ? (
        <h1 className={styles.heading} id={headingId}>
          {heading}
        </h1>
      ) : (
        <h2 className={styles.heading} id={headingId}>
          {heading}
        </h2>
      )}
      <p className={styles.lead}>{lead}</p>
      {state?.sessionExpired && !formError ? (
        <p className={styles.notice}>
          You were signed out. Sign in again to go back to where you were.
        </p>
      ) : null}
      {state?.confirmed && !formError ? (
        <p className={styles.notice}>Your email is confirmed. Sign in to continue.</p>
      ) : null}
      {formError ? (
        <p className={styles.error} role="alert">
          {formError}
        </p>
      ) : null}
      <div className={styles.field}>
        <label className={styles.label} htmlFor="email">
          Email address
        </label>
        <input
          id="email"
          className={styles.input}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event: ChangeEvent<HTMLInputElement>) => setEmail(event.target.value)}
        />
        {fieldErrors.email ? <p className={styles.fieldError}>{fieldErrors.email}</p> : null}
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="password">
          Password
        </label>
        <input
          id="password"
          className={styles.input}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event: ChangeEvent<HTMLInputElement>) => setPassword(event.target.value)}
        />
        {fieldErrors.password ? <p className={styles.fieldError}>{fieldErrors.password}</p> : null}
      </div>
      <button className={styles.button} type="submit" disabled={isSubmitting}>
        {isSubmitting ? submittingLabel : submitLabel}
      </button>
      <p className={styles.linkRow}>
        <Link to="/forgot-password">Forgot your password?</Link>
      </p>
      <p className={styles.linkRow}>
        New here? <Link to="/sign-up">Create an account</Link>
      </p>
    </form>
  );
  return variant === 'page' ? <div className={styles.page}>{form}</div> : form;
}
