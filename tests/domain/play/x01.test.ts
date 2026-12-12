import { describe, expect, it } from 'vitest';
import { addX01Dart, undoX01 } from '../../../src/domain/x01';
import { x01ToPlayModel } from '../../../src/domain/play/x01';
import type { Dart, X01Game, X01Settings } from '../../../src/domain/types';

const S = (n: number): Dart => ({ segment: n, multiplier: 1 });
const D = (n: number): Dart => ({ segment: n, multiplier: 2 });
const T = (n: number): Dart => ({ segment: n, multiplier: 3 });
const MISS: Dart = { segment: 0, multiplier: 0 };

function game(over: Partial<X01Settings> = {}, start = 501): X01Game {
  return {
    id: 'g1',
    settings: { start, doubleOut: true, doubleIn: false, legsToWin: 1, ...over },
    playerIds: ['a', 'b'],
    throws: [],
    startedAt: '2026-01-01T00:00:00Z',
  };
}
const play = (g: X01Game, ...ds: Dart[]) => ds.reduce(addX01Dart, g);
const nameOf = (id: string) => id.toUpperCase();
const model = (g: X01Game) => x01ToPlayModel(g, nameOf);

describe('x01ToPlayModel', () => {
  it('fresh 501 game', () => {
    const m = model(game());
    expect(m.aim).toEqual({ value: '501', label: 'Remaining', size: 'huge' });
    expect(m.turn).toEqual({ darts: [], next: 0, total: null, roundDartsLeft: null });
    expect(m.lastTurn).toBeNull();
    expect(m.finishedTurn).toBeNull();
    expect(m.others).toEqual([{ id: 'b', name: 'B', value: '501', lastTurn: null }]);
    expect(m.form).toEqual({ label: 'Average', value: '–' });
    expect(m.pad).toEqual({ kind: 'full' });
    expect(m.aimSlot).toEqual({ board: null, help: null });
    expect(m.title).toBe('501');
    expect(m.subtitle).toBe('Double out');
    expect(m.reference).toBeNull();
    expect(m.finished).toBe(false);
  });

  it('shows the finished turn after three darts', () => {
    const m = model(play(game(), T(20), T(20), T(20)));
    expect(m.current.id).toBe('b');
    expect(m.finishedTurn?.player).toEqual({ id: 'a', name: 'A', value: '321' });
    expect(m.current).toEqual({ id: 'b', name: 'B', value: '501' });
    expect(m.finishedTurn?.darts).toEqual(['T20', 'T20', 'T20']);
    expect(m.finishedTurn?.total).toEqual({ text: '180', kind: 'normal' });
    expect(m.finishedTurn?.aim.value).toBe('321');
    expect(m.finishedTurn?.form).toEqual({ label: 'Average', value: '180.0' });
    expect(m.others[0].lastTurn).toEqual({ text: '180', kind: 'normal' });
  });

  it('clears the finished turn once the next player throws', () => {
    const m = model(play(game(), T(20), T(20), T(20), S(5)));
    expect(m.turn.darts).toEqual(['5']);
    expect(m.turn.next).toBe(1);
    expect(m.turn.total).toBe('5');
    expect(m.finishedTurn).toBeNull();
  });

  it('marks a bust turn', () => {
    // a: 301 -> 121 -> 40, then busts with T20
    const g = play(game({}, 301), T(20), T(20), T(20), MISS, MISS, MISS, T(20), S(20), S(1), MISS, MISS, MISS, T(20));
    const m = model(g);
    expect(m.finishedTurn?.total).toEqual({ text: 'Bust', kind: 'penalty' });
    expect(m.finishedTurn?.aim.value).toBe('40');
    expect(m.finishedTurn?.player.value).toBe('40');
    const again = model(play(g, MISS, MISS, MISS));
    expect(again.current.id).toBe('a');
    expect(again.lastTurn).toEqual({ text: 'Bust', kind: 'penalty' });
  });

  it('marks a leg won and carries legs won', () => {
    const m = model(play(game({ legsToWin: 2 }, 40), D(20)));
    expect(m.finishedTurn?.total).toEqual({ text: 'Leg won', kind: 'success' });
    expect(m.current).toEqual({ id: 'b', name: 'B', won: 0, value: '40' });
    expect(m.finishedTurn?.player).toEqual({ id: 'a', name: 'A', won: 1, value: '0' });
    expect(m.others[0].won).toBe(1);
    expect(m.title).toBe('40 · Leg 2');
  });

  it('omits legs won for a single-leg game', () => {
    const m = model(game());
    expect('won' in m.current).toBe(false);
  });

  it('asks for a double when doubling in', () => {
    const fresh = model(game({ doubleIn: true }));
    expect(fresh.aim.label).toBe('Needs a double');
    expect(fresh.aimSlot.board).toBeNull();
    const m = model(play(game({ doubleIn: true }), S(20)));
    expect(m.turn.total).toBe('0');
    expect(m.aimSlot.board).toBeNull();
  });

  it('suggests a checkout route', () => {
    const m = model(game({}, 40));
    expect(m.aimSlot.help).toBe('D20');
    expect(m.aimSlot.board).toEqual([{ n: 20, ring: 'D', tag: 1 }]);
    const two = model(play(game({}, 120), S(20)));
    expect(two.aimSlot.help).toBe('T20 D20');
    expect(two.aimSlot.board).toEqual([
      { n: 20, ring: 'T', tag: 1 },
      { n: 20, ring: 'D', tag: 2 },
    ]);
  });

  it('keeps the finished turn when rebuilt from the stored game (reload)', () => {
    // Review Focus: the finished turn must survive a reload; the adapter is pure, so a rebuild gives the same result.
    const g = play(game(), T(20), T(20), T(20));
    const reloaded = JSON.parse(JSON.stringify(g)) as X01Game;
    expect(model(reloaded).finishedTurn?.player.id).toBe('a');
    expect(model(reloaded)).toEqual(model(g));
  });

  it('undo reopens the turn', () => {
    const m = model(undoX01(play(game(), T(20), T(20), T(20))));
    expect(m.current.id).toBe('a');
    expect(m.turn.darts.length).toBe(2);
    expect(m.finishedTurn).toBeNull();
  });

  it('finished game shows the winning turn', () => {
    const m = model(play(game({}, 40), D(20)));
    expect(m.finished).toBe(true);
    expect(m.finishedTurn?.player.id).toBe('a');
    expect(m.finishedTurn?.total).toEqual({ text: 'Leg won', kind: 'success' });
    expect(m.turn.next).toBeNull();
  });
});
