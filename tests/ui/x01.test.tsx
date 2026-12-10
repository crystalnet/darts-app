import { StrictMode } from 'react';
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

vi.mock('../../src/storage/outbox', async (orig) => {
  const m = await orig<typeof import('../../src/storage/outbox')>();
  return { ...m, enqueue: vi.fn(m.enqueue) };
});

import { api } from '../../src/api/client';
import X01Setup from '../../src/ui/screens/X01Setup';
import X01Game from '../../src/ui/screens/X01Game';
import { loadCurrent, saveCurrent } from '../../src/storage/localGame';
import { enqueue, pending } from '../../src/storage/outbox';
import { addX01Dart } from '../../src/domain/x01';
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
/** player row button: its name also holds the throw order and the Me badge */
const row = (name: string) => screen.getByRole('button', { name: new RegExp(`^\\d*${name}(Me)?$`) });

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
    await waitFor(() => expect(row('Konsti').getAttribute('aria-pressed')).toBe('true'));
    fireEvent.click(screen.getByRole('radio', { name: '301' }));
    fireEvent.click(row('Anna'));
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
    await waitFor(() => expect(row('Konsti').getAttribute('aria-pressed')).toBe('true'));
    fireEvent.click(screen.getByRole('radio', { name: 'Custom' }));
    const start = screen.getByRole('button', { name: 'Start game' }) as HTMLButtonElement;
    fireEvent.change(screen.getByLabelText('Custom start score'), { target: { value: '1' } });
    expect(start.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Custom start score'), { target: { value: '40' } });
    expect(start.disabled).toBe(false);
  });

});

