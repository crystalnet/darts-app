import { average, DASH } from '../format';
import { dartLabel } from '../darts';
import { suggestCheckout } from '../checkout';
import { x01PlayerDetails } from '../playerDetail';
import { x01RulesSummary, x01Title } from '../rules';
import type { X01Game, X01Settings, X01Throw } from '../types';
import { deriveX01 } from '../x01';
import type { Aim, Form, NameOf, PlayModel, PlayerRef } from './model';
import { routeSlot } from './checkout';
import { remainingAfter, throwOrder, turnState, turnText } from './turns';

export const x01TurnKey = (t: X01Throw) => `${t.leg}:${t.playerId}:${t.turn}`;

/** Mirrors the old screen: with double in, a player still on the start score has not doubled in yet. */
const needsDouble = (s: X01Settings, remaining: number) => s.doubleIn && remaining === s.start;

const aimOf = (s: X01Settings, remaining: number): Aim => ({
  value: String(remaining),
  label: needsDouble(s, remaining) ? 'Needs a double' : 'Remaining',
  size: 'huge',
});

/** The checkout route for the darts left in the turn, if any. */
function checkoutSlot(g: X01Game, remaining: number, dartNo: 1 | 2 | 3): PlayModel['aimSlot'] {
  const route =
    remaining <= 170 && !needsDouble(g.settings, remaining)
      ? suggestCheckout(remaining, (4 - dartNo) as 1 | 2 | 3, g.settings.doubleOut)
      : null;
  return routeSlot(route);
}

export function x01ToPlayModel(g: X01Game, nameOf: NameOf): PlayModel {
  const view = deriveX01(g);
  const details = x01PlayerDetails(g);
  const multiLeg = g.settings.legsToWin > 1;
  const ref = (id: string): PlayerRef => ({
    id,
    name: nameOf(id),
    ...(multiLeg ? { won: view.legsWon[id] } : {}),
  });
  // Form is meaningless before the player's first dart.
  const formOf = (id: string): Form => ({
    label: 'Average',
    value: g.throws.some((t) => t.playerId === id) ? average(details[id].threeDartAvg) : DASH,
  });

  const ts = turnState(g.throws, x01TurnKey, view, (turn) => turnText(turn, 'Leg won'));
  const { open, lastTurnOf } = ts;
  const cur = view.currentPlayerId;
  const remaining = view.remaining[cur];

  return {
    title: x01Title(g.settings, view.leg),
    subtitle: x01RulesSummary(g.settings),
    current: { ...ref(cur), value: String(remaining) },
    aim: aimOf(g.settings, remaining),
    form: formOf(cur),
    reference: null,
    turn: {
      darts: open.map((t) => dartLabel(t.dart)),
      next: ts.next,
      total: open.length ? String(open.reduce((s, t) => s + t.score, 0)) : null,
      roundDartsLeft: null,
    },
    lastTurn: lastTurnOf(cur),
    others: throwOrder(g.playerIds, cur).map((id) => ({
      ...ref(id),
      value: String(view.remaining[id]),
      lastTurn: lastTurnOf(id),
    })),
    aimSlot: view.finished ? { board: null, help: null } : checkoutSlot(g, remaining, view.dartNo),
    pad: { kind: 'full' },
    finishedTurn: ts.finishedTurn((turn, id) => {
      const after = remainingAfter(turn);
      return {
        player: { ...ref(id), value: String(after) },
        aim: aimOf(g.settings, after),
        form: formOf(id),
        darts: turn.map((t) => dartLabel(t.dart)),
      };
    }),
    finished: view.finished,
  };
}
