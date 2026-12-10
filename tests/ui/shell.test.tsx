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
  it('shows 5 game cards in GAMES order; X01 opens its setup', async () => {
    const { GAMES } = await import('../../src/ui/games');
    const navigate = vi.fn();
    render(<Home navigate={navigate} />);
    const names = GAMES.map((g) => g.name);
    const found = screen.getAllByRole('button').filter((b) => names.some((n) => b.textContent?.startsWith(n)));
    expect(found.map((b) => names.find((n) => b.textContent?.startsWith(n)))).toEqual(names);
    expect(found).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'X01' }));
    expect(navigate).toHaveBeenCalledWith({ name: 'x01-setup' });
  });

  it('an unavailable game is disabled, marked Soon and does not navigate', async () => {
    const navigate = vi.fn();
    render(<Home navigate={navigate} />);
    const { GAMES } = await import('../../src/ui/games');
    const soon = GAMES.find((g) => !g.available);
    if (!soon) return; // every game has its screens
    const card = screen.getByRole('button', { name: new RegExp(soon.name) }) as HTMLButtonElement;
    expect(card.disabled).toBe(true);
    expect(card.textContent).toContain('Soon');
    fireEvent.click(card);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('shows Resume only when a current game exists and resumes the right screen', () => {
    const { unmount } = render(<Home navigate={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Resume game' })).toBeNull();
    unmount();
    localStorage.setItem('darts.current', JSON.stringify({ type: 'atc', game: { id: 'g', startedAt: 'x', playerIds: ['a'], throws: [], settings: { bullFinish: false } } }));
    const navigate = vi.fn();
    render(<Home navigate={navigate} />);
    fireEvent.click(screen.getByRole('button', { name: 'Resume game' }));
    expect(navigate).toHaveBeenCalledWith({ name: 'atc-game' });
  });

  it('an unknown stored game type renders no Resume card and does not crash', () => {
    localStorage.setItem('darts.current', JSON.stringify({ type: 'mystery', game: {} }));
    render(<Home navigate={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Resume game' })).toBeNull();
  });

  it('About opens a dialog with the photo credits', () => {
    render(<Home navigate={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'About' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain('Diliff');
    expect(dialog.textContent).toContain('CC BY 3.0');
  });

  it('bottom nav Stats navigates to stats', () => {
    const navigate = vi.fn();
    render(<Home navigate={navigate} />);
    fireEvent.click(screen.getByRole('button', { name: 'Stats' }));
    expect(navigate).toHaveBeenCalledWith({ name: 'stats' });
  });

  it('has no Players button (players are managed in the game setups)', () => {
    render(<Home navigate={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Players' })).toBeNull();
  });
});

describe('A16 Home and Login copy', () => {
  it('Home has the large title "Darts games" and spaced game cards', () => {
    const { container } = render(<Home navigate={vi.fn()} />);
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1.textContent).toBe('Darts games');
    expect(container.querySelector('.ds-topbar--large')).toBeTruthy();
    // cards sit inside a Stack so --space-group separates them
    expect(screen.getByRole('button', { name: 'X01' }).closest('.ds-stack')).toBeTruthy();
  });

  it('Login is a proper page: dartboard backdrop, Darts title, prompt line, password field', () => {
    const { container } = render(<Login onLoggedIn={vi.fn()} />);
    expect(container.querySelector('.app-screen__backdrop svg')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Darts');
    expect(screen.getByText('Enter the password to continue')).toBeTruthy();
    expect(screen.getByLabelText('Password')).toBeTruthy();
    expect(container.querySelector('.app-screen__body--center')).toBeTruthy();
  });
});

describe('Login layout', () => {
  it('Log in is a bottom action tied to the form (Enter submits)', () => {
    const { container } = render(<Login onLoggedIn={vi.fn()} />);
    const btn = screen.getByRole('button', { name: 'Log in' });
    expect(btn.getAttribute('form')).toBe('login-form');
    expect(container.querySelector('form#login-form')).toBeTruthy();
    expect(btn.closest('.app-screen__bottom')).toBeTruthy();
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
