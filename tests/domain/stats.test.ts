import { describe, it, expect } from 'vitest';
import { playerStats } from '../../src/domain/stats';
import type { DartRow, GameDarts } from '../../src/domain/types';

const P = 'p1';
type RowIn = Partial<DartRow> & { turn: number; dartNo: number; segment: number; multiplier: number };
function row(o: RowIn): DartRow {
  return { leg: 1, playerId: P, score: o.segment * o.multiplier, isBust: false, remainingBefore: 501, ...o };
}
let seq = 0;
function game(darts: DartRow[], o: Partial<GameDarts> = {}): GameDarts {
  return {
    gameId: `g${seq++}`, type: 'x01', status: 'finished', startedAt: '2026-01-01T00:00:00Z',
    winnerPlayerId: P, doubleOut: true, bullFinish: false, settings: {}, darts, ...o,
  };
}
const abandoned = { status: 'abandoned' } as const;
/** turn of three single darts of `seg` (score = seg each) */
function turn(t: number, seg: number, rem: number, leg = 1): DartRow[] {
  return [1, 2, 3].map((n) =>
    row({ leg, turn: t, dartNo: n, segment: seg, multiplier: 1, remainingBefore: rem - seg * (n - 1) }));
}
/** a 3-dart turn from explicit [segment, multiplier] pairs, starting at `rem` */
function mk(t: number, rem: number, darts: [number, number][], leg = 1): DartRow[] {
  let r = rem;
  return darts.map(([segment, multiplier], i) => {
    const d = row({ leg, turn: t, dartNo: i + 1, segment, multiplier, remainingBefore: r });
    r -= segment * multiplier;
    return d;
  });
}

describe('x01 averages', () => {
  it('three turns of 60 -> avg 60', () => {
    const s = playerStats([game([...turn(1, 20, 501), ...turn(2, 20, 441), ...turn(3, 20, 381)], abandoned)]);
    expect(s.x01.games[0].threeDartAvg).toBe(60);
    expect(s.x01.totals.threeDartAvg).toBe(60);
  });
  it('bust turn scores 0 but darts count', () => {
    const bust = turn(2, 20, 441);
    bust[2] = { ...bust[2], isBust: true };
    const s = playerStats([game([...turn(1, 20, 501), ...bust], abandoned)]);
    expect(s.x01.games[0].threeDartAvg).toBe(30);
  });
  it('first9 uses only turns 1-3 of each leg', () => {
    const darts = [...turn(1, 10, 501), ...turn(2, 10, 471), ...turn(3, 10, 441), ...turn(4, 20, 411)];
    const s = playerStats([game(darts, abandoned)]);
    expect(s.x01.games[0].first9Avg).toBe(30);
    expect(s.x01.games[0].threeDartAvg).toBe(((90 + 60) / 12) * 3);
  });
  it('totals are over all darts, not avg of game avgs', () => {
    const a = game(turn(1, 20, 501), abandoned);
    const b = game([...turn(1, 10, 501), ...turn(2, 10, 471)], abandoned);
    expect(playerStats([a, b]).x01.totals.threeDartAvg).toBe(((60 + 60) / 9) * 3);
  });
  it('zero / null when no darts', () => {
    const t = playerStats([]).x01.totals;
    expect(t.threeDartAvg).toBe(0);
    expect(t.first9Avg).toBe(0);
    expect(t.checkoutPct).toBeNull();
    expect(t.avgDartsPerLeg).toBeNull();
    expect(t.highestCheckout).toBeNull();
  });
});

