import { describe, expect, it } from 'vitest';
import { addAtcDart } from '../../src/domain/atc';
import { atcPlayerDetail, x01PlayerDetail } from '../../src/domain/playerDetail';
import { addX01Dart } from '../../src/domain/x01';
import { addShanghaiDart, type ShanghaiGame } from '../../src/domain/shanghai';
import { shanghaiPlayerDetail } from '../../src/domain/playerDetail';
import type { AtcGame, Dart, X01Game } from '../../src/domain/types';

const S = (n: number): Dart => ({ segment: n, multiplier: 1 });
const D = (n: number): Dart => ({ segment: n, multiplier: 2 });
const T = (n: number): Dart => ({ segment: n, multiplier: 3 });

const x01 = (start = 501, legsToWin = 1): X01Game => ({
  id: 'g',
  settings: { start, doubleOut: true, doubleIn: false, legsToWin },
  playerIds: ['a', 'b'],
  throws: [],
  startedAt: '2026-01-01T00:00:00Z',
});
const play = (g: X01Game, ...ds: Dart[]) => ds.reduce(addX01Dart, g);

describe('x01PlayerDetail', () => {
  it('lists the turns of the leg with darts, total and score left; averages and counts', () => {
    // a: T20 T20 T20 (180, 321 left); b: S1 S1 S1; a: T19 S5 (partial turn)
    const g = play(x01(), T(20), T(20), T(20), S(1), S(1), S(1), T(19), S(5));
    const d = x01PlayerDetail(g, 'a');
    expect(d.remaining).toBe(321 - 62);
    expect(d.turns).toEqual([
      { turn: 1, darts: [T(20), T(20), T(20)], total: 180, left: 321, bust: false },
      { turn: 2, darts: [T(19), S(5)], total: 62, left: 259, bust: false },
    ]);
    expect(d.dartsThrown).toBe(5);
    expect(d.highestTurn).toBe(180);
    expect(d.threeDartAvg).toBeCloseTo(((180 + 62) / 5) * 3, 5);
    expect(d.first9Avg).toBeCloseTo(((180 + 62) / 5) * 3, 5);
    expect(d.legsWon).toBe(0);
  });

  it('marks a bust: total 0, score left unchanged, darts still counted', () => {
    // b needs a double finish: a throws 3x T20 twice (261 left), then b busts from 501? use a low start
    let g = x01(40);
    g = play(g, S(20), S(20)); // a: 40 -> 0 without double = bust on dart 2 (single 20 leaves 20, then S20 reaches 0 not on a double)
    const d = x01PlayerDetail(g, 'a');
    expect(d.turns).toEqual([{ turn: 1, darts: [S(20), S(20)], total: 0, left: 40, bust: true }]);
    expect(d.remaining).toBe(40);
    expect(d.dartsThrown).toBe(2);
    expect(d.highestTurn).toBe(0);
    expect(d.threeDartAvg).toBe(0);
  });

  it('shows only the current leg turns but counts legs won and all darts', () => {
    // 40 start, 2 legs: a wins leg 1 with D20, then leg 2 begins with b
    let g = x01(40, 2);
    g = play(g, D(20)); // a checks out leg 1
    g = play(g, S(10), S(10), S(10)); // leg 2: b throws first
    g = play(g, S(5));
    const d = x01PlayerDetail(g, 'a');
    expect(d.legsWon).toBe(1);
    expect(d.dartsThrown).toBe(2);
    expect(d.turns).toEqual([{ turn: 1, darts: [S(5)], total: 5, left: 35, bust: false }]);
    expect(d.first9Avg).toBeCloseTo(((40 + 5) / 2) * 3, 5);
    expect(d.highestTurn).toBe(40);
  });

  it('a player without darts gets zeros and an empty list', () => {
    const d = x01PlayerDetail(play(x01(), T(20)), 'b');
    expect(d).toMatchObject({ remaining: 501, threeDartAvg: 0, first9Avg: 0, highestTurn: 0, dartsThrown: 0, turns: [] });
  });
});

describe('atcPlayerDetail', () => {
  const atc = (): AtcGame => ({ id: 'g', settings: { bullFinish: false }, playerIds: ['a', 'b'], throws: [], startedAt: '2026-01-01T00:00:00Z' });
  const throwAll = (g: AtcGame, ...hits: boolean[]) => hits.reduce(addAtcDart, g);

  it('counts the turns a player has started', () => {
    expect(atcPlayerDetail(atc(), 'a').turns).toBe(0);
    const one = throwAll(atc(), false);
    expect(atcPlayerDetail(one, 'a').turns).toBe(1);
    const two = throwAll(atc(), false, false, false, false); // a's turn over, b has started
    expect(atcPlayerDetail(two, 'a').turns).toBe(1);
    expect(atcPlayerDetail(two, 'b').turns).toBe(1);
  });

  it('reports target, hit rate, darts and darts per target so far', () => {
    // a: miss, miss, hit(1) | b: 3 misses | a: hit(2), miss, miss  (a now on 3)
    const g = throwAll(atc(), false, false, true, false, false, false, true, false, false);
    const d = atcPlayerDetail(g, 'a');
    expect(d.target).toBe(3);
    expect(d.dartsThrown).toBe(6);
    expect(d.hits).toBe(2);
    expect(d.hitRate).toBeCloseTo(2 / 6, 5);
    expect(d.perTarget).toEqual([
      { target: 1, darts: 3, done: true },
      { target: 2, darts: 1, done: true },
      { target: 3, darts: 2, done: false },
    ]);
  });

  it('a player without darts: no rate, empty list', () => {
    const d = atcPlayerDetail(atc(), 'b');
    expect(d).toMatchObject({ target: 1, dartsThrown: 0, hits: 0, hitRate: null, perTarget: [] });
  });
});

describe('shanghaiPlayerDetail', () => {
  it('totals, per-round scores and Shanghais', () => {
    let g: ShanghaiGame = { id: 'g', settings: { rounds: 7 }, playerIds: ['a', 'b'], throws: [], startedAt: 't' };
    for (const m of [1, 0, 0, 0, 0, 0, 2, 3, 0] as const) g = addShanghaiDart(g, m); // a r1: 1; b r1: 0; a r2: 2*(2+3)=10
    const d = shanghaiPlayerDetail(g, 'a');
    expect(d).toEqual({ playerId: 'a', total: 11, shanghais: 0, rounds: [{ round: 1, score: 1 }, { round: 2, score: 10 }] });
    expect(shanghaiPlayerDetail(g, 'b').rounds).toEqual([{ round: 1, score: 0 }]);
    for (const m of [0, 0, 0, 1, 2, 3] as const) g = addShanghaiDart(g, m); // b r2 nothing; a r3 S D T
    expect(shanghaiPlayerDetail(g, 'a').shanghais).toBe(1);
  });
});
