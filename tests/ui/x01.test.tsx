import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../../src/api/client', () => {
  class AuthError extends Error {}
  return {
    AuthError,
    api: { players: vi.fn(), putGame: vi.fn().mockResolvedValue(undefined) },
  };
});

import { api } from '../../src/api/client';
import X01Setup from '../../src/ui/screens/X01Setup';
import X01Game from '../../src/ui/screens/X01Game';
import { loadCurrent, saveCurrent } from '../../src/storage/localGame';
import { pending } from '../../src/storage/outbox';
import type { X01Game as Game } from '../../src/domain/types';

const players = [
  { id: 'p1', name: 'Konsti', isMe: true },
  { id: 'p2', name: 'Anna', isMe: false },
];

function seed(start: number, ids = ['p1'], doubleOut = true): Game {
  const game: Game = {
    id: 'g1',
    settings: { start, doubleOut, doubleIn: false, legsToWin: 1 },
    playerIds: ids,
    throws: [],
    startedAt: new Date().toISOString(),
  };
  saveCurrent({ type: 'x01', game });
  return game;
}

const key = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
  localStorage.setItem('darts.players', JSON.stringify(players));
  vi.mocked(api.players).mockResolvedValue(players);
});

describe('X01Setup', () => {
  it('selects two players and starts a 301 game', async () => {
    const navigate = vi.fn();
    render(<X01Setup navigate={navigate} />);
    // "me" is preselected first
    await waitFor(() => expect(screen.getByRole('button', { name: /Konsti/ }).getAttribute('aria-pressed')).toBe('true'));
    key('301');
    fireEvent.click(screen.getByRole('button', { name: /Anna/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }));
    const cur = loadCurrent();
    expect(cur?.type).toBe('x01');
    if (cur?.type !== 'x01') return;
    expect(cur.game.settings).toEqual({ start: 301, doubleOut: true, doubleIn: false, legsToWin: 1 });
    expect(cur.game.playerIds).toEqual(['p1', 'p2']);
    expect(navigate).toHaveBeenCalledWith({ name: 'x01-game' });
  });

  it('validates the custom start score', async () => {
    render(<X01Setup navigate={vi.fn()} />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Konsti/ }).getAttribute('aria-pressed')).toBe('true'));
    key('Custom');
    const start = screen.getByRole('button', { name: 'Start game' }) as HTMLButtonElement;
    fireEvent.change(screen.getByLabelText('Custom start score'), { target: { value: '1' } });
    expect(start.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Custom start score'), { target: { value: '40' } });
    expect(start.disabled).toBe(false);
  });

  it('points to the Players screen when there are none', async () => {
    localStorage.clear();
    vi.mocked(api.players).mockResolvedValue([]);
    const navigate = vi.fn();
    render(<X01Setup navigate={navigate} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Go to Players' }));
    expect(navigate).toHaveBeenCalledWith({ name: 'players' });
  });
});

describe('X01Game', () => {
  it('goes home when there is no x01 game', async () => {
    const navigate = vi.fn();
    render(<X01Game navigate={navigate} />);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ name: 'home' }));
  });

  it('updates remaining on T20 and restores on undo', () => {
    seed(301);
    render(<X01Game navigate={vi.fn()} />);
    expect(screen.getByTestId('remaining-p1').textContent).toBe('301');
    key('T');
    key('20');
    expect(screen.getByTestId('remaining-p1').textContent).toBe('241');
    expect(screen.getByRole('button', { name: 'S' }).getAttribute('aria-pressed')).toBe('true');
    key('Undo');
    expect(screen.getByTestId('remaining-p1').textContent).toBe('301');
  });

  it('shows the bust state', () => {
    seed(40);
    render(<X01Game navigate={vi.fn()} />);
    key('T');
    key('20');
    expect(screen.getByRole('alert').textContent).toBe('BUST');
    expect(screen.getByTestId('remaining-p1').textContent).toBe('40');
  });

  it('shows a checkout hint', () => {
    seed(40);
    render(<X01Game navigate={vi.fn()} />);
    expect(screen.getByText('Checkout: D20')).toBeTruthy();
  });

  it('finishes a leg, shows the result and enqueues once', async () => {
    seed(40, ['p1']);
    const navigate = vi.fn();
    render(<X01Game navigate={navigate} />);
    key('D');
    key('20');
    expect(screen.getByText(/Konsti wins/)).toBeTruthy();
    const q = pending();
    expect(q).toHaveLength(1);
    expect(q[0].status).toBe('finished');
    expect(q[0].winnerPlayerId).toBe('p1');
    expect(loadCurrent()).toBeNull();
    await waitFor(() => expect(api.putGame).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(navigate).toHaveBeenCalledWith({ name: 'home' });
  });

  it('quit enqueues an abandoned game', () => {
    seed(301);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const navigate = vi.fn();
    render(<X01Game navigate={navigate} />);
    key('Quit');
    expect(pending()[0].status).toBe('abandoned');
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith({ name: 'home' });
  });
});
