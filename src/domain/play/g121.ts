import { DASH } from '../format';
import { dartLabel } from '../darts';
import { suggestCheckout } from '../checkout';
import { derive121 } from '../game121';
import type { G121Game, G121Throw } from '../game121';
import { g121PlayerDetails } from '../playerDetail';
import { g121RulesSummary } from '../rules';
import type { Aim, Form, NameOf, PlayModel, PlayerRef } from './model';
import { routeSlot } from './checkout';
import { remainingAfter, throwOrder, turnState, turnText } from './turns';

export const g121TurnKey = (t: G121Throw) => `${t.round}:${t.playerId}:${t.turn}`;
const aimOf = (remaining: number): Aim => ({ value: String(remaining), label: 'Remaining', size: 'huge' });

export function g121ToPlayModel(g: G121Game, nameOf: NameOf): PlayModel {
  const view = derive121(g);
  const details = g121PlayerDetails(g);
  const multi = g.playerIds.length > 1;
  const limit = g.settings.dartLimit;
  const ref = (id: string): PlayerRef => ({ id, name: nameOf(id), ...(multi ? { won: view.roundsWon[id] } : {}) });
  // "n of N": rounds checked out of the finished rounds the player threw in; nothing before the first one.
  const formOf = (id: string): Form => {
    const rounds = details[id].rounds;
    return {
      label: 'Checkouts',
      value: rounds.length ? `${rounds.filter((r) => r.won).length} of ${rounds.length}` : DASH,
    };
  };

  const ts = turnState(g.throws, g121TurnKey, view, (turn) => turnText(turn, 'Checkout'));
  const { open, lastTurnOf } = ts;
  const cur = view.currentPlayerId;
  const roundDartsLeft = limit === null ? null : limit - view.dartsThisRound[cur];

  // Route length is bounded by the turn and, with a dart limit, by the round (121 is always double out).
  const turnLeft = 4 - view.dartNo;
  const dartsLeft = Math.min(turnLeft, roundDartsLeft ?? turnLeft);
  const remaining = view.remaining[cur];
  const route =
    !view.finished && remaining <= 170 && dartsLeft >= 1
      ? suggestCheckout(remaining, dartsLeft as 1 | 2 | 3, true)
      : null;

  // The round's target (what everyone starts the round on) goes in the title, or the subtitle when solo.
  const summary = g121RulesSummary(g.settings);
  const target = `Target ${view.target}`;
  return {
    title: multi ? `121 · Round ${view.round} · ${target}` : '121',
    subtitle: multi ? summary : `Round ${view.round} of ${g.settings.soloRounds} · ${target} · ${summary}`,
    current: { ...ref(cur), value: String(remaining) },
    aim: aimOf(remaining),
    form: formOf(cur),
    reference: null,
    turn: {
      darts: open.map((t) => dartLabel(t.dart)),
      next: ts.next,
      total: open.length ? String(open.reduce((s, t) => s + t.score, 0)) : null,
      roundDartsLeft,
    },
    lastTurn: lastTurnOf(cur),
    // Players with no darts left this round go last: they do not throw again until the next round.
    others: throwOrder(g.playerIds, cur, (id) => limit !== null && view.dartsThisRound[id] >= limit).map((id) => ({
      ...ref(id),
      value: String(view.remaining[id]),
      lastTurn: lastTurnOf(id),
    })),
    aimSlot: routeSlot(route),
    pad: { kind: 'full' },
    finishedTurn: ts.finishedTurn((turn, id) => {
      const after = remainingAfter(turn);
      return {
        player: { ...ref(id), value: String(after) },
        aim: aimOf(after),
        form: formOf(id),
        darts: turn.map((t) => dartLabel(t.dart)),
      };
    }),
    finished: view.finished,
  };
}
