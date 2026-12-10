import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../../src/api/client', () => {
  class AuthError extends Error {}
  class ApiError extends Error {}
  return {
    AuthError,
    ApiError,
    api: { players: vi.fn(), putGame: vi.fn().mockResolvedValue(undefined) },
  };
});

import { api } from '../../src/api/client';
import G121Setup from '../../src/ui/screens/G121Setup';
import G121Game from '../../src/ui/screens/G121Game';
import { loadCurrent, saveCurrent } from '../../src/storage/localGame';
import { pending } from '../../src/storage/outbox';
import type { G121Game as Game } from '../../src/domain/game121';

const players = [
  { id: 'p1', name: 'Konsti', isMe: true },
  { id: 'p2', name: 'Anna', isMe: false },
];

function seed(ids = ['p1'], over: Partial<Game['settings']> = {}): Game {
  const game: Game = {
    id: 'g1',
    settings: { start: 121, dartLimit: 9, roundsToWin: 3, soloRounds: 5, ...over },
    playerIds: ids,
    throws: [],
    startedAt: new Date().toISOString(),
  };
  saveCurrent({ type: '121', game });
  return game;
}

const key = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const row = (name: string) => screen.getByRole('button', { name: new RegExp(`^\\d*${name}(Me)?$`) });
/** 121 in three darts: T20, single 25, D18 */
const checkout121 = () => {
  key('Triple'); key('20'); key('25'); key('Double'); key('18');
};

beforeEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
  localStorage.setItem('darts.players', JSON.stringify(players));
  vi.mocked(api.players).mockResolvedValue(players);
});

describe('G121Setup', () => {
  it('defaults to 9 darts and offers solo rounds 5, 10, 20', async () => {
    render(<G121Setup navigate={vi.fn()} />);
    await waitFor(() => expect(row('Konsti').getAttribute('aria-pressed')).toBe('true'));
    expect(screen.getByRole('radio', { name: '9' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['9', '12', '15', 'Off', '5', '10', '20']);
    expect(screen.getByRole('radio', { name: '10' }).getAttribute('aria-checked')).toBe('true');
  });

  it('with two players it asks for rounds to win (1, 3, 5; default 3) and starts the game', async () => {
    const navigate = vi.fn();
    render(<G121Setup navigate={navigate} />);
    await waitFor(() => expect(row('Konsti').getAttribute('aria-pressed')).toBe('true'));
    fireEvent.click(row('Anna'));
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['9', '12', '15', 'Off', '1', '3', '5']);
    expect(screen.getByRole('radio', { name: '3' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: 'Off' }));
    key('Start game');
    const cur = loadCurrent();
    expect(cur?.type).toBe('121');
    if (cur?.type !== '121') return;
    expect(cur.game.settings).toEqual({ start: 121, dartLimit: null, roundsToWin: 3, soloRounds: 10 });
    expect(cur.game.playerIds).toEqual(['p1', 'p2']);
    expect(navigate).toHaveBeenCalledWith({ name: '121-game' });
  });
});

describe('G121Game', () => {
  it('shows title, rules summary, darts left and opens How to play', () => {
    seed(['p1', 'p2']);
    render(<G121Game navigate={vi.fn()} />);
    expect(document.querySelector('.game__bar .ds-topbar__subtitle')!.textContent).toBe('9 darts · Double out');
    expect(screen.getByText('121 · Round 1')).toBeTruthy();
    expect(screen.getByText(/Target 121 · 9 darts left/)).toBeTruthy();
    key('20');
    expect(screen.getByText(/Target 121 · 8 darts left/)).toBeTruthy();
    expect(screen.getByTestId('g121-remaining').textContent).toBe('101');
  });

  it('shows no dart count when the limit is off', () => {
    seed(['p1'], { dartLimit: null });
    render(<G121Game navigate={vi.fn()} />);
    expect(screen.queryByText(/darts left/)).toBeNull();
  });

  it('finishing 121 moves the target to 122', () => {
    seed();
    render(<G121Game navigate={vi.fn()} />);
    checkout121();
    expect(screen.getByText(/Round 2 of 5 · Target 122/)).toBeTruthy();
    expect(screen.getByTestId('g121-remaining').textContent).toBe('122');
    expect(screen.getByText('Konsti checked out 121')).toBeTruthy();
  });

  it('tapping a player opens their details and blocks input', () => {
    seed(['p1', 'p2']);
    render(<G121Game navigate={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /^Anna/ }));
    expect(screen.getByRole('dialog', { name: 'Anna' })).toBeTruthy();
    expect(screen.getByText('Rounds won')).toBeTruthy();
    expect(screen.getByText('Highest checkout')).toBeTruthy();
    // no input behind the sheet: a dart and Undo change nothing
    const state = () => [screen.getByTestId('g121-remaining').textContent, document.body.textContent?.match(/\d+ darts? left/)?.[0]];
    const before = state();
    key('20');
    expect(state()).toEqual(before);
    expect((screen.getByRole('button', { name: 'Undo' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(state()).toEqual(before);
    expect(loadCurrent()?.game.throws).toHaveLength(0);
  });

  it('a dart is blocked and Undo does nothing while the sheet is open', () => {
    seed(['p1', 'p2']);
    render(<G121Game navigate={vi.fn()} />);
    key('20'); // one dart thrown, so Undo is enabled
    fireEvent.click(screen.getByRole('button', { name: /^Anna/ }));
    const remaining = screen.getByTestId('g121-remaining').textContent;
    key('19');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByTestId('g121-remaining').textContent).toBe(remaining);
    expect(loadCurrent()?.game.throws).toHaveLength(1);
  });

  it('the back arrow on the result saves the finished game, then goes home', () => {
    seed(['p1', 'p2'], { roundsToWin: 1 });
    const navigate = vi.fn();
    render(<G121Game navigate={navigate} />);
    checkout121();
    expect(pending()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(pending()[0]).toMatchObject({ id: 'g1', type: '121', status: 'finished', winnerPlayerId: 'p1' });
    expect(navigate).toHaveBeenCalledWith({ name: 'home' });
  });

  it('the result shows rounds won and best checkout, and plays again', () => {
    seed(['p1', 'p2'], { roundsToWin: 1 });
    render(<G121Game navigate={vi.fn()} />);
    checkout121();
    expect(screen.getByText('Konsti wins')).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Best checkout' })).toBeTruthy();
    key('Play again');
    const cur = loadCurrent();
    expect(cur?.type).toBe('121');
    expect(cur?.game.id).not.toBe('g1');
    expect(pending()[0]).toMatchObject({ id: 'g1', type: '121', status: 'finished', winnerPlayerId: 'p1' });
  });

  it('quit enqueues an abandoned 121 game', () => {
    seed();
    const navigate = vi.fn();
    render(<G121Game navigate={navigate} />);
    key('20');
    key('Quit');
    key('Quit game');
    expect(pending()[0]).toMatchObject({ type: '121', status: 'abandoned' });
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith({ name: 'home' });
  });
});
