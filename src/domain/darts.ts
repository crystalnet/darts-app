import type { Dart } from './types';

export type { Dart, Multiplier } from './types';

/** Points scored by a dart: segment × multiplier (miss = 0). */
export function dartScore(d: Dart): number {
  return d.segment * d.multiplier;
}

/** Display label: "T20", "D16", "5", "25" (outer bull), "Bull", "Miss". */
export function dartLabel(d: Dart): string {
  if (d.multiplier === 0) return 'Miss';
  if (d.segment === 25) return d.multiplier === 2 ? 'Bull' : '25';
  if (d.multiplier === 3) return `T${d.segment}`;
  if (d.multiplier === 2) return `D${d.segment}`;
  return String(d.segment);
}

/** True for doubles, including the bull (25×2). */
export function isDouble(d: Dart): boolean {
  return d.multiplier === 2;
}
