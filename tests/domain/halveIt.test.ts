import { describe, expect, it } from 'vitest';
import {
  DEFAULT_HALVE_IT_TARGETS,
  addHalveItDart,
  deriveHalveIt,
  hitsTarget,
  targetLabel,
  undoHalveIt,
  type HalveItGame,
  type HalveItTarget,
} from '../../src/domain/halveIt';
import type { Dart } from '../../src/domain/types';

const game = (ids = ['a', 'b'], targets: HalveItTarget[] = DEFAULT_HALVE_IT_TARGETS): HalveItGame => ({
  id: 'g',
  settings: { targets },
  playerIds: ids,
  throws: [],
  startedAt: '2026-01-01T00:00:00Z',
});
const d = (segment: number, multiplier: 0 | 1 | 2 | 3 = 1): Dart => ({ segment, multiplier });
const MISS = d(0, 0);
const feed = (g: HalveItGame, ...ds: Dart[]) => ds.reduce(addHalveItDart, g);
const fifteenThenBull: HalveItTarget[] = [{ kind: 'number', n: 15 }, { kind: 'bull' }];

describe('hitsTarget / targetLabel', () => {
  it('double includes the double bull', () => {
    expect(hitsTarget({ kind: 'double' }, d(25, 2))).toBe(true);
  });
  it('bull accepts a single bull', () => {
    expect(hitsTarget({ kind: 'bull' }, d(25, 1))).toBe(true);
  });
  it('number needs segment and multiplier > 0', () => {
    expect(hitsTarget({ kind: 'number', n: 20 }, d(20, 3))).toBe(true);
    expect(hitsTarget({ kind: 'number', n: 20 }, d(20, 0))).toBe(false);
    expect(hitsTarget({ kind: 'number', n: 20 }, d(19, 1))).toBe(false);
  });
  it('triple', () => {
    expect(hitsTarget({ kind: 'triple' }, d(5, 3))).toBe(true);
    expect(hitsTarget({ kind: 'triple' }, d(5, 2))).toBe(false);
  });
  it('labels', () => {
    expect(targetLabel({ kind: 'number', n: 20 })).toBe('20');
    expect(targetLabel({ kind: 'double' })).toBe('Any double');
    expect(targetLabel({ kind: 'triple' })).toBe('Any triple');
    expect(targetLabel({ kind: 'bull' })).toBe('Bull');
  });
});

describe('deriveHalveIt', () => {
  it('starts on round 1 with the first player', () => {
    const v = deriveHalveIt(game());
    expect(v).toMatchObject({ round: 1, currentPlayerId: 'a', dartNo: 1, finished: false, lastTurnHalved: null });
    expect(v.target).toEqual({ kind: 'number', n: 20 });
  });

  it('a total of 45 followed by a turn of 3 misses gives 22', () => {
    let g = feed(game(['a'], fifteenThenBull), d(15, 3), MISS, MISS); // 45
    expect(deriveHalveIt(g).totals.a).toBe(45);
    g = feed(g, MISS, MISS, MISS);
    const v = deriveHalveIt(g);
    expect(v.totals.a).toBe(22);
    expect(v.lastTurnHalved).toBe('a');
  });

  it('undoing the third miss restores 45 and dartNo 3', () => {
    const g1 = feed(game(['a'], [...fifteenThenBull, { kind: 'double' }]), d(15, 3), MISS, MISS, MISS, MISS);
    const g2 = addHalveItDart(g1, MISS);
    expect(deriveHalveIt(g2).totals.a).toBe(22);
    const v = deriveHalveIt(undoHalveIt(g2));
    expect(v.totals.a).toBe(45);
    expect(v.dartNo).toBe(3);
    expect(v.lastTurnHalved).toBeNull();
    expect(v.finished).toBe(false);
  });

  it('equal totals after the 8 default targets give two winners', () => {
    let g = game();
    for (let i = 0; i < 8; i++) g = feed(g, MISS, MISS, MISS, MISS, MISS, MISS);
    const v = deriveHalveIt(g);
    expect(v.finished).toBe(true);
    expect(v.winnerIds).toEqual(['a', 'b']);
    expect(addHalveItDart(g, d(20, 1))).toBe(g);
  });

  it('highest total wins', () => {
    const g = feed(game(['a', 'b'], [{ kind: 'number', n: 20 }]), d(20, 1), MISS, MISS, d(20, 3), MISS, MISS);
    const v = deriveHalveIt(g);
    expect(v.finished).toBe(true);
    expect(v.totals).toEqual({ a: 20, b: 60 });
    expect(v.winnerIds).toEqual(['b']);
  });

  it('records the round on throws and tracks lastTurnHalved', () => {
    let g = feed(game(), MISS, MISS, MISS);
    expect(deriveHalveIt(g).lastTurnHalved).toBe('a');
    g = feed(g, d(20, 1), MISS, MISS);
    expect(g.throws[0].round).toBe(1);
    expect(deriveHalveIt(g)).toMatchObject({ lastTurnHalved: null, round: 2, currentPlayerId: 'a' });
    expect(g.throws[3].round).toBe(1);
    expect(g.throws[5].round).toBe(1);
    g = feed(g, MISS);
    expect(g.throws[6].round).toBe(2);
  });
});
