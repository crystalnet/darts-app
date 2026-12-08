import { useState, type FormEvent } from 'react';
import { api, AuthError } from '../../api/client';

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
            className="btn btn--ghost login__toggle"
            type="button"
            aria-label={show ? 'Hide password' : 'Show password'}
            onClick={() => setShow((s) => !s)}
          >
            {show ? 'Hide' : 'Show'}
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
