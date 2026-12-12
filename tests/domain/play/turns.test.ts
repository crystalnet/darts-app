import { describe, expect, it } from 'vitest';
import { groupTurns, latestTurn, throwOrder, turnState } from '../../../src/domain/play/turns';

describe('throwOrder', () => {
  it('lists the others in seating order after the current player', () => {
    expect(throwOrder(['a', 'b', 'c', 'd'], 'c')).toEqual(['d', 'a', 'b']);
    expect(throwOrder(['a', 'b'], 'a')).toEqual(['b']);
  });
  it('is empty for a single player', () => {
    expect(throwOrder(['a'], 'a')).toEqual([]);
  });
  it('moves ids flagged by `last` to the end', () => {
    expect(throwOrder(['a', 'b', 'c'], 'a', (id) => id === 'b')).toEqual(['c', 'b']);
  });
});

describe('groupTurns', () => {
  it('groups consecutive items with the same key', () => {
    expect(groupTurns([1, 1, 2, 2, 2, 1], String)).toEqual([[1, 1], [2, 2, 2], [1]]);
    expect(groupTurns([], String)).toEqual([]);
  });
});

describe('latestTurn', () => {
  it('is the run of throws the last throw belongs to', () => {
    expect(latestTurn([1, 1, 2, 2], String)).toEqual([2, 2]);
    expect(latestTurn([], String)).toEqual([]);
  });
});

describe('turnState', () => {
  type T = { playerId: string; turn: number; n: number };
  const t = (playerId: string, turn: number, n: number): T => ({ playerId, turn, n });
  const keyOf = (x: T) => `${x.playerId}:${x.turn}`;
  const textOf = (turn: T[]) => ({ text: turn.map((x) => x.n).join('+'), kind: 'normal' as const });
  const throws = [t('a', 1, 1), t('a', 1, 2), t('a', 1, 3), t('b', 1, 4)];

  it('keeps the last turn open while the player is mid-turn', () => {
    const s = turnState(throws, keyOf, { finished: false, dartNo: 2 }, textOf);
    expect(s.open).toEqual([t('b', 1, 4)]);
    expect(s.next).toBe(1);
    expect(s.lastTurnOf('a')).toEqual({ text: '1+2+3', kind: 'normal' });
    expect(s.lastTurnOf('b')).toBeNull();
    expect(s.finishedTurn(() => { throw new Error('no finished turn'); })).toBeNull();
  });

  it('ends the last turn once the cursor moved on, and builds its hold card', () => {
    const s = turnState(throws.slice(0, 3), keyOf, { finished: false, dartNo: 1 }, textOf);
    expect(s.open).toEqual([]);
    expect(s.next).toBe(0);
    const f = s.finishedTurn((turn, id) => ({
      player: { id, name: id.toUpperCase(), value: '6' },
      aim: { value: '1', label: 'Target', size: 'huge' },
      form: null,
      darts: turn.map((x) => String(x.n)),
    }));
    expect(f).toEqual({
      key: 'a:1',
      player: { id: 'a', name: 'A', value: '6' },
      aim: { value: '1', label: 'Target', size: 'huge' },
      form: null,
      darts: ['1', '2', '3'],
      total: { text: '1+2+3', kind: 'normal' },
    });
  });

  it('has no next dart and no open turn once the game is over', () => {
    const s = turnState(throws, keyOf, { finished: true, dartNo: 2 }, textOf);
    expect(s.next).toBeNull();
    expect(s.open).toEqual([]);
    expect(s.lastTurnOf('b')).toEqual({ text: '4', kind: 'normal' });
  });

  it('is empty before the first dart', () => {
    const s = turnState([], keyOf, { finished: false, dartNo: 1 }, textOf);
    expect(s.open).toEqual([]);
    expect(s.next).toBe(0);
    expect(s.lastTurnOf('a')).toBeNull();
    expect(s.finishedTurn(() => { throw new Error('no finished turn'); })).toBeNull();
  });
});