describe('x01 checkouts and legs', () => {
  it('2 attempts 1 hit -> 50%, highest checkout, darts per leg', () => {
    const darts = [
      row({ turn: 1, dartNo: 1, segment: 20, multiplier: 1, remainingBefore: 40 }), // missed the double
      row({ turn: 2, dartNo: 1, segment: 20, multiplier: 2, remainingBefore: 20 }),
    ];
    // first dart: remaining 40, hit S20 -> not a finish; second: D10 from 20
    darts[1] = row({ turn: 2, dartNo: 1, segment: 10, multiplier: 2, remainingBefore: 20 });
    const s = playerStats([game(darts)]);
    expect(s.x01.totals.checkoutAttempts).toBe(2);
    expect(s.x01.totals.checkoutHits).toBe(1);
    expect(s.x01.totals.checkoutPct).toBe(50);
    expect(s.x01.totals.highestCheckout).toBe(20);
    expect(s.x01.games[0].dartsPerLegWon).toEqual([2]);
    expect(s.x01.totals.avgDartsPerLeg).toBe(2);
  });
  it('highest checkout = turn start remaining; picks max across legs', () => {
    const l1 = mk(1, 100, [[20, 3], [20, 2]]);
    const l2 = mk(1, 32, [[16, 2]], 2);
    const s = playerStats([game([...l1, ...l2])]);
    expect(s.x01.games[0].highestCheckout).toBe(100);
    expect(s.x01.games[0].dartsPerLegWon).toEqual([2, 1]);
    expect(s.x01.totals.avgDartsPerLeg).toBe(1.5);
  });
  it('bust darts count in darts per leg won', () => {
    const bust = mk(1, 40, [[20, 1]]);
    bust[0] = { ...bust[0], isBust: true, score: 20 };
    const win = mk(2, 40, [[20, 2]]);
    expect(playerStats([game([...bust, ...win])]).x01.games[0].dartsPerLegWon).toEqual([2]);
  });
  it('no checkout attempts when doubleOut is off', () => {
    const s = playerStats([game(mk(1, 40, [[20, 2]]), { doubleOut: false })]);
    expect(s.x01.totals.checkoutAttempts).toBe(0);
    expect(s.x01.totals.checkoutPct).toBeNull();
  });
  it('bull checkout (50) counts as attempt and hit', () => {
    const s = playerStats([game(mk(1, 50, [[25, 2]]))]);
    expect(s.x01.totals.checkoutAttempts).toBe(1);
    expect(s.x01.totals.checkoutHits).toBe(1);
  });
  it('lost leg is not a win', () => {
    const s = playerStats([game(turn(1, 20, 501), { winnerPlayerId: 'other' })]);
    expect(s.x01.games[0].dartsPerLegWon).toEqual([]);
    expect(s.x01.games[0].highestCheckout).toBeNull();
  });
  it('abandoned game counts in avg but not checkouts', () => {
    const s = playerStats([game(mk(1, 40, [[20, 2]]), abandoned)]);
    expect(s.x01.totals.threeDartAvg).toBe(120);
    expect(s.x01.totals.checkoutAttempts).toBe(0);
    expect(s.x01.totals.highestCheckout).toBeNull();
    expect(s.x01.games[0].dartsPerLegWon).toEqual([]);
  });
});

describe('x01 turn totals and segments', () => {
  it('180 counted once; 140 and 100 buckets', () => {
    const darts = [
      ...mk(1, 501, [[20, 3], [20, 3], [20, 3]]),
      ...mk(2, 321, [[20, 3], [20, 3], [20, 1]]),
      ...mk(3, 181, [[20, 3], [20, 1], [20, 1]]),
    ];
    const t = playerStats([game(darts, abandoned)]).x01.totals;
    expect([t.c180, t.c140, t.c100]).toEqual([1, 1, 1]);
  });
  it('segmentHits: misses and bust darts included, atc excluded', () => {
    const darts = [
      row({ turn: 1, dartNo: 1, segment: 20, multiplier: 3 }),
      row({ turn: 1, dartNo: 2, segment: 0, multiplier: 0 }),
      row({ turn: 1, dartNo: 3, segment: 20, multiplier: 3, isBust: true }),
    ];
    const atc = game([row({ turn: 1, dartNo: 1, segment: 1, multiplier: 1 })], { type: 'atc', doubleOut: false });
    expect(playerStats([game(darts), atc]).x01.segmentHits).toEqual({ T20: 2, Miss: 1 });
  });
  it('games sorted by startedAt ascending', () => {
    const a = game(turn(1, 1, 501), { gameId: 'late', startedAt: '2026-02-01T00:00:00Z' });
    const b = game(turn(1, 1, 501), { gameId: 'early', startedAt: '2026-01-01T00:00:00Z' });
    expect(playerStats([a, b]).x01.games.map((g) => g.gameId)).toEqual(['early', 'late']);
  });
});

