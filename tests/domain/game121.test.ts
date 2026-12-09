import { describe, expect, it } from 'vitest';
import { add121Dart, derive121, undo121 } from '../../src/domain/game121';
import type { DartLimit, G121Game } from '../../src/domain/game121';
import type { Dart } from '../../src/domain/types';

const game = (
  playerIds: string[],
  dartLimit: DartLimit = 9,
  roundsToWin = 3,
  soloRounds = 5,
): G121Game => ({
  id: 'g1',
  settings: { start: 121, dartLimit, roundsToWin, soloRounds },
  playerIds,
  throws: [],
  startedAt: '2026-01-01T00:00:00.000Z',
});

const T20: Dart = { segment: 20, multiplier: 3 };
const T19: Dart = { segment: 19, multiplier: 3 };
const D2: Dart = { segment: 2, multiplier: 2 };
const MISS: Dart = { segment: 0, multiplier: 0 };
const S1: Dart = { segment: 1, multiplier: 1 };

const throwAll = (g: G121Game, ds: Dart[]) => ds.reduce(add121Dart, g);
const misses = (n: number) => Array<Dart>(n).fill(MISS);

describe('121 engine', () => {
  it('solo, limit 9: T20, T19, D2 checks out 121 and gives round 2 with target 122', () => {
    const v = derive121(throwAll(game(['a']), [T20, T19, D2]));
    expect(v.round).toBe(2);
    expect(v.target).toBe(122);
    expect(v.roundsWon.a).toBe(1);
    expect(v.highestCheckout.a).toBe(121);
    expect(v.remaining.a).toBe(122);
  });

  it('9 darts without a checkout give next target 121, not 120', () => {
    const v = derive121(throwAll(game(['a']), misses(9)));
    expect(v.round).toBe(2);
    expect(v.target).toBe(121);
  });

  it('a bust reverts the remaining score and ends the turn; a busted dart counts toward the limit', () => {
    // T20 (61 left) then T20 (1 left = bust): reverts to 121, turn ends
    const v = derive121(throwAll(game(['a', 'b']), [T20, T20]));
    expect(v.remaining.a).toBe(121);
    expect(v.currentPlayerId).toBe('b');
    expect(v.dartNo).toBe(1);
    expect(v.dartsThisRound.a).toBe(2);
  });

  it('2 players: a checkout by B ends the round at once and round 2 starts with B', () => {
    const v = derive121(throwAll(game(['a', 'b']), [...misses(3), T20, T19, D2]));
    expect(v.roundsWon.b).toBe(1);
    expect(v.roundsWon.a).toBe(0);
    expect(v.round).toBe(2);
    expect(v.target).toBe(122);
    expect(v.currentPlayerId).toBe('b');
    expect(v.dartsThisRound).toEqual({ a: 0, b: 0 });
  });

  it('roundsToWin 1 finishes the game with the checkout player as winner', () => {
    const g = throwAll(game(['a', 'b'], 9, 1), [...misses(3), T20, T19, D2]);
    const v = derive121(g);
    expect(v.finished).toBe(true);
    expect(v.winnerIds).toEqual(['b']);
    expect(add121Dart(g, S1)).toBe(g);
  });

  it('dartLimit null never ends a round without a checkout', () => {
    const v = derive121(throwAll(game(['a'], null), misses(30)));
    expect(v.round).toBe(1);
    expect(v.finished).toBe(false);
  });

  it('skips a player who used the limit; round ends when everyone has', () => {
    const v = derive121(throwAll(game(['a', 'b'], 9), misses(15)));
    expect(v.round).toBe(1);
    expect(v.dartsThisRound).toEqual({ a: 9, b: 6 });
    expect(v.currentPlayerId).toBe('b'); // a is done, b keeps throwing
    expect(derive121(throwAll(game(['a', 'b'], 9), misses(18))).round).toBe(2);
  });

  it('ends a turn when the limit is reached mid-turn after busts shortened earlier turns', () => {
    const bust = [T20, T20]; // 61 left, then 1 left = bust (2-dart turn)
    const v = derive121(
      throwAll(game(['a', 'b', 'c'], 9), [
        ...bust, ...bust, ...bust, // a, b, c: 2 darts each
        ...misses(3), ...bust, ...bust, // a 5, b 4, c 4
        ...misses(3), ...bust, ...bust, // a 8, b 6, c 6
        MISS, // a's 9th dart
      ]),
    );
    expect(v.round).toBe(1);
    expect(v.dartsThisRound.a).toBe(9);
    expect(v.currentPlayerId).toBe('b');
    expect(v.dartNo).toBe(1);
  });

  it('target goes down by 1 after a failed round when above 121', () => {
    const D1: Dart = { segment: 1, multiplier: 2 };
    const g = throwAll(game(['a'], 9, 3, 10), [
      T20, T19, D2, // 121 -> round 2, 122
      T20, T20, D1, // 122 -> round 3, 123
      ...misses(9), // fail
    ]);
    const v = derive121(g);
    expect(v.round).toBe(4);
    expect(v.target).toBe(122);
    expect(v.highestCheckout.a).toBe(122);
  });

  it('multiplayer with dartLimit null keeps alternating turns and never ends a round', () => {
    const v = derive121(throwAll(game(['a', 'b'], null), misses(30)));
    expect(v.round).toBe(1);
    expect(v.finished).toBe(false);
    expect(v.dartsThisRound).toEqual({ a: 15, b: 15 });
    expect(v.currentPlayerId).toBe('a');
  });

  it('solo ends after soloRounds', () => {
    const v = derive121(throwAll(game(['a'], 9, 3, 2), misses(18)));
    expect(v.finished).toBe(true);
    expect(v.winnerIds).toEqual(['a']);
  });

  it('undoing the checkout dart restores round 1, target and remaining exactly', () => {
    const before = throwAll(game(['a', 'b']), [...misses(3), T20, T19]);
    const after = add121Dart(before, D2);
    expect(derive121(after).round).toBe(2);
    expect(derive121(undo121(after))).toEqual(derive121(before));
    expect(derive121(undo121(after)).remaining.b).toBe(4);
  });
});
