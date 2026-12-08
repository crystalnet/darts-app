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
  // SETUP already contains every dart in preference order, so it doubles as the
  // finisher list when a double isn't required.
  const finishers = doubleOut ? DOUBLES : SETUP;

  // `count` setup darts summing exactly to `left`.
  const setup = (left: number, count: number): Dart[] | null => {
    if (count === 0) return left === 0 ? [] : null;
    if (left < 1) return null;
    // Last setup dart: a plain single reads better than e.g. T4 for 12.
    if (count === 1 && left <= 20) return [d(left, 1)];
    for (const s of SETUP) {
      const head = setup(left - dartScore(s), count - 1);
      if (head) return [s, ...head];
    }
    return null;
  };

  // Fewest darts first; within a count the finisher is the outer loop so the
  // preferred double wins over a "nicer" setup dart.
  for (let n = 1; n <= dartsLeft; n++) {
    for (const f of finishers) {
      const lead = setup(remaining - dartScore(f), n - 1);
      if (lead) return [...lead, f];
    }
  }
  return null;
}
