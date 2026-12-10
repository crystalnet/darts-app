import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

vi.mock('../../src/api/client', () => {
  class AuthError extends Error {}
  class ApiError extends Error {}
  return { AuthError, ApiError, api: { players: vi.fn(), putGame: vi.fn().mockResolvedValue(undefined) } };
});

import X01Game from '../../src/ui/screens/X01Game';
import AtcGame from '../../src/ui/screens/AtcGame';
import { addAtcDart, deriveAtc } from '../../src/domain/atc';
import { addX01Dart } from '../../src/domain/x01';
import { saveCurrent } from '../../src/storage/localGame';
import type { AtcGame as AG, Dart, X01Game as XG } from '../../src/domain/types';

const players = [
  { id: 'p1', name: 'Konsti', isMe: true },
  { id: 'p2', name: 'Anna', isMe: false },
];
const S = (n: number): Dart => ({ segment: n, multiplier: 1 });
const T = (n: number): Dart => ({ segment: n, multiplier: 3 });
const key = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

function seedX01(start: number, ids: string[], ...darts: Dart[]): XG {
  let game: XG = {
    id: 'g1',
    settings: { start, doubleOut: true, doubleIn: false, legsToWin: 1 },
    playerIds: ids,
    throws: [],
    startedAt: '2026-01-01T00:00:00Z',
  };
  for (const d of darts) game = addX01Dart(game, d);
  saveCurrent({ type: 'x01', game });
  return game;
}

beforeEach(() => {
  cleanup();
  localStorage.clear();
  localStorage.setItem('darts.players', JSON.stringify(players));
});

