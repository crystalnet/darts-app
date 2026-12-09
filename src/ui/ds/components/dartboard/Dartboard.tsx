import { useId, type ReactElement } from 'react';
import { BOARD_ORDER, RADII_MM, sectorPath, segmentAngle, segmentColours, segmentPoint } from './geometry';
import type { Highlight } from './geometry';
import './dartboard.css';

export type { Highlight };

type Props = {
  size: number;
  highlights?: Highlight[];
  dim?: boolean;
  glow?: boolean;
  numbers?: boolean;
  className?: string;
};

const R = RADII_MM;
// [ring key, inner radius, outer radius] — the two S bands are inner and outer single
const BANDS = [
  ['S', R.outerBull, R.trebleIn],
  ['T', R.trebleIn, R.trebleOut],
  ['S', R.trebleOut, R.doubleIn],
  ['D', R.doubleIn, R.doubleOut],
] as const;

export default function Dartboard({ size, highlights = [], dim, glow, numbers = true, className }: Props) {
  const filterId = `db-glow-${useId().replace(/:/g, '')}`;
  const lit = (n: number, ring: 'S' | 'D' | 'T') =>
    highlights.some((h) => h.n === n && (h.ring === ring || h.ring === 'all'));
  // n = 25: 'D' is the inner bull only; 'S' / 'all' are both bulls
  const bullLit = (inner: boolean) =>
    highlights.some((h) => h.n === 25 && (h.ring === 'all' || h.ring === 'S' || (inner && h.ring === 'D')));

  // half-width of the viewBox: room for numbers, or a tight fit around the double wire
  const half = numbers ? 232 : 174;
  const cls = ['dartboard', dim && 'is-dim', highlights.length > 0 && 'has-lit', className].filter(Boolean).join(' ');
  const label = highlights.length
    ? 'Target ' +
      highlights
        .map((h) => (h.n === 25 ? (h.ring === 'D' ? 'Bull' : 'SB') : `${h.ring === 'all' ? '' : h.ring}${h.n}`))
        .join(', ')
    : 'Dartboard';

  const glowPaths: ReactElement[] = [];
  const cells = BOARD_ORDER.flatMap((n) => {
    const a = segmentAngle(n);
    const c = segmentColours(n);
    return BANDS.map(([ring, r1, r2], i) => {
      const isLit = lit(n, ring);
      const d = sectorPath(r1, r2, a - 9, a + 9);
      if (isLit && glow) glowPaths.push(<path key={`g-${n}-${i}`} className="db-glow" d={d} />);
      return (
        <path
          key={`${n}-${i}`}
          d={d}
          className={`db-cell db-${ring === 'S' ? c.single : c.ring}${isLit ? ' is-lit' : ''}`}
          aria-label={isLit ? `${ring}${n}` : undefined}
        />
      );
    });
  });

  const tagR = half * 0.11;
  return (
    <svg className={cls} width={size} height={size} viewBox={`${-half} ${-half} ${half * 2} ${half * 2}`} role="img" aria-label={label}>
      <defs>
        <filter id={filterId} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <circle className="db-backing" r={half - 4} />
      {cells}
      <circle
        className={`db-cell db-green${bullLit(false) ? ' is-lit' : ''}`}
        r={R.outerBull}
        aria-label={bullLit(false) ? 'SB' : undefined}
      />
      <circle
        className={`db-cell db-red${bullLit(true) ? ' is-lit' : ''}`}
        r={R.bull}
        aria-label={bullLit(true) ? 'Bull' : undefined}
      />
      {numbers &&
        BOARD_ORDER.map((n) => {
          const p = segmentPoint(n, 198);
          return (
            <text key={n} className="db-num" x={p.x} y={p.y} fontSize={26}>
              {n}
            </text>
          );
        })}
      {glow && (glowPaths.length > 0 || bullLit(false)) && (
        <g className="db-glow-layer" filter={`url(#${filterId})`}>
          {glowPaths}
          {bullLit(false) && <circle className="db-glow" r={R.outerBull} />}
        </g>
      )}
      {highlights
        .filter((h) => h.tag !== undefined)
        .map((h) => {
          // marker at the centre of the segment band (bull: board centre)
          const r =
            h.ring === 'T'
              ? (R.trebleIn + R.trebleOut) / 2
              : h.ring === 'D'
                ? (R.doubleIn + R.doubleOut) / 2
                : (R.outerBull + R.trebleIn) / 2;
          const p = h.n === 25 ? { x: 0, y: 0 } : segmentPoint(h.n, r);
          return (
            <g key={`tag-${h.tag}`} transform={`translate(${p.x} ${p.y})`}>
              <circle className="db-tag-bg" r={tagR} strokeWidth={tagR * 0.15} />
              <text className="db-tag" fontSize={tagR * 1.23}>
                {h.tag}
              </text>
            </g>
          );
        })}
    </svg>
  );
}
