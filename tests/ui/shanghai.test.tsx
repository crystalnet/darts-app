import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../../src/api/client', () => {
  class AuthError extends Error {}
  class ApiError extends Error {}
  return { AuthError, ApiError, api: { players: vi.fn(), putGame: vi.fn().mockResolvedValue(undefined) } };
});

// real outbox, wrapped in a spy so we can see what is enqueued
vi.mock('../../src/storage/outbox', async (orig) => {
  const m = await orig<typeof import('../../src/storage/outbox')>();
  return { ...m, enqueue: vi.fn(m.enqueue) };
});

// real storage, wrapped in a spy so a test can make the rematch save fail
vi.mock('../../src/storage/localGame', async (orig) => {
  const m = await orig<typeof import('../../src/storage/localGame')>();
  return { ...m, saveCurrent: vi.fn(m.saveCurrent) };
});

import { api } from '../../src/api/client';
import ShanghaiSetup from '../../src/ui/screens/ShanghaiSetup';
import ShanghaiGame from '../../src/ui/screens/ShanghaiGame';
import { ShanghaiPad } from '../../src/ui/ds/components/ShanghaiPad';
import { addShanghaiDart } from '../../src/domain/shanghai';
import type { ShanghaiGame as G } from '../../src/domain/shanghai';
import { loadCurrent, saveCurrent } from '../../src/storage/localGame';
import { enqueue } from '../../src/storage/outbox';

const players = [
  { id: 'a', name: 'Anna', isMe: true },
  { id: 'b', name: 'Ben', isMe: false },
];
const mk = (ids: string[], rounds: 7 | 20 = 7): G => ({
  id: 'g1',
  settings: { rounds },
  playerIds: ids,
  throws: [],
  startedAt: '2026-01-01T00:00:00Z',
});
const seed = (g: G) => saveCurrent({ type: 'shanghai', game: g });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
  localStorage.setItem('darts.players', JSON.stringify(players));
  vi.mocked(api.players).mockResolvedValue(players);
});
afterEach(() => vi.restoreAllMocks());

describe('ShanghaiPad', () => {
  it('shows S, D, T of the number and Miss', () => {
    const onDart = vi.fn();
    render(<ShanghaiPad number={7} onDart={onDart} />);
    click('S7');
    click('D7');
    click('T7');
    click('Miss');
    expect(onDart.mock.calls.map((c) => c[0])).toEqual([1, 2, 3, 0]);
  });
  it('is disabled as a whole', () => {
    render(<ShanghaiPad number={1} onDart={vi.fn()} disabled />);
    expect((screen.getByRole('button', { name: 'T1' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('ShanghaiSetup', () => {
  it('defaults to 7 rounds and starts the game', async () => {
    const navigate = vi.fn();
    render(<ShanghaiSetup navigate={navigate} />);
    await screen.findByText('Ben');
    expect(screen.getByRole('radio', { name: '7' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: '20' }));
    click('Start');
    expect(navigate).toHaveBeenCalledWith({ name: 'shanghai-game' });
    const c = loadCurrent();
    expect(c?.type).toBe('shanghai');
    expect(c?.game.settings).toEqual({ rounds: 20 });
  });
});

describe('ShanghaiGame', () => {
  it('shows round 1 in the title and updates the total on T1', () => {
    seed(mk(['a', 'b']));
    render(<ShanghaiGame navigate={vi.fn()} />);
    expect(screen.getByText('Shanghai · Round 1')).toBeTruthy();
    expect(screen.getByText('7 rounds')).toBeTruthy();
    click('T1');
    expect(screen.getByRole('button', { name: 'Anna 3' })).toBeTruthy();
  });

  it('opens the player sheet when a player is tapped', () => {
    seed(mk(['a', 'b']));
    render(<ShanghaiGame navigate={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ben 0' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('a Shanghai ends the game and shows the winner', () => {
    let g = mk(['a', 'b']);
    for (const m of [0, 0, 0, 3, 3, 3, 0, 0, 0, 3, 3, 3] as const) g = addShanghaiDart(g, m);
    seed(g);
    render(<ShanghaiGame navigate={vi.fn()} />);
    click('S3');
    click('D3');
    click('T3');
    expect(screen.getByText('Anna wins')).toBeTruthy();
    expect(screen.getByText('Shanghai!')).toBeTruthy();
  });

  it('Quit then confirm enqueues an abandoned shanghai game', async () => {
    seed(mk(['a', 'b']));
    const navigate = vi.fn();
    render(<ShanghaiGame navigate={navigate} />);
    click('T1');
    click('Quit');
    click('Quit game');
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ name: 'home' }));
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(vi.mocked(enqueue).mock.calls[0][0]).toMatchObject({ type: 'shanghai', status: 'abandoned' });
    expect(loadCurrent()).toBeNull();
  });

  it('leaving a finished game saves it', () => {
    let g = mk(['a']);
    for (const m of [1, 2, 3] as const) g = addShanghaiDart(g, m);
    seed(g);
    const navigate = vi.fn();
    render(<ShanghaiGame navigate={navigate} />);
    click('Home');
    expect(navigate).toHaveBeenCalledWith({ name: 'home' });
    expect(vi.mocked(enqueue).mock.calls[0][0]).toMatchObject({ type: 'shanghai', status: 'finished' });
  });

  it('Play again stays on the saved result with a warning when the rematch cannot be stored', () => {
    let g = mk(['a']);
    for (const m of [1, 2, 3] as const) g = addShanghaiDart(g, m);
    seed(g);
    render(<ShanghaiGame navigate={vi.fn()} />);
    vi.mocked(saveCurrent).mockImplementation(() => undefined as never); // storage refuses
    click('Play again');
    expect(screen.getByText('Could not save game on this device')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Play again' })).toBeTruthy(); // still on the result
    expect(loadCurrent()).toBeNull();
  });
});
