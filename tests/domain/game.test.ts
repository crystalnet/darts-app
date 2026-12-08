import { describe, expect, it } from 'vitest';
import { atcToPayload, x01ToPayload } from '../../src/domain/game';
import { addAtcDart } from '../../src/domain/atc';
import type { AtcGame, X01Game } from '../../src/domain/types';

describe('atcToPayload', () => {
  const base: AtcGame = {
    id: 'g1',
    settings: { bullFinish: false },
    playerIds: ['a', 'b'],
    throws: [],
    startedAt: '2026-01-01T00:00:00.000Z',
  };

  it('maps hits and misses to dart rows', () => {
    let g = addAtcDart(base, true);
    g = addAtcDart(g, false);
    const p = atcToPayload(g, 'abandoned');
    expect(p).toMatchObject({
      id: 'g1',
      type: 'atc',
      status: 'abandoned',
      settings: { bullFinish: false },
      playerIds: ['a', 'b'],
      startedAt: base.startedAt,
      winnerPlayerId: null,
    });
    expect(new Date(p.finishedAt).toISOString()).toBe(p.finishedAt);
    expect(p.darts).toEqual([
      { leg: 1, playerId: 'a', turn: 1, dartNo: 1, segment: 1, multiplier: 1, score: 0, isBust: false, remainingBefore: null },
      { leg: 1, playerId: 'a', turn: 1, dartNo: 2, segment: 2, multiplier: 0, score: 0, isBust: false, remainingBefore: null },
    ]);
  });

  it('sole winner is set, tie gives null', () => {
    let g: AtcGame = { ...base, playerIds: ['a'] };
    for (let i = 0; i < 20; i++) g = addAtcDart(g, true);
    expect(atcToPayload(g, 'finished').winnerPlayerId).toBe('a');

    let t: AtcGame = base;
    for (let r = 0; r < 7; r++) {
      const n = r < 6 ? 3 : 2;
      for (let k = 0; k < 2 * n; k++) t = addAtcDart(t, true);
    }
    expect(atcToPayload(t, 'finished').winnerPlayerId).toBeNull();
  });
});

describe('x01ToPayload', () => {
  it('maps throws 1:1', () => {
    const g: X01Game = {
      id: 'x1',
      settings: { start: 501, doubleOut: true, doubleIn: false, legsToWin: 1 },
      playerIds: ['a', 'b'],
      startedAt: '2026-01-01T00:00:00.000Z',
      throws: [
        { leg: 1, playerId: 'a', turn: 1, dartNo: 1, dart: { segment: 20, multiplier: 3 }, score: 60, remainingBefore: 501, isBust: false },
        { leg: 1, playerId: 'a', turn: 1, dartNo: 2, dart: { segment: 0, multiplier: 0 }, score: 0, remainingBefore: 441, isBust: true },
      ],
    };
    const p = x01ToPayload(g, 'finished', 'a');
    expect(p).toMatchObject({ id: 'x1', type: 'x01', status: 'finished', settings: g.settings, playerIds: ['a', 'b'], startedAt: g.startedAt, winnerPlayerId: 'a' });
    expect(p.darts).toEqual([
      { leg: 1, playerId: 'a', turn: 1, dartNo: 1, segment: 20, multiplier: 3, score: 60, isBust: false, remainingBefore: 501 },
      { leg: 1, playerId: 'a', turn: 1, dartNo: 2, segment: 0, multiplier: 0, score: 0, isBust: true, remainingBefore: 441 },
    ]);
    expect(x01ToPayload(g, 'abandoned', null).winnerPlayerId).toBeNull();
  });
});