describe('X01 player detail sheet', () => {
  // p1: T20 T20 T20 (121 left), p2: S20 x3 (241 left), p1: S1 (current, 120 left)
  const seedGame = () => seedX01(301, ['p1', 'p2'], T(20), T(20), T(20), S(20), S(20), S(20), S(1));

  it('player cards are buttons named player + remaining, with the average below the score', () => {
    seedGame();
    render(<X01Game navigate={vi.fn()} />);
    const card = screen.getByRole('button', { name: 'Konsti 120' });
    expect(card.textContent).toContain('Avg 135.8'); // (180 + 1) / 4 darts * 3
    expect(screen.getByRole('button', { name: 'Anna 241' }).textContent).toContain('Avg 60.0');
  });

  it('tapping a card opens the sheet with the listed values and every turn of the leg', () => {
    seedGame();
    render(<X01Game navigate={vi.fn()} />);
    key('Anna 241');
    const dialog = screen.getByRole('dialog', { name: 'Anna' });
    const d = within(dialog);
    const fact = (label: string) => d.getByText(label).nextSibling?.textContent;
    expect(fact('Remaining')).toBe('241');
    expect(fact('3-dart avg')).toBe('60.0');
    expect(fact('First 9 avg')).toBe('60.0');
    expect(fact('Highest turn')).toBe('60');
    expect(fact('Darts')).toBe('3');
    expect(fact('Legs won')).toBe('0');
    const rows = dialog.querySelectorAll('li');
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('Turn 1');
    expect(rows[0].textContent).toContain('20');
    expect(rows[0].textContent).toContain('60');
    expect(rows[0].textContent).toContain('241');
  });

  it('Konsti sheet lists both turns in order, the second still running', () => {
    seedGame();
    render(<X01Game navigate={vi.fn()} />);
    key('Konsti 120');
    const rows = screen.getByRole('dialog', { name: 'Konsti' }).querySelectorAll('li');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toMatch(/Turn 1.*T20.*T20.*T20.*180.*121/);
    expect(rows[1].textContent).toMatch(/Turn 2.*1.*1.*120/);
  });

  it('marks a bust turn', () => {
    // start 40: single 20 twice = bust
    seedX01(40, ['p1', 'p2'], S(20), S(20));
    render(<X01Game navigate={vi.fn()} />);
    key('Konsti 40');
    const row = screen.getByRole('dialog', { name: 'Konsti' }).querySelector('li')!;
    expect(row.textContent).toContain('Bust');
  });

  it('closing returns to the game unchanged; no input while it is open', () => {
    seedGame();
    render(<X01Game navigate={vi.fn()} />);
    key('Konsti 120');
    key('20'); // keys behind the sheet must not score
    key('Undo'); // nor undo
    expect(screen.getByRole('dialog', { name: 'Konsti' })).toBeTruthy();
    key('Close');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Konsti 120' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Anna 241' })).toBeTruthy();
  });

  it('shows no per-turn notice after a turn (leg and bust messages stay)', () => {
    seedX01(301, ['p1', 'p2']);
    render(<X01Game navigate={vi.fn()} />);
    key('Triple'); key('20'); key('Triple'); key('20'); key('Miss');
    expect(screen.queryByText(/Konsti: \d+/)).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('opens from the strip with 4 players', () => {
    seedX01(301, ['p1', 'p2', 'p3', 'p4'], T(20));
    render(<X01Game navigate={vi.fn()} />);
    const mini = screen.getAllByRole('button').find((b) => b.getAttribute('data-player') === 'p3')!;
    expect(mini.getAttribute('aria-label')).toMatch(/301$/);
    fireEvent.click(mini);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('result row opens the sheet for the finished game, closing keeps the result', () => {
    seedX01(40, ['p1', 'p2']);
    render(<X01Game navigate={vi.fn()} />);
    key('Double'); key('20');
    expect(screen.getByText('Konsti wins')).toBeTruthy();
    key('Konsti');
    const dialog = screen.getByRole('dialog', { name: 'Konsti' });
    expect(within(dialog).getByText('Legs won').nextSibling?.textContent).toBe('1');
    expect(within(dialog).getByText('Darts').nextSibling?.textContent).toBe('1');
    key('Close');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Konsti wins')).toBeTruthy();
  });
});

describe('X01 header and status row', () => {
  it('shows DI/DO next to the title and renders no status row without a message', () => {
    const g = seedX01(301, ['p1', 'p2']);
    saveCurrent({ type: 'x01', game: { ...g, settings: { ...g.settings, doubleIn: true } } });
    const { container } = render(<X01Game navigate={vi.fn()} />);
    const bar = container.querySelector('.game__bar')!;
    expect(bar.textContent).toContain('301 · Leg 1');
    expect(within(bar as HTMLElement).getByText('DI')).toBeTruthy();
    expect(within(bar as HTMLElement).getByText('DO')).toBeTruthy();
    expect(container.querySelector('.game__status')).toBeNull();
  });

  it('shows the status row for a bust message', () => {
    seedX01(40, ['p1', 'p2'], S(20));
    const { container } = render(<X01Game navigate={vi.fn()} />);
    expect(container.querySelector('.game__status')).toBeNull();
    key('20'); // single 20 leaves 0 without a double: bust
    expect(container.querySelector('.game__status')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('BUST');
  });
});

describe('ATC player detail sheet', () => {
  const mk = (ids: string[]): AG => ({ id: 'g1', settings: { bullFinish: false }, playerIds: ids, throws: [], startedAt: '2026-01-01T00:00:00Z' });
  const run = (g: AG, ...hits: boolean[]) => hits.reduce(addAtcDart, g);

  it('tapping a player in the strip opens target, hit rate, darts and darts per target', () => {
    // p1: miss miss hit(1) | p2: 3 misses | p1 now on 2
    saveCurrent({ type: 'atc', game: run(mk(['p1', 'p2']), false, false, true, false, false, false) });
    render(<AtcGame navigate={vi.fn()} />);
    key('Konsti 2'); // strip item: name + current target
    const dialog = screen.getByRole('dialog', { name: 'Konsti' });
    const d = within(dialog);
    const fact = (label: string) => d.getByText(label).nextSibling?.textContent;
    expect(fact('Target')).toBe('2');
    expect(fact('Hit rate')).toBe('33%');
    expect(fact('Darts')).toBe('3');
    const rows = dialog.querySelectorAll('li');
    expect(rows[0].textContent).toMatch(/1.*3.*Hit/);
    key('Close');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('atc-target').textContent).toBe('2'); // p1 is up again, unchanged
  });

  it('no input while the sheet is open', () => {
    saveCurrent({ type: 'atc', game: mk(['p1']) });
    render(<AtcGame navigate={vi.fn()} />);
    key('Konsti 1');
    key('Hit');
    key('Close');
    expect(screen.getByTestId('atc-target').textContent).toBe('1');
  });

  it('in-game shows a tappable player strip (current filled, next badge) and no table', () => {
    saveCurrent({ type: 'atc', game: mk(['p1', 'p2']) });
    const { container } = render(<AtcGame navigate={vi.fn()} />);
    expect(container.querySelector('table')).toBeNull();
    const strip = container.querySelector('.pstrip')!;
    expect(strip.querySelectorAll('button')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Konsti 1' }).getAttribute('aria-current')).toBe('true');
    expect(screen.getByRole('button', { name: 'Anna 1' }).textContent).toContain('next');
  });

  it('result row opens the sheet for the finished game', () => {
    let g = mk(['p1', 'p2']);
    while (!deriveAtc(g).finished) g = addAtcDart(g, true);
    saveCurrent({ type: 'atc', game: g });
    render(<AtcGame navigate={vi.fn()} />);
    key('Konsti');
    const dialog = screen.getByRole('dialog', { name: 'Konsti' });
    expect(within(dialog).getByText('Hit rate').nextSibling?.textContent).toBe('100%');
    key('Close');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

