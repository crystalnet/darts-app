import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../../src/api/client', () => {
  class AuthError extends Error {}
  class ApiError extends Error {}
  return { AuthError, ApiError, api: { players: vi.fn(), putGame: vi.fn().mockResolvedValue(undefined) } };
});
// real outbox, wrapped in a spy so we can count / fail enqueue
vi.mock('../../src/storage/outbox', async (orig) => {
  const m = await orig<typeof import('../../src/storage/outbox')>();
  return { ...m, enqueue: vi.fn(m.enqueue) };
});

// real storage, wrapped in a spy so a test can make the rematch save fail
vi.mock('../../src/storage/localGame', async (orig) => {
  const m = await orig<typeof import('../../src/storage/localGame')>();
  return { ...m, saveCurrent: vi.fn(m.saveCurrent) };
});

import { api, AuthError } from '../../src/api/client';
import AtcSetup from '../../src/ui/screens/AtcSetup';
import AtcGame from '../../src/ui/screens/AtcGame';
import { addAtcDart, deriveAtc } from '../../src/domain/atc';
import { loadCurrent, saveCurrent } from '../../src/storage/localGame';
import { enqueue, pending } from '../../src/storage/outbox';
import type { AtcGame as G } from '../../src/domain/types';

const players = [
  { id: 'a', name: 'Anna', isMe: true },
  { id: 'b', name: 'Ben', isMe: false },
];

const mk = (ids: string[], bullFinish = false): G => ({
  id: 'g1',
  settings: { bullFinish },
  playerIds: ids,
  throws: [],
  startedAt: '2026-01-01T00:00:00Z',
});
const seed = (g: G) => saveCurrent({ type: 'atc', game: g });
/** every dart hits until the game is over */
const playOut = (g: G): G => {
  while (!deriveAtc(g).finished) g = addAtcDart(g, true);
  return g;
};
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
/** player row button: its name also holds the throw order and the Me badge */
const row = (name: string, pressed?: boolean) =>
  screen.getByRole('button', { name: new RegExp(`^\\d*${name}(Me)?$`), pressed });
const curName = () => document.querySelector('.atc-game__name')?.textContent;
const target = () => screen.getByTestId('atc-target').textContent;

beforeEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
  localStorage.setItem('darts.players', JSON.stringify(players));
  vi.mocked(api.players).mockResolvedValue(players);
});
afterEach(() => vi.restoreAllMocks());

describe('AtcSetup', () => {
  it('starts a 2-player game with me first', async () => {
    const navigate = vi.fn();
    render(<AtcSetup navigate={navigate} />);
    await waitFor(() => expect(api.players).toHaveBeenCalled());
    await screen.findByText('Ben');
    fireEvent.click(row('Ben'));
    click('Start');
    expect(navigate).toHaveBeenCalledWith({ name: 'atc-game' });
    const c = loadCurrent();
    expect(c?.type).toBe('atc');
    expect(c?.game.playerIds).toEqual(['a', 'b']);
  });

  it('bull-finish toggle reaches 25 in the game', async () => {
    render(<AtcSetup navigate={vi.fn()} />);
    fireEvent.click(await screen.findByRole('switch', { name: /Finish on bull/ }));
    click('Start');
    const c = loadCurrent();
    expect(c?.game.settings).toEqual({ bullFinish: true });
    cleanup();
    render(<AtcGame navigate={vi.fn()} />);
    for (let i = 0; i < 20; i++) click('Hit');
    expect(target()).toBe('Bull');
  });

  it('Doubles starts a game with ring double and lights the double ring', async () => {
    render(<AtcSetup navigate={vi.fn()} />);
    await screen.findByText('Ben');
    fireEvent.click(screen.getByRole('radio', { name: 'Doubles' }));
    click('Start');
    expect(loadCurrent()?.game.settings).toEqual({ bullFinish: false, ring: 'double' });
    cleanup();
    render(<AtcGame navigate={vi.fn()} />);
    expect(screen.getByRole('img', { name: 'Target D1' })).toBeTruthy();
    expect(screen.getByText('1 to 20 · Doubles')).toBeTruthy();
  });

  it('navigates to login on AuthError', async () => {
    vi.mocked(api.players).mockRejectedValue(new AuthError());
    const navigate = vi.fn();
    render(<AtcSetup navigate={navigate} />);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ name: 'login' }));
  });
});

