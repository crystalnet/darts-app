import { describe, it, expect } from 'vitest';
import { playerStats } from '../../src/domain/stats';
import type { DartRow, GameDarts } from '../../src/domain/types';

const P = 'p1';
function row(o: Partial<DartRow> & { leg: number; turn: number; dartNo: number; segment: number; multiplier: number }): DartRow {
  return { playerId: P, score: o.segment * o.multiplier, isBust: false, remainingBefore: null, ...o };
}
let seq = 0;
function game(darts: DartRow[], o: Partial<GameDarts> = {}): GameDarts {
  return {
    gameId: `g${seq++}`, type: 'x01', status: 'finished', startedAt: '2026-01-01T00:00:00Z',
    winnerPlayerId: P, doubleOut: false, bullFinish: false, settings: {}, darts, ...o,
  };
}
const abandoned = { status: 'abandoned' } as const;

describe('121 stats', () => {
  const g121 = (darts: DartRow[], settings: Record<string, unknown> = { dartLimit: 9 }, o: Partial<GameDarts> = {}) =>
    game(darts, { type: '121', settings, ...o });
  // one dart per round is enough: a single-dart checkout and a single missed dart
  const checkout = (leg: number, target: number) =>
    row({ leg, turn: 1, dartNo: 1, segment: target / 2, multiplier: 2, remainingBefore: target });
  const fail = (leg: number, target: number) =>
    row({ leg, turn: 1, dartNo: 1, segment: 0, multiplier: 0, score: 0, remainingBefore: target });

  it('checkout at 121 and fail at 122 -> best 121, success 0.5 under key 9', () => {
    const s = playerStats([g121([{ ...checkout(1, 121), segment: 20, multiplier: 3, score: 121 }, fail(2, 122)])]);
    expect(s.g121['9'].best).toBe(121);
    expect(s.g121['9'].successRate).toBe(0.5);
    expect(s.g121['9'].avgDartsPerCheckout).toBe(1);
    expect(s.g121['9'].games[0]).toMatchObject({ highestCheckout: 121, rounds: 2, checkouts: 1 });
    expect(s.g121['12'].games).toEqual([]);
  });
  it('no dart limit maps to off, and a bust is no checkout', () => {
    const bust = { ...checkout(1, 40), isBust: true };
    const s = playerStats([g121([bust], { dartLimit: null })]);
    expect(s.g121.off.games[0].checkouts).toBe(0);
    expect(s.g121.off.best).toBeNull();
    expect(s.g121.off.successRate).toBe(0);
  });
  it('abandoned games only feed darts per checkout', () => {
    const s = playerStats([g121([checkout(1, 120)], { dartLimit: 12 }, abandoned)]);
    expect(s.g121['12'].games).toEqual([]);
    expect(s.g121['12'].best).toBeNull();
    expect(s.g121['12'].successRate).toBeNull();
    expect(s.g121['12'].avgDartsPerCheckout).toBe(1);
  });
});

describe('shanghai stats', () => {
  const sh = (leg: number, dartNo: number, multiplier: number) =>
    row({ leg, turn: leg, dartNo, segment: multiplier ? leg : 0, multiplier, score: leg * multiplier });
  it('totals and a Shanghai round', () => {
    const s = playerStats([
      game([sh(1, 1, 1), sh(1, 2, 0), sh(1, 3, 0)], { type: 'shanghai' }),
      game([sh(1, 1, 1), sh(1, 2, 2), sh(1, 3, 3)], { type: 'shanghai' }),
    ]);
    expect(s.shanghai.games.map((g) => [g.total, g.shanghai])).toEqual([[1, false], [6, true]]);
    expect(s.shanghai.best).toBe(6);
    expect(s.shanghai.shanghais).toBe(1);
  });
});

describe('halve-it stats', () => {
  const hi = (leg: number, dartNo: number, score: number) =>
    row({ leg, turn: leg, dartNo, segment: score, multiplier: 1, score });
  it('20 then three scoreless darts halves to 10', () => {
    const s = playerStats([game([hi(1, 1, 20), hi(1, 2, 0), hi(1, 3, 0), hi(2, 1, 0), hi(2, 2, 0), hi(2, 3, 0)], { type: 'halveit' })]);
    expect(s.halveit.games[0].total).toBe(10);
    expect(s.halveit.best).toBe(10);
    expect(s.halveit.hitRateByRound).toEqual([1 / 3, 0]);
  });
  it('abandoned games feed hit rates but not best', () => {
    const s = playerStats([game([hi(1, 1, 20)], { type: 'halveit', ...abandoned })]);
    expect(s.halveit.games).toEqual([]);
    expect(s.halveit.best).toBeNull();
    expect(s.halveit.hitRateByRound).toEqual([1]);
  });
  it('empty input gives empty blocks', () => {
    const s = playerStats([]);
    expect(s.shanghai).toEqual({ games: [], best: null, shanghais: 0 });
    expect(s.halveit).toEqual({ games: [], best: null, hitRateByRound: [] });
    expect(s.g121.off.avgDartsPerCheckout).toBeNull();
  });
});
