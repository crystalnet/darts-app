/** n = 25 is the bull: ring 'D' = inner bull, 'S' / 'all' = both bulls. */
export type Highlight = { n: number; ring: 'S' | 'D' | 'T' | 'all'; tag?: number };

export const BOARD_ORDER: number[] = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

export const RADII_MM = { bull: 6.35, outerBull: 15.9, trebleIn: 99, trebleOut: 107, doubleIn: 162, doubleOut: 170 };

/** Centre angle of a segment in degrees; 20 sits at -90 (top), clockwise. */
export function segmentAngle(n: number): number {
  return -90 + BOARD_ORDER.indexOf(n) * 18;
}

export function segmentColours(n: number): { single: 'black' | 'sisal'; ring: 'red' | 'green' } {
  return BOARD_ORDER.indexOf(n) % 2 === 0 ? { single: 'black', ring: 'red' } : { single: 'sisal', ring: 'green' };
}

const rad = (deg: number) => (deg * Math.PI) / 180;
const pt = (r: number, deg: number) => `${(r * Math.cos(rad(deg))).toFixed(3)} ${(r * Math.sin(rad(deg))).toFixed(3)}`;

/** Path of an annular sector between radii r1 < r2 and angles a1 < a2 (degrees). */
export function sectorPath(r1: number, r2: number, a1: number, a2: number): string {
  return `M ${pt(r2, a1)} A ${r2} ${r2} 0 0 1 ${pt(r2, a2)} L ${pt(r1, a2)} A ${r1} ${r1} 0 0 0 ${pt(r1, a1)} Z`;
}

/** Point at radius r on the centre line of segment n. */
export function segmentPoint(n: number, r: number): { x: number; y: number } {
  const a = rad(segmentAngle(n));
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
}
