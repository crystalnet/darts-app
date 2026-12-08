import { describe, expect, it } from 'vitest';
import { dartLabel, dartScore, isDouble } from '../../src/domain/darts';

describe('darts', () => {
  it('labels darts', () => {
    expect(dartLabel({ segment: 20, multiplier: 3 })).toBe('T20');
    expect(dartLabel({ segment: 16, multiplier: 2 })).toBe('D16');
    expect(dartLabel({ segment: 5, multiplier: 1 })).toBe('5');
    expect(dartLabel({ segment: 25, multiplier: 2 })).toBe('Bull');
    expect(dartLabel({ segment: 25, multiplier: 1 })).toBe('25');
    expect(dartLabel({ segment: 0, multiplier: 0 })).toBe('Miss');
  });

  it('scores darts', () => {
    expect(dartScore({ segment: 20, multiplier: 3 })).toBe(60);
    expect(dartScore({ segment: 25, multiplier: 2 })).toBe(50);
    expect(dartScore({ segment: 7, multiplier: 0 })).toBe(0);
  });

  it('detects doubles incl. bull', () => {
    expect(isDouble({ segment: 25, multiplier: 2 })).toBe(true);
    expect(isDouble({ segment: 16, multiplier: 2 })).toBe(true);
    expect(isDouble({ segment: 20, multiplier: 3 })).toBe(false);
  });
});
