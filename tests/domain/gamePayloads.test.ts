import { describe, expect, it } from 'vitest';
import { parseGamePayload } from '../../functions/lib/validate';
import { add121Dart, type G121Game } from '../../src/domain/game121';
import { g121ToPayload, halveItToPayload, shanghaiToPayload } from '../../src/domain/game';
import { addHalveItDart, DEFAULT_HALVE_IT_TARGETS, type HalveItGame } from '../../src/domain/halveIt';
import { addShanghaiDart, type ShanghaiGame } from '../../src/domain/shanghai';
import type { Dart } from '../../src/domain/types';

const startedAt = '2026-01-01T00:00:00.000Z';
const valid = (p: unknown) => parseGamePayload(JSON.parse(JSON.stringify(p))) !== null;

describe('g121ToPayload', () => {
  const base: G121Game = {
    id: 'g1',
    settings: { start: 121, dartLimit: null, roundsToWin: 1, soloRounds: 5 },
    playerIds: ['a', 'b'],
    throws: [],
    startedAt,
  };
  it('maps darts incl. a bust and passes the validator', () => {
    let g = base;
    // a: T20 (61 left), T20 -> 1 left = bust (double-out), then b throws a miss
    g = add121Dart(g, { segment: 20, multiplier: 3 });
    g = add121Dart(g, { segment: 20, multiplier: 3 });
    g = add121Dart(g, { segment: 0, multiplier: 0 });
    const p = g121ToPayload(g, 'abandoned');
    expect(p.type).toBe('121');
    expect(p.winnerPlayerId).toBeNull();
    expect(p.darts[0]).toEqual({
      leg: 1, playerId: 'a', turn: 1, dartNo: 1, segment: 20, multiplier: 3, score: 60, isBust: false, remainingBefore: 121,
    });
    expect(p.darts[1]).toMatchObject({ isBust: true, remainingBefore: 61 });
    expect(valid(p)).toBe(true);
  });
  it('sole winner on finish', () => {
    let g = base;
    for (const d of [{ segment: 20, multiplier: 3 }, { segment: 25, multiplier: 1 }, { segment: 18, multiplier: 2 }] as Dart[])
      g = add121Dart(g, d); // 121-60-25-36 = 0
    const p = g121ToPayload(g, 'finished');
    expect(p.winnerPlayerId).toBe('a');
    expect(p.tiedPlayerIds).toBeUndefined();
    expect(valid(p)).toBe(true);
  });
});

describe('shanghaiToPayload', () => {
  const base: ShanghaiGame = { id: 's1', settings: { rounds: 7 }, playerIds: ['a', 'b'], throws: [], startedAt };
  it('maps rounds to leg/turn/segment and scores', () => {
    let g = addShanghaiDart(base, 2);
    g = addShanghaiDart(g, 0);
    g = addShanghaiDart(g, 3);
    g = addShanghaiDart(g, 1); // b, round 1
    const p = shanghaiToPayload(g, 'abandoned');
    expect(p.darts[0]).toEqual({ leg: 1, playerId: 'a', turn: 1, dartNo: 1, segment: 1, multiplier: 2, score: 2, isBust: false, remainingBefore: null });
    expect(p.darts[1]).toMatchObject({ segment: 0, multiplier: 0, score: 0 });
    expect(p.darts[3]).toMatchObject({ playerId: 'b', leg: 1, turn: 1, dartNo: 1 });
    expect(valid(p)).toBe(true);
  });
  it('a Shanghai gives a sole winner', () => {
    let g = base;
    for (const m of [1, 2, 3] as const) g = addShanghaiDart(g, m);
    const p = shanghaiToPayload(g, 'finished');
    expect(p.winnerPlayerId).toBe('a');
    expect(valid(p)).toBe(true);
  });
});

describe('halveItToPayload', () => {
  const base: HalveItGame = {
    id: 'h1',
    settings: { targets: DEFAULT_HALVE_IT_TARGETS.slice(0, 1) },
    playerIds: ['a', 'b'],
    throws: [],
    startedAt,
  };
  const play = (g: HalveItGame, darts: Dart[]) => darts.reduce(addHalveItDart, g);
  const miss: Dart = { segment: 0, multiplier: 0 };
  it('scores hits only; off-target darts score 0', () => {
    const g = play(base, [{ segment: 20, multiplier: 3 }, { segment: 5, multiplier: 1 }, miss]);
    const p = halveItToPayload(g, 'abandoned');
    expect(p.darts.map((d) => d.score)).toEqual([60, 0, 0]);
    expect(p.darts[0]).toMatchObject({ leg: 1, turn: 1, segment: 20, multiplier: 3 });
    expect(valid(p)).toBe(true);
  });
  it('a tie gives tiedPlayerIds and no winner', () => {
    const g = play(base, [miss, miss, miss, miss, miss, miss]);
    const p = halveItToPayload(g, 'finished');
    expect(p.winnerPlayerId).toBeNull();
    expect(p.tiedPlayerIds).toEqual(['a', 'b']);
    expect(valid(p)).toBe(true);
  });
  it('a sole winner has no tiedPlayerIds', () => {
    const g = play(base, [{ segment: 20, multiplier: 1 }, miss, miss, miss, miss, miss]);
    const p = halveItToPayload(g, 'finished');
    expect(p.winnerPlayerId).toBe('a');
    expect(p.tiedPlayerIds).toBeUndefined();
  });
});
