import type { Dart } from '../../../../domain/types';
import type { Highlight } from './Dartboard';

/** Maps a checkout route to numbered board highlights (tag 1, 2, ...). */
export function checkoutHighlights(route: Dart[]): Highlight[] {
  return route.map((d, i) => {
    const ring = d.multiplier === 3 ? 'T' : d.multiplier === 2 ? 'D' : 'S';
    return { n: d.segment, ring, tag: i + 1 };
  });
}
