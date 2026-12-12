import { dartLabel } from '../darts';
import type { Dart } from '../types';
import type { BoardMark, PlayModel } from './model';

/** A checkout route as board marks (numbered in throwing order) plus its text; both null without a route. */
export function routeSlot(route: Dart[] | null): PlayModel['aimSlot'] {
  if (!route) return { board: null, help: null };
  const ring = (d: Dart): BoardMark['ring'] => (d.multiplier === 3 ? 'T' : d.multiplier === 2 ? 'D' : 'S');
  return {
    board: route.map((d, i) => ({ n: d.segment, ring: ring(d), tag: i + 1 })),
    help: route.map(dartLabel).join(' '),
  };
}
