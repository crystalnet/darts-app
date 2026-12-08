import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';

export default function Login({ onLoggedIn }: { onLoggedIn: () => void | Promise<void> }) {
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api.login(pw);
      await onLoggedIn();
    } catch (err) {
      setError(err instanceof TypeError ? 'Offline. Try again when connected.' : 'Wrong password.');
      setBusy(false);
    }
  }

  return (
    <main className="screen login">
      <h1 className="login__title">Darts</h1>
      <form className="login__form" onSubmit={submit}>
        <input
          className="input"
          type="password"
          placeholder="Password"
          autoComplete="current-password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
        />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn--primary" type="submit" disabled={busy || !pw}>
          Log in
        </button>
      </form>
    </main>
  );
}
