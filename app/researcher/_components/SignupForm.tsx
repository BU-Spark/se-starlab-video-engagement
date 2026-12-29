'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import AuthFrame from './AuthFrame';
import Icon from './Icon';
import {
  HOME_PATH,
  LOGIN_PATH,
  authErrorMessage,
  formatInviteCode,
  normalizeInviteCode,
  passwordProblem,
} from './auth';
import { getSupabase, inviteInfo } from './study-repository';
import styles from './StudyBuilder.module.css';
import auth from './LoginForm.module.css';

type FormState =
  | { status: 'idle' }
  | { status: 'busy' }
  | { status: 'error'; message: string }
  /** The account exists but its email must be confirmed first (when the project asks for that). */
  | { status: 'confirm'; email: string };

/** What the invite code box says about the code typed so far. */
type InviteCheck =
  | { status: 'empty' }
  | { status: 'checking' }
  | { status: 'valid'; from: string }
  | { status: 'invalid' }
  | { status: 'error'; message: string };

/**
 * New researcher account. Needs an invite code from an existing researcher: the database refuses the
 * account without one, and records who invited whom.
 */
export default function SignupForm({ initialCode = '' }: { initialCode?: string }) {
  const router = useRouter();
  const [supabase] = useState(getSupabase);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [code, setCode] = useState(formatInviteCode(initialCode));
  const [invite, setInvite] = useState<InviteCheck>({ status: 'empty' });
  const [state, setState] = useState<FormState>({ status: 'idle' });

  // Looks up who the code is from once all 8 characters are typed.
  useEffect(() => {
    const clean = normalizeInviteCode(code);
    if (!supabase || clean.length < 8) {
      setInvite({ status: clean ? 'invalid' : 'empty' });
      return;
    }
    let cancelled = false;
    setInvite({ status: 'checking' });
    const timer = setTimeout(() => {
      inviteInfo(supabase, clean)
        .then((from) => !cancelled && setInvite(from ? { status: 'valid', from } : { status: 'invalid' }))
        .catch(
          (error: unknown) =>
            !cancelled &&
            setInvite({ status: 'error', message: error instanceof Error ? error.message : 'Could not check it.' })
        );
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [supabase, code]);

  const problem = password || confirm ? passwordProblem(password, confirm) : null;
  const busy = state.status === 'busy';
  const ready = !!email.trim() && !!password && !problem && invite.status === 'valid';

  async function signUp(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !ready) return;
    setState({ status: 'busy' });
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { invite_code: normalizeInviteCode(code) },
        emailRedirectTo: window.location.origin + LOGIN_PATH,
      },
    });
    if (error) {
      setState({ status: 'error', message: authErrorMessage(error) });
      return;
    }
    if (data.session) {
      router.replace(HOME_PATH);
      router.refresh();
    } else {
      setState({ status: 'confirm', email: email.trim() });
    }
  }

  if (state.status === 'confirm') {
    return (
      <AuthFrame title="Check your email">
        <p className={auth.success} role="status">
          We sent a confirmation link to {state.email}. Open it, then sign in with your new password.
        </p>
        <p className={auth.footer}>
          <Link href={LOGIN_PATH} className={auth.textLink}>
            Back to sign in
          </Link>
        </p>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      title="Create researcher account"
      intro="You need an invite code from a researcher who already uses STAR Lab."
      onSubmit={signUp}
    >
      {!supabase ? (
        <div className={styles.demoNotice}>
          <Icon name="info" size={17} />
          <p>Supabase is not configured. Sign-up is disabled.</p>
        </div>
      ) : (
        <>
          <div className={styles.field}>
            <label htmlFor="signup-code">Invite code</label>
            <input
              id="signup-code"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="e.g. K7Q2-M9XD"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onBlur={() => setCode((current) => formatInviteCode(current))}
              disabled={busy}
              aria-describedby="signup-code-status"
              aria-invalid={invite.status === 'invalid'}
            />
            <p id="signup-code-status" className={auth.codeStatus} aria-live="polite">
              {invite.status === 'checking' && 'Checking the code…'}
              {invite.status === 'valid' && (
                <span className={auth.codeValid}>
                  <Icon name="check" size={14} /> Invited by {invite.from}
                </span>
              )}
              {invite.status === 'invalid' &&
                normalizeInviteCode(code).length >= 8 &&
                'This code is not valid, was already used, or has expired. Ask for a new one.'}
              {invite.status === 'error' && invite.message}
            </p>
          </div>
          <div className={styles.field}>
            <label htmlFor="signup-email">Email</label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={busy}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="signup-password">Password</label>
            <input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={busy}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="signup-confirm">Repeat password</label>
            <input
              id="signup-confirm"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              disabled={busy}
            />
            {problem && confirm && <p className={styles.fieldError}>{problem}</p>}
          </div>
          {state.status === 'error' && (
            <p className={styles.errorSummary} role="alert">
              {state.message}
            </p>
          )}
          <button type="submit" className={styles.primaryButton} disabled={busy || !ready}>
            {busy ? 'Creating account…' : 'Create account'}
          </button>
          <p className={auth.footer}>
            Already have an account?{' '}
            <Link href={LOGIN_PATH} className={auth.textLink}>
              Sign in
            </Link>
          </p>
        </>
      )}
    </AuthFrame>
  );
}
