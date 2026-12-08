import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../../src/api/client', () => {
  class AuthError extends Error {}
  return { AuthError, api: { players: vi.fn(), putGame: vi.fn().mockResolvedValue(undefined) } };
});

import { api } from '../../src/api/client';
import AtcSetup from '../../src/ui/screens/AtcSetup';
import AtcGame from '../../src/ui/screens/AtcGame';
import { loadCurrent, saveCurrent } from '../../src/storage/localGame';
import { pending } from '../../src/storage/outbox';
import type { AtcGame as G } from '../../src/domain/types';

const players = [
  { id: 'a', name: 'Anna', isMe: true },
  { id: 'b', name: 'Ben', isMe: false },
];

const seed = (ids: string[]) => {
  const game: G = { id: 'g1', settings: { bullFinish: false }, playerIds: ids, throws: [], startedAt: '2026-01-01T00:00:00Z' };
  saveCurrent({ type: 'atc', game });
};
const hit = () => fireEvent.click(screen.getByRole('button', { name: 'Hit' }));
const miss = () => fireEvent.click(screen.getByRole('button', { name: 'Miss' }));

beforeEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
  localStorage.setItem('darts.players', JSON.stringify(players));
  vi.mocked(api.players).mockResolvedValue(players);
});

describe('AtcSetup', () => {
  it('starts a 2-player game', async () => {
    const navigate = vi.fn();
    render(<AtcSetup navigate={navigate} />);
    await waitFor(() => expect(api.players).toHaveBeenCalled());
    fireEvent.click(await screen.findByRole('button', { name: /Ben/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(navigate).toHaveBeenCalledWith({ name: 'atc-game' });
    const c = loadCurrent();
    expect(c?.type).toBe('atc');
    expect(c?.game.playerIds).toEqual(['a', 'b']);
  });
});

describe('AtcGame', () => {
  it('advances target, passes turn after 3 darts, undo restores', () => {
    seed(['a', 'b']);
    render(<AtcGame navigate={vi.fn()} />);
    expect(screen.getByTestId('atc-target').textContent).toBe('1');
    hit();
    expect(screen.getByTestId('atc-target').textContent).toBe('2');
    miss();
    miss();
    expect(screen.getByText('Pass to Ben')).toBeTruthy();
    expect(screen.getByTestId('atc-target').textContent).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByTestId('atc-target').textContent).toBe('2');
    expect(document.querySelector('.atc-game__name')?.textContent).toBe('Anna');
  });

  it('solo game finishes and enqueues a finished payload once', async () => {
    seed(['a']);
    render(<AtcGame navigate={vi.fn()} />);
    for (let i = 0; i < 20; i++) hit();
    expect(screen.getByText('Anna wins')).toBeTruthy();
    expect(pending()).toHaveLength(1);
    expect(pending()[0].status).toBe('finished');
    expect(loadCurrent()).toBeNull();
    await waitFor(() => expect(api.putGame).toHaveBeenCalled());
  });
});
