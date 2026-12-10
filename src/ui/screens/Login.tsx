import { useState, type FormEvent } from 'react';
import { api, AuthError } from '../../api/client';
import { AppScreen } from '../ds/templates/AppScreen';
import { Button, TextInput } from '../ds/atoms';
import { Hero } from '../ds/molecules';
import Dartboard from '../ds/components/dartboard/Dartboard';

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
    <AppScreen
      center
      backdrop={<Dartboard size={520} numbers={false} />}
      bottomAction={
        <Button variant="filled" size="xl" block type="submit" form="login-form" disabled={busy || !pw}>
          Log in
        </Button>
      }
    >
      <form id="login-form" onSubmit={submit}>
        <Hero title="Darts" lead="Enter the password to continue" />
        <TextInput
          kind="password"
          label="Password"
          autoComplete="current-password"
          value={pw}
          onChange={setPw}
          error={error || undefined}
        />
      </form>
    </AppScreen>
  );
}
