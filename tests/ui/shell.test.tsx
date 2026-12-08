import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../../src/api/client', () => {
  class AuthError extends Error {}
  return {
    AuthError,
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
import type { Player } from '../../src/domain/types';
import Players from '../../src/ui/screens/Players';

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
});

describe('Players', () => {
  it('adds a player and marks me', async () => {
    vi.mocked(api.players).mockResolvedValue([]);
    render(<Players navigate={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('New player name'), { target: { value: 'Konsti' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await screen.findByText('Konsti');
    expect(api.addPlayer).toHaveBeenCalledWith(expect.objectContaining({ name: 'Konsti', isMe: false }));
    fireEvent.click(screen.getByRole('button', { name: 'Mark me' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Me' })).toBeTruthy());
    expect(api.updatePlayer).toHaveBeenCalledWith(expect.any(String), { isMe: true });
  });

  it('rejects a whitespace-only name (Enter submit)', () => {
    vi.mocked(api.players).mockResolvedValue([]);
    render(<Players navigate={vi.fn()} />);
    const input = screen.getByLabelText('New player name');
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.submit(input.closest('form')!);
    expect(api.addPlayer).not.toHaveBeenCalled();
  });

  it('merges server list with players added while loading', async () => {
    let resolve!: (v: Player[]) => void;
    vi.mocked(api.players).mockReturnValue(new Promise((r) => (resolve = r)));
    render(<Players navigate={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('New player name'), { target: { value: 'Local' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await screen.findByText('Local');
    resolve([{ id: 's1', name: 'Server', isMe: false }]);
    await screen.findByText('Server');
    expect(screen.getByText('Local')).toBeTruthy();
    expect(JSON.parse(localStorage.getItem('darts.players')!).length).toBe(1); // cache: only written by add
  });

  it('marks me exclusively with a single PATCH', async () => {
    vi.mocked(api.players).mockResolvedValue([
      { id: 'a', name: 'Ann', isMe: true },
      { id: 'b', name: 'Bob', isMe: false },
    ]);
    render(<Players navigate={vi.fn()} />);
    await screen.findByText('Bob');
    fireEvent.click(screen.getByRole('button', { name: 'Mark me' }));
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Me' })).toHaveLength(1));
    expect(screen.getByRole('button', { name: 'Mark me' })).toBeTruthy(); // Ann is no longer me
    expect(api.updatePlayer).toHaveBeenCalledTimes(1);
    expect(api.updatePlayer).toHaveBeenCalledWith('b', { isMe: true });
  });

  it('double submit creates only one player', async () => {
    vi.mocked(api.players).mockResolvedValue([]);
    render(<Players navigate={vi.fn()} />);
    const input = screen.getByLabelText('New player name');
    fireEvent.change(input, { target: { value: 'Dup' } });
    const form = input.closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await screen.findByText('Dup');
    expect(api.addPlayer).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText('Dup')).toHaveLength(1);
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
    fireEvent.click(screen.getByRole('button', { name: 'Players' }));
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
