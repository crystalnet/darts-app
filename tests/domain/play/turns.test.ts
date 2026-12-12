import { describe, expect, it } from 'vitest';
import { groupTurns, throwOrder } from '../../../src/domain/play/turns';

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
