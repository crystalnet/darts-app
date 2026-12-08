import { describe, expect, it } from 'vitest';
import { addX01Dart, deriveX01, undoX01 } from '../../src/domain/x01';
import type { Dart, X01Game, X01Settings } from '../../src/domain/types';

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

describe('x01', () => {
  it('3 darts reduce remaining and pass the turn', () => {
    const g = play(game(), T(20), T(20), T(20));
    const v = deriveX01(g);
    expect(v.remaining.a).toBe(321);
    expect(v.currentPlayerId).toBe('b');
    expect(v.dartNo).toBe(1);
    expect(g.throws.map((t) => t.turn)).toEqual([1, 1, 1]);
  });

  it('bust below zero passes the turn immediately', () => {
    const g = play(game({}, 50), T(20));
    expect(g.throws[0].isBust).toBe(true);
    const v = deriveX01(g);
    expect(v.remaining.a).toBe(50);
    expect(v.currentPlayerId).toBe('b');
  });

  it('bust reverts earlier darts of the turn', () => {
    const g = play(game({}, 100), S(20), S(20), T(20));
    expect(g.throws.map((t) => t.score)).toEqual([20, 20, 60]);
    expect(g.throws[2].isBust).toBe(true);
    expect(deriveX01(g).remaining.a).toBe(100);
  });

  it('bust on remaining 1 with doubleOut', () => {
    const g = play(game({}, 41), S(20), S(20));
    expect(g.throws[1].isBust).toBe(true);
    const v = deriveX01(g);
    expect(v.remaining.a).toBe(41);
    expect(v.currentPlayerId).toBe('b');
  });

  it('bust on 0 without a double; wins with doubleOut off', () => {
    const g = play(game({}, 20), S(20));
    expect(g.throws[0].isBust).toBe(true);
    expect(deriveX01(g).remaining.a).toBe(20);

    const w = play(game({ doubleOut: false }, 20), S(20));
    expect(w.throws[0].isBust).toBe(false);
    expect(deriveX01(w).winnerId).toBe('a');
  });

  it('bull counts as a double for checkout', () => {
    const g = play(game({}, 50), { segment: 25, multiplier: 2 });
    expect(deriveX01(g).winnerId).toBe('a');
  });

  it('checkout wins the leg; next leg rotates the starter and resets', () => {
    const g = play(game({ legsToWin: 2 }, 40), D(20));
    const v = deriveX01(g);
    expect(v.finished).toBe(false);
    expect(v.legsWon).toEqual({ a: 1, b: 0 });
    expect(v.leg).toBe(2);
    expect(v.currentPlayerId).toBe('b');
    expect(v.remaining).toEqual({ a: 40, b: 40 });
    const next = addX01Dart(g, S(1));
    expect(next.throws[1]).toMatchObject({ leg: 2, playerId: 'b', turn: 1, dartNo: 1 });
  });

  it('doubleIn: darts score 0 until a double; the double counts', () => {
    const g = play(game({ doubleIn: true }), S(20), D(10), S(20));
    expect(g.throws.map((t) => t.score)).toEqual([0, 20, 20]);
    expect(deriveX01(g).remaining.a).toBe(461);
    const g2 = play(g, S(1), S(1), S(1), S(5));
    expect(g2.throws[3].score).toBe(0); // b has not doubled in
    expect(g2.throws[6].score).toBe(5); // a stays in on the next turn
  });

  it('undo after bust restores player and dartNo', () => {
    const g = play(game({}, 50), S(5), T(20));
    expect(deriveX01(g).currentPlayerId).toBe('b');
    const u = undoX01(g);
    const v = deriveX01(u);
    expect(v.currentPlayerId).toBe('a');
    expect(v.dartNo).toBe(2);
    expect(v.remaining.a).toBe(45);
    expect(g.throws).toHaveLength(2); // input not mutated
  });

  it('undo after leg win restores leg, remaining, legsWon', () => {
    const g = play(game({ legsToWin: 2 }, 40), D(20));
    const v = deriveX01(undoX01(g));
    expect(v).toMatchObject({ leg: 1, currentPlayerId: 'a', dartNo: 1 });
    expect(v.remaining.a).toBe(40);
    expect(v.legsWon).toEqual({ a: 0, b: 0 });
  });

  it('finished game ignores further darts; winnerId set', () => {
    const g = play(game({}, 40), D(20));
    const v = deriveX01(g);
    expect(v.finished).toBe(true);
    expect(v.winnerId).toBe('a');
    expect(addX01Dart(g, MISS)).toBe(g);
  });

  it('wins the match after legsToWin legs', () => {
    let g = play(game({ legsToWin: 2 }, 40), D(20)); // a wins leg 1, b starts leg 2
    g = play(g, D(20)); // b wins leg 2
    expect(deriveX01(g)).toMatchObject({ leg: 3, currentPlayerId: 'a' });
    g = play(g, D(20));
    expect(deriveX01(g)).toMatchObject({ finished: true, winnerId: 'a' });
  });
});
