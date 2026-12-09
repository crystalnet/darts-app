import { describe, it, expect } from 'vitest';
import { addShanghaiDart, deriveShanghai, undoShanghai, type ShanghaiGame } from '../../src/domain/shanghai';
import type { Multiplier } from '../../src/domain/types';

const game = (ids: string[], rounds: 7 | 20 = 7): ShanghaiGame => ({
  id: 'g', settings: { rounds }, playerIds: ids, throws: [], startedAt: '2026-01-01T00:00:00Z',
});
const play = (g: ShanghaiGame, ms: Multiplier[]) => ms.reduce(addShanghaiDart, g);

describe('shanghai', () => {
  it('round 5 with S, T, miss scores 20', () => {
    let g = game(['a']);
    g = play(g, Array(12).fill(0) as Multiplier[]); // rounds 1-4 (single player)
    g = play(g, [1, 3, 0]);
    expect(deriveShanghai(g).totals.a).toBe(20);
  });

  it('S, D, T in round 3 ends the game even if B has more', () => {
    let g = game(['a', 'b']);
    g = play(g, [0, 0, 0, 3, 3, 3, 0, 0, 0, 3, 3, 3]); // rounds 1-2
    g = play(g, [1, 2, 3]); // a, round 3
    const v = deriveShanghai(g);
    expect(v.finished).toBe(true);
    expect(v.shanghaiBy).toBe('a');
    expect(v.winnerIds).toEqual(['a']);
    expect(v.totals.b).toBeGreaterThan(v.totals.a);
  });

  it('7 rounds finish; equal totals give two winners', () => {
    let g = game(['a', 'b']);
    g = play(g, Array(7 * 6).fill(1) as Multiplier[]);
    const v = deriveShanghai(g);
    expect(v.finished).toBe(true);
    expect(v.shanghaiBy).toBeNull();
    expect(v.winnerIds).toEqual(['a', 'b']);
    expect(addShanghaiDart(g, 1)).toBe(g);
  });

  it('undoing the Shanghai dart reopens the game at the same round, dart 3', () => {
    let g = game(['a', 'b']);
    g = play(g, [1, 2, 3]);
    expect(deriveShanghai(g).finished).toBe(true);
    g = undoShanghai(g);
    const v = deriveShanghai(g);
    expect(v.finished).toBe(false);
    expect(v.round).toBe(1);
    expect(v.dartNo).toBe(3);
    expect(v.currentPlayerId).toBe('a');
    expect(v.turnMultipliers).toEqual([1, 2]);
  });
});
