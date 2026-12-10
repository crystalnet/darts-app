import { beforeEach, describe, expect, it } from 'vitest';
import { clearCurrent, loadCurrent, saveCurrent, type CurrentGame } from '../../src/storage/localGame';
import type { X01Game } from '../../src/domain/types';

const game = {
  id: 'g1', playerIds: ['a', 'b'], startedAt: 1,
  settings: { start: 501 },
  throws: [{ leg: 1, playerId: 'a', turn: 1, dartIndex: 0, segment: 20, multiplier: 3, score: 60, isBust: false }],
} as unknown as X01Game;

beforeEach(() => localStorage.clear());

describe('localGame', () => {
  it('roundtrips', () => {
    const c: CurrentGame = { type: 'x01', game };
    saveCurrent(c);
    expect(loadCurrent()).toEqual(c);
  });
  it('returns null when empty or corrupt', () => {
    expect(loadCurrent()).toBeNull();
    localStorage.setItem('darts.current', '{oops');
    expect(loadCurrent()).toBeNull();
    localStorage.setItem('darts.current', '{"foo":1}');
    expect(loadCurrent()).toBeNull();
  });
  it('clears', () => {
    saveCurrent({ type: 'x01', game });
    clearCurrent();
    expect(loadCurrent()).toBeNull();
  });
});

describe('localGame new types', () => {
  const base = { id: 'n1', playerIds: ['a'], throws: [], startedAt: '2026-01-01T00:00:00.000Z' };
  it.each([
    { type: '121', game: { ...base, settings: { start: 121, dartLimit: null, roundsToWin: 1, soloRounds: 5 } } },
    { type: 'shanghai', game: { ...base, settings: { rounds: 7 } } },
    { type: 'halveit', game: { ...base, settings: { targets: [{ kind: 'bull' }] } } },
  ] as CurrentGame[])('roundtrips $type', (c) => {
    saveCurrent(c);
    expect(loadCurrent()).toEqual(c);
  });
});
