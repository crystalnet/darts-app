import { dartLabel } from '../../../domain/darts';
import type { Dart } from '../../../domain/types';
import Dartboard from './dartboard/Dartboard';
import { checkoutHighlights } from './dartboard/checkoutMarks';
import './checkout-aim.css';

/** Aim board with numbered markers plus the route as text ("T19 · D12"). Render only on a finish; CSS shrinks it first when the game body runs short. */
export function CheckoutAim({ route }: { route: Dart[] }) {
  return (
    <div className="aim">
      <Dartboard size={130} highlights={checkoutHighlights(route)} glow />
      <p className="aim__route">{route.map(dartLabel).join(' · ')}</p>
    </div>
  );
}
