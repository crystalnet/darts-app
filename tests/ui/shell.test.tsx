import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../../src/api/client', () => {
  class AuthError extends Error {}
  class ApiError extends Error {}
  return {
    AuthError,
    ApiError,
    api: {
      login: vi.fn().mockResolvedValue(undefined),
      players: vi.fn(),
      addPlayer: vi.fn().mockResolvedValue(undefined),
      updatePlayer: vi.fn().mockResolvedValue(undefined),
      putGame: vi.fn(),
    },
  };
});

import { api, AuthError } from '../../src/api/client';
import Login from '../../src/ui/screens/Login';
import Home from '../../src/ui/screens/Home';

beforeEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

describe('Login', () => {
  it('can show and hide the password', () => {
    render(<Login onLoggedIn={vi.fn()} />);
    const input = screen.getByLabelText('Password') as HTMLInputElement;
    expect(input.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input.type).toBe('text');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(input.type).toBe('password');
  });

  it('submits the password to api.login', async () => {
    const onLoggedIn = vi.fn();
    render(<Login onLoggedIn={onLoggedIn} />);
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(onLoggedIn).toHaveBeenCalled());
    expect(api.login).toHaveBeenCalledWith('secret');
  });
});

describe('Home', () => {
  it('shows resume banner only when a current game exists', () => {
    const { unmount } = render(<Home navigate={vi.fn()} />);
    expect(screen.queryByText(/Resume game/)).toBeNull();
    unmount();
    localStorage.setItem('darts.current', JSON.stringify({ type: 'atc', game: {} }));
    const navigate = vi.fn();
    render(<Home navigate={navigate} />);
    fireEvent.click(screen.getByText(/Resume game/));
    expect(navigate).toHaveBeenCalledWith({ name: 'atc-game' });
  });

  it('has no Players button (players are managed in the game setups)', () => {
    render(<Home navigate={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Players' })).toBeNull();
  });
});

describe('Login errors', () => {
  it('AuthError -> wrong password; other errors -> generic; sync failure is not a login error', async () => {
    vi.mocked(api.login).mockRejectedValueOnce(new AuthError());
    const { unmount } = render(<Login onLoggedIn={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await screen.findByText('Wrong password.');
    unmount();

    vi.mocked(api.login).mockRejectedValueOnce(new TypeError('net'));
    const r2 = render(<Login onLoggedIn={vi.fn()} />);
    fireEvent.change(r2.getByLabelText('Password'), { target: { value: 'x' } });
    fireEvent.click(r2.getByRole('button', { name: 'Log in' }));
    await r2.findByText('Login failed, try again.');
    r2.unmount();

    const r3 = render(<Login onLoggedIn={() => Promise.reject(new Error('sync'))} />);
    fireEvent.change(r3.getByLabelText('Password'), { target: { value: 'x' } });
    fireEvent.click(r3.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(api.login).toHaveBeenCalledTimes(3));
    expect(r3.queryByRole('alert')).toBeNull();
  });
});

describe('App sync badge', () => {
  it('re-syncs on returning home so the pending badge clears', async () => {
    const { App } = await import('../../src/ui/App');
    const { enqueue } = await import('../../src/storage/outbox');
    localStorage.setItem('darts.loggedIn', '1');
    vi.mocked(api.players).mockResolvedValue([]);
    vi.mocked(api.putGame).mockResolvedValue(undefined);
    render(<App />);
    await act(async () => {}); // let the mount sync finish (it remounts Home)
    fireEvent.click(screen.getByRole('button', { name: 'X01' }));
    await screen.findByRole('button', { name: 'Back' });
    enqueue({ id: 'g1' } as never); // e.g. a game saved while away from Home
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() => expect(api.putGame).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByTestId('pending-badge')).toBeNull());
  });
});

describe('App start screen', () => {
  it('starts on Login without a known session, on Home with one', async () => {
    const { App } = await import('../../src/ui/App');
    const { unmount } = render(<App />);
    expect(screen.getByLabelText('Password')).toBeTruthy();
    expect(api.putGame).not.toHaveBeenCalled();
    unmount();
    localStorage.setItem('darts.loggedIn', '1');
    render(<App />);
    expect(screen.getByRole('button', { name: 'X01' })).toBeTruthy();
    await act(async () => {}); // let the mount sync settle
  });
});
