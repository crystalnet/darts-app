import { useState, type FormEvent } from 'react';
import { api, AuthError } from '../../api/client';

/** Eye icon; crossed out while the password is visible (tap hides it again). */
function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M4 4l16 16" />}
    </svg>
  );
}

export default function Login({ onLoggedIn }: { onLoggedIn: () => void | Promise<void> }) {
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api.login(pw);
    } catch (err) {
      setError(err instanceof AuthError ? 'Wrong password.' : 'Login failed, try again.');
      setBusy(false);
      return;
    }
    // post-login work (sync) must never surface as a login error
    try {
      await onLoggedIn();
    } catch {
      // ignore
    }
  }

  return (
    <main className="screen login">
      <h1 className="login__title">Darts</h1>
      <form className="login__form" onSubmit={submit}>
        <div className="login__pw">
          <input
            className="input"
            type={show ? 'text' : 'password'}
            aria-label="Password"
            placeholder="Password"
            autoComplete="current-password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
          <button
            className="login__toggle"
            type="button"
            aria-label={show ? 'Hide password' : 'Show password'}
            onClick={() => setShow((s) => !s)}
          >
            <EyeIcon off={show} />
          </button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn--primary" type="submit" disabled={busy || !pw}>
          Log in
        </button>
      </form>
    </main>
  );
}