describe('atc', () => {
  const targets = Array.from({ length: 20 }, (_, i) => i + 1);
  /** hits 1..20 (+25), preceded by `extraMisses` misses at target 1 */
  function atc(o: Partial<GameDarts> = {}, extraMisses = 0, bull = false): GameDarts {
    const darts: DartRow[] = [];
    const push = (segment: number, multiplier: number) => {
      const n = darts.length;
      darts.push(row({ turn: Math.floor(n / 3) + 1, dartNo: (n % 3) + 1, segment, multiplier, score: 0, remainingBefore: null }));
    };
    for (let i = 0; i < extraMisses; i++) push(1, 0);
    (bull ? [...targets, 25] : targets).forEach((t) => push(t, 1));
    return game(darts, { type: 'atc', doubleOut: false, bullFinish: bull, ...o });
  }
  it('completed game: totalDarts, dartsPerTarget, best = min', () => {
    const s = playerStats([atc({ startedAt: '2026-01-01T00:00:00Z' }, 2), atc({ startedAt: '2026-01-02T00:00:00Z' })]);
    expect(s.atc.any.games.map((g) => g.totalDarts)).toEqual([22, 20]);
    expect(s.atc.any.games[0].dartsPerTarget[1]).toBe(3);
    expect(s.atc.any.best).toBe(20);
  });
  it('incomplete game: totalDarts null, no best, still in avgDartsPerTarget', () => {
    const g = atc(abandoned);
    g.darts = g.darts.slice(0, 5);
    const s = playerStats([g]);
    expect(s.atc.any.games[0].totalDarts).toBeNull();
    expect(s.atc.any.best).toBeNull();
    expect(Object.keys(s.atc.any.games[0].dartsPerTarget)).toEqual(['1', '2', '3', '4', '5']);
    expect(s.atc.any.avgDartsPerTarget[5]).toBe(1);
    expect(s.atc.any.avgDartsPerTarget[6]).toBeUndefined();
  });
  it('bullFinish requires 25', () => {
    expect(playerStats([atc({ bullFinish: true })]).atc.any.games[0].totalDarts).toBeNull();
    expect(playerStats([atc({}, 0, true)]).atc.any.games[0].totalDarts).toBe(21);
  });
  it('avgDartsPerTarget averaged across sessions', () => {
    const s = playerStats([atc({}, 2), atc()]); // target 1: 3 and 1 darts
    expect(s.atc.any.avgDartsPerTarget[1]).toBe(2);
    expect(s.atc.any.avgDartsPerTarget[2]).toBe(1);
  });
  it('hitRateByDart: hit share for 1st/2nd/3rd dart of a turn, across sessions', () => {
    // 2 leading misses land on dart 1 and 2 of turn 1; the other 20 darts all hit
    const s = playerStats([atc({}, 2)]);
    expect(s.atc.any.hitRateByDart[0]).toBeCloseTo(7 / 8);
    expect(s.atc.any.hitRateByDart[1]).toBeCloseTo(6 / 7);
    expect(s.atc.any.hitRateByDart[2]).toBe(1);
    expect(playerStats([]).atc.any.hitRateByDart).toEqual([null, null, null]);
  });
  it('groups by ring: any and double keep separate bests', () => {
    const s = playerStats([atc({ startedAt: '2026-01-01T00:00:00Z' }, 2), atc({ startedAt: '2026-01-02T00:00:00Z', settings: { ring: 'double' } }, 5)]);
    expect(s.atc.any.best).toBe(22);
    expect(s.atc.double.best).toBe(25);
    expect(s.atc.double.games).toHaveLength(1);
    expect(s.atc.triple.games).toEqual([]);
    expect(s.atc.triple.best).toBeNull();
  });
  it('target never hit has no dartsPerTarget entry', () => {
    const g = atc(abandoned);
    g.darts = [row({ turn: 1, dartNo: 1, segment: 1, multiplier: 0, remainingBefore: null })];
    expect(playerStats([g]).atc.any.games[0].dartsPerTarget).toEqual({});
  });
});
