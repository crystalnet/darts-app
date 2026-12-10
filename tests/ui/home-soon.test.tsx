import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../../src/api/client', () => {
  class AuthError extends Error {}
  class ApiError extends Error {}
  return { AuthError, ApiError, api: { players: vi.fn(), putGame: vi.fn() } };
});

// every real game is available by now, so the registry is mocked with one unavailable entry
vi.mock('../../src/ui/games', async (orig) => {
  const m = await orig<typeof import('../../src/ui/games')>();
  const games: import('../../src/ui/games').GameMeta[] = [
    ...m.GAMES.filter((g) => g.key === 'x01'),
    { ...m.GAMES.find((g) => g.key === 'halveit')!, available: false },
  ];
  return { ...m, GAMES: games, findGame: (k: string) => m.findGame(k as never) };
});

import Home from '../../src/ui/screens/Home';

beforeEach(() => {
  cleanup();
  localStorage.clear();
});

describe('Home with an unavailable game', () => {
  it('is disabled, marked Soon and does not navigate', () => {
    const navigate = vi.fn();
    render(<Home navigate={navigate} />);
    const card = screen.getByRole('button', { name: /Halve-It/ }) as HTMLButtonElement;
    expect(card.disabled).toBe(true);
    expect(card.textContent).toContain('Soon');
    fireEvent.click(card);
    expect(navigate).not.toHaveBeenCalled();
  });
});
