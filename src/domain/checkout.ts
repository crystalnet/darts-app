import type { Dart } from './types';
import { dartScore } from './darts';

const d = (segment: number, multiplier: 1 | 2 | 3): Dart => ({ segment, multiplier });

const range = (from: number, to: number): number[] => {
  const out: number[] = [];
  for (let i = from; i >= to; i--) out.push(i);
  return out;
};

// Preferred finishing doubles first (D20, D16, D8, ...), Bull last.
const DOUBLE_ORDER = [20, 16, 8, 18, 12, 10, 4, 14, 6, 2, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1];
const DOUBLES: Dart[] = [...DOUBLE_ORDER.map((s) => d(s, 2)), d(25, 2)];

// Setup darts: T20..T1, outer bull, S20..S1, then doubles as a last resort so no
// reachable finish is missed (Bull last).
const SETUP: Dart[] = [
  ...range(20, 1).map((s) => d(s, 3)),
  d(25, 1),
  ...range(20, 1).map((s) => d(s, 1)),
  ...DOUBLES,
];

/**
 * Suggest a finish for `remaining` using at most `dartsLeft` darts, fewest darts
 * first. With doubleOut the last dart must be a double (Bull counts); otherwise
 * any dart may finish. Returns null if no finish exists.
 */
export function suggestCheckout(
  remaining: number,
  dartsLeft: 1 | 2 | 3,
  doubleOut: boolean,
): Dart[] | null {
  if (remaining < 1) return null;
  const finishers = doubleOut ? DOUBLES : [...SETUP.filter((x) => x.multiplier !== 2), ...DOUBLES];

  // Find `setupCount` setup darts followed by one finisher summing to `left`.
  const search = (left: number, setupCount: number): Dart[] | null => {
    if (setupCount === 0) {
      const f = finishers.find((x) => dartScore(x) === left);
      return f ? [f] : null;
    }
    for (const s of SETUP) {
      const rest = left - dartScore(s);
      if (rest < 1) continue;
      const tail = search(rest, setupCount - 1);
      if (tail) return [s, ...tail];
    }
    return null;
  };

  for (let n = 1; n <= dartsLeft; n++) {
    const res = search(remaining, n - 1);
    if (res) return res;
  }
  return null;
}
