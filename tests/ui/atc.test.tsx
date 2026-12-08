import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../../src/api/client', () => {
  class AuthError extends Error {}
  return { AuthError, api: { players: vi.fn(), putGame: vi.fn().mockResolvedValue(undefined) } };
});
// real outbox, wrapped in a spy so we can count / fail enqueue
vi.mock('../../src/storage/outbox', async (orig) => {
  const m = await orig<typeof import('../../src/storage/outbox')>();
  return { ...m, enqueue: vi.fn(m.enqueue) };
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
    fireEvent.click(await screen.findByRole('button', { name: /Ben/ }));
    click('Start');
    expect(navigate).toHaveBeenCalledWith({ name: 'atc-game' });
    const c = loadCurrent();
    expect(c?.type).toBe('atc');
    expect(c?.game.playerIds).toEqual(['a', 'b']);
  });

  it('bull-finish toggle reaches 25 in the game', async () => {
    render(<AtcSetup navigate={vi.fn()} />);
    fireEvent.click(await screen.findByLabelText(/Finish on bull/));
    click('Start');
    const c = loadCurrent();
    expect(c?.game.settings).toEqual({ bullFinish: true });
    cleanup();
    render(<AtcGame navigate={vi.fn()} />);
    for (let i = 0; i < 20; i++) click('Hit');
    expect(target()).toBe('Bull');
  });

  it('shows an empty state with a link to Players', async () => {
    localStorage.clear();
    vi.mocked(api.players).mockResolvedValue([]);
    const navigate = vi.fn();
    render(<AtcSetup navigate={navigate} />);
    await screen.findByText(/No players yet/);
    click('Players');
    expect(navigate).toHaveBeenCalledWith({ name: 'players' });
  });

  it('navigates to login on AuthError', async () => {
    vi.mocked(api.players).mockRejectedValue(new AuthError());
    const navigate = vi.fn();
    render(<AtcSetup navigate={navigate} />);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ name: 'login' }));
  });
});

describe('AtcSetup with a game in progress', () => {
  const ASK = 'A game is in progress. Save it and start a new one?';
  const queued = () => vi.mocked(enqueue).mock.calls[0][0];
  const startNew = async () => {
    await screen.findByRole('button', { name: /Anna/, pressed: true });
    click('Start');
  };

  it('cancel keeps the old game and stays on setup', async () => {
    seed(addAtcDart(mk(['a']), true));
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const navigate = vi.fn();
    render(<AtcSetup navigate={navigate} />);
    await startNew();
    expect(confirm).toHaveBeenCalledWith(ASK);
    expect(loadCurrent()?.game.id).toBe('g1');
    expect(enqueue).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('OK queues the running game as abandoned and starts the new one', async () => {
    seed(addAtcDart(mk(['a', 'b']), true));
    vi.spyOn(window, 'confirm').mockReturnValue(true);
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
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<AtcSetup navigate={vi.fn()} />);
    await startNew();
    expect(queued()).toMatchObject({ id: 'g1', status: 'finished', winnerPlayerId: 'a' });
  });

  it('OK with an untouched old game queues nothing', async () => {
    seed(mk(['a']));
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const navigate = vi.fn();
    render(<AtcSetup navigate={navigate} />);
    await startNew();
    expect(enqueue).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith({ name: 'atc-game' });
  });

  it('keeps the old game and warns when it cannot be queued', async () => {
    seed(addAtcDart(mk(['a']), true));
    vi.spyOn(window, 'confirm').mockReturnValue(true);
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

  it('redirects home when there is no atc game', async () => {
    const navigate = vi.fn();
    render(<AtcGame navigate={navigate} />);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ name: 'home' }));
  });

  it('solo finish: Save enqueues the finished payload exactly once (StrictMode)', () => {
    seed(mk(['a']));
    const navigate = vi.fn();
    render(
      <StrictMode>
        <AtcGame navigate={navigate} />
      </StrictMode>,
    );
    for (let i = 0; i < 20; i++) click('Hit');
    expect(screen.getByText('Anna wins')).toBeTruthy();
    // nothing enqueued before Save; game kept for reload
    expect(enqueue).not.toHaveBeenCalled();
    expect(loadCurrent()).not.toBeNull();
    click('Save');
    click('Save'); // double tap must not double-enqueue
    expect(enqueue).toHaveBeenCalledTimes(1);
    const [p] = pending();
    expect(p.status).toBe('finished');
    expect(p.winnerPlayerId).toBe('a');
    expect(p.darts).toHaveLength(20);
    expect(p.settings).toEqual({ bullFinish: false });
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith({ name: 'home' });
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

  it('shows Tie when both finish on the same dart count', () => {
    seed(playOut(mk(['a', 'b'])));
    render(<AtcGame navigate={vi.fn()} />);
    expect(screen.getByText('Tie')).toBeTruthy();
    click('Save');
    expect(pending()[0].winnerPlayerId).toBeNull();
  });

  it('keeps the game and warns when Save cannot persist', () => {
    seed(playOut(mk(['a'])));
    vi.mocked(enqueue).mockReturnValueOnce(false);
    const navigate = vi.fn();
    render(<AtcGame navigate={navigate} />);
    click('Save');
    expect(screen.getByText('Could not save game on this device')).toBeTruthy();
    expect(loadCurrent()).not.toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    click('Save'); // retry works
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith({ name: 'home' });
  });

  it('Quit enqueues an abandoned payload, clears current and goes home', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    seed(mk(['a', 'b']));
    const navigate = vi.fn();
    render(<AtcGame navigate={navigate} />);
    click('Hit');
    click('Quit');
    expect(pending()[0].status).toBe('abandoned');
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith({ name: 'home' });
  });

  it('Quit keeps the game and warns when enqueue fails', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.mocked(enqueue).mockReturnValueOnce(false);
    seed(mk(['a']));
    const navigate = vi.fn();
    render(<AtcGame navigate={navigate} />);
    click('Miss');
    click('Quit');
    expect(screen.getByText('Could not save game on this device')).toBeTruthy();
    expect(loadCurrent()).not.toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('Quit without any dart thrown queues nothing', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    seed(mk(['a']));
    const navigate = vi.fn();
    render(<AtcGame navigate={navigate} />);
    click('Quit');
    expect(enqueue).not.toHaveBeenCalled();
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith({ name: 'home' });
  });
});
