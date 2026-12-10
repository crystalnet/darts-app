import { dartLabel } from '../../../domain/darts';
import type { Dart } from '../../../domain/types';
import Dartboard from './dartboard/Dartboard';
import { checkoutHighlights } from './dartboard/checkoutMarks';
import './scoreboard.css';

/** Aim board with numbered markers plus the route as text ("T19 · D12"). Render only on a finish. */
export function CheckoutAim({ route, size }: { route: Dart[]; size: number }) {
  return (
    <div className="aim">
      <Dartboard size={size} highlights={checkoutHighlights(route)} glow />
      <p className="aim__route">{route.map(dartLabel).join(' · ')}</p>
    </div>
  );
}