describe('X01Setup with a game in progress', () => {
  const queued = () => vi.mocked(enqueue).mock.calls[0][0];
  /** old game g1 with one dart thrown (or checked out when `finish`) */
  const seedOld = (finish = false) => {
    const g = seed(finish ? 40 : 301);
    saveCurrent({ type: 'x01', game: addX01Dart(g, finish ? { segment: 20, multiplier: 2 } : { segment: 20, multiplier: 1 }) });
  };
  const startNew = async () => {
    await waitFor(() => expect(row('Konsti').getAttribute('aria-pressed')).toBe('true'));
    key('Start game');
    key('Start new game');
  };

  it('cancel keeps the old game and stays on setup', async () => {
    seedOld();
    const navigate = vi.fn();
    render(<X01Setup navigate={navigate} />);
    await waitFor(() => expect(row('Konsti').getAttribute('aria-pressed')).toBe('true'));
    key('Start game');
    expect(screen.getByRole('dialog', { name: 'Replace the running game?' })).toBeTruthy();
    key('Cancel');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(loadCurrent()?.game.id).toBe('g1');
    expect(enqueue).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('OK queues the running game as abandoned and starts the new one', async () => {
    seedOld();
    const navigate = vi.fn();
    render(<X01Setup navigate={navigate} />);
    await startNew();
    // outbox is already drained by the flush, so inspect what was queued
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(queued()).toMatchObject({ id: 'g1', status: 'abandoned', winnerPlayerId: null });
    expect(queued().darts).toHaveLength(1);
    expect(loadCurrent()?.game.id).not.toBe('g1');
    expect(navigate).toHaveBeenCalledWith({ name: 'x01-game' });
    expect(api.putGame).toHaveBeenCalled();
  });

  it('OK queues a finished-but-unsaved game as finished with its winner', async () => {
    seedOld(true);
    render(<X01Setup navigate={vi.fn()} />);
    await startNew();
    expect(queued()).toMatchObject({ id: 'g1', status: 'finished', winnerPlayerId: 'p1' });
  });

  it('OK with an untouched old game queues nothing', async () => {
    seed(301);
    const navigate = vi.fn();
    render(<X01Setup navigate={navigate} />);
    await startNew();
    expect(enqueue).not.toHaveBeenCalled();
    expect(loadCurrent()?.game.id).not.toBe('g1');
    expect(navigate).toHaveBeenCalledWith({ name: 'x01-game' });
  });

  it('keeps the old game and warns when it cannot be queued', async () => {
    seedOld();
    vi.mocked(enqueue).mockReturnValueOnce(false);
    const navigate = vi.fn();
    render(<X01Setup navigate={navigate} />);
    await startNew();
    expect(screen.getByText('Could not save game on this device')).toBeTruthy();
    expect(loadCurrent()?.game.id).toBe('g1');
    expect(navigate).not.toHaveBeenCalled();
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
    key('Triple');
    key('20');
    expect(screen.getByTestId('remaining-p1').textContent).toBe('241');
    expect(screen.getByRole('button', { name: 'Single' }).getAttribute('aria-pressed')).toBe('true');
    key('Undo');
    expect(screen.getByTestId('remaining-p1').textContent).toBe('301');
  });

  it('shows the bust state', () => {
    seed(40);
    render(<X01Game navigate={vi.fn()} />);
    key('Triple');
    key('20');
    expect(screen.getByRole('alert').textContent).toBe('BUST');
    expect(screen.getByTestId('remaining-p1').textContent).toBe('40');
  });

  it('shows a checkout hint', () => {
    seed(40);
    render(<X01Game navigate={vi.fn()} />);
    expect(screen.getByText('Checkout: D20')).toBeTruthy();
  });

  it('finishes a leg, shows the result, enqueues once on Save', async () => {
    seed(40, ['p1']);
    const navigate = vi.fn();
    render(<StrictMode><X01Game navigate={navigate} /></StrictMode>);
    key('Double');
    key('20');
    expect(screen.getByText(/Konsti wins/)).toBeTruthy();
    // nothing is queued until Save; the game stays resumable
    expect(enqueue).not.toHaveBeenCalled();
    expect(loadCurrent()).not.toBeNull();
    key('Save');
    key('Save');
    expect(enqueue).toHaveBeenCalledTimes(1);
    const q = pending();
    expect(q).toHaveLength(1);
    expect(q[0].status).toBe('finished');
    expect(q[0].winnerPlayerId).toBe('p1');
    expect(loadCurrent()).toBeNull();
    await waitFor(() => expect(api.putGame).toHaveBeenCalled());
    expect(navigate).toHaveBeenCalledWith({ name: 'home' });
  });

  it('undo from the result screen returns to the game', () => {
    seed(40, ['p1']);
    render(<X01Game navigate={vi.fn()} />);
    key('Double');
    key('20');
    key('Undo last dart');
    expect(screen.getByTestId('remaining-p1').textContent).toBe('40');
    expect(enqueue).not.toHaveBeenCalled();
    const cur = loadCurrent();
    expect(cur?.type === 'x01' && cur.game.throws.length).toBe(0);
  });

  it('flashes the busting player, not the next one', () => {
    seed(40, ['p1', 'p2']);
    render(<X01Game navigate={vi.fn()} />);
    key('Triple');
    key('20');
    const card = (id: string) => screen.getByTestId(`remaining-${id}`).parentElement as HTMLElement;
    expect(card('p1').className).toContain('is-bust');
    expect(card('p2').className).not.toContain('is-bust');
    expect(card('p2').className).toContain('is-current');
  });

  it('Bull is {25,2} and Triple disables 25', () => {
    seed(301);
    render(<X01Game navigate={vi.fn()} />);
    key('Triple');
    expect((screen.getByRole('button', { name: '25' }) as HTMLButtonElement).disabled).toBe(true);
    key('Single');
    key('Bull');
    expect(screen.getByTestId('remaining-p1').textContent).toBe('251');
    const cur = loadCurrent();
    expect(cur?.type === 'x01' && cur.game.throws[0].dart).toEqual({ segment: 25, multiplier: 2 });
  });

  it('keeps the current game when the finished result cannot be queued', () => {
    seed(40);
    vi.mocked(enqueue).mockReturnValueOnce(false);
    const navigate = vi.fn();
    render(<X01Game navigate={navigate} />);
    key('Double');
    key('20');
    key('Save');
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.getByText('Could not save game on this device')).toBeTruthy();
    expect(loadCurrent()).not.toBeNull();
  });

  it('quit stays on the screen when the abandoned game cannot be queued', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    seed(301);
    vi.mocked(enqueue).mockReturnValueOnce(false);
    const navigate = vi.fn();
    render(<X01Game navigate={navigate} />);
    key('20');
    key('Quit');
    expect(screen.getByText('Could not save game on this device')).toBeTruthy();
    expect(loadCurrent()).not.toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('shows the last visit total and double-in state', () => {
    seed(301, ['p1', 'p2'], true);
    const cur = loadCurrent();
    if (cur?.type === 'x01') saveCurrent({ type: 'x01', game: { ...cur.game, settings: { ...cur.game.settings, doubleIn: true } } });
    render(<X01Game navigate={vi.fn()} />);
    expect(screen.getByText('DI')).toBeTruthy();
    expect(screen.getByText('Needs double in')).toBeTruthy();
    key('Double'); key('20'); key('Triple'); key('20'); key('Miss');
    expect(screen.getByText('Konsti: 100')).toBeTruthy();
  });

  it('quit enqueues an abandoned game', () => {
    seed(301);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const navigate = vi.fn();
    render(<X01Game navigate={navigate} />);
    key('20');
    key('Quit');
    expect(pending()[0].status).toBe('abandoned');
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith({ name: 'home' });
  });

  it('quit without any dart thrown queues nothing', () => {
    seed(301);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const navigate = vi.fn();
    render(<X01Game navigate={navigate} />);
    key('Quit');
    expect(enqueue).not.toHaveBeenCalled();
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith({ name: 'home' });
  });
});
