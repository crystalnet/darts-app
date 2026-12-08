import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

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

import { api } from '../../src/api/client';
import Login from '../../src/ui/screens/Login';
import Home from '../../src/ui/screens/Home';
import Players from '../../src/ui/screens/Players';

beforeEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

describe('Login', () => {
  it('submits the password to api.login', async () => {
    const onLoggedIn = vi.fn();
    render(<Login onLoggedIn={onLoggedIn} />);
    fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'secret' } });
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
    fireEvent.change(screen.getByPlaceholderText('New player name'), { target: { value: 'Konsti' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await screen.findByText('Konsti');
    expect(api.addPlayer).toHaveBeenCalledWith(expect.objectContaining({ name: 'Konsti', isMe: false }));
    fireEvent.click(screen.getByRole('button', { name: 'Mark me' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Me' })).toBeTruthy());
    expect(api.updatePlayer).toHaveBeenCalledWith(expect.any(String), { isMe: true });
  });

  it('rejects an empty name', () => {
    vi.mocked(api.players).mockResolvedValue([]);
    render(<Players navigate={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(api.addPlayer).not.toHaveBeenCalled();
  });
});
