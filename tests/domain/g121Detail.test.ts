import { describe, expect, it } from 'vitest';
import { add121Dart, type G121Game } from '../../src/domain/game121';
import { g121PlayerDetails } from '../../src/domain/playerDetail';
import type { Dart } from '../../src/domain/types';

const T20: Dart = { segment: 20, multiplier: 3 };
const BULL1: Dart = { segment: 25, multiplier: 1 };
const D18: Dart = { segment: 18, multiplier: 2 };
const MISS: Dart = { segment: 0, multiplier: 0 };

const game = (playerIds: string[]): G121Game => ({
  id: 'g1',
  settings: { start: 121, dartLimit: null, roundsToWin: 3, soloRounds: 5 },
  playerIds,
  throws: [],
  startedAt: '2026-01-01T00:00:00.000Z',
});
const throwAll = (g: G121Game, ds: Dart[]) => ds.reduce(add121Dart, g);

describe('g121PlayerDetails', () => {
  it('starts at the first target with nothing thrown', () => {
    const d = g121PlayerDetails(game(['a', 'b'])).a;
    expect(d).toMatchObject({ target: 121, remaining: 121, roundsWon: 0, dartsThisRound: 0, highestCheckout: null, rounds: [] });
  });

  it('lists finished rounds and moves on to the next target after a checkout', () => {
    // a checks out 121 in round 1 (T20, 25, D18); round 2 starts with b
    let g = throwAll(game(['a', 'b']), [T20, BULL1, D18]);
    g = throwAll(g, [MISS]);
    const d = g121PlayerDetails(g);
    expect(d.a).toMatchObject({
      target: 122,
      roundsWon: 1,
      highestCheckout: 121,
      dartsThisRound: 0,
      rounds: [{ round: 1, target: 121, darts: 3, won: true }],
    });
    // b threw nothing in round 1 and one dart in the running round 2
    expect(d.b).toMatchObject({ roundsWon: 0, dartsThisRound: 1, remaining: 122, rounds: [] });
  });

  it('a lost round is listed as not won', () => {
    // solo, limit 9: nine misses end the round without a checkout
    const g = throwAll({ ...game(['a']), settings: { start: 121, dartLimit: 9, roundsToWin: 3, soloRounds: 5 } }, Array(9).fill(MISS));
    const d = g121PlayerDetails(g).a;
    expect(d.target).toBe(121); // never below 121
    expect(d.rounds).toEqual([{ round: 1, target: 121, darts: 9, won: false }]);
  });
});
