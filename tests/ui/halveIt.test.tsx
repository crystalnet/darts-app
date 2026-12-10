import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('../../src/api/client', () => {
  class AuthError extends Error {}
  class ApiError extends Error {}
  return { AuthError, ApiError, api: { players: vi.fn(), putGame: vi.fn().mockResolvedValue(undefined) } };
});

import { api } from '../../src/api/client';
import HalveItSetup from '../../src/ui/screens/HalveItSetup';
import HalveItGame from '../../src/ui/screens/HalveItGame';
import { DEFAULT_HALVE_IT_TARGETS, addHalveItDart, type HalveItGame as G } from '../../src/domain/halveIt';
import { loadCurrent, saveCurrent } from '../../src/storage/localGame';
import { pending } from '../../src/storage/outbox';
import type { Dart } from '../../src/domain/types';

const players = [
  { id: 'a', name: 'Anna', isMe: true },
  { id: 'b', name: 'Ben', isMe: false },
];
const MISS: Dart = { segment: 0, multiplier: 0 };
const mk = (ids: string[]): G => ({
  id: 'g1',
  settings: { targets: DEFAULT_HALVE_IT_TARGETS },
  playerIds: ids,
  throws: [],
  startedAt: '2026-01-01T00:00:00Z',
});
const seed = (g: G) => saveCurrent({ type: 'halveit', game: g });
const feed = (g: G, ...ds: Dart[]) => ds.reduce(addHalveItDart, g);
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const target = () => screen.getByTestId('halveit-target').textContent;
const home = { name: 'home' };

beforeEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
  localStorage.setItem('darts.players', JSON.stringify(players));
  vi.mocked(api.players).mockResolvedValue(players);
});
afterEach(() => vi.restoreAllMocks());

describe('HalveItSetup', () => {
  it('shows the targets read-only and starts a game with the default targets', async () => {
    const navigate = vi.fn();
    render(<HalveItSetup navigate={navigate} />);
    await waitFor(() => expect(api.players).toHaveBeenCalled());
    expect(screen.getByText('20, 16, Any double, 14, 18, Any triple, 17, Bull')).toBeTruthy();
    click('Start game');
    expect(navigate).toHaveBeenCalledWith({ name: 'halveit-game' });
    const c = loadCurrent();
    expect(c?.type).toBe('halveit');
    expect(c?.game.settings).toEqual({ targets: DEFAULT_HALVE_IT_TARGETS });
    expect(c?.game.playerIds).toEqual(['a']);
  });
});

describe('HalveItGame', () => {
  it('shows round 1 with the target and the rules in the title', () => {
    seed(mk(['a', 'b']));
    render(<HalveItGame navigate={vi.fn()} />);
    expect(screen.getByText('Halve-It · Round 1')).toBeTruthy();
    expect(screen.getByText('20, 16, D, 14, 18, T, 17, Bull')).toBeTruthy();
    expect(target()).toBe('20');
  });

  it('shows "Any double" in round 3', () => {
    // two players, rounds 1 and 2 done: 12 darts
    seed(feed(mk(['a', 'b']), ...Array(12).fill(MISS)));
    render(<HalveItGame navigate={vi.fn()} />);
    expect(screen.getByText('Halve-It · Round 3')).toBeTruthy();
    expect(target()).toBe('Any double');
  });

  it('three misses show Halved and keep the total at half', () => {
    seed(feed(mk(['a', 'b']), { segment: 20, multiplier: 3 }, MISS, MISS, MISS, MISS));
    render(<HalveItGame navigate={vi.fn()} />);
    expect(screen.queryByText('Halved')).toBeNull();
    click('Miss'); // Ben's third miss: his 0 is halved
    expect(screen.getByText('Halved')).toBeTruthy();
  });

  it('a completed turn adds its hits to the total shown', () => {
    seed(mk(['a']));
    render(<HalveItGame navigate={vi.fn()} />);
    click('20');
    click('20');
    click('Miss');
    expect(screen.getByRole('button', { name: 'Total 40' })).toBeTruthy();
  });

  it('tapping a player opens a read-only sheet and blocks input behind it', () => {
    seed(feed(mk(['a', 'b']), { segment: 20, multiplier: 1 }, MISS, MISS));
    render(<HalveItGame navigate={vi.fn()} />);
    click('Anna 20');
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByText('Rounds')).toBeTruthy();
    click('20'); // behind the sheet
    expect(loadCurrent()?.game.throws).toHaveLength(3);
  });

  it('the info button opens How to play', () => {
    seed(mk(['a']));
    render(<HalveItGame navigate={vi.fn()} />);
    click('How to play');
    expect(screen.getByRole('dialog').textContent).toContain('your total is halved');
  });

  it('Quit then confirm enqueues an abandoned halveit game', () => {
    seed(mk(['a', 'b']));
    const navigate = vi.fn();
    render(<HalveItGame navigate={navigate} />);
    click('20');
    click('Quit');
    click('Quit game');
    expect(pending()[0]).toMatchObject({ type: 'halveit', status: 'abandoned' });
    expect(loadCurrent()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(home);
  });

  it('a finished game shows the winner and totals, saves on leaving and rematches', () => {
    // one player, all rounds: a 20 in round 1, misses otherwise (20 -> 10 -> 5 ... )
    const g = feed(mk(['a']), { segment: 20, multiplier: 1 }, ...Array(23).fill(MISS));
    seed(g);
    const navigate = vi.fn();
    render(<HalveItGame navigate={navigate} />);
    expect(screen.getByText('Anna wins')).toBeTruthy();
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Player', 'Total', 'Halved']);
    expect([...document.querySelectorAll('tbody tr td')].map((c) => c.textContent)).toEqual(['Anna', '0', '7']);
    click('Play again');
    expect(pending()[0]).toMatchObject({ type: 'halveit', status: 'finished' });
    expect(loadCurrent()?.game.id).not.toBe('g1');
    expect(loadCurrent()?.game.throws).toEqual([]);
  });
});
