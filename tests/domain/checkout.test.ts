import { describe, it, expect } from 'vitest';
import { suggestCheckout } from '../../src/domain/checkout';
import { dartScore, isDouble, dartLabel } from '../../src/domain/darts';

const labels = (r: ReturnType<typeof suggestCheckout>) => r?.map(dartLabel);

describe('suggestCheckout', () => {
  it('170 with 3 darts is T20 T20 Bull', () => {
    expect(labels(suggestCheckout(170, 3, true))).toEqual(['T20', 'T20', 'Bull']);
  });
  it('single-dart doubles', () => {
    expect(labels(suggestCheckout(40, 1, true))).toEqual(['D20']);
    expect(labels(suggestCheckout(2, 1, true))).toEqual(['D1']);
    expect(labels(suggestCheckout(50, 1, true))).toEqual(['Bull']);
  });
  it('prefers fewest darts and standard setup', () => {
    expect(labels(suggestCheckout(100, 2, true))).toEqual(['T20', 'D20']);
    expect(labels(suggestCheckout(100, 3, true))).toEqual(['T20', 'D20']);
  });
  it('prefers favourite doubles and plain setup darts', () => {
    expect(labels(suggestCheckout(60, 2, true))).toEqual(['20', 'D20']);
    expect(labels(suggestCheckout(52, 2, true))).toEqual(['12', 'D20']);
    expect(labels(suggestCheckout(32, 3, true))).toEqual(['D16']);
    expect(labels(suggestCheckout(5, 2, true))).toEqual(['1', 'D2']);
  });
  it('returns null for impossible finishes', () => {
    expect(suggestCheckout(169, 3, true)).toBeNull();
    expect(suggestCheckout(159, 3, true)).toBeNull();
    expect(suggestCheckout(1, 3, true)).toBeNull();
    expect(suggestCheckout(171, 3, true)).toBeNull();
    expect(suggestCheckout(41, 1, true)).toBeNull();
    expect(suggestCheckout(0, 3, true)).toBeNull();
  });
  it('doubleOut=false allows any last dart', () => {
    expect(labels(suggestCheckout(60, 1, false))).toEqual(['T20']);
    expect(labels(suggestCheckout(1, 1, false))).toEqual(['1']);
    expect(labels(suggestCheckout(180, 3, false))).toEqual(['T20', 'T20', 'T20']);
    expect(suggestCheckout(181, 3, false)).toBeNull();
  });
  it('always sums to remaining, within dartsLeft, ends on a double when required', () => {
    for (const doubleOut of [true, false]) {
      for (const dartsLeft of [1, 2, 3] as const) {
        for (let r = 1; r <= 170; r++) {
          const res = suggestCheckout(r, dartsLeft, doubleOut);
          if (!res) continue;
          expect(res.length).toBeLessThanOrEqual(dartsLeft);
          expect(res.reduce((s, d) => s + dartScore(d), 0)).toBe(r);
          if (doubleOut) expect(isDouble(res[res.length - 1])).toBe(true);
        }
      }
    }
  });
  it('is null exactly for the known non-checkouts with 3 darts, doubleOut', () => {
    const impossible = [169, 168, 166, 165, 163, 162, 159];
    for (let r = 2; r <= 170; r++) {
      expect(suggestCheckout(r, 3, true) === null).toBe(impossible.includes(r));
    }
  });
});
