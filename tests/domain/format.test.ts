import { describe, expect, it } from 'vitest';
import { atcTargetLabel, average, count, halveItTargetLabel, nameList, percent, winnerHeadline } from '../../src/domain/format';

describe('format', () => {
  it('average', () => {
    expect(average(42.345)).toBe('42.3');
    expect(average(null)).toBe('–');
  });
  it('percent', () => {
    expect(percent(0.425)).toBe('43%');
    expect(percent(null)).toBe('–');
  });
  it('count', () => {
    expect(count(1, 'dart')).toBe('1 dart');
    expect(count(6, 'dart')).toBe('6 darts');
    expect(count(2, 'hit')).toBe('2 hits');
    expect(count(2, 'box', 'boxes')).toBe('2 boxes');
  });
  it('nameList', () => {
    expect(nameList([])).toBe('');
    expect(nameList(['Anna'])).toBe('Anna');
    expect(nameList(['Anna', 'Ben'])).toBe('Anna and Ben');
    expect(nameList(['A', 'B', 'C'])).toBe('A, B and C');
  });
  it('winnerHeadline', () => {
    expect(winnerHeadline([])).toBe('Game over');
    expect(winnerHeadline(['Anna'])).toBe('Anna wins');
    expect(winnerHeadline(['Anna', 'Ben'])).toBe('Anna and Ben tie');
    expect(winnerHeadline(['A', 'B', 'C'])).toBe('A, B and C tie');
  });
  it('atcTargetLabel', () => {
    expect(atcTargetLabel(25)).toBe('Bull');
    expect(atcTargetLabel(7)).toBe('7');
    expect(atcTargetLabel(null)).toBe('Finished');
  });
  it('re-exports the halve-it target label', () => {
    expect(halveItTargetLabel({ kind: 'number', n: 20 })).toBe('20');
  });
});
