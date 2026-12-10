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

  it('shows the aim board and route only on a finish', () => {
    seed(40);
    const { unmount } = render(<X01Game navigate={vi.fn()} />);
    expect(screen.getByRole('img', { name: 'Target D20' })).toBeTruthy();
    expect(screen.getByText('D20')).toBeTruthy();
    unmount();
    cleanup();
    seed(301);
    render(<X01Game navigate={vi.fn()} />);
    expect(screen.queryByRole('img', { name: /Target/ })).toBeNull();
    expect(screen.queryByText(/aim/i)).toBeNull();
  });

  it('joins a multi-dart route with a dot', () => {
    seed(98); // T20 + D19
    render(<X01Game navigate={vi.fn()} />);
    expect(screen.getByText('T20 · D19')).toBeTruthy();
  });

  it('4 players: one big current card, the others in a strip in turn order, next first', () => {
    seed(301, ['p1', 'p2', 'p3', 'p4']);
    const { container } = render(<X01Game navigate={vi.fn()} />);
    expect(container.querySelectorAll('.is-current-card')).toHaveLength(1);
    const strip = [...container.querySelectorAll('.pstrip > *')];
    expect(strip.map((e) => e.getAttribute('data-player'))).toEqual(['p2', 'p3', 'p4']);
    expect(strip[0].textContent).toContain('Next');
    expect(strip[1].textContent).not.toContain('Next');
    key('20'); key('20'); key('20');
    const after = [...container.querySelectorAll('.pstrip > *')];
    expect(after.map((e) => e.getAttribute('data-player'))).toEqual(['p3', 'p4', 'p1']);
    expect(after[0].textContent).toContain('Next');
  });

  it('2 players: two cards, no strip', () => {
    seed(301, ['p1', 'p2']);
    const { container } = render(<X01Game navigate={vi.fn()} />);
    expect(container.querySelector('.pstrip')).toBeNull();
    expect(container.querySelectorAll('.scoreboard__card')).toHaveLength(2);
    expect(container.querySelectorAll('.is-current-card')).toHaveLength(1);
  });

  it('shows this turn\'s darts as chips on the current card', () => {
    seed(301, ['p1', 'p2']);
    const { container } = render(<X01Game navigate={vi.fn()} />);
    key('Triple'); key('20');
    expect(container.querySelector('[aria-current="true"] .dart-chip')?.textContent).toBe('T20');
  });

  it('finishes a leg, shows the result, enqueues once on Home', async () => {
    seed(40, ['p1']);
    const navigate = vi.fn();
    render(<StrictMode><X01Game navigate={navigate} /></StrictMode>);
    key('Double');
    key('20');
    expect(screen.getByText('Konsti wins')).toBeTruthy();
    // nothing is queued until Save; the game stays resumable
    expect(enqueue).not.toHaveBeenCalled();
    expect(loadCurrent()).not.toBeNull();
    key('Home');
    key('Home');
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
    key('Home');
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.getByText('Could not save game on this device')).toBeTruthy();
    expect(loadCurrent()).not.toBeNull();
  });

  it('Play again saves the result and starts a rematch with rotated players', async () => {
    seed(40, ['p1', 'p2']);
    const navigate = vi.fn();
    render(<X01Game navigate={navigate} />);
    key('Double'); key('20');
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Avg' })).toBeTruthy();
    key('Play again');
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(vi.mocked(enqueue).mock.calls[0][0]).toMatchObject({ id: 'g1', status: 'finished', winnerPlayerId: 'p1' });
    const cur = loadCurrent();
    expect(cur?.type === 'x01' && cur.game.id).not.toBe('g1');
    expect(cur?.type === 'x01' && cur.game.playerIds).toEqual(['p2', 'p1']);
    expect(cur?.type === 'x01' && cur.game.throws).toEqual([]);
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.getByTestId('remaining-p2').textContent).toBe('40');
  });

  it('the back arrow on the result saves once and goes home', () => {
    seed(40, ['p1']);
    const navigate = vi.fn();
    render(<X01Game navigate={navigate} />);
    key('Double'); key('20');
    key('Back');
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(vi.mocked(enqueue).mock.calls[0][0]).toMatchObject({ id: 'g1', status: 'finished', winnerPlayerId: 'p1' });
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith({ name: 'home' });
  });

  it('a failed save shows the banner, a later successful Play again clears it', () => {
    seed(40, ['p1', 'p2']);
    vi.mocked(enqueue).mockReturnValueOnce(false);
    render(<X01Game navigate={vi.fn()} />);
    key('Double'); key('20');
    key('Home');
    expect(screen.getByText('Could not save game on this device')).toBeTruthy();
    key('Play again');
    expect(screen.queryByText('Could not save game on this device')).toBeNull();
    expect(screen.getByTestId('remaining-p2').textContent).toBe('40');
  });

  it('marks the multi-player current card with aria-current', () => {
    seed(301, ['p1', 'p2', 'p3']);
    const { container } = render(<X01Game navigate={vi.fn()} />);
    const cur = container.querySelectorAll('[aria-current="true"]');
    expect(cur).toHaveLength(1);
    expect(cur[0].classList.contains('is-current-card')).toBe(true);
    expect(cur[0].textContent).toContain('Konsti');
  });

  it('the back arrow leaves the game resumable', () => {
    seed(301);
    const navigate = vi.fn();
    render(<X01Game navigate={navigate} />);
    key('20');
    key('Back');
    expect(navigate).toHaveBeenCalledWith({ name: 'home' });
    expect(loadCurrent()).not.toBeNull();
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('quit asks first and does nothing on cancel', () => {
    seed(301);
    const navigate = vi.fn();
    render(<X01Game navigate={navigate} />);
    key('20');
    key('Quit');
    expect(screen.getByRole('dialog', { name: 'Quit this game?' })).toBeTruthy();
    key('Cancel');
    expect(enqueue).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    expect(loadCurrent()).not.toBeNull();
  });

  it('quit stays on the screen when the abandoned game cannot be queued', () => {
    seed(301);
    vi.mocked(enqueue).mockReturnValueOnce(false);
    const navigate = vi.fn();
    render(<X01Game navigate={navigate} />);
    key('20');
    key('Quit');
    key('Quit game');
    expect(screen.getByText('Could not save game on this device')).toBeTruthy();
    expect(loadCurrent()).not.toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('shows the double-in state and no per-turn total', () => {
    seed(301, ['p1', 'p2'], true);
    const cur = loadCurrent();
    if (cur?.type === 'x01') saveCurrent({ type: 'x01', game: { ...cur.game, settings: { ...cur.game.settings, doubleIn: true } } });
    render(<X01Game navigate={vi.fn()} />);
    expect(document.querySelector('.game__bar .ds-topbar__subtitle')!.textContent).toBe('Double in · Double out');
    expect(screen.getByText('Needs double in')).toBeTruthy();
    key('Double'); key('20'); key('Triple'); key('20'); key('Miss');
    expect(screen.queryByText('Konsti: 100')).toBeNull();
  });

  it('quit enqueues an abandoned game', () => {
    seed(301);
    const navigate = vi.fn();
    render(<X01Game navigate={navigate} />);
    key('20');
    key('Quit');
    key('Quit game');
    expect(pending()[0].status).toBe('abandoned');
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith({ name: 'home' });
  });

  it('quit without any dart thrown queues nothing', () => {
    seed(301);
    const navigate = vi.fn();
    render(<X01Game navigate={navigate} />);
    key('Quit');
    key('Quit game');
    expect(enqueue).not.toHaveBeenCalled();
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith({ name: 'home' });
  });
});