describe('AtcSetup with a game in progress', () => {
  const queued = () => vi.mocked(enqueue).mock.calls[0][0];
  const startNew = async () => {
    await screen.findByRole('button', { name: /^1Anna/, pressed: true });
    click('Start');
    click('Start new game');
  };

  it('cancel keeps the old game and stays on setup', async () => {
    seed(addAtcDart(mk(['a']), true));
    const navigate = vi.fn();
    render(<AtcSetup navigate={navigate} />);
    await screen.findByRole('button', { name: /^1Anna/, pressed: true });
    click('Start');
    expect(screen.getByRole('dialog', { name: 'Replace the running game?' })).toBeTruthy();
    click('Cancel');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(loadCurrent()?.game.id).toBe('g1');
    expect(enqueue).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('OK queues the running game as abandoned and starts the new one', async () => {
    seed(addAtcDart(mk(['a', 'b']), true));
    const navigate = vi.fn();
    render(<AtcSetup navigate={navigate} />);
    await startNew();
    // outbox is already drained by the flush, so inspect what was queued
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(queued()).toMatchObject({ id: 'g1', type: 'atc', status: 'abandoned', winnerPlayerId: null });
    expect(loadCurrent()?.game.id).not.toBe('g1');
    expect(navigate).toHaveBeenCalledWith({ name: 'atc-game' });
    expect(api.putGame).toHaveBeenCalled();
  });

  it('OK queues a completed-but-unsaved game as finished', async () => {
    seed(playOut(mk(['a'])));
    render(<AtcSetup navigate={vi.fn()} />);
    await startNew();
    expect(queued()).toMatchObject({ id: 'g1', status: 'finished', winnerPlayerId: 'a' });
  });

  it('OK with an untouched old game queues nothing', async () => {
    seed(mk(['a']));
    const navigate = vi.fn();
    render(<AtcSetup navigate={navigate} />);
    await startNew();
    expect(enqueue).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith({ name: 'atc-game' });
  });

  it('keeps the old game and warns when it cannot be queued', async () => {
    seed(addAtcDart(mk(['a']), true));
    vi.mocked(enqueue).mockReturnValueOnce(false);
    const navigate = vi.fn();
    render(<AtcSetup navigate={navigate} />);
    await startNew();
    expect(screen.getByText('Could not save game on this device')).toBeTruthy();
    expect(loadCurrent()?.game.id).toBe('g1');
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('AtcGame', () => {
  const home = { name: 'home' };

  it('advances target, passes turn after 3 darts, undo restores', () => {
    seed(mk(['a', 'b']));
    render(<AtcGame navigate={vi.fn()} />);
    expect(target()).toBe('1');
    expect(curName()).toBe('Anna');
    click('Hit');
    expect(target()).toBe('2');
    click('Miss');
    click('Miss');
    expect(screen.getByText('Pass to Ben')).toBeTruthy();
    expect(curName()).toBe('Ben');
    expect(target()).toBe('1');
    click('Undo');
    expect(target()).toBe('2');
    expect(curName()).toBe('Anna');
  });

  it('lights the current target on the board (bull = both bulls)', () => {
    seed(mk(['a'], true));
    render(<AtcGame navigate={vi.fn()} />);
    expect(screen.getByRole('img', { name: 'Target 1' })).toBeTruthy();
    for (let i = 0; i < 20; i++) click('Hit');
    expect(screen.getByRole('img', { name: 'Target SB' })).toBeTruthy();
  });

  it('redirects home when there is no atc game', async () => {
    const navigate = vi.fn();
    render(<AtcGame navigate={navigate} />);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith(home));
  });

  it('a game seeded without extra settings (v1: only bullFinish) resumes and plays', () => {
    seed({ ...mk(['a']), settings: { bullFinish: false } });
    render(<AtcGame navigate={vi.fn()} />);
    expect(target()).toBe('1');
    click('Hit');
    expect(target()).toBe('2');
  });

  it('back goes home and the game stays resumable', () => {
    seed(addAtcDart(mk(['a']), true));
    const navigate = vi.fn();
    render(<AtcGame navigate={navigate} />);
    click('Back');
    expect(navigate).toHaveBeenCalledWith(home);
    expect(loadCurrent()?.game.id).toBe('g1');
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('finish shows the result; Home saves it exactly once even when tapped twice (StrictMode)', () => {
    seed(mk(['a']));
    const navigate = vi.fn();
    render(
      <StrictMode>
        <AtcGame navigate={navigate} />
      </StrictMode>,
    );
    for (let i = 0; i < 20; i++) click('Hit');
    expect(screen.getByText('Anna wins')).toBeTruthy();
    // nothing enqueued before leaving; game kept for reload
    expect(enqueue).not.toHaveBeenCalled();
    expect(loadCurrent()).not.toBeNull();
    click('Home');
    click('Home');
    expect(enqueue).toHaveBeenCalledTimes(1);
    const [p] = pending();
    expect(p.status).toBe('finished');
    expect(p.winnerPlayerId).toBe('a');
    expect(p.darts).toHaveLength(20);
    expect(p.settings).toEqual({ bullFinish: false });
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(home);
  });

  it('back on the result saves it too', () => {
    seed(playOut(mk(['a'])));
    const navigate = vi.fn();
    render(<AtcGame navigate={navigate} />);
    click('Back');
    expect(pending()[0].status).toBe('finished');
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(home);
  });

  it('a reload on the result screen shows it again; Undo last dart returns to the game', () => {
    seed(playOut(mk(['a'])));
    render(<AtcGame navigate={vi.fn()} />);
    expect(screen.getByText('Anna wins')).toBeTruthy();
    click('Undo last dart');
    expect(target()).toBe('20');
    expect(loadCurrent()?.game.throws).toHaveLength(19);
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('shows a tie headline when both finish on the same dart count', () => {
    seed(playOut(mk(['a', 'b'])));
    render(<AtcGame navigate={vi.fn()} />);
    expect(screen.getByText('Anna and Ben tie')).toBeTruthy();
    click('Home');
    expect(pending()[0].winnerPlayerId).toBeNull();
  });

  it('Play again saves the result and starts a rematch with rotated players', () => {
    seed(playOut(mk(['a', 'b'])));
    const navigate = vi.fn();
    render(<AtcGame navigate={navigate} />);
    click('Play again');
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(pending()[0]).toMatchObject({ id: 'g1', status: 'finished' });
    const c = loadCurrent();
    expect(c?.type).toBe('atc');
    expect(c?.game.id).not.toBe('g1');
    expect(c?.game.playerIds).toEqual(['b', 'a']);
    expect(c?.game.throws).toEqual([]);
    expect(navigate).not.toHaveBeenCalled();
    expect(curName()).toBe('Ben');
  });

  it('keeps the game and warns when leaving the result cannot persist', () => {
    seed(playOut(mk(['a'])));
    vi.mocked(enqueue).mockReturnValueOnce(false);
    const navigate = vi.fn();
    render(<AtcGame navigate={navigate} />);
    click('Home');
    expect(screen.getByText('Could not save game on this device')).toBeTruthy();
    expect(loadCurrent()).not.toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    click('Home'); // retry works
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(home);
  });

  it('Quit asks first; Cancel keeps the game', () => {
    seed(mk(['a', 'b']));
    const navigate = vi.fn();
    render(<AtcGame navigate={navigate} />);
    click('Hit');
    click('Quit');
    expect(screen.getByRole('dialog', { name: 'Quit this game?' })).toBeTruthy();
    click('Cancel');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(loadCurrent()).not.toBeNull();
    expect(enqueue).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('confirming Quit enqueues an abandoned payload, clears current and goes home', () => {
    seed(mk(['a', 'b']));
    const navigate = vi.fn();
    render(<AtcGame navigate={navigate} />);
    click('Hit');
    click('Quit');
    click('Quit game');
    expect(pending()[0].status).toBe('abandoned');
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(home);
  });

  it('Quit keeps the game and warns when enqueue fails', () => {
    vi.mocked(enqueue).mockReturnValueOnce(false);
    seed(mk(['a']));
    const navigate = vi.fn();
    render(<AtcGame navigate={navigate} />);
    click('Miss');
    click('Quit');
    click('Quit game');
    expect(screen.getByText('Could not save game on this device')).toBeTruthy();
    expect(loadCurrent()).not.toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('result table has Player, Turns, Darts, Result columns with values', () => {
    seed(playOut(mk(['a'])));
    render(<AtcGame navigate={vi.fn()} />);
    const heads = screen.getAllByRole('columnheader').map((h) => h.textContent);
    expect(heads).toEqual(['Player', 'Turns', 'Darts', 'Result']);
    const cells = [...document.querySelectorAll('tbody tr td')].map((c) => c.textContent);
    expect(cells).toEqual(['Anna', '7', '20', 'Winner']); // 20 darts = 7 turns of up to 3
    // winner row is tinted like the X01 result table
    expect(document.querySelector('tbody tr')!.className).toContain('datatable__row--current');
  });

  it('a failed leave shows the warning; a successful Play again clears it', () => {
    seed(playOut(mk(['a'])));
    vi.mocked(enqueue).mockReturnValueOnce(false);
    render(<AtcGame navigate={vi.fn()} />);
    click('Home');
    expect(screen.getByText('Could not save game on this device')).toBeTruthy();
    click('Play again');
    expect(screen.queryByText('Could not save game on this device')).toBeNull();
    expect(loadCurrent()?.game.id).not.toBe('g1');
  });

  it('Play again tapped twice enqueues once', () => {
    seed(playOut(mk(['a', 'b'])));
    render(<AtcGame navigate={vi.fn()} />);
    const btn = screen.getByRole('button', { name: 'Play again' });
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(enqueue).toHaveBeenCalledTimes(1);
  });

  it('Quit without any dart thrown queues nothing', () => {
    seed(mk(['a']));
    const navigate = vi.fn();
    render(<AtcGame navigate={navigate} />);
    click('Quit');
    click('Quit game');
    expect(enqueue).not.toHaveBeenCalled();
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(home);
  });

  it('Play again stays on the saved result with a warning when the rematch cannot be stored', () => {
    seed(playOut(mk(['a', 'b'])));
    render(<AtcGame navigate={vi.fn()} />);
    vi.mocked(saveCurrent).mockImplementation(() => undefined as never); // storage refuses
    click('Play again');
    expect(screen.getByText('Could not save game on this device')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Play again' })).toBeTruthy(); // still on the result
    expect(loadCurrent()).toBeNull();
  });
});
